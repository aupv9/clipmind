use std::fmt;

#[derive(Debug)]
pub enum AppError {
    Database(rusqlite::Error),
    Io(std::io::Error),
    Network(reqwest::Error),
    NoApiKey,
    RateLimit,
    Other(String),
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::Database(e) => write!(f, "Database error: {e}"),
            AppError::Io(e) => write!(f, "IO error: {e}"),
            AppError::Network(e) => write!(f, "Network error: {e}"),
            AppError::NoApiKey => write!(f, "No API key configured. Add your Anthropic API key in Settings."),
            AppError::RateLimit => write!(f, "Rate limited by Anthropic API. Retrying..."),
            AppError::Other(msg) => write!(f, "{msg}"),
        }
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(e: rusqlite::Error) -> Self {
        AppError::Database(e)
    }
}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        AppError::Io(e)
    }
}

impl From<reqwest::Error> for AppError {
    fn from(e: reqwest::Error) -> Self {
        AppError::Network(e)
    }
}

impl From<r2d2::Error> for AppError {
    fn from(e: r2d2::Error) -> Self {
        AppError::Other(e.to_string())
    }
}

// Convert to String for Tauri IPC (commands return Result<T, String>)
impl From<AppError> for String {
    fn from(e: AppError) -> Self {
        e.to_string()
    }
}
