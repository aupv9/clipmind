mod commands;
mod error;
mod models;
mod services;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            // Initialize storage service with OS app data dir
            let data_dir = app.path().app_data_dir()
                .expect("Failed to resolve app data dir");
            let storage = services::storage::StorageService::new(data_dir)
                .expect("Failed to initialize database");
            app.manage(storage);
            app.manage(services::ai::AIService::new());

            // Start clipboard watcher
            let handle = app.handle().clone();
            services::clipboard::start_watcher(handle);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::clips::get_clips,
            commands::clips::search_clips,
            commands::clips::pin_clip,
            commands::clips::delete_clip,
            commands::ai::transform_clip,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::settings::set_api_key,
            commands::settings::has_api_key,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
