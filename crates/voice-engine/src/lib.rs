//! The application's MIDI processing engine, independent of any host.
//!
//! Everything a host needs is in [`operations`]: the native Tauri shell
//! (`src-tauri`) wraps each operation in a `#[tauri::command]`, and the
//! browser-mode server (`crates/browser-server`) exposes the same operations
//! over a localhost HTTP endpoint. Both hosts therefore run exactly the same
//! parsing, separation, comparison, export and verification code.

pub mod analysis;
pub mod error;
pub mod midi;
pub mod operations;
pub mod path_cover;
