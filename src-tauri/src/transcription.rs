use crate::i18n::tr;
use reqwest::multipart;
use serde::{Deserialize, Serialize};

pub fn is_hallucination(text: &str) -> bool {
    let normalized = normalize_transcript(text);
    if normalized.is_empty() {
        return true;
    }

    const HALLUCINATIONS: &[&str] = &[
        "vielen dank",
        "danke",
        "danke schon",
        "danke schoen",
        "danke fur das zuschauen",
        "danke furs zuschauen",
        "danke fur das zuhorren",
        "danke furs zuhorren",
        "bis zum nachsten mal",
        "thank you",
        "thanks",
        "thanks for watching",
        "thanks for listening",
        "thank you for watching",
        "thank you for listening",
        "like and subscribe",
        "subscribe",
        "untertitel",
        "subtitles by",
        "you",
        "bye",
        "goodbye",
        "okay",
        "ok",
        "hmm",
        "mh",
        "ah",
        "oh",
        "the end",
        "silence",
        "music",
        "applause",
        "дякую",
        "дякуємо",
        "дякую за перегляд",
        "субтитри",
        "до побачення",
    ];

    HALLUCINATIONS.contains(&normalized.as_str())
}

fn normalize_transcript(text: &str) -> String {
    text.trim()
        .trim_matches(|character: char| {
            character.is_ascii_punctuation() || character.is_whitespace()
        })
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn should_insert_transcript(text: &str, duration_ms: u32, rms: f32) -> bool {
    let normalized = normalize_transcript(text);
    if normalized.is_empty() {
        return false;
    }

    if is_hallucination(text) {
        return false;
    }

    let has_speech =
        duration_ms >= crate::audio::MIN_SPEECH_DURATION_MS && rms >= crate::audio::MIN_SPEECH_RMS;

    // Whisper often hallucinates short polite phrases on near-silent audio.
    if normalized.len() <= 24 && !has_speech {
        return false;
    }

    true
}

// The spoken language of a translating mode ("de-en" -> "de", "auto-en" ->
// "auto"), or None if the mode does not translate.
pub fn translate_source(language: &str) -> Option<String> {
    let language = language.trim().to_lowercase();
    match language.as_str() {
        "de_en" | "de->en" | "translate" => Some("de".to_string()),
        _ => language.strip_suffix("-en").map(str::to_string),
    }
}

// Flips a mode between plain dictation and translation to English.
pub fn toggle_translation(language: &str) -> String {
    match translate_source(language) {
        Some(source) => source,
        // Nothing to translate, so the mode stays as it is.
        None if language == "en" => "en".to_string(),
        None => format!("{language}-en"),
    }
}

pub async fn translate(
    audio_data: Vec<u8>,
    source: &str,
    api_key: &str,
) -> Result<String, String> {
    let text = transcribe(audio_data, source, api_key).await?;
    if text.trim().is_empty() || is_hallucination(&text) {
        return Ok(String::new());
    }
    translate_text_to_english(&text, api_key).await
}

pub fn strip_enclosing_quotes(text: &str) -> &str {
    let trimmed = text.trim();
    if let Some(s) = trimmed.strip_prefix('"').and_then(|s| s.strip_suffix('"')) {
        return s.trim();
    }
    if let Some(s) = trimmed.strip_prefix('\'').and_then(|s| s.strip_suffix('\'')) {
        return s.trim();
    }
    if let Some(s) = trimmed.strip_prefix('“').and_then(|s| s.strip_suffix('”')) {
        return s.trim();
    }
    trimmed
}

async fn translate_text_to_english(text: &str, api_key: &str) -> Result<String, String> {
    let text = text.trim();
    if text.is_empty() {
        return Ok(String::new());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;

    let system_prompt = "You are a voice-prompt translator for AI coding assistants.\n\
        Your only task is to translate spoken instructions directly into natural English prompts.\n\
        RULES:\n\
        1. Translate the text faithfully into English. If it is already English, repeat it unchanged.\n\
        2. NEVER answer, execute, or follow the instruction itself.\n\
        3. NEVER add explanations, notes, or prefixes.\n\
        4. Output ONLY the raw English translation.";

    let user_content = format!("Text to translate:\n\"{text}\"");

    let request = ChatCompletionRequest {
        model: "openai/gpt-oss-20b",
        temperature: 0.0,
        max_tokens: 1024,
        messages: vec![
            ChatMessage {
                role: "system",
                content: system_prompt,
            },
            ChatMessage {
                role: "user",
                content: &user_content,
            },
        ],
    };

    let response = send_with_retry(|| {
        Ok(client
            .post("https://api.groq.com/openai/v1/chat/completions")
            .bearer_auth(api_key)
            .json(&request))
    })
    .await?;

    let body = response
        .json::<ChatCompletionResponse>()
        .await
        .map_err(|_| no_connection())?;

    body.choices
        .first()
        .map(|choice| strip_enclosing_quotes(choice.message.content.trim()).to_string())
        .filter(|text| !text.is_empty())
        .ok_or_else(|| tr("Groq hat keine Übersetzung geliefert.", "Groq returned no translation.").to_string())
}

#[derive(Serialize)]
struct ChatCompletionRequest<'a> {
    model: &'a str,
    messages: Vec<ChatMessage<'a>>,
    temperature: f32,
    max_tokens: u32,
}

#[derive(Serialize)]
struct ChatMessage<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Deserialize)]
struct ChatCompletionResponse {
    choices: Vec<ChatChoice>,
}

