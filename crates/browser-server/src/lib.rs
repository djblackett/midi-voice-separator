//! Browser-mode host for the voice engine.
//!
//! Serves the built frontend (optionally) and exposes every engine operation at
//! `POST /api/invoke/<command>`, taking the same camelCase argument object the
//! Tauri `invoke` call sends. The frontend's platform layer
//! (`src/platform/backend.ts`) chooses between Tauri IPC and this endpoint at
//! runtime, so both hosts run identical frontend and engine code.
//!
//! Endpoints:
//!
//! - `POST /api/invoke/<command>`: JSON arguments in, JSON result out. Engine
//!   errors are returned as `422` with the engine's `{ code, message }` body.
//!   `read_reference_audio` returns the file's bytes instead of JSON.
//! - `POST /api/uploads?name=<file name>`: raw bytes in, `{ "path": ... }` out,
//!   naming the stored copy by its workspace path (see [`workspace`]).
//! - `GET /api/files/<workspace path>`: downloads a workspace file.
//! - anything else: the static frontend, when a static directory is configured.
//!
//! The server binds only to loopback addresses and rejects requests whose
//! `Host` or `Origin` is not local, which guards against DNS-rebinding and
//! cross-site requests from other pages open in the same browser.

pub mod http;
pub mod workspace;

use std::{
    collections::HashMap,
    fs,
    net::{IpAddr, TcpListener, TcpStream, ToSocketAddrs},
    path::{Component, Path, PathBuf},
    sync::Arc,
    thread,
    time::Duration,
};

use chiptune_voice_engine::{error::AppError, operations};
use serde::de::DeserializeOwned;
use serde_json::{json, Value};

use crate::{
    http::{read_request, write_response, Request, RequestError, Response},
    workspace::{sanitize_file_name, Workspace},
};

#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub workspace: Workspace,
    /// The built frontend (`dist/`); `None` serves the API only, which is how
    /// the Vite dev server uses it through its `/api` proxy.
    pub static_dir: Option<PathBuf>,
}

/// Binds every address `localhost` resolves to (typically the IPv4 and IPv6
/// loopback addresses), so browsers and proxies reach the server whichever
/// family they try first.
pub fn bind_localhost(port: u16) -> std::io::Result<Vec<TcpListener>> {
    let mut listeners = Vec::new();
    let mut last_error = None;
    for address in ("localhost", port).to_socket_addrs()? {
        if !address.ip().is_loopback() {
            continue;
        }
        match TcpListener::bind(address) {
            Ok(listener) => listeners.push(listener),
            Err(error) => last_error = Some(error),
        }
    }
    if listeners.is_empty() {
        return Err(last_error.unwrap_or_else(|| {
            std::io::Error::new(
                std::io::ErrorKind::AddrNotAvailable,
                "localhost did not resolve to a loopback address",
            )
        }));
    }
    Ok(listeners)
}

/// Accepts connections forever, one thread per connection.
pub fn serve(listener: TcpListener, config: Arc<ServerConfig>) {
    for stream in listener.incoming().flatten() {
        let config = Arc::clone(&config);
        thread::spawn(move || handle_connection(stream, &config));
    }
}

fn handle_connection(stream: TcpStream, config: &ServerConfig) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(60)));
    let response = match read_request(&stream) {
        Ok(request) => {
            // A panic inside the engine must cost one request, not the server.
            std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| route(&request, config)))
                .unwrap_or_else(|_| {
                    error_response(
                        500,
                        "INTERNAL_ERROR",
                        "The browser-mode server hit an internal error.",
                    )
                })
        }
        Err(RequestError::Io(_)) => return,
        Err(RequestError::TooLarge) => {
            error_response(413, "INVALID_REQUEST", "The request is too large.")
        }
        Err(RequestError::LengthRequired) => error_response(
            411,
            "INVALID_REQUEST",
            "Chunked request bodies are not supported.",
        ),
        Err(RequestError::Malformed(reason)) => error_response(400, "INVALID_REQUEST", reason),
    };
    let _ = write_response(&stream, &response);
}

