// Polls the real microphone level while something on screen shows it.

const { invoke } = window.__TAURI__.core;

const TICK_MS = 50;
const FLOOR_DB = -56;
const CEIL_DB = -16;

function toHeight(level) {
  const db = 20 * Math.log10(Math.max(level, 1e-6));
  return Math.min(1, Math.max(0, (db - FLOOR_DB) / (CEIL_DB - FLOOR_DB)));
}

// Calls onLevel(height 0..1, raw level) until stop() is called.
export function createMeter(onLevel) {
  let timer = null;

  async function tick() {
    const level = await invoke("mic_level");
    if (timer !== null) {
      onLevel(toHeight(level), level);
    }
  }

  return {
    start() {
      timer ??= setInterval(tick, TICK_MS);
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
}

export function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
