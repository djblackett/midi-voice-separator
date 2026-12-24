use serde::Serialize;
use std::{fmt, io};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AppErrorCode {
    EmptyPath,
    UnsupportedFileExtension,
    FileNotFound,
    PermissionDenied,
    UnreadableFile,
    /// A reference recording too large to be held in memory.
    FileTooLarge,
    WriteFailed,
    InvalidMidi,
    UnsupportedTimingFormat,
    ExportTimingOutOfRange,
    InvalidExportProject,
    InvalidAssignmentEvaluation,
    InvalidCrossImportComparison,
    InvalidSessionFile,
    SessionStorageUnavailable,
    /// A host rejected a malformed request (browser-mode server only).
    InvalidRequest,
    /// A musical-analysis request was malformed or exceeded a documented limit.
    InvalidAnalysisRequest,
    /// The engine already runs its maximum number of analyses; retry later.
    AnalysisBusy,
    /// The analysis did not finish inside its wall-clock allowance.
    AnalysisTimeout,
    /// The analysis was cancelled by the caller before it finished.
    AnalysisCancelled,
    /// The analysis stopped unexpectedly. No partial result is returned.
    AnalysisFailed,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: AppErrorCode,
    pub message: String,
}

impl AppError {
    pub fn empty_path() -> Self {
        Self {
            code: AppErrorCode::EmptyPath,
            message: "Select a MIDI file before importing.".to_string(),
        }
    }

    pub fn empty_export_path() -> Self {
        Self {
            code: AppErrorCode::EmptyPath,
            message: "Choose a destination path before exporting.".to_string(),
        }
    }

    pub fn unsupported_extension() -> Self {
        Self {
            code: AppErrorCode::UnsupportedFileExtension,
            message: "Select a file with a .mid or .midi extension.".to_string(),
        }
    }

    pub fn from_io(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound => Self {
                code: AppErrorCode::FileNotFound,
                message: "The selected MIDI file could not be found.".to_string(),
            },
            io::ErrorKind::PermissionDenied => Self {
                code: AppErrorCode::PermissionDenied,
                message: "The selected MIDI file could not be read because permission was denied."
                    .to_string(),
            },
            _ => Self {
                code: AppErrorCode::UnreadableFile,
                message: "The selected MIDI file could not be read.".to_string(),
            },
        }
    }

    pub fn from_write_io(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::PermissionDenied => Self {
                code: AppErrorCode::PermissionDenied,
                message: "The MIDI export could not be written because permission was denied."
                    .to_string(),
            },
            _ => Self {
                code: AppErrorCode::WriteFailed,
                message: "The MIDI export could not be written.".to_string(),
            },
        }
    }

    pub fn invalid_midi() -> Self {
        Self {
            code: AppErrorCode::InvalidMidi,
            message: "The selected file is not a valid Standard MIDI File.".to_string(),
        }
    }

    pub fn unsupported_timing_format() -> Self {
        Self {
            code: AppErrorCode::UnsupportedTimingFormat,
            message: "This MIDI file uses SMPTE/timecode timing, which is not supported yet."
                .to_string(),
        }
    }

    pub fn export_timing_out_of_range() -> Self {
        Self {
            code: AppErrorCode::ExportTimingOutOfRange,
            message: "A MIDI event delta is too large to encode in a Standard MIDI File."
                .to_string(),
        }
    }

    pub fn invalid_export_project(message: impl Into<String>) -> Self {
        Self {
            code: AppErrorCode::InvalidExportProject,
            message: message.into(),
        }
    }

    pub fn invalid_assignment_evaluation(message: impl Into<String>) -> Self {
        Self {
            code: AppErrorCode::InvalidAssignmentEvaluation,
            message: message.into(),
        }
    }

    pub fn invalid_cross_import_comparison(message: impl Into<String>) -> Self {
        Self {
            code: AppErrorCode::InvalidCrossImportComparison,
            message: message.into(),
        }
    }

    pub fn empty_session_path() -> Self {
        Self {
            code: AppErrorCode::EmptyPath,
            message: "Choose a destination path before saving the session.".to_string(),
        }
    }

    pub fn unsupported_session_extension() -> Self {
        Self {
            code: AppErrorCode::UnsupportedFileExtension,
            message: "Session files must use the .cvsproj extension.".to_string(),
        }
    }

    pub fn invalid_session_file() -> Self {
        Self {
            code: AppErrorCode::InvalidSessionFile,
            message: "This file is not a readable Chiptune Voice Separator session.".to_string(),
        }
    }

    pub fn session_storage_unavailable() -> Self {
        Self {
            code: AppErrorCode::SessionStorageUnavailable,
            message:
                "The application data folder used for autosave and recent sessions is unavailable."
                    .to_string(),
        }
    }

    /// Mirrors `from_write_io` with session-appropriate wording, so a failed
    /// session save never reports itself as a failed MIDI export.
    pub fn from_session_write_io(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::PermissionDenied => Self {
                code: AppErrorCode::PermissionDenied,
                message: "The session could not be written because permission was denied."
                    .to_string(),
            },
            _ => Self {
                code: AppErrorCode::WriteFailed,
                message: "The session could not be written.".to_string(),
            },
        }
    }

    /// Mirrors `from_io` with session-appropriate wording.
    pub fn from_session_read_io(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound => Self {
                code: AppErrorCode::FileNotFound,
                message: "The session file could not be found.".to_string(),
            },
            io::ErrorKind::PermissionDenied => Self {
                code: AppErrorCode::PermissionDenied,
                message: "The session file could not be read because permission was denied."
                    .to_string(),
            },
            _ => Self {
                code: AppErrorCode::UnreadableFile,
                message: "The session file could not be read.".to_string(),
            },
        }
    }
}

impl AppError {
    pub fn invalid_analysis_request(message: impl Into<String>) -> Self {
        Self {
            code: AppErrorCode::InvalidAnalysisRequest,
            message: message.into(),
        }
    }

    pub fn analysis_busy() -> Self {
        Self {
            code: AppErrorCode::AnalysisBusy,
            message: "The engine is already running its maximum number of musical analyses. Try again in a moment."
                .to_string(),
        }
    }

    pub fn analysis_timeout() -> Self {
        Self {
            code: AppErrorCode::AnalysisTimeout,
            message: "The musical analysis did not finish in time and was abandoned. No partial result is shown."
                .to_string(),
        }
    }

    pub fn analysis_cancelled() -> Self {
        Self {
            code: AppErrorCode::AnalysisCancelled,
            message: "The musical analysis was cancelled.".to_string(),
        }
    }

    pub fn analysis_failed() -> Self {
        Self {
            code: AppErrorCode::AnalysisFailed,
            message: "The musical analysis stopped unexpectedly. No result is shown.".to_string(),
        }
    }

    pub fn invalid_request(message: impl Into<String>) -> Self {
        Self {
            code: AppErrorCode::InvalidRequest,
            message: message.into(),
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{:?}: {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {}