fn error_response(status: u16, code: &str, message: &str) -> Response {
    Response::json(status, &json!({ "code": code, "message": message }))
}

fn app_error_response(error: &AppError) -> Response {
    Response::json(
        422,
        &serde_json::to_value(error).unwrap_or_else(|_| json!({ "code": "UNKNOWN_ERROR" })),
    )
}

/// True for `localhost`, loopback IP literals and their `:port` forms.
fn is_local_host(host: &str) -> bool {
    let host = host.trim();
    let without_port = if let Some(bracketed) = host.strip_prefix('[') {
        bracketed.split(']').next().unwrap_or_default()
    } else {
        host.rsplit_once(':').map_or(host, |(name, _)| name)
    };
    without_port.eq_ignore_ascii_case("localhost")
        || without_port
            .parse::<IpAddr>()
            .map(|ip| ip.is_loopback())
            .unwrap_or(false)
}

fn is_local_origin(origin: &str) -> bool {
    origin
        .strip_prefix("http://")
        .map(|rest| is_local_host(rest.split('/').next().unwrap_or_default()))
        .unwrap_or(false)
}

pub fn route(request: &Request, config: &ServerConfig) -> Response {
    if !request.header("host").map(is_local_host).unwrap_or(false) {
        return error_response(403, "FORBIDDEN", "Only local requests are accepted.");
    }
    if let Some(origin) = request.header("origin") {
        if !is_local_origin(origin) {
            return error_response(403, "FORBIDDEN", "Cross-origin requests are not accepted.");
        }
    }

    let path = request.path.as_str();
    match (request.method.as_str(), path) {
        ("GET", "/api/health") => Response::json(
            200,
            &serde_json::to_value(operations::backend_status()).unwrap_or(Value::Null),
        ),
        ("POST", _) if path.starts_with("/api/invoke/") => {
            invoke(&path["/api/invoke/".len()..], &request.body, config)
        }
        ("POST", "/api/uploads") => upload(request, config),
        ("GET", _) if path.starts_with("/api/files/") => {
            download(&path["/api/files/".len()..], config)
        }
        (_, _) if path.starts_with("/api/") => {
            error_response(404, "NOT_FOUND", "Unknown API endpoint.")
        }
        ("GET", _) => serve_static(path, config),
        _ => error_response(405, "INVALID_REQUEST", "Method not allowed."),
    }
}

fn upload(request: &Request, config: &ServerConfig) -> Response {
    let name = request.query.get("name").map(String::as_str).unwrap_or("");
    match config.workspace.store_upload(name, &request.body) {
        Ok(path) => Response::json(200, &json!({ "path": path })),
        Err(error) => app_error_response(&AppError::from_write_io(&error)),
    }
}

fn download(workspace_path: &str, config: &ServerConfig) -> Response {
    let absolute = match config.workspace.resolve(workspace_path) {
        Ok(absolute) if !absolute.is_empty() => absolute,
        Ok(_) => return error_response(404, "FILE_NOT_FOUND", "No file was requested."),
        Err(error) => return app_error_response(&error),
    };
    match fs::read(&absolute) {
        Ok(bytes) => {
            let file_name = sanitize_file_name(workspace_path.rsplit('/').next().unwrap_or(""));
            Response::new(200, "application/octet-stream", bytes).with_header(
                "Content-Disposition",
                format!("attachment; filename=\"{file_name}\""),
            )
        }
        Err(_) => error_response(404, "FILE_NOT_FOUND", "The requested file does not exist."),
    }
}

/// Reads one named argument, mirroring how Tauri maps a camelCase argument key
/// to a command parameter.
fn arg<T: DeserializeOwned>(args: &Value, name: &str) -> Result<T, AppError> {
    serde_json::from_value(args.get(name).cloned().unwrap_or(Value::Null))
        .map_err(|error| AppError::invalid_request(format!("Invalid argument `{name}`: {error}")))
}

