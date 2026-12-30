import { modeBadge } from "./modes.js";
import { createTrace, formatDuration } from "./trace.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const { getCurrentWindow } = window.__TAURI__.window;

const byId = (id) => document.getElementById(id);
const display = byId("display");
const stateText = byId("state");
const timerText = byId("timer");
const readout = byId("readout");
const copyButton = byId("copy");
const caps = byId("caps");
const apiKeyInput = byId("api-key");
const keyPanel = byId("key-panel");
const keyDetails = byId("key-details");
const keyState = byId("key-state");
const keyError = byId("key-error");
const testKeyButton = byId("test-api-key");
const showKeyButton = byId("show-api-key");
const otherLanguage = byId("other-language");
const languageButtons = document.querySelectorAll("[data-language]");
const hotkeySelect = byId("hotkey");
const mouseButtonSelect = byId("mouse-button");
const microphoneSelect = byId("microphone");
const autostartInput = byId("autostart");
const remoteTypingInput = byId("remote-typing");
const saved = byId("saved");

const STATES = {
  idle: "Bereit",
  recording: "Ich höre zu",
  locked: "Freihändig",
  transcribing: "Ich schreibe",
  error: "Hat nicht geklappt",
};
const KEY_NAMES = { Ctrl: "Strg", Shift: "Umschalt" };
const SAVE_HINT = saved.textContent;
const MIC_HINT = "Sag kurz etwas: Bewegt sich die Linie, funktioniert dein Mikrofon.";

let language = "auto";
let transcript = "";
let recordingSince = 0;
let savedTimer = null;

const trace = createTrace(byId("trace"), () => {
  if (recordingSince) {
    timerText.textContent = formatDuration(Date.now() - recordingSince);
  }
});

function setState(state) {
  const recording = state === "recording" || state === "locked";
  display.className = state;
  stateText.textContent = STATES[state];
  caps.classList.toggle("pressed", state === "recording");
  recordingSince = recording ? recordingSince || Date.now() : 0;
  timerText.hidden = !recording;
  if (recording) {
    timerText.textContent = formatDuration(Date.now() - recordingSince);
  }
}

function showReadout(message = transcript || MIC_HINT) {
  readout.textContent = message;
  readout.scrollTop = 0;
  readout.classList.toggle("transcript", message === transcript);
  // Stays available after an error, so a failed paste never costs the text.
  copyButton.hidden = !transcript;
}

function showLocked() {
  setState("locked");
  showReadout("Nochmal drücken beendet die Aufnahme.");
}

function renderLanguage(value) {
  language = value;
  byId("mode-badge").textContent = modeBadge(value);
  let isButton = false;
  for (const button of languageButtons) {
    const active = button.dataset.language === value;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
    isButton ||= active;
  }
  otherLanguage.value = isButton ? "" : value;
  otherLanguage.classList.toggle("active", !isButton);
}

function renderCaps() {
  const cap = (text) => {
    const element = document.createElement("span");
    element.className = "cap";
    element.textContent = text;
    return element;
  };
  const keys = hotkeySelect.value.split("+").map((key) => cap(KEY_NAMES[key] ?? key));
  caps.replaceChildren(...keys.flatMap((key, i) => (i ? ["+", key] : [key])));
  if (mouseButtonSelect.value) {
    caps.append("oder", cap(mouseButtonSelect.value.replace("Mouse", "Maus ")));
  }
}

async function refreshMicrophones(selected) {
  const devices = await invoke("list_microphones");
  const options = [new Option("Windows-Standard", "default")];
  options.push(...devices.map((device) => new Option(device, device)));
  if (selected !== "default" && !devices.includes(selected)) {
    options.push(new Option(`${selected} (getrennt)`, selected));
  }
  microphoneSelect.replaceChildren(...options);
  microphoneSelect.value = selected;
}

function showSaved(message, state = "") {
  clearTimeout(savedTimer);
  saved.textContent = message;
  saved.className = `saved ${state}`;
}

