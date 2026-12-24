//! Finding and reading a reference recording.
//!
//! The recording stays the user's own file: it is read, never written, copied or moved.
//! Decoding happens in the webview, so nothing here looks at the contents beyond handing
//! them over. A session only remembers where the file was, which is why finding it again
//! after either of them moved is an operation of its own.

use std::{
    fs, io,
    path::{Component, Path, PathBuf},
};

use crate::error::{AppError, AppErrorCode};
use serde::{Deserialize, Serialize};

/// What the webview was found to decode in both hosts (see the W4 notes).
pub const REFERENCE_AUDIO_EXTENSIONS: [&str; 7] =
    ["wav", "mp3", "flac", "ogg", "oga", "opus", "m4a"];

/// Over an hour of uncompressed CD audio, and still something a webview can hold.
pub const MAX_REFERENCE_AUDIO_BYTES: u64 = 512 * 1024 * 1024;

/// Where a session says its recording is.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocateReferenceAudioRequest {
    /// The full path at the time of saving.
    pub path: String,
    /// The same file as seen from the session's folder, `/`-separated.
    #[serde(default)]
    pub relative_path: Option<String>,
    #[serde(default)]
    pub byte_length: Option<u64>,
    /// Where the session is now, if it is a file.
    #[serde(default)]
    pub session_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ReferenceAudioFile {
    pub path: String,
    pub byte_length: u64,
}

pub fn has_reference_audio_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| {
            REFERENCE_AUDIO_EXTENSIONS
                .iter()
                .any(|known| extension.eq_ignore_ascii_case(known))
        })
        .unwrap_or(false)
}

fn read_error(error: &io::Error) -> AppError {
    let (code, message) = match error.kind() {
        io::ErrorKind::NotFound => (
            AppErrorCode::FileNotFound,
            "The recording could not be found.",
        ),
        io::ErrorKind::PermissionDenied => (
            AppErrorCode::PermissionDenied,
            "The recording could not be read because permission was denied.",
        ),
        _ => (
            AppErrorCode::UnreadableFile,
            "The recording could not be read.",
        ),
    };
    AppError {
        code,
        message: message.to_string(),
    }
}

/// The contents of a recording, unaltered.
pub fn read_reference_audio(path: &str) -> Result<Vec<u8>, AppError> {
    let path = path.trim();
    if path.is_empty() {
        return Err(AppError {
            code: AppErrorCode::EmptyPath,
            message: "Choose a recording first.".to_string(),
        });
    }
    let path = Path::new(path);
    if !has_reference_audio_extension(path) {
        return Err(AppError {
            code: AppErrorCode::UnsupportedFileExtension,
            message: "Choose a WAV, MP3, FLAC, OGG, Opus or M4A file.".to_string(),
        });
    }
    let metadata = fs::metadata(path).map_err(|error| read_error(&error))?;
    if !metadata.is_file() {
        return Err(read_error(&io::Error::from(io::ErrorKind::InvalidInput)));
    }
    if metadata.len() > MAX_REFERENCE_AUDIO_BYTES {
        return Err(AppError {
            code: AppErrorCode::FileTooLarge,
            message: format!(
                "This recording is larger than {} MB. A compressed copy (FLAC or MP3) will do.",
                MAX_REFERENCE_AUDIO_BYTES / (1024 * 1024)
            ),
        });
    }
    fs::read(path).map_err(|error| read_error(&error))
}