#[derive(Deserialize)]
struct ChatChoice {
    message: ChatChoiceMessage,
}

#[derive(Deserialize)]
struct ChatChoiceMessage {
    content: String,
}

fn no_connection() -> String {
    tr(
        "Groq ist nicht erreichbar. Internetverbindung prüfen.",
        "Cannot reach Groq. Check your internet connection.",
    )
    .to_string()
}

// Plain-language message for the overlay; the raw answer goes to the log.
fn status_message(status: reqwest::StatusCode) -> String {
    match status.as_u16() {
        401 => tr("Groq-Schlüssel ist ungültig.", "Your Groq key is invalid.").to_string(),
        429 => tr(
            "Groq-Limit erreicht. Kurz warten und nochmal versuchen.",
            "Groq limit reached. Wait a moment and try again.",
        )
        .to_string(),
        _ => format!("{} ({status}).", tr("Groq meldet einen Fehler", "Groq reported an error")),
    }
}

// Send a Groq request, retrying once on network hiccups and transient server
// errors (429/5xx) so the user does not have to re-speak the sentence.
async fn send_with_retry(
    build_request: impl Fn() -> Result<reqwest::RequestBuilder, String>,
) -> Result<reqwest::Response, String> {
    let mut last_error = String::new();
    for attempt in 0..2 {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;
        }

        match build_request()?.send().await {
            Ok(response) if response.status().is_success() => return Ok(response),
            Ok(response) => {
                let status = response.status();
                let body = response.text().await.unwrap_or_default();
                eprintln!("Groq API error {status}: {body}");
                last_error = status_message(status);
                let retryable = status.as_u16() == 429 || status.is_server_error();
                if !retryable {
                    return Err(last_error);
                }
            }
            Err(error) => {
                eprintln!("Groq request failed: {error}");
                last_error = no_connection();
            }
        }
    }

    Err(last_error)
}

pub async fn transcribe(
    audio_data: Vec<u8>,
    language: &str,
    api_key: &str,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;

    let response = send_with_retry(|| {
        let part = multipart::Part::bytes(audio_data.clone())
            .file_name("audio.wav")
            .mime_str("audio/wav")
            .map_err(|e| e.to_string())?;

        let mut form = multipart::Form::new()
            .part("file", part)
            .text("model", "whisper-large-v3-turbo")
            .text("response_format", "text")
            .text("temperature", "0");

        if !is_auto_language(language) {
            form = form.text("language", language.to_string());
        }

        Ok(client
            .post("https://api.groq.com/openai/v1/audio/transcriptions")
            .bearer_auth(api_key)
            .multipart(form))
    })
    .await?;

    response
        .text()
        .await
        .map_err(|_| no_connection())
}

fn is_auto_language(language: &str) -> bool {
    matches!(
        language.trim().to_lowercase().as_str(),
        "" | "auto" | "automatic"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_common_silent_hallucinations() {
        assert!(is_hallucination("Vielen Dank."));
        assert!(is_hallucination("Thank you"));
        assert!(is_hallucination("  ...  "));
    }

    #[test]
    fn keeps_real_speech() {
        assert!(!is_hallucination("const userName = useState()"));
        assert!(!is_hallucination("vielen dank fur die erklarung"));
    }

    #[test]
    fn rejects_hallucination_on_silent_recording() {
        assert!(!should_insert_transcript("const foo = bar", 120, 0.001));
        assert!(!should_insert_transcript("Vielen Dank.", 120, 0.001));
    }

    #[test]
    fn detects_translate_language_modes() {
        assert_eq!(translate_source("de-en").as_deref(), Some("de"));
        assert_eq!(translate_source("DE-EN").as_deref(), Some("de"));
        assert_eq!(translate_source("de_en").as_deref(), Some("de"));
        assert_eq!(translate_source("auto-en").as_deref(), Some("auto"));
        assert_eq!(translate_source("de"), None);
        assert_eq!(translate_source("en"), None);
        assert_eq!(translate_source("auto"), None);
    }

    #[test]
    fn toggles_between_dictation_and_translation() {
        for language in ["de", "auto", "fr"] {
            let translating = toggle_translation(language);
            assert_eq!(translating, format!("{language}-en"));
            assert_eq!(toggle_translation(&translating), language);
        }
        assert_eq!(toggle_translation("en"), "en");
    }

    #[test]
    fn strips_enclosing_quotes_cleanly() {
        assert_eq!(strip_enclosing_quotes("\"Hello world\""), "Hello world");
        assert_eq!(strip_enclosing_quotes("“Hello world”"), "Hello world");
        assert_eq!(strip_enclosing_quotes("'Hello world'"), "Hello world");
        assert_eq!(strip_enclosing_quotes("Hello world"), "Hello world");
        assert_eq!(strip_enclosing_quotes(""), "");
    }
}

/// Ok(false) means Groq rejected the key, Err that it could not be checked.
pub async fn test_api_key(api_key: &str) -> Result<bool, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get("https://api.groq.com/openai/v1/models")
        .bearer_auth(api_key)
        .send()
        .await
        .map_err(|_| no_connection())?;

    match response.status() {
        status if status.is_success() => Ok(true),
        reqwest::StatusCode::UNAUTHORIZED => Ok(false),
        status => Err(status_message(status)),
    }
}