async function save() {
  const config = {
    api_key: apiKeyInput.value.trim(),
    language,
    hotkey: hotkeySelect.value,
    mouse_button: mouseButtonSelect.value,
    autostart: autostartInput.checked,
    microphone: microphoneSelect.value,
    remote_typing: remoteTypingInput.checked,
  };

  try {
    await invoke("save_config_cmd", { config });
    showSaved("Gespeichert", "confirm");
    savedTimer = setTimeout(() => showSaved(SAVE_HINT), 2000);
  } catch (error) {
    showSaved(`Nicht gespeichert: ${error}`, "error");
  }
}

function showKeyState(message, error = "") {
  const failed = error !== "";
  keyState.textContent = message;
  keyState.classList.toggle("error", failed);
  keyError.textContent = error;
  apiKeyInput.setAttribute("aria-invalid", failed);
  keyPanel.classList.toggle("needed", failed);
  if (failed) {
    keyDetails.open = true;
  }
}

async function verifyApiKey() {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    showKeyState("Fehlt noch", "Ohne Schlüssel kann Vibe Voice nichts schreiben.");
    apiKeyInput.focus();
    return;
  }

  showKeyState("Wird geprüft");
  testKeyButton.disabled = true;
  try {
    await invoke("test_api_key", { apiKey });
    showKeyState("Funktioniert");
  } catch (error) {
    showKeyState("Bitte prüfen", error);
  } finally {
    testKeyButton.disabled = false;
  }
}

for (const button of languageButtons) {
  button.addEventListener("click", () => {
    renderLanguage(button.dataset.language);
    save();
  });
}

otherLanguage.addEventListener("change", () => {
  renderLanguage(otherLanguage.value);
  save();
});

for (const control of [hotkeySelect, mouseButtonSelect, microphoneSelect, autostartInput, remoteTypingInput]) {
  control.addEventListener("change", () => {
    renderCaps();
    save();
  });
}

apiKeyInput.addEventListener("change", async () => {
  await save();
  verifyApiKey();
});

testKeyButton.addEventListener("click", verifyApiKey);

showKeyButton.addEventListener("click", () => {
  const show = apiKeyInput.type === "password";
  apiKeyInput.type = show ? "text" : "password";
  showKeyButton.textContent = show ? "Verbergen" : "Zeigen";
});

byId("get-api-key").addEventListener("click", () => {
  invoke("open_url", { url: "https://console.groq.com/keys" });
});

copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(transcript);
  copyButton.textContent = "Kopiert";
  setTimeout(() => (copyButton.textContent = "Kopieren"), 1600);
});

window.addEventListener("focus", () => refreshMicrophones(microphoneSelect.value));

listen("recording-start", (event) => {
  if (event.payload?.locked) {
    showLocked();
  } else {
    setState("recording");
    showReadout("Loslassen, dann wird der Text eingefügt.");
  }
});
listen("recording-locked", showLocked);
listen("transcribing", () => {
  setState("transcribing");
  showReadout("");
});
listen("transcript", (event) => {
  transcript = event.payload;
  setState("idle");
  showReadout();
});
listen("pipeline-error", (event) => {
  setState("error");
  showReadout(event.payload);
});

// Keeps the open settings window in sync when the mode is switched by hotkey.
listen("language-changed", (event) => renderLanguage(event.payload));

// The trace only runs while the window is visible. The key is re-checked each
// time, so its state is always current without a manual test click.
listen("settings-shown", () => {
  trace.start();
  verifyApiKey();
});
listen("settings-hidden", () => trace.stop());

const config = await invoke("get_config");
apiKeyInput.value = config.api_key;
hotkeySelect.value = config.hotkey;
mouseButtonSelect.value = config.mouse_button;
autostartInput.checked = config.autostart;
remoteTypingInput.checked = config.remote_typing;
renderLanguage(config.language);
renderCaps();
showReadout();
await refreshMicrophones(config.microphone);

// On first launch the window is already open before this page has loaded.
if (await getCurrentWindow().isVisible()) {
  trace.start();
  verifyApiKey();
}