fn invoke(command: &str, body: &[u8], config: &ServerConfig) -> Response {
    let args: Value = if body.is_empty() {
        json!({})
    } else {
        match serde_json::from_slice(body) {
            Ok(value) => value,
            Err(_) => {
                return error_response(
                    400,
                    "INVALID_REQUEST",
                    "The request body is not valid JSON.",
                )
            }
        }
    };

    if command == "read_reference_audio" {
        let bytes = arg::<String>(&args, "path")
            .and_then(|path| config.workspace.resolve(&path))
            .and_then(|path| operations::reference_audio::read_reference_audio(&path));
        return match bytes {
            Ok(bytes) => Response::new(200, "application/octet-stream", bytes),
            Err(error) => app_error_response(&error),
        };
    }

    let result = dispatch(command, &args, &config.workspace);
    match result {
        Ok(Some(mut value)) => {
            config.workspace.relativize(&mut value);
            Response::json(200, &value)
        }
        Ok(None) => error_response(404, "NOT_FOUND", "Unknown command."),
        Err(error) => app_error_response(&error),
    }
}

fn to_json<T: serde::Serialize>(value: Result<T, AppError>) -> Result<Option<Value>, AppError> {
    value.and_then(|value| {
        serde_json::to_value(value)
            .map(Some)
            .map_err(|_| AppError::invalid_request("The result could not be serialized."))
    })
}

/// Maps each Tauri command name onto the same engine operation the native
/// shell calls (`src-tauri/src/commands.rs`). Path arguments are workspace
/// paths and are resolved before the engine sees them.
fn dispatch(command: &str, args: &Value, workspace: &Workspace) -> Result<Option<Value>, AppError> {
    use operations::{analysis, midi, recovery, session};

    match command {
        "backend_status" => to_json(Ok(operations::backend_status())),
        "import_midi" => {
            let path = workspace.resolve(&arg::<String>(args, "path")?)?;
            to_json(midi::import_midi(path))
        }
        "compare_external_midi" => {
            let mut request: chiptune_voice_engine::midi::model::CrossImportComparisonRequestDto =
                arg(args, "request")?;
            request.reference_path = workspace.resolve(&request.reference_path)?;
            to_json(midi::compare_external_midi(request))
        }
        "export_midi" => {
            let path = workspace.resolve_for_write(&arg::<String>(args, "path")?)?;
            to_json(midi::export_midi(path, arg(args, "project")?))
        }
        "reassign_voices" => to_json(midi::reassign_voices(
            arg(args, "project")?,
            arg::<HashMap<String, String>>(args, "locked")?,
            arg(args, "maxVoiceCount")?,
            arg(args, "strategy")?,
            arg(args, "mode")?,
        )),
        "evaluate_assignment" => to_json(midi::evaluate_assignment(arg(args, "request")?)),
        "read_harmony" => to_json(operations::harmony::read_harmony(arg(args, "request")?)),
        "compare_repeats" => to_json(operations::repeats::compare_repeats(arg(args, "request")?)),
        "search_patterns" => to_json(operations::patterns::search_patterns(arg(args, "request")?)),
        "analyze_music" => to_json(analysis::analyze_music(arg(args, "request")?)),
        "inspect_music_structure" => {
            to_json(analysis::inspect_music_structure(arg(args, "request")?))
        }
        "cancel_music_analysis" => to_json(Ok(analysis::cancel_music_analysis(&arg::<String>(
            args,
            "requestId",
        )?))),
        "save_analysis_report" => {
            let path = workspace.resolve_for_write(&arg::<String>(args, "path")?)?;
            to_json(analysis::save_analysis_report(
                &path,
                &arg::<String>(args, "contents")?,
            ))
        }
        "save_session" => {
            let path = workspace.resolve_for_write(&arg::<String>(args, "path")?)?;
            to_json(session::save_session(
                &path,
                &arg::<String>(args, "contents")?,
            ))
        }
        "load_session" => {
            let path = workspace.resolve(&arg::<String>(args, "path")?)?;
            to_json(session::load_session(&path))
        }
        "locate_reference_audio" => {
            // Only the full workspace path can lead anywhere: a session reaches this host
            // as an upload of its own, without the folder it was in. Paths from outside
            // (a session saved by the native app) are simply not found.
            let mut request: operations::reference_audio::LocateReferenceAudioRequest =
                arg(args, "request")?;
            request.relative_path = None;
            request.session_path = None;
            to_json(Ok(match workspace.resolve(&request.path) {
                Ok(path) => {
                    request.path = path;
                    operations::reference_audio::locate_reference_audio(&request)
                }
                Err(_) => None,
            }))
        }
        "write_session_recovery" => {
            // Stored as the workspace path the frontend gave, after checking it
            // is one, so a restore hands back a path this host can open again.
            let session_path = arg::<Option<String>>(args, "sessionPath")?;
            if let Some(path) = &session_path {
                workspace.resolve(path)?;
            }
            to_json(recovery::write_session_recovery(
                &workspace.state_dir(),
                &arg::<String>(args, "slotId")?,
                session_path,
                arg(args, "contents")?,
            ))
        }
        "list_session_recoveries" => to_json(recovery::list_session_recoveries(
            &workspace.state_dir(),
            |path| {
                workspace
                    .resolve(path)
                    .map(|resolved| Path::new(&resolved).exists())
                    .unwrap_or(false)
            },
        )),
        "read_session_recovery" => to_json(recovery::read_session_recovery(
            &workspace.state_dir(),
            &arg::<String>(args, "slotId")?,
        )),
        "discard_session_recovery" => to_json(recovery::discard_session_recovery(
            &workspace.state_dir(),
            &arg::<String>(args, "slotId")?,
        )),
        "delete_session_recovery" => to_json(recovery::delete_session_recovery(
            &workspace.state_dir(),
            &arg::<String>(args, "slotId")?,
        )),
        "list_recent_sessions" => to_json(session::list_recent_sessions(&workspace.state_dir())),
        "record_recent_session" => {
            let path = workspace.resolve(&arg::<String>(args, "path")?)?;
            to_json(session::record_recent_session(&workspace.state_dir(), path))
        }
        "forget_recent_session" => {
            let path = workspace.resolve(&arg::<String>(args, "path")?)?;
            to_json(session::forget_recent_session(&workspace.state_dir(), path))
        }
        _ => Ok(None),
    }
}

