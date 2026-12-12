mod commands;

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
            commands::import_midi,
            commands::compare_external_midi,
            commands::export_midi,
            commands::reassign_voices,
            commands::evaluate_assignment,
            commands::save_session,
            commands::load_session,
            commands::write_session_recovery,
            commands::read_session_recovery,
            commands::clear_session_recovery,
            commands::list_recent_sessions,
            commands::record_recent_session,
            commands::forget_recent_session
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