/// Looks for a session's recording: where the session's folder says, at its full path,
/// then under its name beside the session. The first file of the remembered size wins;
/// failing that, the first file there is. `None` leaves it to the user to point it out.
pub fn locate_reference_audio(request: &LocateReferenceAudioRequest) -> Option<ReferenceAudioFile> {
    let absolute = Path::new(request.path.trim());
    let session = request
        .session_path
        .as_deref()
        .map(str::trim)
        .filter(|path| !path.is_empty())
        .map(Path::new);
    let session_folder = session.and_then(Path::parent);
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let (Some(folder), Some(relative)) = (session_folder, request.relative_path.as_deref()) {
        candidates.extend(join_relative(folder, relative));
    }
    if absolute.is_absolute() && may_be_opened_unasked(absolute, session) {
        candidates.push(absolute.to_path_buf());
    }
    // The path may come from another system, so both separators count.
    let name = request
        .path
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or_default()
        .trim();
    if let (Some(folder), false) = (session_folder, name.is_empty()) {
        candidates.push(folder.join(name));
    }

    let found: Vec<ReferenceAudioFile> = candidates
        .iter()
        .filter(|path| has_reference_audio_extension(path))
        .filter_map(|path| {
            let metadata = fs::metadata(path).ok().filter(fs::Metadata::is_file)?;
            Some(ReferenceAudioFile {
                path: path.display().to_string(),
                byte_length: metadata.len(),
            })
        })
        .collect();
    let expected = found
        .iter()
        .position(|file| Some(file.byte_length) == request.byte_length)
        .unwrap_or(0);
    found.into_iter().nth(expected)
}

/// `relative` seen from `folder`, or `None` if it is not a plain relative path. The `..`
/// steps are resolved, so the result can be shown and stored.
fn join_relative(folder: &Path, relative: &str) -> Option<PathBuf> {
    let relative = relative.trim();
    if relative.is_empty() || relative.contains(['\\', ':']) || relative.starts_with('/') {
        return None;
    }
    let mut joined = folder.to_path_buf();
    for part in relative.split('/') {
        match part {
            "" | "." => {}
            ".." => {
                if !joined.pop() {
                    return None;
                }
            }
            name => joined.push(name),
        }
    }
    Some(joined)
}

/// Opening a session looks for its recording without being asked to. On Windows the mere
/// attempt to open `\\server\share\…` signs in to that server, so a session received from
/// someone else could send one's credentials anywhere. Such a path is only followed when
/// the session was itself opened from the same server; otherwise the user is asked.
fn may_be_opened_unasked(path: &Path, session: Option<&Path>) -> bool {
    match network_root(path) {
        None => true,
        Some(root) => session.and_then(network_root) == Some(root),
    }
}

