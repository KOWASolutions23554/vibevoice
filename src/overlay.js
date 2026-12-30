import { t } from "./i18n.js";
import { isTranslation, modeBadge, modeLabel } from "./modes.js";
import { createMeter, formatDuration } from "./mic.js";
import { createOrb } from "./orb.js";

const { listen } = window.__TAURI__.event;
const { invoke } = window.__TAURI__.core;
const { getCurrentWindow } = window.__TAURI__.window;

const stage = document.getElementById("stage");
const statusText = document.getElementById("status-text");
const modeBadgeEl = document.getElementById("mode-badge");

const MODE_FLASH_MS = 1600;
const ERROR_MS = 4200;
// No sound at all for this long after the start: the mic is likely muted or dead.
const SILENCE_LEVEL = 0.0015;
const SILENCE_MS = 3000;

let hideTimer = null;
let language = "auto";
let startedAt = 0;
let heardSound = false;

const orb = createOrb(document.getElementById("orb"));
const meter = createMeter((height, level) => {
  orb.setLevel(height);
  const now = Date.now();
  if (level >= SILENCE_LEVEL) {
    heardSound = true;
  }
  const silent = !heardSound && now - startedAt > SILENCE_MS;
  statusText.textContent = silent
    ? t("Kein Ton. Ist das Mikrofon stumm?", "No sound. Is the mic muted?")
    : formatDuration(now - startedAt);
});

// Every state change goes through here so a pending error or mode flash
// (style + hide timer) can never leak into the next recording.
function setStage(...states) {
  clearTimeout(hideTimer);
  stage.className = ["stage", ...states].join(" ");
  meter.stop();
}

function renderMode() {
  modeBadgeEl.textContent = modeBadge(language);
}

function showRecording(event) {
  setStage("visible", ...(event.payload.locked ? ["locked"] : []));
  startedAt = Date.now();
  heardSound = false;
  statusText.textContent = formatDuration(0);
  orb.setState("recording");
  orb.start();
  meter.start();
}

function showLocked() {
  setStage("visible", "locked");
  meter.start();
}

function showTranscribing() {
  setStage("visible");
  statusText.textContent = isTranslation(language) ? t("Übersetze", "Translating") : t("Schreibe", "Writing");
  orb.setState("transcribing");
}

function hideOverlay() {
  setStage();
  orb.stop();
}

// Used by messages that end on their own, so no empty window stays on screen.
function hideAfter(ms) {
  hideTimer = setTimeout(() => {
    hideOverlay();
    getCurrentWindow().hide();
  }, ms);
}

function showError(message) {
  setStage("visible", "error");
  orb.setState("error");
  orb.start();
  statusText.textContent = message;
  hideAfter(ERROR_MS);
}

// Confirmation flash after Ctrl+Alt. The overlay closes itself again so a mode
// switch never leaves a pill hanging on screen.
function showModeFlash() {
  setStage("visible", "mode-flash");
  orb.setState("idle");
  orb.start();
  statusText.textContent = modeLabel(language);
  hideAfter(MODE_FLASH_MS);
}

listen("recording-start", showRecording);
listen("recording-locked", showLocked);
listen("transcribing", showTranscribing);
listen("overlay-hide", hideOverlay);
listen("pipeline-error", (event) => {
  showError(event.payload);
});
listen("language-changed", (event) => {
  language = event.payload;
  renderMode();
  // While recording or transcribing the pill already says what is going on,
  // so only the badge changes.
  const recording =
    stage.classList.contains("visible") &&
    !stage.classList.contains("error") &&
    !stage.classList.contains("mode-flash");
  if (!recording) {
    showModeFlash();
  }
});

invoke("get_config")
  .then((config) => {
    language = config.language ?? "auto";
  })
  .catch(() => {})
  .finally(renderMode);
