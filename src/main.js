import { german, t } from "./i18n.js";
import { applyLens } from "./lens.js";
import { createMeter, formatDuration } from "./mic.js";
import { MODES, isTranslation, modeBadge, modeLabel } from "./modes.js";
import { createOrb } from "./orb.js";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const { getCurrentWindow } = window.__TAURI__.window;

const byId = (id) => document.getElementById(id);
const main = byId("main");
const sheet = byId("sheet");
const lens = byId("lens");
const stateText = byId("state");
const timerText = byId("timer");
const readout = byId("readout");
const copyButton = byId("copy");
const caps = byId("caps");
const apiKeyInput = byId("api-key");
const keyDetails = byId("key-details");
const keyState = byId("key-state");
const keyError = byId("key-error");
const testKeyButton = byId("test-api-key");
const showKeyButton = byId("show-api-key");
const otherLanguage = byId("other-language");
const languageButtons = byId("segments").querySelectorAll("button");
const hotkeySelect = byId("hotkey");
const mouseButtonSelect = byId("mouse-button");
const microphoneSelect = byId("microphone");
const autostartInput = byId("autostart");
const remoteTypingInput = byId("remote-typing");
const saved = byId("saved");

const STATES = {
  idle: t("Bereit", "Ready"),
  recording: t("Ich höre zu", "Listening"),
  locked: t("Freihändig", "Hands-free"),
  transcribing: t("Ich schreibe", "Writing"),
  error: t("Hat nicht geklappt", "That did not work"),
};
const KEY_NAMES = german ? { Ctrl: "Strg", Shift: "Umschalt" } : {};
const MIC_HINT = t(
  "Sag kurz etwas. Schlägt die Flüssigkeit Wellen, funktioniert dein Mikrofon.",
  "Say something. If the liquid makes waves, your microphone works.",
);
// The two modes with a button of their own; the rest is in the list.
const MAIN_MODES = german ? ["de", "de-en"] : ["auto", "auto-en"];

let language = "auto";
let transcript = "";
let recordingSince = 0;
let savedTimer = null;

const orb = createOrb(byId("orb"));
const meter = createMeter((height) => {
  orb.setLevel(height);
  if (recordingSince) {
    timerText.textContent = formatDuration(Date.now() - recordingSince);
  }
});

function setState(state) {
  const recording = state === "recording" || state === "locked";
  main.className = state;
  orb.setState(state);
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
  showReadout(t("Nochmal drücken beendet die Aufnahme.", "Press again to stop recording."));
}

function moveLens() {
  const active = byId("segments").querySelector(".active");
  // Slightly larger than the segment, so the lens stands proud of the glass.
  lens.style.width = `${active.offsetWidth + 6}px`;
  lens.style.transform = `translateX(${active.offsetLeft - 3}px)`;
  // The refraction only fits one size, so it is renewed once the lens has settled.
  Promise.allSettled(lens.getAnimations().map((move) => move.finished)).then(() => applyLens(lens));
}

function openSettings(open) {
  document.body.classList.toggle("settings-open", open);
  sheet.inert = !open;
  main.inert = open;
  (open ? byId("close-settings") : byId("open-settings")).focus({ focusVisible: false });
}

function renderLanguage(value) {
  language = value;
  let isButton = false;
  for (const button of languageButtons) {
    const active = button.dataset.language === value;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
    isButton ||= active;
  }
  // The first entry is what the closed list shows. "Ukrainian → English" would
  // not fit there, so it says "UK→EN" instead.
  otherLanguage.value = "";
  otherLanguage.options[0].textContent = isButton
    ? t("Andere", "Other")
    : isTranslation(value)
      ? modeBadge(value)
      : modeLabel(value);
  otherLanguage.classList.toggle("active", !isButton);
  moveLens();
}

function renderCaps() {
  const cap = (text) => {
    const element = document.createElement("span");
    element.className = "cap glass";
    element.textContent = text;
    return element;
  };
  const keys = hotkeySelect.value.split("+").map((key) => cap(KEY_NAMES[key] ?? key));
  caps.replaceChildren(...keys.flatMap((key, i) => (i ? ["+", key] : [key])));
  if (mouseButtonSelect.value) {
    caps.append(t("oder", "or"), cap(mouseButtonSelect.value.replace("Mouse", t("Maus ", "Mouse "))));
  }
}

