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
    assert_eq!(
        reimported["provenance"]["kind"],
        "appExportedVoiceTracks"
    );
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
        json!({ "sessionPath": "sessions/abc/song.cvsproj", "contents": contents }),
    );
    assert_eq!(status, 200);
    let (_, recovered) = invoke(&server, "read_session_recovery", json!({}));
    assert_eq!(recovered["sessionPath"], "sessions/abc/song.cvsproj");
    assert_eq!(recovered["contents"], Value::String(contents));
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
