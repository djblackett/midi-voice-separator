//! The sandboxed folder that stands in for the user's filesystem in browser
//! mode.
//!
//! A browser cannot hand the server a real path, and the server must never
//! accept one from a web page. Instead every file the frontend works with lives
//! in this folder and is named by a *workspace path*: a relative, `/`-separated
//! path whose first segment is one of [`AREAS`]. Uploaded MIDI and session files
//! land in `uploads/`, exports in `exports/`, saved sessions in `sessions/`, and
//! recovery/recent-session state in `state/`.
//!
//! The engine's operations are path-based (that is what the native app needs),
//! so the server resolves workspace paths to absolute paths before calling them
//! and maps absolute paths in results back to workspace paths. The frontend
//! therefore never sees where the workspace lives on disk.

use std::{
    fs,
    path::{Component, Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};

use chiptune_voice_engine::{
    error::AppError, operations::reference_audio::has_reference_audio_extension,
};
use serde_json::Value;

/// Top-level folders a workspace path may name.
pub const AREAS: [&str; 3] = ["uploads", "exports", "sessions"];
const STATE_AREA: &str = "state";
const MAX_FILE_NAME_CHARS: usize = 120;

#[derive(Debug, Clone)]
pub struct Workspace {
    root: PathBuf,
    root_prefix: String,
}

impl Workspace {
    /// Creates the folder structure under `root` (which may be relative to the
    /// current directory) and fixes its absolute location for this process.
    pub fn open(root: &Path) -> std::io::Result<Self> {
        let root = if root.is_absolute() {
            root.to_path_buf()
        } else {
            std::env::current_dir()?.join(root)
        };
        for area in AREAS.iter().chain([&STATE_AREA]) {
            fs::create_dir_all(root.join(area))?;
        }
        let mut root_prefix = root.display().to_string();
        if !root_prefix.ends_with(std::path::MAIN_SEPARATOR) {
            root_prefix.push(std::path::MAIN_SEPARATOR);
        }
        Ok(Self { root, root_prefix })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn state_dir(&self) -> PathBuf {
        self.root.join(STATE_AREA)
    }

    /// Resolves a workspace path to an absolute path inside the workspace.
    ///
    /// An empty path is passed through unchanged so the engine can report its
    /// own "choose a file first" error, exactly as it does in the native app.
    pub fn resolve(&self, workspace_path: &str) -> Result<String, AppError> {
        let trimmed = workspace_path.trim();
        if trimmed.is_empty() {
            return Ok(String::new());
        }
        let relative = Path::new(trimmed);
        let mut components = relative.components();
        let first_is_area = matches!(
            components.next(),
            Some(Component::Normal(first)) if AREAS.iter().any(|area| first == *area)
        );
        let rest_is_plain = components.all(|component| matches!(component, Component::Normal(_)));
        if trimmed.contains('\\') || !first_is_area || !rest_is_plain {
            return Err(AppError::invalid_request(
                "Browser mode can only use files inside its workspace (uploads, exports or sessions).",
            ));
        }
        Ok(self.root.join(relative).display().to_string())
    }

    /// Resolves a path and creates its parent folder, for operations that write.
    pub fn resolve_for_write(&self, workspace_path: &str) -> Result<String, AppError> {
        let resolved = self.resolve(workspace_path)?;
        if let Some(parent) = Path::new(&resolved).parent() {
            if !resolved.is_empty() {
                fs::create_dir_all(parent).map_err(|error| AppError::from_write_io(&error))?;
            }
        }
        Ok(resolved)
    }

    /// Maps an absolute path inside the workspace back to its workspace path.
    pub fn to_workspace_path(&self, absolute: &str) -> Option<String> {
        absolute
            .strip_prefix(&self.root_prefix)
            .map(|relative| relative.replace('\\', "/"))
    }

    /// Rewrites every string in a command result that is an absolute workspace
    /// path into its workspace path, so results never disclose where the
    /// workspace lives on disk. Command results carry paths in a handful of
    /// fields (`path`, `sessionPath`, recent-session entries); rewriting by
    /// value rather than by field name keeps this correct as DTOs evolve.
    pub fn relativize(&self, value: &mut Value) {
        match value {
            Value::String(text) => {
                if let Some(relative) = self.to_workspace_path(text) {
                    *text = relative;
                }
            }
            Value::Array(items) => items.iter_mut().for_each(|item| self.relativize(item)),
            Value::Object(map) => map.values_mut().for_each(|item| self.relativize(item)),
            _ => {}
        }
    }

    /// Stores uploaded bytes under a fresh `uploads/<id>/` folder, keeping a
    /// sanitized form of the browser-supplied file name so the engine derives
    /// the same display name and extension the user chose.
    pub fn store_upload(&self, file_name: &str, bytes: &[u8]) -> std::io::Result<String> {
        let name = sanitize_file_name(file_name);
        if has_reference_audio_extension(Path::new(&name)) {
            return self.store_recording(&name, bytes);
        }
        self.store_at(format!("uploads/{}/{name}", unique_id()), bytes)
    }

    /// Recordings are large and tend to be chosen again, so one that is already here is
    /// not stored twice. The fingerprint only finds it; the bytes decide.
    fn store_recording(&self, name: &str, bytes: &[u8]) -> std::io::Result<String> {
        let fingerprint = bytes.iter().fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| {
            (hash ^ u64::from(*byte)).wrapping_mul(0x0000_0100_0000_01b3)
        });
        let workspace_path = format!("uploads/audio-{fingerprint:016x}/{name}");
        let absolute = self.root.join(&workspace_path);
        if !absolute.exists() {
            return self.store_at(workspace_path, bytes);
        }
        let is_same =
            fs::metadata(&absolute)?.len() == bytes.len() as u64 && fs::read(&absolute)? == bytes;
        if is_same {
            Ok(workspace_path)
        } else {
            self.store_at(format!("uploads/{}/{name}", unique_id()), bytes)
        }
    }

    fn store_at(&self, workspace_path: String, bytes: &[u8]) -> std::io::Result<String> {
        let absolute = self.root.join(&workspace_path);
        if let Some(parent) = absolute.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(&absolute, bytes)?;
        Ok(workspace_path)
    }
}

/// Keeps only the final path segment and a conservative character set, so a
/// hostile name can neither escape the upload folder nor produce a header-
/// breaking `Content-Disposition` later.
pub fn sanitize_file_name(file_name: &str) -> String {
    let base = file_name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or_default()
        .trim();
    let cleaned: String = base
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || " ._()-".contains(character) {
                character
            } else {
                '_'
            }
        })
        .collect();
    let cleaned = cleaned.trim_start_matches('.').trim().to_string();
    if cleaned.is_empty() {
        return "file".to_string();
    }
    if cleaned.chars().count() <= MAX_FILE_NAME_CHARS {
        return cleaned;
    }
    // Truncate the stem but keep the extension, which the engine validates.
    let (stem, extension) = match cleaned.rsplit_once('.') {
        Some((stem, extension)) if extension.len() <= 10 => (stem, format!(".{extension}")),
        _ => (cleaned.as_str(), String::new()),
    };
    let keep = MAX_FILE_NAME_CHARS.saturating_sub(extension.len());
    format!(
        "{}{}",
        stem.chars().take(keep).collect::<String>(),
        extension
    )
}

