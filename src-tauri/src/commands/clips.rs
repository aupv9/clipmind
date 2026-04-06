use tauri::State;
use crate::services::storage::StorageService;
use crate::models::Clip;

#[tauri::command]
pub async fn get_clips(
    limit: i64,
    offset: i64,
    storage: State<'_, StorageService>,
) -> Result<Vec<Clip>, String> {
    storage.get_clips(limit, offset).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn search_clips(
    query: String,
    storage: State<'_, StorageService>,
) -> Result<Vec<Clip>, String> {
    storage.search_clips(&query).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pin_clip(
    id: String,
    pinned: bool,
    storage: State<'_, StorageService>,
) -> Result<(), String> {
    storage.pin_clip(&id, pinned).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_clip(
    id: String,
    storage: State<'_, StorageService>,
) -> Result<(), String> {
    storage.delete_clip(&id).map_err(|e| e.to_string())
}