async function refreshMicrophones(selected) {
  const devices = await invoke("list_microphones");
  const options = [new Option(t("Windows-Standard", "Windows default"), "default")];
  options.push(...devices.map((device) => new Option(device, device)));
  if (selected !== "default" && !devices.includes(selected)) {
    options.push(new Option(`${selected} (${t("getrennt", "disconnected")})`, selected));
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
    showSaved(t("✓ Gespeichert", "✓ Saved"));
    savedTimer = setTimeout(() => showSaved(""), 2000);
  } catch (error) {
    showSaved(`${t("Nicht gespeichert", "Not saved")}: ${error}`, "error");
  }
}

function showKeyState(message, error = "", rejected = false) {
  keyState.textContent = message;
  keyState.classList.toggle("error", error !== "");
  keyError.textContent = error;
  apiKeyInput.setAttribute("aria-invalid", rejected);
  // Being offline says nothing about the key, so only a bad one interrupts.
  if (rejected) {
    keyDetails.open = true;
    openSettings(true);
  }
}

async function verifyApiKey() {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    showKeyState(
      t("Fehlt noch", "Missing"),
      t("Ohne Schlüssel kann Vibe Voice nichts schreiben.", "Vibe Voice needs a key to write anything."),
      true,
    );
    apiKeyInput.focus();
    return;
  }

  showKeyState(t("Wird geprüft", "Checking"));
  testKeyButton.disabled = true;
  try {
    if (await invoke("test_api_key", { apiKey })) {
      showKeyState(t("Funktioniert", "Works"));
    } else {
      showKeyState(t("Bitte prüfen", "Please check"), t("Groq kennt diesen Schlüssel nicht.", "Groq does not know this key."), true);
    }
  } catch (error) {
    showKeyState(t("Nicht geprüft", "Not checked"), error);
  } finally {
    testKeyButton.disabled = false;
  }
}

otherLanguage.append(
  ...MODES.filter((mode) => !MAIN_MODES.includes(mode)).map((mode) => new Option(modeLabel(mode), mode)),
);

for (const [i, button] of languageButtons.entries()) {
  button.dataset.language = MAIN_MODES[i];
  button.textContent = modeLabel(MAIN_MODES[i]);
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
  showKeyButton.textContent = show ? t("Verbergen", "Hide") : t("Zeigen", "Show");
});

byId("get-api-key").addEventListener("click", () => {
  invoke("open_url", { url: "https://console.groq.com/keys" });
});

copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(transcript);
  copyButton.textContent = t("Kopiert", "Copied");
  setTimeout(() => (copyButton.textContent = t("Text kopieren", "Copy text")), 1600);
});

byId("open-settings").addEventListener("click", () => openSettings(true));
byId("close-settings").addEventListener("click", () => openSettings(false));
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !sheet.inert) {
    openSettings(false);
  }
});

byId("minimize").addEventListener("click", () => getCurrentWindow().minimize());
byId("close").addEventListener("click", () => getCurrentWindow().close());

window.addEventListener("focus", () => refreshMicrophones(microphoneSelect.value));

listen("recording-start", (event) => {
  if (event.payload?.locked) {
    showLocked();
  } else {
    setState("recording");
    showReadout(t("Loslassen, dann wird der Text eingefügt.", "Let go and the text is typed for you."));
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

function wake() {
  document.body.classList.add("awake");
  meter.start();
  orb.start();
  verifyApiKey();
}

// The orb only runs while the window is visible. The key is re-checked each
// time, so its state is always current without a manual test click.
listen("settings-shown", wake);
listen("settings-hidden", () => {
  document.body.classList.remove("awake");
  meter.stop();
  orb.stop();
});

const config = await invoke("get_config");
apiKeyInput.value = config.api_key;
hotkeySelect.value = config.hotkey;
mouseButtonSelect.value = config.mouse_button;
autostartInput.checked = config.autostart;
remoteTypingInput.checked = config.remote_typing;
setState("idle");
renderLanguage(config.language);
renderCaps();
showReadout();
await refreshMicrophones(config.microphone);

// On first launch the window is already open before this page has loaded.
if (await getCurrentWindow().isVisible()) {
  wake();
}
