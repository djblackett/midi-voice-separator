//! Drives the browser-mode server over real TCP, exactly as the browser does:
//! upload a MIDI file, import it, re-run separation, export, download the
//! export and reimport it. No mocks: every step runs the real engine.

use std::{
    io::{Read, Write},
    net::{TcpListener, TcpStream, ToSocketAddrs},
    path::PathBuf,
    sync::Arc,
    thread,
};

use chiptune_browser_server::{serve, workspace::Workspace, ServerConfig};
use serde_json::{json, Value};

struct TestServer {
    port: u16,
    root: PathBuf,
}

impl Drop for TestServer {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

fn start_server() -> TestServer {
    let address = ("localhost", 0)
        .to_socket_addrs()
        .unwrap()
        .find(|address| address.ip().is_loopback())
        .expect("localhost should resolve to a loopback address");
    let listener = TcpListener::bind(address).unwrap();
    let port = listener.local_addr().unwrap().port();
    let root = std::env::temp_dir().join(format!(
        "cvs-browser-server-test-{}",
        chiptune_browser_server::workspace::unique_id()
    ));
    let config = Arc::new(ServerConfig {
        workspace: Workspace::open(&root).unwrap(),
        static_dir: None,
    });
    thread::spawn(move || serve(listener, config));
    TestServer { port, root }
}

struct HttpResponse {
    status: u16,
    headers: String,
    body: Vec<u8>,
}

fn request(
    server: &TestServer,
    method: &str,
    path: &str,
    host: &str,
    extra_headers: &str,
    body: &[u8],
) -> HttpResponse {
    let mut stream = TcpStream::connect(("localhost", server.port)).unwrap();
    let head = format!(
        "{method} {path} HTTP/1.1\r\nHost: {host}\r\nContent-Length: {}\r\n{extra_headers}\r\n",
        body.len()
    );
    stream.write_all(head.as_bytes()).unwrap();
    stream.write_all(body).unwrap();
    let mut raw = Vec::new();
    stream.read_to_end(&mut raw).unwrap();
    let split = raw
        .windows(4)
        .position(|window| window == b"\r\n\r\n")
        .expect("response should have a header terminator");
    let headers = String::from_utf8_lossy(&raw[..split]).to_string();
    let status = headers[9..12].parse().unwrap();
    HttpResponse {
        status,
        headers,
        body: raw[split + 4..].to_vec(),
    }
}

fn local(server: &TestServer, method: &str, path: &str, body: &[u8]) -> HttpResponse {
    let host = format!("localhost:{}", server.port);
    request(server, method, path, &host, "", body)
}

fn invoke(server: &TestServer, command: &str, args: Value) -> (u16, Value) {
    let response = local(
        server,
        "POST",
        &format!("/api/invoke/{command}"),
        args.to_string().as_bytes(),
    );
    (
        response.status,
        serde_json::from_slice(&response.body).unwrap(),
    )
}

fn fixture(name: &str) -> Vec<u8> {
    std::fs::read(
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../fixtures")
            .join(name),
    )
    .unwrap()
}

fn upload(server: &TestServer, name: &str, bytes: &[u8]) -> String {
    let response = local(
        server,
        "POST",
        &format!("/api/uploads?name={}", name.replace(' ', "%20")),
        bytes,
    );
    assert_eq!(response.status, 200);
    let body: Value = serde_json::from_slice(&response.body).unwrap();
    body["path"].as_str().unwrap().to_string()
}

#[test]
fn import_rerun_export_download_and_reimport_through_http() {
    let server = start_server();

    let uploaded = upload(
        &server,
        "boss battle.mid",
        &fixture("boss-battle-6-separate-tracks.mid"),
    );
    assert!(uploaded.starts_with("uploads/"));
    assert!(uploaded.ends_with("/boss battle.mid"));

    let (status, imported) = invoke(&server, "import_midi", json!({ "path": uploaded }));
    assert_eq!(status, 200, "{imported}");
    let project = imported["project"].clone();
    assert_eq!(project["fileName"], "boss battle.mid");
    let note_count = project["notes"].as_array().unwrap().len();
    assert_eq!(note_count, 3770);

    let (status, rerun) = invoke(
        &server,
        "reassign_voices",
        json!({
            "project": project,
            "locked": {},
            "maxVoiceCount": 6,
            "strategy": "STRICT_CHANNEL",
            "mode": "GREEDY",
        }),
    );
    assert_eq!(status, 200, "{rerun}");
    assert_eq!(rerun["provenance"]["kind"], "reassigned");
    let rerun_project = rerun["project"].clone();

    let (status, exported) = invoke(
        &server,
        "export_midi",
        json!({ "path": "exports/test-run/boss battle-voices.mid", "project": rerun_project }),
    );
    assert_eq!(status, 200, "{exported}");
    assert_eq!(exported["path"], "exports/test-run/boss battle-voices.mid");
    assert_eq!(exported["verification"]["status"], "VERIFIED");
    assert_eq!(exported["noteCount"].as_u64().unwrap() as usize, note_count);

    let download = local(
        &server,
        "GET",
        "/api/files/exports/test-run/boss%20battle-voices.mid",
        b"",
    );
    assert_eq!(download.status, 200);
    assert!(download.headers.contains("attachment"));
    assert_eq!(&download.body[..4], b"MThd");

    // Reimport the downloaded bytes as a brand-new upload: the app-exported
    // voice tracks must come back as the same voices.
    let reuploaded = upload(&server, "reimported.mid", &download.body);
    let (status, reimported) = invoke(&server, "import_midi", json!({ "path": reuploaded }));
    assert_eq!(status, 200, "{reimported}");
    assert_eq!(reimported["provenance"]["kind"], "appExportedVoiceTracks");
    assert_eq!(
        reimported["project"]["notes"].as_array().unwrap().len(),
        note_count
    );
    assert_eq!(
        reimported["project"]["voices"].as_array().unwrap().len(),
        rerun_project["voices"].as_array().unwrap().len()
    );
}

#[test]
fn engine_errors_come_back_as_structured_422_responses() {
    let server = start_server();
    let uploaded = upload(&server, "not-midi.mid", b"definitely not a MIDI file");
    let (status, error) = invoke(&server, "import_midi", json!({ "path": uploaded }));
    assert_eq!(status, 422);
    assert_eq!(error["code"], "INVALID_MIDI");
}

#[test]
fn sessions_save_list_reopen_and_recover_with_workspace_paths() {
    let server = start_server();
    let contents = json!({
        "kind": "chiptune-voice-separator/session",
        "savedAt": 1.0,
        "summary": { "fileName": "song.mid", "noteCount": 2, "voiceCount": 1,
                     "snapshotCount": 0, "hasComparison": false }
    })
    .to_string();

    let (status, saved) = invoke(
        &server,
        "save_session",
        json!({ "path": "sessions/abc/song.cvsproj", "contents": contents }),
    );
    assert_eq!(status, 200, "{saved}");
    assert_eq!(saved["path"], "sessions/abc/song.cvsproj");

    let (_, recent) = invoke(
        &server,
        "record_recent_session",
        json!({ "path": "sessions/abc/song.cvsproj" }),
    );
    assert_eq!(recent[0]["path"], "sessions/abc/song.cvsproj");
    assert_eq!(recent[0]["summary"]["noteCount"], 2);

    let (_, loaded) = invoke(
        &server,
        "load_session",
        json!({ "path": "sessions/abc/song.cvsproj" }),
    );
    assert_eq!(loaded, Value::String(contents.clone()));

    let (status, _) = invoke(
        &server,
        "write_session_recovery",
        json!({
            "slotId": "s-test",
            "sessionPath": "sessions/abc/song.cvsproj",
            "contents": contents,
        }),
    );
    assert_eq!(status, 200);
    let (_, listed) = invoke(&server, "list_session_recoveries", json!({}));
    assert_eq!(listed[0]["slotId"], "s-test");
    assert_eq!(listed[0]["sessionPathExists"], true);
    assert_eq!(listed[0]["summary"]["noteCount"], 2);
    let (_, recovered) = invoke(
        &server,
        "read_session_recovery",
        json!({ "slotId": "s-test" }),
    );
    // The workspace path is handed back as given, so Save can reuse it.
    assert_eq!(recovered["sessionPath"], "sessions/abc/song.cvsproj");
    assert_eq!(recovered["contents"], Value::String(contents));

    let (status, _) = invoke(
        &server,
        "write_session_recovery",
        json!({ "slotId": "../escape", "sessionPath": null, "contents": "{}" }),
    );
    assert_eq!(status, 422);
}

#[test]
fn paths_outside_the_workspace_are_refused() {
    let server = start_server();
    for path in [
        "../escape.mid",
        "/etc/escape.mid",
        "state/recent-sessions.json",
    ] {
        let (status, error) = invoke(&server, "import_midi", json!({ "path": path }));
        assert_eq!(status, 422, "{path}");
        assert_eq!(error["code"], "INVALID_REQUEST", "{path}");
    }
    assert_eq!(
        local(&server, "GET", "/api/files/../Cargo.toml", b"").status,
        422
    );
}

#[test]
fn non_local_hosts_and_cross_origin_requests_are_refused() {
    let server = start_server();
    let foreign_host = request(&server, "GET", "/api/health", "example.invalid", "", b"");
    assert_eq!(foreign_host.status, 403);

    let host = format!("localhost:{}", server.port);
    let cross_origin = request(
        &server,
        "POST",
        "/api/invoke/backend_status",
        &host,
        "Origin: http://example.invalid\r\n",
        b"{}",
    );
    assert_eq!(cross_origin.status, 403);

    let same_origin = request(
        &server,
        "POST",
        "/api/invoke/backend_status",
        &host,
        &format!("Origin: http://{host}\r\n"),
        b"{}",
    );
    assert_eq!(same_origin.status, 200);
}

#[test]
fn unknown_commands_are_404() {
    let server = start_server();
    let (status, _) = invoke(&server, "no_such_command", json!({}));
    assert_eq!(status, 404);
}

fn snapshot_of(project: &Value) -> Value {
    let notes = project["notes"].as_array().unwrap();
    let column =
        |name: &str| -> Vec<Value> { notes.iter().map(|note| note[name].clone()).collect() };
    json!({
        "ppq": project["ppq"],
        "startTicks": column("startTick"),
        "endTicks": column("endTick"),
        "pitches": column("pitch"),
        "velocities": column("velocity"),
        "channels": column("channel"),
        "tracks": column("sourceTrackIndex"),
        "timeSignatures": project["timeSignatures"],
    })
}

#[test]
fn musical_analysis_runs_read_only_through_http_with_compact_results() {
    let server = start_server();
    let uploaded = upload(
        &server,
        "dense.mid",
        &fixture("boss-battle-6-separate-tracks.mid"),
    );
    let (_, imported) = invoke(&server, "import_midi", json!({ "path": uploaded }));
    let project = imported["project"].clone();
    let snapshot = snapshot_of(&project);
    let notes = project["notes"].as_array().unwrap().len();
    let workspace_files_before = list_files(&server.root);

    let request = json!({
        "requestId": "http-1",
        "snapshotKey": "dense-a",
        "snapshot": snapshot,
        "layers": { "harmony": true, "figures": true },
    });
    let (status, report) = invoke(&server, "analyze_music", json!({ "request": request }));
    assert_eq!(status, 200, "{report}");
    assert_eq!(report["requestId"], "http-1");
    assert_eq!(report["snapshotKey"], "dense-a");
    assert_eq!(report["noteCount"], notes);
    assert_eq!(report["supportScale"], "ordinal-diagnostic-v1");
    assert_eq!(report["harmony"]["status"], "complete");
    assert_eq!(report["figures"]["status"], "complete");
    let segments = report["harmony"]["value"]["segments"].as_array().unwrap();
    assert!(!segments.is_empty());
    let bytes = serde_json::to_vec(&report).unwrap().len();
    assert!(bytes <= 4 * 1024 * 1024, "{bytes} bytes");
    // No voice, label or assignment state is part of the transport.
    let text = report.to_string();
    for forbidden in ["voiceId", "assignment", "confidence"] {
        assert!(
            !text.contains(forbidden),
            "{forbidden} leaked into the report"
        );
    }

    // The same snapshot answers identically (apart from timing).
    let (_, again) = invoke(&server, "analyze_music", json!({ "request": request }));
    let mut a = report.clone();
    let mut b = again;
    a["stats"] = Value::Null;
    b["stats"] = Value::Null;
    assert_eq!(a, b);

    // Witness lookup for the first chord span.
    let first = &segments[0];
    let (status, detail) = invoke(
        &server,
        "inspect_music_structure",
        json!({ "request": {
            "requestId": "http-2",
            "snapshotKey": "dense-a",
            "snapshot": snapshot,
            "queries": [{
                "start": first["start"],
                "end": first["end"],
                "masks": [first["selected"]["support"]],
            }],
        }}),
    );
    assert_eq!(status, 200, "{detail}");
    assert_eq!(detail["snapshotKey"], "dense-a");
    assert!(detail["results"][0][0]["total"].as_u64().is_some());

    // E2 uses the same read-only controller with stable note identities.
    let events: Vec<_> = (0..6)
        .map(|i| {
            let start = (i % 3) * 120 + if i >= 3 { 1000 } else { 0 };
            let pitch = [60, 67, 62][i % 3] + if i >= 3 { 5 } else { 0 };
            json!({
                "id": format!("note-{i}"), "start": start, "end": start + 80,
                "pitch": pitch,
                "velocity": 90, "channel": i % 2, "track": i % 3,
            })
        })
        .collect();
    let mut request = json!({
        "requestId": "http-pattern", "ppq": 480, "events": events,
        "timeSignatures": [], "seedIds": ["note-0", "note-1", "note-2"],
        "variation": "transposed",
    });
    let (status, found) = invoke(&server, "search_patterns", json!({ "request": request }));
    assert_eq!(status, 200, "{found}");
    assert_eq!(found["algorithm"], "seeded-point-set-v1");
    assert_eq!(found["matches"].as_array().unwrap().len(), 1);
    assert_eq!(found["matches"][0]["transposition"], 5);
    assert_eq!(found["matches"][0]["pairs"][0]["sourceId"], "note-0");
    assert_eq!(found["matches"][0]["pairs"][0]["targetId"], "note-3");
    request["seedIds"] = json!(["note-0", "note-1", "absent"]);
    let (status, invalid) = invoke(&server, "search_patterns", json!({ "request": request }));
    assert_eq!(status, 422);
    assert_eq!(invalid["code"], "INVALID_ANALYSIS_REQUEST");

    // H1 chord reading: a compact request, a declared tonality as evidence.
    let mut request = json!({
        "requestId": "http-harmony", "ppq": 480,
        "notes": [[0, 960, 48, 0], [0, 960, 64, 1], [0, 960, 67, 1],
                  [960, 1920, 43, 0], [960, 1920, 59, 1], [960, 1920, 65, 1]],
        "declared": [{ "start": 0, "mask": 0xAB5, "tonic": 0 }],
    });
    let (status, read) = invoke(&server, "read_harmony", json!({ "request": request }));
    assert_eq!(status, 200, "{read}");
    let labels: Vec<_> = read["spans"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| (&s["start"], &s["verdict"], &s["readings"][0]["chord"]))
        .collect();
    assert_eq!(labels.len(), 2, "{read}");
    assert_eq!(*labels[0].2, json!({ "root": 0, "quality": "Major" }));
    assert_eq!(*labels[1].2, json!({ "root": 7, "quality": "Dominant7" }));
    assert_eq!((labels[1].0, labels[1].1), (&json!(960), &json!("chord")));
    request["declared"] = json!([{ "start": 0, "mask": 0x1000, "tonic": null }]);
    let (status, invalid) = invoke(&server, "read_harmony", json!({ "request": request }));
    assert_eq!(status, 422);
    assert_eq!(invalid["code"], "INVALID_ANALYSIS_REQUEST");

    // Experimental comparison of repeats: the third bar has 70 where the others have 69.
    let bar = |at: u64, odd: u8| {
        [64, 65, 67, odd, 67, 65, 64, 60]
            .iter()
            .enumerate()
            .map(|(i, pitch)| json!([at + i as u64 * 240, pitch]))
            .collect::<Vec<_>>()
    };
    let notes: Vec<_> = [69, 69, 70, 69]
        .iter()
        .enumerate()
        .flat_map(|(i, &odd)| bar(i as u64 * 1920, odd))
        .collect();
    let mut request = json!({
        "requestId": "http-repeats", "ppq": 480, "notes": notes, "cells": 12,
    });
    let (status, compared) = invoke(&server, "compare_repeats", json!({ "request": request }));
    assert_eq!(status, 200, "{compared}");
    assert_eq!(
        compared["differences"],
        json!([{ "note": 19, "semitones": -1, "differ": 3, "agree": 0, "places": [720, 2640, 6480] }])
    );
    request["cells"] = json!(0);
    let (status, invalid) = invoke(&server, "compare_repeats", json!({ "request": request }));
    assert_eq!(status, 422);
    assert_eq!(invalid["code"], "INVALID_ANALYSIS_REQUEST");

    // Analysis neither wrote files nor changed what a re-import returns.
    assert_eq!(list_files(&server.root), workspace_files_before);
    let (_, reimported) = invoke(&server, "import_midi", json!({ "path": uploaded }));
    assert_eq!(reimported["project"]["notes"], project["notes"]);
}

fn list_files(root: &std::path::Path) -> Vec<String> {
    fn walk(directory: &std::path::Path, out: &mut Vec<String>) {
        if let Ok(entries) = std::fs::read_dir(directory) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    walk(&path, out);
                } else {
                    out.push(path.display().to_string());
                }
            }
        }
    }
    let mut files = vec![];
    walk(root, &mut files);
    files.sort();
    files
}

