export const WIDTH = 1200,
  HEIGHT = 640,
  GROUND = 565,
  MAX_AMMO = 18;
export const CITY_X = [210, 335, 460, 740, 865, 990];
export const BATTERY_X = [90, 600, 1110];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function moveToward(point, target, speed, dt) {
  const d = distance(point, target),
    step = Math.max(0, speed * dt);
  if (d <= step) return { x: target.x, y: target.y, arrived: true };
  return {
    x: point.x + ((target.x - point.x) * step) / d,
    y: point.y + ((target.y - point.y) * step) / d,
    arrived: false,
  };
}
export function explosionRadius(age, maxRadius = 74) {
  if (age < 0 || age >= 1.85) return 0;
  if (age < 0.35) return (maxRadius * age) / 0.35;
  if (age < 1.05) return maxRadius;
  return (maxRadius * (1.85 - age)) / 0.8;
}
export function createState() {
  return {
    phase: "ready",
    score: 0,
    wave: 0,
    cities: CITY_X.map((x) => ({ x, y: GROUND, alive: true })),
    batteries: BATTERY_X.map((x) => ({
      x,
      y: GROUND - 7,
      ammo: MAX_AMMO,
      reload: 0,
    })),
    selected: 1,
    enemies: [],
    interceptors: [],
    explosions: [],
    particles: [],
    spawnRemaining: 0,
    spawnTimer: 0,
    intermission: 0,
    kills: 0,
  };
}
export function startWave(s) {
  s.wave++;
  s.phase = "playing";
  s.spawnRemaining = 9 + s.wave * 3;
  s.spawnTimer = 1.1;
  for (const b of s.batteries) {
    b.ammo = MAX_AMMO;
    b.reload = 0;
  }
}
export function launch(s, target) {
  const b = s.batteries[s.selected];
  if (s.phase !== "playing" || b.ammo <= 0) return false;
  const aim = {
    x: Math.max(10, Math.min(WIDTH - 10, target.x)),
    y: Math.max(25, Math.min(GROUND - 45, target.y)),
  };
  b.ammo--;
  s.interceptors.push({
    x: b.x,
    y: b.y,
    start: { x: b.x, y: b.y },
    target: aim,
    trail: [],
  });
  return true;
}
function blast(s, x, y, chain = 0, friendly = true) {
  s.explosions.push({
    x,
    y,
    age: 0,
    maxRadius: friendly ? 74 : 38,
    chain,
    friendly,
  });
}
function sparks(s, x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2,
      v = 30 + Math.random() * 100;
    s.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.6 + Math.random() * 0.6,
      color,
    });
  }
}
export function update(s, dt, rng = Math.random) {
  if (s.phase !== "playing" && s.phase !== "intermission") return [];
  dt = Math.max(0, Math.min(dt, 0.05));
  const events = [];
  for (const b of s.batteries) {
    b.reload += dt;
    if (b.reload >= 2.5) {
      b.ammo = Math.min(MAX_AMMO, b.ammo + 1);
      b.reload = 0;
    }
  }
  for (const e of s.explosions) e.age += dt;
  s.explosions = s.explosions.filter((e) => e.age < 1.85);
  if (s.phase === "intermission") {
    s.intermission -= dt;
    if (s.intermission <= 0) {
      startWave(s);
      events.push("wave");
    }
  } else {
    s.spawnTimer -= dt;
    if (s.spawnRemaining > 0 && s.spawnTimer <= 0) {
      const targets = s.cities
        .map((c, i) => (c.alive ? i : -1))
        .filter((i) => i >= 0);
      if (targets.length) {
        const city = targets[Math.floor(rng() * targets.length)];
        const x = 30 + rng() * (WIDTH - 60);
        s.enemies.push({
          x,
          y: -10,
          start: { x, y: -10 },
          target: { x: s.cities[city].x, y: GROUND },
          city,
          speed: 35 + s.wave * 7 + rng() * 12,
          split: s.wave >= 4 && rng() < 0.18,
          trail: [],
        });
      }
      s.spawnRemaining--;
      s.spawnTimer =
        Math.max(0.25, 1.35 - s.wave * 0.075) * (0.65 + rng() * 0.7);
    }
  }
  for (const m of s.interceptors) {
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 12) m.trail.shift();
    const p = moveToward(m, m.target, 650, dt);
    Object.assign(m, p);
    if (p.arrived) {
      m.dead = true;
      blast(s, m.x, m.y);
      events.push("blast");
    }
  }
  s.interceptors = s.interceptors.filter((m) => !m.dead);
  const children = [];
  for (const m of s.enemies) {
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 30) m.trail.shift();
    Object.assign(m, moveToward(m, m.target, m.speed, dt));
    const hit = s.explosions.find(
      (e) =>
        e.friendly && distance(m, e) <= explosionRadius(e.age, e.maxRadius),
    );
    if (hit) {
      m.dead = true;
      s.kills++;
      s.score += 100 + Math.min(hit.chain, 5) * 25;
      blast(s, m.x, m.y, hit.chain + 1);
      sparks(s, m.x, m.y, "#ffb56a", 8);
      events.push("hit");
      continue;
    }
    if (m.arrived) {
      m.dead = true;
      blast(s, m.x, m.y, 0, false);
      sparks(s, m.x, m.y, "#ff6a72", 24);
      const c = s.cities[m.city];
      if (c.alive) {
        c.alive = false;
        events.push("city");
      }
      continue;
    }
    if (m.split && m.y > 180) {
      m.split = false;
      const targets = s.cities
        .map((c, i) => (c.alive ? i : -1))
        .filter((i) => i >= 0);
      if (targets.length) {
        const city = targets[Math.floor(rng() * targets.length)];
        children.push({
          ...m,
          start: { x: m.x, y: m.y },
          target: { x: s.cities[city].x, y: GROUND },
          city,
          speed: m.speed * 1.15,
          trail: [],
          split: false,
        });
        events.push("split");
      }
    }
  }
  s.enemies = s.enemies.filter((m) => !m.dead).concat(children);
  for (const p of s.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 50 * dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);
  if (!s.cities.some((c) => c.alive)) {
    s.phase = "over";
    events.push("over");
  } else if (
    s.phase === "playing" &&
    s.spawnRemaining === 0 &&
    s.enemies.length === 0
  ) {
    s.phase = "intermission";
    s.intermission = 4;
    s.score += s.cities.filter((c) => c.alive).length * 250;
    events.push("clear");
  }
  return events;
}
