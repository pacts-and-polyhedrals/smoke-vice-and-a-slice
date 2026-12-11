import test from "node:test";
import assert from "node:assert/strict";
globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
const { freshRun, stepRun, verifyRun, NETWORK_TYPES, sanitizeInput } =
  await import("../module/network-engine.mjs");
for (let type of NETWORK_TYPES)
  test(`network ${type}: deterministic two-seat replay and tamper rejection`, () => {
    let s = freshRun(type, 1234567);
    for (let i = 0; i < 600 && !s.state.over; i++)
      stepRun(s, [
        { right: i % 120 < 60, up: true, fire: true, tapLeft: i % 60 === 0 },
        { left: i % 120 >= 60, down: true, fire: true },
      ]);
    let persisted = JSON.parse(JSON.stringify(s));
    assert.equal(verifyRun(persisted), true);
    persisted.state.x += 1;
    assert.equal(verifyRun(persisted), false);
  });
test("Pong second paddle uses player input instead of NPC tracking", () => {
  let s = freshRun("pong", 1),
    y = s.state.ai;
  stepRun(s, [{}, { down: true }]);
  assert.ok(s.state.ai > y);
  let n = freshRun("pong", 1);
  stepRun(n, [{}, {}]);
  assert.equal(n.state.ai, y);
});
test("input whitelist drops client scores, clocks, prototypes and invalid geometry", () => {
  assert.deepEqual(
    sanitizeInput({
      score: 999,
      dt: 20,
      left: "yes",
      right: true,
      pointerX: Infinity,
      click: { x: -50, y: 999 },
    }),
    { right: true, click: { x: 0, y: 360 } },
  );
});
test("resumed serialized runs preserve RNG and exact replay", () => {
  let a = freshRun("orbital", 723);
  for (let i = 0; i < 120; i++) stepRun(a, [{ up: true, fire: true }]);
  let b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 120; i++) {
    stepRun(a, [{ left: true, fire: true }]);
    stepRun(b, [{ left: true, fire: true }]);
  }
  assert.deepEqual(a, b);
  assert.ok(verifyRun(b));
});