fn network_root(path: &Path) -> Option<String> {
    match path.components().next() {
        Some(Component::Prefix(prefix)) => match prefix.kind() {
            std::path::Prefix::Disk(_) | std::path::Prefix::VerbatimDisk(_) => None,
            std::path::Prefix::UNC(server, _) | std::path::Prefix::VerbatimUNC(server, _) => {
                Some(server.to_string_lossy().to_lowercase())
            }
            _ => Some(path.display().to_string()),
        },
        _ => {
            let text = path.to_string_lossy();
            (text.starts_with("//") || text.starts_with("\\\\")).then(|| text.to_lowercase())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    struct Folder(PathBuf);

    impl Folder {
        fn new() -> Self {
            static NEXT: AtomicU32 = AtomicU32::new(0);
            let path = std::env::temp_dir().join(format!(
                "cvs-reference-audio-{}-{}",
                std::process::id(),
                NEXT.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }
        fn write(&self, name: &str, bytes: &[u8]) -> String {
            let path = self.0.join(name);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, bytes).unwrap();
            path.display().to_string()
        }
        fn path(&self, name: &str) -> String {
            self.0.join(name).display().to_string()
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn reads_a_recording_byte_for_byte() {
        let folder = Folder::new();
        let path = folder.write("Song.WAV", &[1, 2, 3, 0, 255]);
        assert_eq!(read_reference_audio(&path).unwrap(), [1, 2, 3, 0, 255]);
    }

    #[test]
    fn refuses_what_is_not_a_recording() {
        let folder = Folder::new();
        let code = |path: &str| read_reference_audio(path).unwrap_err().code;
        assert_eq!(code("  "), AppErrorCode::EmptyPath);
        assert_eq!(
            code(&folder.write("notes.txt", b"private")),
            AppErrorCode::UnsupportedFileExtension
        );
        assert_eq!(code(&folder.path("gone.mp3")), AppErrorCode::FileNotFound);
        fs::create_dir_all(folder.0.join("folder.wav")).unwrap();
        assert_eq!(
            code(&folder.path("folder.wav")),
            AppErrorCode::UnreadableFile
        );
    }

    #[test]
    fn refuses_a_file_too_large_to_hold_without_reading_it() {
        let folder = Folder::new();
        let path = folder.write("huge.wav", b"");
        let file = fs::OpenOptions::new().write(true).open(&path).unwrap();
        file.set_len(MAX_REFERENCE_AUDIO_BYTES + 1).unwrap();
        drop(file);
        assert_eq!(
            read_reference_audio(&path).unwrap_err().code,
            AppErrorCode::FileTooLarge
        );
    }

    fn request(path: &str, relative: Option<&str>, session: &str) -> LocateReferenceAudioRequest {
        LocateReferenceAudioRequest {
            path: path.to_string(),
            relative_path: relative.map(str::to_string),
            byte_length: Some(4),
            session_path: Some(session.to_string()),
        }
    }

    #[test]
    fn finds_the_recording_after_session_and_recording_moved_together() {
        let folder = Folder::new();
        let audio = folder.write("moved/audio/song.wav", b"song");
        let found = locate_reference_audio(&request(
            &folder.path("before/audio/song.wav"),
            Some("../audio/song.wav"),
            &folder.path("moved/work/song.cvsproj"),
        ))
        .unwrap();
        assert_eq!(Path::new(&found.path), Path::new(&audio));
        assert_eq!(found.byte_length, 4);
    }

    #[test]
    fn finds_the_recording_at_its_full_path_after_the_session_moved() {
        let folder = Folder::new();
        let audio = folder.write("music/song.wav", b"song");
        let session = folder.path("elsewhere/deep/song.cvsproj");
        let found = locate_reference_audio(&request(&audio, Some("song.wav"), &session)).unwrap();
        assert_eq!(found.path, audio);
    }

    #[test]
    fn finds_the_recording_beside_the_session_whatever_system_it_was_saved_on() {
        let folder = Folder::new();
        let audio = folder.write("song.wav", b"song");
        for path in ["Q:\\music\\song.wav", "/music/song.wav"] {
            let found =
                locate_reference_audio(&request(path, None, &folder.path("song.cvsproj"))).unwrap();
            assert_eq!(found.path, audio);
        }
    }

    #[test]
    fn prefers_the_file_of_the_remembered_size() {
        let folder = Folder::new();
        let same = folder.write("music/song.wav", b"song");
        folder.write("song.wav", b"another take");
        let session = folder.path("song.cvsproj");
        let found = locate_reference_audio(&request(&same, Some("song.wav"), &session)).unwrap();
        assert_eq!(found.path, same);
        // With no such file left, a changed one is still worth offering.
        fs::remove_file(&same).unwrap();
        let found = locate_reference_audio(&request(&same, Some("song.wav"), &session)).unwrap();
        assert_eq!(found.byte_length, 12);
    }

    #[test]
    fn a_missing_recording_is_not_an_error() {
        let folder = Folder::new();
        let session = folder.path("song.cvsproj");
        assert_eq!(
            locate_reference_audio(&request(&folder.path("gone.wav"), None, &session)),
            None
        );
        assert_eq!(locate_reference_audio(&request("", None, &session)), None);
    }

    #[test]
    fn odd_relative_paths_are_ignored() {
        let folder = Path::new("work");
        for odd in ["", "/etc/song.wav", "C:/song.wav", "a\\song.wav", "../.."] {
            assert_eq!(join_relative(folder, odd), None, "{odd}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn a_session_cannot_make_the_machine_sign_in_to_a_strange_server() {
        let share = Path::new(r"\\strange\music\song.wav");
        assert!(!may_be_opened_unasked(share, None));
        assert!(!may_be_opened_unasked(
            share,
            Some(Path::new(r"C:\work\a.cvsproj"))
        ));
        assert!(!may_be_opened_unasked(
            share,
            Some(Path::new(r"\\known\work\a.cvsproj"))
        ));
        assert!(may_be_opened_unasked(
            share,
            Some(Path::new(r"\\STRANGE\work\a.cvsproj"))
        ));
        assert!(!may_be_opened_unasked(
            Path::new(r"\\?\UNC\strange\music\song.wav"),
            None
        ));
        assert!(!may_be_opened_unasked(
            Path::new("//strange/music/song.wav"),
            None
        ));
        assert!(may_be_opened_unasked(Path::new(r"D:\music\song.wav"), None));
    }
}
