import test from "node:test";
import assert from "node:assert/strict";
import {
  createState,
  startWave,
  launch,
  update,
  moveToward,
  explosionRadius,
  MAX_AMMO,
} from "../engine.js";
test("interceptors arrive without overshooting their target", () => {
  assert.deepEqual(moveToward({ x: 0, y: 0 }, { x: 3, y: 4 }, 100, 0.1), {
    x: 3,
    y: 4,
    arrived: true,
  });
});
test("launches consume ammunition, clamp ground targets, and reject empty batteries", () => {
  const s = createState();
  assert.equal(launch(s, { x: 500, y: 200 }), false);
  startWave(s);
  assert.equal(launch(s, { x: -200, y: 900 }), true);
  assert.deepEqual(s.interceptors[0].target, { x: 10, y: 520 });
  assert.equal(s.batteries[1].ammo, MAX_AMMO - 1);
  s.batteries[1].ammo = 0;
  assert.equal(launch(s, { x: 500, y: 200 }), false);
});
test("blast radius grows, holds, then expires", () => {
  assert.equal(explosionRadius(0), 0);
  assert.equal(explosionRadius(0.5), 74);
  assert.ok(explosionRadius(1.5) < 74);
  assert.equal(explosionRadius(2), 0);
});
test("a missile interception awards score and creates a chain blast", () => {
  const s = createState();
  startWave(s);
  s.spawnTimer = 100;
  s.explosions.push({
    x: 200,
    y: 200,
    age: 0.4,
    maxRadius: 74,
    friendly: true,
    chain: 2,
  });
  s.enemies.push({
    x: 205,
    y: 200,
    start: { x: 205, y: 0 },
    target: { x: 205, y: 565 },
    speed: 40,
    city: 0,
    trail: [],
  });
  const events = update(s, 0.01);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.score, 150);
  assert.ok(events.includes("hit"));
  assert.equal(s.explosions.at(-1).chain, 3);
});
test("ground impacts destroy cities and losing the last city ends the game", () => {
  const s = createState();
  startWave(s);
  s.spawnTimer = 100;
  for (let i = 1; i < s.cities.length; i++) s.cities[i].alive = false;
  s.enemies.push({
    x: 210,
    y: 564,
    start: { x: 210, y: 0 },
    target: { x: 210, y: 565 },
    speed: 100,
    city: 0,
    trail: [],
  });
  const events = update(s, 0.05);
  assert.equal(s.phase, "over");
  assert.ok(events.includes("over"));
  assert.equal(s.cities[0].alive, false);
});
test("clearing a wave adds surviving-city bonus and refills ammunition for next wave", () => {
  const s = createState();
  startWave(s);
  s.spawnRemaining = 0;
  s.batteries[0].ammo = 0;
  assert.ok(update(s, 0.01).includes("clear"));
  assert.equal(s.score, 1500);
  for (let i = 0; i < 81; i++) update(s, 0.05);
  assert.equal(s.wave, 2);
  assert.equal(s.batteries[0].ammo, MAX_AMMO);
});
test("ready state does not spawn enemies or advance explosions", () => {
  const s = createState();
  assert.deepEqual(update(s, 10), []);
  assert.equal(s.wave, 0);
  assert.equal(s.enemies.length, 0);
});
