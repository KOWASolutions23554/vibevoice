// Shared labels for the language mode, used by the settings window and the
// recording overlay so both always say the same thing. A mode is a spoken
// language, plus "-en" when the text is translated to English.

import { t } from "./i18n.js";

const LABELS = {
  auto: t("Automatisch", "Auto-detect"),
  "auto-en": t("Alle → Englisch", "Any → English"),
  de: t("Deutsch", "German"),
  en: t("Englisch", "English"),
  uk: t("Ukrainisch", "Ukrainian"),
  fr: t("Französisch", "French"),
  es: t("Spanisch", "Spanish"),
  it: t("Italienisch", "Italian"),
};

export const MODES = ["auto", "de", "en", "uk", "fr", "es", "it"].flatMap((spoken) =>
  spoken === "en" ? [spoken] : [spoken, `${spoken}-en`],
);

export function isTranslation(mode) {
  return mode.endsWith("-en");
}

export function modeLabel(mode) {
  return LABELS[mode] ?? `${LABELS[mode.replace("-en", "")]} → ${LABELS.en}`;
}

export function modeBadge(mode) {
  return mode === "auto-en" ? "→EN" : mode.replace("-", "→").toUpperCase();
}