fn content_type_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("html") => "text/html; charset=utf-8",
        Some("js" | "mjs") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json") => "application/json; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("ico") => "image/x-icon",
        Some("mp3") => "audio/mpeg",
        Some("wasm") => "application/wasm",
        Some("md" | "txt") => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn serve_static(url_path: &str, config: &ServerConfig) -> Response {
    let Some(static_dir) = &config.static_dir else {
        return error_response(
            404,
            "NOT_FOUND",
            "This server was started without a frontend; run `npm run browser`.",
        );
    };
    let relative = Path::new(url_path.trim_start_matches('/'));
    if !relative
        .components()
        .all(|component| matches!(component, Component::Normal(_)))
    {
        return error_response(404, "NOT_FOUND", "Not found.");
    }
    let candidate = static_dir.join(relative);
    let file = if candidate.is_file() {
        candidate
    } else if relative.extension().is_none() {
        // Single-page app: unknown extension-less routes load the shell.
        static_dir.join("index.html")
    } else {
        return error_response(404, "NOT_FOUND", "Not found.");
    };
    match fs::read(&file) {
        Ok(bytes) => Response::new(200, content_type_for(&file), bytes),
        Err(_) => error_response(404, "NOT_FOUND", "Not found."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_hosts_are_recognized() {
        for host in [
            "localhost",
            "localhost:1430",
            "LOCALHOST:80",
            "[::1]:1430",
            "[::1]",
        ] {
            assert!(is_local_host(host), "{host}");
        }
        for host in [
            "example.invalid",
            "example.invalid:1430",
            "localhost.example.invalid",
        ] {
            assert!(!is_local_host(host), "{host}");
        }
    }

    #[test]
    fn only_local_http_origins_are_accepted() {
        assert!(is_local_origin("http://localhost:1420"));
        assert!(!is_local_origin("http://example.invalid"));
        assert!(!is_local_origin("null"));
    }
}
