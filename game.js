import {
  WIDTH,
  HEIGHT,
  GROUND,
  MAX_AMMO,
  createState,
  startWave,
  launch,
  update,
  explosionRadius,
} from "./engine.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d");
let state = createState(),
  paused = false,
  aim = { x: WIDTH / 2, y: HEIGHT / 2 },
  last = 0,
  clock = 0,
  sound = false,
  audio = null,
  best = 0,
  announceTimer = 0;
try {
  best = Number(localStorage.getItem("skyshield-best")) || 0;
} catch {}
const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;
const stars = Array.from({ length: 85 }, (_, i) => ({
  x: (i * 193.71 + 73) % WIDTH,
  y: (i * 73.93 + 19) % 420,
  r: i % 5 === 0 ? 1.4 : 0.7,
}));
function text(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}
function tone(freq = 400, duration = 0.12, type = "sine", gain = 0.035) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      Math.max(30, freq * 0.3),
      audio.currentTime + duration,
    );
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duration);
  } catch {}
}
function announce(message) {
  $("announcement").textContent = message;
  announceTimer = 3;
}
function showOverlay(
  label,
  title,
  copy,
  button,
  note = "CLICK / TAP TO FIRE · A / S / D TO SELECT",
) {
  $("overlay-label").textContent = label;
  $("overlay-title").textContent = title;
  $("overlay-copy").textContent = copy;
  $("start").innerHTML = `${button} <span>↗</span>`;
  $("overlay-note").textContent = note;
  $("overlay").classList.remove("hidden");
}
function begin() {
  state = createState();
  startWave(state);
  paused = false;
  document.body.classList.remove("paused");
  $("overlay").classList.add("hidden");
  text("pause", "PAUSE ␣");
  announce("WAVE 01 / HOLD THE LINE");
  canvas.focus();
  tone(500, 0.2);
}
function saveBest() {
  if (state.score > best) {
    best = state.score;
    try {
      localStorage.setItem("skyshield-best", String(best));
    } catch {}
  }
}
function selectBattery(index) {
  state.selected = index;
}
function togglePause() {
  if (state.phase === "ready" || state.phase === "over") return;
  paused = !paused;
  document.body.classList.toggle("paused", paused);
  text("pause", paused ? "RESUME ␣" : "PAUSE ␣");
  if (paused)
    showOverlay(
      "DEFENSE NETWORK ON HOLD",
      "Take a breath.",
      "Your cities will be here when you return.",
      "RESUME DEFENSE",
      "SPACE / CLICK RESUME TO CONTINUE",
    );
  else {
    $("overlay").classList.add("hidden");
    canvas.focus();
  }
}
$("start").addEventListener("click", () => {
  if (paused) togglePause();
  else begin();
});
$("pause").addEventListener("click", togglePause);
$("restart").addEventListener("click", () => {
  saveBest();
  begin();
});
$("sound").addEventListener("click", () => {
  sound = !sound;
  $("sound").setAttribute("aria-pressed", String(sound));
  text("sound", sound ? "SOUND ON" : "SOUND OFF");
  tone(700, 0.15);
});
document
  .querySelectorAll(".battery")
  .forEach((el) =>
    el.addEventListener("click", () =>
      selectBattery(Number(el.dataset.battery)),
    ),
  );
