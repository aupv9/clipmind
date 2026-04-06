use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ClipType {
    Text,
    Url,
    Email,
    Code,
    ImagePath,
}

impl std::fmt::Display for ClipType {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ClipType::Text => write!(f, "text"),
            ClipType::Url => write!(f, "url"),
            ClipType::Email => write!(f, "email"),
            ClipType::Code => write!(f, "code"),
            ClipType::ImagePath => write!(f, "image_path"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Clip {
    pub id: String,
    pub content: String,
    #[serde(rename = "type")]
    pub clip_type: String,
    pub hash: String,
    pub pinned: bool,
    pub tags: Vec<String>,
    pub ai_summary: Option<String>,
    pub created_at: i64,
    pub used_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "value")]
pub enum AIAction {
    TranslateViEn,
    TranslateEnVi,
    Summarize,
    RewriteFormal,
    FixGrammar,
    Custom(String),
}

impl AIAction {
    pub fn name(&self) -> String {
        match self {
            AIAction::TranslateViEn => "translate_vi_en".to_string(),
            AIAction::TranslateEnVi => "translate_en_vi".to_string(),
            AIAction::Summarize => "summarize".to_string(),
            AIAction::RewriteFormal => "rewrite_formal".to_string(),
            AIAction::FixGrammar => "fix_grammar".to_string(),
            AIAction::Custom(p) => format!("custom_{}", &p[..p.len().min(20)]),
        }
    }

    pub fn build_prompt(&self, content: &str) -> String {
        let instruction = match self {
            AIAction::TranslateViEn => "Translate to English. Return only translated text.",
            AIAction::TranslateEnVi => "Dịch sang tiếng Việt. Chỉ trả về bản dịch.",
            AIAction::Summarize => "Summarize in 1-2 sentences. Return only summary.",
            AIAction::RewriteFormal => "Rewrite in formal professional tone. Return only rewritten text.",
            AIAction::FixGrammar => "Fix grammar and spelling. Return only corrected text.",
            AIAction::Custom(prompt) => {
                return format!("{}\n\n{}", prompt, content);
            }
        };
        format!("{}\n\n{}", instruction, content)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AIChunk {
    pub clip_id: String,
    pub delta: String,
    pub done: bool,
}
