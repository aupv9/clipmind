use tauri::State;
use crate::services::storage::StorageService;

const KEYCHAIN_SERVICE: &str = "io.clipmind.app";
const KEYCHAIN_ACCOUNT: &str = "anthropic_api_key";

#[tauri::command]
pub async fn get_setting(
    key: String,
    storage: State<'_, StorageService>,
) -> Result<Option<String>, String> {
    storage.get_setting(&key).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn set_setting(
    key: String,
    value: String,
    storage: State<'_, StorageService>,
) -> Result<(), String> {
    storage.set_setting(&key, &value).map_err(|e| e.to_string())
}

/// Store Anthropic API key in OS keychain (never in plaintext DB)
#[tauri::command]
pub async fn set_api_key(key: String) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
        .map_err(|e| e.to_string())?;
    entry.set_password(&key).map_err(|e| e.to_string())
}

/// Returns true if an API key is stored in the keychain
#[tauri::command]
pub async fn has_api_key() -> Result<bool, String> {
    let entry = keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
        .map_err(|e| e.to_string())?;
    Ok(entry.get_password().is_ok())
}
