import test from "node:test";
import assert from "node:assert/strict";
// Renderer classes can be loaded against a minimal ApplicationV2. Tests exercise pure physics/state.
globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
const { ARCADE_TYPES, newArcade, updateArcade } = await import(
  "../module/arcade.mjs"
);
const { advancePong } = await import("../module/pong.mjs");
for (const type of ARCADE_TYPES)
  test(`direct ${type}: serializable bounded simulation, real input, no campaign balance fields`, () => {
    let s = newArcade(type, () => 0.4);
    for (let i = 0; i < 1200 && !s.over; i++) {
      updateArcade(
        s,
        1 / 60,
        {
          right: i % 240 < 120,
          left: i % 240 >= 120,
          up: true,
          fire: true,
          jump: true,
          tapRight: i % 60 === 0,
          tapDown: i % 10 === 0,
          click: i % 60 === 0 ? { x: 300, y: 200 } : null,
        },
        () => 0.4,
      );
      for (let [k, v] of Object.entries(s))
        if (typeof v === "number")
          assert.ok(Number.isFinite(v), `${type}.${k} not finite`);
    }
    assert.equal(s.cash, undefined);
    assert.equal(s.payout, undefined);
    assert.ok(s.time > 0);
    assert.doesNotThrow(() => JSON.stringify(s));
  });
test("Pong scores one goal and serves toward the side that missed", () => {
  let s = {
    x: -2,
    y: 180,
    vx: -200,
    vy: 0,
    py: 180,
    ai: 180,
    left: 0,
    right: 0,
    over: false,
  };
  let n = advancePong(s, 1 / 60, 0);
  assert.equal(n.right, 1);
  assert.equal(n.left, 0);
  assert.ok(n.vx > 0);
  assert.equal(s.right, 0, "pure transition");
});
test("direct snake eats a ticket, refuses reversing and ends at the wall", () => {
  let s = newArcade("snake", () => 0.4);
  for (let i = 0; i < 5; i++) updateArcade(s, 0.05, { left: true }, () => 0.4);
  assert.deepEqual(s.dir, [1, 0]);
  for (let i = 0; i < 100 && !s.over; i++) updateArcade(s, 0.05, {}, () => 0.4);
  assert.ok(s.score >= 10);
  assert.equal(s.over, true);
});
test("gallery reload and friendly-fire feedback", () => {
  let s = newArcade("gallery", () => 0.1);
  updateArcade(s, 0.02, {}, () => 0.1);
  assert.equal(s.objects.length, 1);
  let target = s.objects[0],
    before = s.lives;
  updateArcade(s, 0.02, { click: { x: target.x, y: target.y } }, () => 0.1);
  assert.equal(s.lives, before - 1);
  assert.equal(s.ammo, 5);
  updateArcade(s, 0.02, { reload: true }, () => 0.1);
  assert.equal(s.ammo, 6);
});
