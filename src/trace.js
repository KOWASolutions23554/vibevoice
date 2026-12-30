// The voice trace: bars driven by the real microphone level, so a dead mic is
// visible as a flat line. Shared by the settings window and the overlay.

const { invoke } = window.__TAURI__.core;

const TICK_MS = 50;
const BAR = 3;
const GAP = 2;
const FLOOR_DB = -56;
const CEIL_DB = -16;

function toHeight(level) {
  const db = 20 * Math.log10(Math.max(level, 1e-6));
  return Math.min(1, Math.max(0, (db - FLOOR_DB) / (CEIL_DB - FLOOR_DB)));
}

export function createTrace(canvas, onLevel = () => {}) {
  const context = canvas.getContext("2d");
  let bars = [];
  let timer = null;
  let busy = false;
  let phase = 0;

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = window.devicePixelRatio;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.scale(scale, scale);
    context.fillStyle = getComputedStyle(canvas).color;

    const count = Math.floor((width + GAP) / (BAR + GAP));
    bars = bars.slice(-count);
    for (let i = 0; i < count; i++) {
      const value = bars[bars.length - count + i] ?? 0;
      const size = Math.max(BAR, value * height);
      // While transcribing, a highlight runs along the settled line.
      const distance = Math.abs(i - (phase % (count + 12)) + 6);
      context.globalAlpha = busy ? Math.max(0.25, 1 - distance / 6) : value > 0 ? 1 : 0.35;
      context.beginPath();
      context.roundRect(i * (BAR + GAP), (height - size) / 2, BAR, size, BAR / 2);
      context.fill();
    }
  }

  async function tick() {
    if (busy) {
      bars = bars.map((value) => (value < 0.02 ? 0 : value * 0.7));
      phase += 1.5;
    } else {
      const level = await invoke("mic_level");
      if (busy || timer === null) return;
      bars.push(toHeight(level));
      onLevel(level);
    }
    draw();
  }

  return {
    start() {
      busy = false;
      timer ??= setInterval(tick, TICK_MS);
    },
    settle() {
      busy = true;
      phase = 0;
      timer ??= setInterval(tick, TICK_MS);
    },
    stop() {
      clearInterval(timer);
      timer = null;
      busy = false;
      bars = [];
    },
  };
}

export function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