/// Unique enough for one local workspace: wall-clock nanoseconds plus a
/// process-wide counter, so two uploads in the same instant never collide.
pub fn unique_id() -> String {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_nanos())
        .unwrap_or(0);
    let count = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{nanos:x}{count:04x}")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn workspace() -> Workspace {
        let root = std::env::temp_dir().join(format!("cvs-workspace-test-{}", unique_id()));
        Workspace::open(&root).unwrap()
    }

    #[test]
    fn resolves_paths_inside_known_areas() {
        let workspace = workspace();
        let resolved = workspace.resolve("uploads/abc/song.mid").unwrap();
        assert!(Path::new(&resolved).starts_with(workspace.root()));
        assert_eq!(
            workspace.to_workspace_path(&resolved).as_deref(),
            Some("uploads/abc/song.mid")
        );
        fs::remove_dir_all(workspace.root()).ok();
    }

    #[test]
    fn rejects_paths_that_could_leave_the_workspace() {
        let workspace = workspace();
        for hostile in [
            "../secret.mid",
            "uploads/../../secret.mid",
            "/absolute/song.mid",
            "state/recent-sessions.json",
            "other/song.mid",
            "uploads\\..\\song.mid",
        ] {
            assert!(
                workspace.resolve(hostile).is_err(),
                "{hostile} should be rejected"
            );
        }
        fs::remove_dir_all(workspace.root()).ok();
    }

    #[test]
    fn empty_paths_pass_through_for_the_engine_to_reject() {
        let workspace = workspace();
        assert_eq!(workspace.resolve("  ").unwrap(), "");
        fs::remove_dir_all(workspace.root()).ok();
    }

    #[test]
    fn relativize_rewrites_nested_workspace_paths_only() {
        let workspace = workspace();
        let absolute = workspace.resolve("sessions/x/work.cvsproj").unwrap();
        let mut value = serde_json::json!({
            "path": absolute,
            "entries": [{ "path": absolute, "fileName": "work.cvsproj" }],
            "label": "unrelated text",
        });
        workspace.relativize(&mut value);
        assert_eq!(value["path"], "sessions/x/work.cvsproj");
        assert_eq!(value["entries"][0]["path"], "sessions/x/work.cvsproj");
        assert_eq!(value["label"], "unrelated text");
        fs::remove_dir_all(workspace.root()).ok();
    }

    #[test]
    fn a_recording_is_stored_once_and_everything_else_afresh() {
        let workspace = workspace();
        let first = workspace.store_upload("song.wav", b"sound").unwrap();
        assert_eq!(workspace.store_upload("song.wav", b"sound").unwrap(), first);
        assert_ne!(workspace.store_upload("song.wav", b"other").unwrap(), first);
        // A copy that was cut short is not taken for the real one.
        fs::write(workspace.resolve(&first).unwrap(), b"sou").unwrap();
        let again = workspace.store_upload("song.wav", b"sound").unwrap();
        assert_ne!(again, first);
        assert_eq!(
            fs::read(workspace.resolve(&again).unwrap()).unwrap(),
            b"sound"
        );
        let midi = workspace.store_upload("song.mid", b"notes").unwrap();
        assert_ne!(workspace.store_upload("song.mid", b"notes").unwrap(), midi);
        fs::remove_dir_all(workspace.root()).ok();
    }

    #[test]
    fn sanitizes_hostile_or_awkward_file_names() {
        assert_eq!(sanitize_file_name("../../evil.mid"), "evil.mid");
        assert_eq!(sanitize_file_name("C:\\tmp\\song.MID"), "song.MID");
        assert_eq!(sanitize_file_name("a\"b;c.mid"), "a_b_c.mid");
        assert_eq!(sanitize_file_name(".hidden.mid"), "hidden.mid");
        assert_eq!(sanitize_file_name(""), "file");
        let long = format!("{}.mid", "x".repeat(400));
        let sanitized = sanitize_file_name(&long);
        assert!(sanitized.ends_with(".mid"));
        assert_eq!(sanitized.chars().count(), MAX_FILE_NAME_CHARS);
    }
}
