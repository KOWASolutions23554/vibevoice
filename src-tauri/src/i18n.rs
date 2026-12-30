use std::sync::OnceLock;
use windows::Win32::Globalization::GetUserDefaultUILanguage;

// German on a German Windows, English everywhere else. VIBE_VOICE_LANG=de|en
// overrides it, for testing and screenshots.
pub fn is_german() -> bool {
    const LANG_GERMAN: u16 = 0x07;
    static GERMAN: OnceLock<bool> = OnceLock::new();
    *GERMAN.get_or_init(|| match std::env::var("VIBE_VOICE_LANG") {
        Ok(language) => language == "de",
        Err(_) => unsafe { GetUserDefaultUILanguage() & 0x3ff == LANG_GERMAN },
    })
}

pub fn tr(german: &'static str, english: &'static str) -> &'static str {
    if is_german() {
        german
    } else {
        english
    }
}
