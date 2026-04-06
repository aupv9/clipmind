use std::time::Duration;
use tauri::AppHandle;
use crate::models::{Clip, ClipType};
use crate::services::storage::StorageService;

pub fn start_watcher(app_handle: AppHandle) {
    std::thread::spawn(move || {
        let mut clipboard = match arboard::Clipboard::new() {
            Ok(c) => c,
            Err(e) => {
                eprintln!("Failed to init clipboard watcher: {e}");
                return;
            }
        };

        let storage = app_handle.state::<StorageService>();
        let mut last_hash = String::new();

        loop {
            if let Ok(text) = clipboard.get_text() {
                let trimmed = text.trim();
                if !trimmed.is_empty() {
                    let hash = sha256_hex(trimmed);
                    if hash != last_hash {
                        last_hash = hash.clone();
                        let now = std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_millis() as i64;
                        let clip = Clip {
                            id: uuid::Uuid::new_v4().to_string(),
                            content: trimmed.to_string(),
                            clip_type: detect_type(trimmed).to_string(),
                            hash,
                            pinned: false,
                            tags: vec![],
                            ai_summary: None,
                            created_at: now,
                            used_at: None,
                        };

                        if storage.insert_clip(&clip).is_ok() {
                            let _ = app_handle.emit("clip-new", &clip);
                        }
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(400));
        }
    });
}

fn sha256_hex(input: &str) -> String {
    use sha2::{Sha256, Digest};
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

fn detect_type(content: &str) -> ClipType {
    // URL detection
    if content.starts_with("http://") || content.starts_with("https://") {
        if !content.contains(' ') && !content.contains('\n') {
            return ClipType::Url;
        }
    }
    // Email detection
    if content.contains('@') && !content.contains(' ') {
        let parts: Vec<&str> = content.split('@').collect();
        if parts.len() == 2 && parts[1].contains('.') {
            return ClipType::Email;
        }
    }
    // Code heuristic: high density of special chars
    let special_count = content
        .chars()
        .filter(|c| "{}[]();=><|&\\".contains(*c))
        .count();
    if content.len() > 10 && special_count as f32 / content.len() as f32 > 0.05 {
        return ClipType::Code;
    }
    ClipType::Text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_url() {
        assert!(matches!(detect_type("https://github.com/clipmind"), ClipType::Url));
    }

    #[test]
    fn test_detect_email() {
        assert!(matches!(detect_type("user@example.com"), ClipType::Email));
    }

    #[test]
    fn test_detect_text() {
        assert!(matches!(detect_type("hello world"), ClipType::Text));
    }

    #[test]
    fn test_sha256_dedup() {
        let h1 = sha256_hex("hello world");
        let h2 = sha256_hex("hello world");
        let h3 = sha256_hex("different");
        assert_eq!(h1, h2);
        assert_ne!(h1, h3);
    }
}
