// The glass orb: its liquid is moved by the real microphone level and its fill
// shows the state. Drawn on the GPU and only while start()ed.

const VERTEX = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform float size, time, level, fill, busy, alarm;

float wave(float x, float t) {
  float calm = 0.018 * sin(x * 3.0 + t * 1.3) + 0.010 * sin(x * 5.3 - t * 1.7);
  float voice = 0.50 * sin(x * 6.0 + t * 7.0) + 0.32 * sin(x * 10.0 - t * 9.0)
              + 0.18 * sin(x * 17.0 + t * 13.0);
  float swirl = busy * 0.22 * x * sin(t * 3.4);
  return calm + level * 0.34 * voice * (1.0 - x * x * 0.7) + swirl;
}

float bubble(vec2 p, float seed, float speed) {
  float life = fract(time * speed + seed);
  vec2 at = vec2(0.55 * sin(seed * 39.0) + 0.05 * sin(time * 2.0 + seed * 20.0), life * 1.7 - 0.95);
  float r = 0.022 + 0.022 * fract(seed * 7.3);
  float d = length(p - at) / r;
  return (smoothstep(1.0, 0.85, d) * 0.25 + smoothstep(0.25, 0.0, abs(d - 0.85)) * 0.5)
       * smoothstep(0.0, 0.15, life);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - size) / size / 0.94;
  float angle = atan(p.y, p.x);
  float radius = 1.0 - 0.02 * level + 0.02 * level * sin(angle * 3.0 + time * 5.0);
  vec2 s = p / radius;
  float d = length(s);
  float edge = 3.0 / size;
  float inside = smoothstep(1.0 + edge, 1.0 - edge, d);
  if (inside <= 0.0) { gl_FragColor = vec4(0.0); return; }

  float z = sqrt(max(0.0, 1.0 - d * d));
  float rim = pow(1.0 - z, 2.6);

  // Empty glass: almost clear in the middle, denser towards the rim.
  vec3 color = mix(vec3(1.0), vec3(0.72, 0.87, 0.77), rim);
  float alpha = 0.20 + 0.62 * rim;

  // Liquid, looked at slightly from above and bent by the glass.
  vec2 q = s * (1.0 + 0.10 * (1.0 - z)) / 0.93;
  float ball = smoothstep(1.0 + edge * 2.0, 1.0 - edge * 2.0, length(s) / 0.93);
  float halfWidth = sqrt(max(0.02, 1.0 - fill * fill));
  float across = clamp(q.x / halfWidth, -1.0, 1.0);
  float arc = 0.17 * halfWidth * sqrt(1.0 - across * across);
  float front = fill + wave(q.x, time) - arc;
  float back = fill + 0.6 * wave(q.x * 0.9 + 0.7, time + 1.5) + arc;
  float body = smoothstep(edge, -edge, q.y - front) * ball;
  float top = smoothstep(edge, -edge, q.y - max(back, front)) * ball * (1.0 - body);

  vec3 deep = mix(vec3(0.020, 0.170, 0.100), vec3(0.330, 0.090, 0.050), alarm);
  vec3 mid = mix(vec3(0.050, 0.390, 0.235), vec3(0.640, 0.230, 0.140), alarm);
  vec3 lit = mix(vec3(0.480, 0.760, 0.580), vec3(0.960, 0.640, 0.500), alarm);

  float depth = clamp((front - q.y) * 0.75, 0.0, 1.0);
  vec3 liquid = mix(mid * 1.25, deep, smoothstep(0.0, 1.0, depth) * 0.75 + rim * 0.25);
  // Light gathers at the bottom, opposite the lamp.
  liquid += lit * (0.50 + 0.22 * level) * exp(-4.2 * dot(q - vec2(0.24, -0.80), q - vec2(0.24, -0.80)));
  liquid += lit * 0.55 * smoothstep(0.035, 0.0, front - q.y);
  float bubbles = 0.0;
  for (int i = 0; i < 7; i++) {
    float n = float(i);
    bubbles += bubble(q, 0.137 + n * 0.143, 0.16 + 0.05 * mod(n, 3.0));
  }
  liquid += lit * bubbles * (0.35 + busy * 0.65);

  vec3 surface = mix(mid * 1.5, lit, 0.55 + 0.35 * across);
  color = mix(color, surface, top * 0.88);
  alpha = mix(alpha, 0.92, top);
  color = mix(color, liquid, body);
  alpha = mix(alpha, 0.97, body);

  // Glass on top of everything: rim light, window reflection, counter light.
  float ring = smoothstep(0.90, 0.975, d) * smoothstep(1.0, 0.975, d);
  float white = ring * (0.35 + 0.65 * smoothstep(-0.6, 0.9, s.y - s.x * 0.5));
  vec2 w = mat2(0.80, 0.60, -0.60, 0.80) * (s - vec2(-0.40, 0.56));
  white += 0.85 * smoothstep(1.0, 0.55, length(w / vec2(0.34, 0.135)));
  white += 0.35 * smoothstep(1.0, 0.0, length(s - vec2(-0.72, 0.18)) / 0.07);
  float low = smoothstep(0.86, 0.91, d) * smoothstep(0.95, 0.91, d);
  white += 0.55 * low * smoothstep(0.55, 1.0, dot(normalize(s + 0.0001), normalize(vec2(0.55, -0.83))));
  white = clamp(white, 0.0, 1.0);
  color = mix(color, vec3(1.0), white);
  alpha = max(alpha, white);

  // A thin dark line keeps the glass readable on white.
  float outline = smoothstep(0.965, 1.0, d) * 0.35;
  color = mix(color, vec3(0.05, 0.32, 0.20), outline);
  alpha = max(alpha, outline);

  gl_FragColor = vec4(color, 1.0) * alpha * inside;
}`;

// hears: whether the voice moves the liquid in this state.
const LOOKS = {
  idle: { hears: true, fill: -0.12, busy: 0, alarm: 0 },
  recording: { hears: true, fill: 0.42, busy: 0, alarm: 0 },
  locked: { hears: true, fill: 0.42, busy: 0, alarm: 0 },
  transcribing: { fill: 0.1, busy: 1, alarm: 0 },
  error: { fill: -0.42, busy: 0, alarm: 1 },
};

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export function createOrb(canvas) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true });
  // Without a GPU the app stays fully usable, just without the orb.
  if (!gl) {
    return { start() {}, stop() {}, setState() {}, setLevel() {} };
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name) => gl.getUniformLocation(program, name);
  const locations = {
    size: uniform("size"),
    time: uniform("time"),
    level: uniform("level"),
    fill: uniform("fill"),
    busy: uniform("busy"),
    alarm: uniform("alarm"),
  };

  const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");
  const now = { ...LOOKS.idle, level: 0 };
  let target = LOOKS.idle;
  let level = 0;
  let frame = null;
  let last = 0;
  let time = 0;

  function draw(timestamp) {
    const step = Math.min(0.05, (timestamp - last) / 1000);
    last = timestamp;
    time += stillness.matches ? 0 : step;

    const ease = 1 - Math.exp(-step * 6);
    for (const key of ["fill", "busy", "alarm"]) {
      now[key] += (target[key] - now[key]) * ease;
    }
    now.level += (level - now.level) * (1 - Math.exp(-step * 14));

    const size = Math.round(canvas.clientWidth * window.devicePixelRatio);
    if (canvas.width !== size) {
      canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
    gl.uniform1f(locations.size, size);
    gl.uniform1f(locations.time, time);
    for (const key of ["level", "fill", "busy", "alarm"]) {
      gl.uniform1f(locations[key], now[key]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frame = requestAnimationFrame(draw);
  }

  return {
    start() {
      frame ??= requestAnimationFrame(draw);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = null;
      level = 0;
    },
    setState(state) {
      target = LOOKS[state];
      if (!target.hears) {
        level = 0;
      }
    },
    setLevel(value) {
      if (target.hears) {
        level = value;
      }
    },
  };
}
