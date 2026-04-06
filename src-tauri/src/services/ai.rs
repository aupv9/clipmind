use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tokio::sync::Semaphore;
use tauri::Emitter;
use crate::error::AppError;
use crate::models::{AIAction, AIChunk};
use crate::services::storage::StorageService;

const KEYCHAIN_SERVICE: &str = "io.clipmind.app";
const KEYCHAIN_ACCOUNT: &str = "anthropic_api_key";
const ANTHROPIC_API_URL: &str = "https://api.anthropic.com/v1/messages";
const MODEL: &str = "claude-haiku-4-5-20251001";

pub struct AIService {
    client: Client,
    semaphore: Arc<Semaphore>,
}

#[derive(Serialize)]
struct AnthropicRequest<'a> {
    model: &'a str,
    max_tokens: u32,
    stream: bool,
    messages: Vec<AnthropicMessage<'a>>,
}

#[derive(Serialize)]
struct AnthropicMessage<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Deserialize, Debug)]
struct StreamEvent {
    #[serde(rename = "type")]
    event_type: String,
    delta: Option<StreamDelta>,
}

#[derive(Deserialize, Debug)]
struct StreamDelta {
    #[serde(rename = "type")]
    delta_type: String,
    text: Option<String>,
}

impl AIService {
    pub fn new() -> Self {
        AIService {
            client: Client::new(),
            semaphore: Arc::new(Semaphore::new(3)),
        }
    }

    pub async fn transform(
        &self,
        clip_id: &str,
        action: AIAction,
        window: &tauri::Window,
        storage: &StorageService,
    ) -> Result<(), AppError> {
        // Check cache first
        let action_name = action.name();
        if let Ok(Some(cached)) = storage.get_ai_cache(clip_id, &action_name) {
            window.emit("ai-chunk", AIChunk {
                clip_id: clip_id.to_string(),
                delta: cached,
                done: true,
            }).ok();
            return Ok(());
        }

        // Get clip content
        let clips = storage.get_clips(1, 0)?;
        let content = clips
            .iter()
            .find(|c| c.id == clip_id)
            .map(|c| c.content.clone())
            .ok_or_else(|| AppError::Other(format!("Clip {clip_id} not found")))?;

        let prompt = action.build_prompt(&content);

        // Acquire semaphore (max 3 concurrent)
        let _permit = self.semaphore.acquire().await
            .map_err(|e| AppError::Other(e.to_string()))?;

        // Get API key from keychain
        let api_key = self.get_api_key()?;

        // Stream from Anthropic
        let mut full_result = String::new();
        let mut backoff_secs = 1u64;

        loop {
            let response = self.client
                .post(ANTHROPIC_API_URL)
                .header("x-api-key", &api_key)
                .header("anthropic-version", "2023-06-01")
                .header("content-type", "application/json")
                .json(&AnthropicRequest {
                    model: MODEL,
                    max_tokens: 1024,
                    stream: true,
                    messages: vec![AnthropicMessage { role: "user", content: &prompt }],
                })
                .send()
                .await?;

            if response.status() == 429 {
                if backoff_secs > 4 {
                    return Err(AppError::RateLimit);
                }
                tokio::time::sleep(tokio::time::Duration::from_secs(backoff_secs)).await;
                backoff_secs *= 2;
                continue;
            }

            if !response.status().is_success() {
                let msg = response.text().await.unwrap_or_default();
                return Err(AppError::Other(format!("API error: {msg}")));
            }

            let mut stream = response.bytes_stream();
            while let Some(chunk) = stream.next().await {
                let chunk = chunk?;
                let text = String::from_utf8_lossy(&chunk);

                for line in text.lines() {
                    if let Some(data) = line.strip_prefix("data: ") {
                        if data == "[DONE]" {
                            break;
                        }
                        if let Ok(event) = serde_json::from_str::<StreamEvent>(data) {
                            if event.event_type == "content_block_delta" {
                                if let Some(delta) = event.delta {
                                    if delta.delta_type == "text_delta" {
                                        if let Some(text) = delta.text {
                                            full_result.push_str(&text);
                                            window.emit("ai-chunk", AIChunk {
                                                clip_id: clip_id.to_string(),
                                                delta: text,
                                                done: false,
                                            }).ok();
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            break;
        }

        // Cache the result
        storage.set_ai_cache(clip_id, &action_name, &full_result).ok();

        // Signal done
        window.emit("ai-chunk", AIChunk {
            clip_id: clip_id.to_string(),
            delta: String::new(),
            done: true,
        }).ok();

        Ok(())
    }

    fn get_api_key(&self) -> Result<String, AppError> {
        let entry = keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
            .map_err(|e| AppError::Other(e.to_string()))?;
        entry.get_password().map_err(|_| AppError::NoApiKey)
    }
}