#[test]
fn musical_analysis_failures_are_structured_and_do_not_wedge_the_engine() {
    let server = start_server();
    let empty = json!({
        "ppq": 480, "startTicks": [], "endTicks": [], "pitches": [],
        "velocities": [], "channels": [], "tracks": [],
    });

    let malformed = json!({
        "requestId": "bad", "snapshotKey": "k",
        "snapshot": { "ppq": 480, "startTicks": [0], "endTicks": [10], "pitches": [60],
                      "velocities": [], "channels": [0], "tracks": [0] },
        "layers": { "harmony": true, "figures": true },
    });
    let (status, error) = invoke(&server, "analyze_music", json!({ "request": malformed }));
    assert_eq!(status, 422);
    assert_eq!(error["code"], "INVALID_ANALYSIS_REQUEST");

    let (status, error) = invoke(&server, "analyze_music", json!({ "request": 7 }));
    assert_eq!(status, 422, "{error}");
    assert_eq!(error["code"], "INVALID_REQUEST");

    // A run that cannot finish in its allowance is reported, never half-returned.
    let count = 9_000usize;
    let big = json!({
        "ppq": 480,
        "startTicks": (0..count).map(|i| (i / 12) * 1920 + (i % 12) * 160).collect::<Vec<_>>(),
        "endTicks": (0..count).map(|i| (i / 12) * 1920 + (i % 12) * 160 + 480).collect::<Vec<_>>(),
        "pitches": (0..count).map(|i| 40 + (i % 12) * 5 % 40).collect::<Vec<_>>(),
        "velocities": vec![90; count],
        "channels": (0..count).map(|i| i % 3).collect::<Vec<_>>(),
        "tracks": vec![0; count],
    });
    let (status, error) = invoke(
        &server,
        "analyze_music",
        json!({ "request": {
            "requestId": "slow", "snapshotKey": "k", "snapshot": big,
            "layers": { "harmony": true, "figures": true }, "deadlineMs": 50,
        }}),
    );
    assert_eq!(status, 422, "{error}");
    assert_eq!(error["code"], "ANALYSIS_TIMEOUT");

    // Cancelling something that is not running is harmless.
    let (status, cancelled) = invoke(
        &server,
        "cancel_music_analysis",
        json!({ "requestId": "nothing-here" }),
    );
    assert_eq!(status, 200);
    assert_eq!(cancelled, json!(false));

    // The engine recovers once the abandoned run finishes.
    let started = std::time::Instant::now();
    loop {
        let (status, body) = invoke(
            &server,
            "analyze_music",
            json!({ "request": {
                "requestId": "after", "snapshotKey": "k", "snapshot": empty,
                "layers": { "harmony": true, "figures": true },
            }}),
        );
        if status == 200 {
            assert_eq!(body["noteCount"], 0);
            break;
        }
        assert_eq!(body["code"], "ANALYSIS_BUSY", "{body}");
        assert!(started.elapsed() < std::time::Duration::from_secs(120));
        thread::sleep(std::time::Duration::from_millis(50));
    }
}

