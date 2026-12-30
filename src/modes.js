// Shared labels for the language mode, used by the settings window and the
// recording overlay so both always say the same thing.

const LABELS = {
  auto: "Automatisch",
  de: "Deutsch",
  "de-en": "Deutsch → Englisch",
  en: "Englisch",
  uk: "Ukrainisch",
  fr: "Französisch",
  es: "Spanisch",
  it: "Italienisch",
};

const BADGES = {
  auto: "AUTO",
  "de-en": "DE→EN",
};

export function modeLabel(language) {
  return LABELS[language] ?? language.toUpperCase();
}

export function modeBadge(language) {
  return BADGES[language] ?? language.toUpperCase();
}
