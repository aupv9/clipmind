use tauri::State;
use crate::models::AIAction;
use crate::services::{ai::AIService, storage::StorageService};

#[tauri::command]
pub async fn transform_clip(
    clip_id: String,
    action: AIAction,
    window: tauri::Window,
    storage: State<'_, StorageService>,
    ai: State<'_, AIService>,
) -> Result<(), String> {
    ai.transform(&clip_id, action, &window, &storage)
        .await
        .map_err(|e| e.to_string())
}