function pointer(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) * WIDTH) / rect.width,
    y: ((event.clientY - rect.top) * HEIGHT) / rect.height,
  };
}
canvas.addEventListener("pointermove", (event) => {
  aim = pointer(event);
});
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  canvas.focus();
  aim = pointer(event);
  if (!paused && launch(state, aim)) tone(650, 0.09, "triangle");
  else if (!paused && state.phase === "playing")
    tone(100, 0.08, "square", 0.015);
});
window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (event.code === "Space") {
    event.preventDefault();
    togglePause();
  } else if (["a", "s", "d"].includes(key)) {
    event.preventDefault();
    selectBattery({ a: 0, s: 1, d: 2 }[key]);
  } else if (key === "r") {
    saveBest();
    begin();
  } else if (event.key === "Enter" && state.phase === "ready") begin();
});
document.addEventListener("visibilitychange", () => {
  if (
    document.hidden &&
    !paused &&
    (state.phase === "playing" || state.phase === "intermission")
  )
    togglePause();
});
function hud() {
  text("score", String(state.score).padStart(6, "0"));
  text("wave", String(Math.max(1, state.wave)).padStart(2, "0"));
  text("cities", String(state.cities.filter((c) => c.alive).length));
  text("best", String(best).padStart(6, "0"));
  document.querySelectorAll(".battery").forEach((el, i) => {
    const b = state.batteries[i],
      selected = state.selected === i;
    el.classList.toggle("selected", selected);
    el.setAttribute("aria-pressed", String(selected));
    el.querySelector(".ammo-track>span").style.width =
      `${(b.ammo / MAX_AMMO) * 100}%`;
    el.querySelector(".battery-meta b").textContent = `${b.ammo} / ${MAX_AMMO}`;
    el.querySelector("i").textContent = b.ammo ? "READY" : "RELOADING";
  });
}
function line(points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}
function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
}
function render() {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#091525");
  sky.addColorStop(0.72, "#112538");
  sky.addColorStop(1, "#142d39");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = "#24435433";
  ctx.lineWidth = 0.6;
  for (let x = 0; x <= WIDTH; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GROUND);
    ctx.stroke();
  }
  for (let y = 25; y < GROUND; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }
  for (const s of stars)
    circle(
      s.x,
      s.y,
      s.r,
      `rgba(164,205,224,${0.25 + (Math.sin(clock * 0.4 + s.x) * 0.1 + 0.15)})`,
    );
  circle(1005, 100, 30, "#b3d8df10");
  circle(1005, 100, 23, "#b3d8df14");
  circle(1012, 94, 22, "#0b1928");
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? "#102434" : "#122c3d";
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    for (let x = 0; x <= WIDTH; x += 35) {
      const y =
        GROUND -
        30 -
        layer * 15 -
        Math.abs(
          Math.sin(x * 0.008 + layer * 2) * Math.cos(x * 0.003 + layer),
        ) *
          90;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WIDTH, GROUND);
    ctx.fill();
  }
  ctx.fillStyle = "#091421";
  for (let i = 0; i < 65; i++) {
    const x = i * 19,
      h = 12 + Math.abs(Math.sin(i * 9.7)) * 34;
    ctx.fillRect(x, GROUND - h, 14, h);
  }
  ctx.fillStyle = "#09121b";
  ctx.fillRect(0, GROUND, WIDTH, HEIGHT - GROUND);
  line(
    [
      { x: 0, y: GROUND },
      { x: WIDTH, y: GROUND },
    ],
    "#3c718044",
  );
  state.cities.forEach((c, index) => {
    if (!c.alive) {
      ctx.fillStyle = "#27323b";
      ctx.fillRect(c.x - 27, GROUND - 5, 54, 5);
      for (let i = 0; i < 4; i++)
        ctx.fillRect(c.x - 24 + i * 14, GROUND - 7 - (i % 2) * 4, 8, 8);
      return;
    }
    const heights = [24, 38, 50, 32, 23];
    for (let j = 0; j < 5; j++) {
      const x = c.x - 28 + j * 12,
        h = heights[(j + index) % 5];
      ctx.fillStyle = "#284759";
      ctx.fillRect(x, GROUND - h, 10, h);
      ctx.fillStyle = "#75eed977";
      for (let y = GROUND - h + 5; y < GROUND - 6; y += 8) {
        ctx.fillRect(x + 2, y, 2, 3);
        if ((j + y) % 3) ctx.fillRect(x + 6, y, 2, 3);
      }
    }
    ctx.fillStyle = "#8aa8b6";
    ctx.font = "8px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`CITY 0${index + 1}`, c.x, GROUND + 20);
    circle(c.x, GROUND + 31, 2, "#75eed9");
  });
  state.batteries.forEach((b, i) => {
    const selected = i === state.selected;
    ctx.fillStyle = selected ? "#416c72" : "#263e50";
    ctx.beginPath();
    ctx.moveTo(b.x - 30, GROUND);
    ctx.lineTo(b.x - 20, GROUND - 18);
    ctx.lineTo(b.x + 20, GROUND - 18);
    ctx.lineTo(b.x + 30, GROUND);
    ctx.closePath();
    ctx.fill();
    const angle = Math.atan2(aim.y - b.y, aim.x - b.x);
    line(
      [
        { x: b.x, y: GROUND - 13 },
        {
          x: b.x + Math.cos(angle) * 24,
          y: GROUND - 13 + Math.sin(angle) * 24,
        },
      ],
      selected ? "#75eed9" : "#6a8c9c",
      5,
    );
    ctx.font = "9px monospace";
    ctx.fillStyle = selected ? "#75eed9" : "#637e93";
    ctx.textAlign = "center";
    ctx.fillText(["[ A ]", "[ S ]", "[ D ]"][i], b.x, GROUND + 22);
    if (selected) {
      ctx.strokeStyle = "#75eed933";
      ctx.beginPath();
      ctx.ellipse(b.x, GROUND, 42, 8, 0, Math.PI, 0);
      ctx.stroke();
    }
  });
  for (const m of state.enemies) {
    line([m.start, { x: m.x, y: m.y }], "#ff6a7225");
    line(m.trail, "#ff8f7f", 1.5);
    circle(m.x, m.y, 2.3, "#ffdbb9");
    if (m.split) {
      ctx.strokeStyle = "#ffb56a";
      ctx.strokeRect(m.x - 4, m.y - 4, 8, 8);
    }
  }
  for (const m of state.interceptors) {
    line(m.trail, "#75eed9aa", 2);
    circle(m.x, m.y, 2.5, "#d4fff3");
    ctx.strokeStyle = "#75eed955";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m.target.x - 4, m.target.y - 4);
    ctx.lineTo(m.target.x + 4, m.target.y + 4);
    ctx.moveTo(m.target.x + 4, m.target.y - 4);
    ctx.lineTo(m.target.x - 4, m.target.y + 4);
    ctx.stroke();
  }
  for (const e of state.explosions) {
    const r = explosionRadius(e.age, e.maxRadius),
      fade = Math.min(1, (1.85 - e.age) * 1.5);
    const gradient = ctx.createRadialGradient(
      e.x,
      e.y,
      0,
      e.x,
      e.y,
      Math.max(1, r),
    );
    gradient.addColorStop(
      0,
      e.friendly
        ? `rgba(190,255,223,${fade * 0.45})`
        : `rgba(255,150,100,${fade * 0.5})`,
    );
    gradient.addColorStop(0.75, `rgba(255,179,95,${fade * 0.15})`);
    gradient.addColorStop(1, "rgba(255,179,95,0)");
    circle(e.x, e.y, r, gradient);
    ctx.strokeStyle = e.friendly
      ? `rgba(255,198,120,${fade * 0.9})`
      : `rgba(255,105,105,${fade})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.stroke();
    if (e.chain > 1 && e.age < 0.7) {
      ctx.font = "10px monospace";
      ctx.fillStyle = "#ffcd95";
      ctx.textAlign = "center";
      ctx.fillText(`CHAIN +${Math.min(e.chain - 1, 5) * 25}`, e.x, e.y - r - 8);
    }
  }
  if (!reducedMotion)
    for (const p of state.particles) circle(p.x, p.y, 1.4, p.color);
  if (state.phase === "playing" && !paused) {
    ctx.strokeStyle = "#75eed9aa";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 12, 0, Math.PI * 2);
    ctx.moveTo(aim.x - 19, aim.y);
    ctx.lineTo(aim.x - 7, aim.y);
    ctx.moveTo(aim.x + 7, aim.y);
    ctx.lineTo(aim.x + 19, aim.y);
    ctx.moveTo(aim.x, aim.y - 19);
    ctx.lineTo(aim.x, aim.y - 7);
    ctx.moveTo(aim.x, aim.y + 7);
    ctx.lineTo(aim.x, aim.y + 19);
    ctx.stroke();
  }
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
  last = now;
  if (!paused) {
    clock += dt;
    const events = update(state, dt);
    for (const event of events) {
      if (event === "blast") tone(150, 0.3, "sine", 0.045);
      if (event === "hit") tone(260, 0.08, "triangle", 0.018);
      if (event === "city") tone(60, 0.5, "sawtooth", 0.025);
      if (event === "clear") {
        saveBest();
        announce(
          `WAVE CLEAR / +${state.cities.filter((c) => c.alive).length * 250} CITY BONUS`,
        );
      }
      if (event === "wave")
        announce(
          `WAVE ${String(state.wave).padStart(2, "0")} / ${state.wave >= 4 ? "SPLIT WARHEADS DETECTED" : "HOLD THE LINE"}`,
        );
      if (event === "over") {
        saveBest();
        showOverlay(
          "DEFENSE NETWORK LOST",
          "The horizon went dark.",
          `You scored ${state.score.toLocaleString()} points and reached wave ${state.wave}. You intercepted ${state.kills} missiles. The next watch is yours.`,
          "DEPLOY AGAIN",
        );
      }
    }
    if (announceTimer > 0) {
      announceTimer -= dt;
      if (announceTimer <= 0) $("announcement").textContent = "";
    }
  }
  render();
  hud();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
