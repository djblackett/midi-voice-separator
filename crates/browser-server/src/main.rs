//! `voice-separator-server`: runs the voice engine for the browser frontend.
//!
//! ```text
//! voice-separator-server [--port 1430] [--data-dir browser-data] [--static-dir dist]
//! ```

use std::{path::PathBuf, process::ExitCode, sync::Arc, thread};

use chiptune_browser_server::{bind_localhost, serve, workspace::Workspace, ServerConfig};

const USAGE: &str =
    "usage: voice-separator-server [--port <port>] [--data-dir <dir>] [--static-dir <dir>]

  --port        TCP port on localhost (default 1430)
  --data-dir    workspace folder for uploads, exports, sessions and recovery
                state (default ./browser-data)
  --static-dir  built frontend to serve (for example ./dist); omit to serve
                only the /api endpoints, as the Vite dev proxy does";

fn main() -> ExitCode {
    let mut port: u16 = 1430;
    let mut data_dir = PathBuf::from("browser-data");
    let mut static_dir: Option<PathBuf> = None;

    let mut args = std::env::args().skip(1);
    while let Some(flag) = args.next() {
        let mut value = || args.next();
        match flag.as_str() {
            "--port" => match value().and_then(|raw| raw.parse().ok()) {
                Some(parsed) => port = parsed,
                None => return usage_error("--port needs a number"),
            },
            "--data-dir" => match value() {
                Some(raw) => data_dir = PathBuf::from(raw),
                None => return usage_error("--data-dir needs a path"),
            },
            "--static-dir" => match value() {
                Some(raw) => static_dir = Some(PathBuf::from(raw)),
                None => return usage_error("--static-dir needs a path"),
            },
            "-h" | "--help" => {
                println!("{USAGE}");
                return ExitCode::SUCCESS;
            }
            other => return usage_error(&format!("unknown argument {other}")),
        }
    }

    if let Some(directory) = &static_dir {
        if !directory.join("index.html").is_file() {
            eprintln!(
                "No built frontend at {}; run `npm run build` first.",
                directory.display()
            );
            return ExitCode::FAILURE;
        }
    }

    let workspace = match Workspace::open(&data_dir) {
        Ok(workspace) => workspace,
        Err(error) => {
            eprintln!("Cannot use data directory {}: {error}", data_dir.display());
            return ExitCode::FAILURE;
        }
    };
    let listeners = match bind_localhost(port) {
        Ok(listeners) => listeners,
        Err(error) => {
            eprintln!("Cannot listen on localhost:{port}: {error}");
            return ExitCode::FAILURE;
        }
    };

    let config = Arc::new(ServerConfig {
        workspace,
        static_dir,
    });
    let target = if config.static_dir.is_some() {
        "app"
    } else {
        "API"
    };
    println!("Chiptune Voice Separator browser {target} ready at http://localhost:{port}/");
    println!("Workspace folder: {}", config.workspace.root().display());

    let handles: Vec<_> = listeners
        .into_iter()
        .map(|listener| {
            let config = Arc::clone(&config);
            thread::spawn(move || serve(listener, config))
        })
        .collect();
    for handle in handles {
        let _ = handle.join();
    }
    ExitCode::SUCCESS
}

fn usage_error(message: &str) -> ExitCode {
    eprintln!("{message}\n\n{USAGE}");
    ExitCode::from(2)
}
