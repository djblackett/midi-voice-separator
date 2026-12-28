mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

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
            commands::analyze_music,
            commands::search_patterns,
            commands::read_harmony,
            commands::compare_repeats,
            commands::locate_reference_audio,
            commands::read_reference_audio,
            commands::inspect_music_structure,
            commands::cancel_music_analysis,
            commands::save_analysis_report,
            commands::save_session,
            commands::load_session,
            commands::write_session_recovery,
            commands::list_session_recoveries,
            commands::read_session_recovery,
            commands::discard_session_recovery,
            commands::delete_session_recovery,
            commands::list_recent_sessions,
            commands::record_recent_session,
            commands::forget_recent_session
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
