mod commands;
mod error;
mod midi;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_wdio::init());

    builder
        .invoke_handler(tauri::generate_handler![
            commands::backend_status,
            commands::midi::import_midi,
            commands::midi::compare_external_midi,
            commands::midi::export_midi,
            commands::midi::reassign_voices,
            commands::midi::evaluate_assignment,
            commands::session::save_session,
            commands::session::load_session,
            commands::session::write_session_recovery,
            commands::session::read_session_recovery,
            commands::session::clear_session_recovery,
            commands::session::list_recent_sessions,
            commands::session::record_recent_session,
            commands::session::forget_recent_session
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