#[test]
fn analysis_reports_are_written_inside_the_workspace_and_downloadable() {
    let server = start_server();
    let contents = json!({
        "kind": "chiptune-voice-separator.analysis-report",
        "schemaVersion": 1,
        "observations": [],
    })
    .to_string();
    let (status, saved) = invoke(
        &server,
        "save_analysis_report",
        json!({ "path": "exports/test-report/lab-report.json", "contents": contents }),
    );
    assert_eq!(status, 200, "{saved}");
    assert_eq!(saved["path"], "exports/test-report/lab-report.json");
    assert_eq!(saved["byteLength"], contents.len());
    let download = local(
        &server,
        "GET",
        "/api/files/exports/test-report/lab-report.json",
        b"",
    );
    assert_eq!(download.status, 200);
    assert_eq!(String::from_utf8(download.body).unwrap(), contents);

    for (path, body) in [
        ("../escape.json", contents.as_str()),
        ("exports/x/report.txt", contents.as_str()),
        ("exports/x/report.json", "{\"kind\":\"other\"}"),
    ] {
        let (status, error) = invoke(
            &server,
            "save_analysis_report",
            json!({ "path": path, "contents": body }),
        );
        assert_eq!(status, 422, "{path}: {error}");
    }
}

#[test]
fn a_recording_is_uploaded_found_and_read_back_unaltered() {
    let server = start_server();
    let bytes: Vec<u8> = (0..70_000u32).map(|value| (value % 251) as u8).collect();
    let path = upload(&server, "my song.flac", &bytes);
    assert_eq!(upload(&server, "my song.flac", &bytes), path);

    let (status, found) = invoke(
        &server,
        "locate_reference_audio",
        json!({ "request": {
            "path": path,
            "relativePath": "../../outside.wav",
            "byteLength": bytes.len(),
            "sessionPath": "sessions/x/song.cvsproj",
        } }),
    );
    assert_eq!(status, 200, "{found}");
    assert_eq!(found, json!({ "path": path, "byteLength": bytes.len() }));

    let read = local(
        &server,
        "POST",
        "/api/invoke/read_reference_audio",
        json!({ "path": path }).to_string().as_bytes(),
    );
    assert_eq!(read.status, 200);
    assert!(read.headers.contains("application/octet-stream"));
    assert_eq!(read.body, bytes);
}

#[test]
fn recordings_outside_the_workspace_are_neither_found_nor_read() {
    let server = start_server();
    std::fs::write(server.root.join("secret.wav"), b"secret").unwrap();
    let absolute = server.root.join("secret.wav").display().to_string();
    for path in [absolute.as_str(), "../secret.wav", "uploads/../secret.wav"] {
        let (status, found) = invoke(
            &server,
            "locate_reference_audio",
            json!({ "request": { "path": path } }),
        );
        assert_eq!((status, found), (200, Value::Null), "{path}");
        let (status, error) = invoke(&server, "read_reference_audio", json!({ "path": path }));
        assert_eq!(status, 422, "{path}");
        assert_eq!(error["code"], "INVALID_REQUEST");
    }
    let midi = upload(&server, "song.mid", b"notes");
    let (status, error) = invoke(&server, "read_reference_audio", json!({ "path": midi }));
    assert_eq!(status, 422);
    assert_eq!(error["code"], "UNSUPPORTED_FILE_EXTENSION");
}
