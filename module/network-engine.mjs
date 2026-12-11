import { newArcade, updateArcade, ARCADE_TYPES } from "./arcade.mjs";
import { advancePong } from "./pong.mjs";
export const NETWORK_TYPES = ["pong", ...ARCADE_TYPES];
export function seeded(seed) {
  let n = seed >>> 0;
  const r = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  r.state = () => n;
  return r;
}
export function sanitizeInput(x = {}) {
  let out = {};
  for (let k of [
    "left",
    "right",
    "up",
    "down",
    "fire",
    "jump",
    "reload",
    "tapLeft",
    "tapRight",
    "tapDown",
  ])
    if (x[k] === true) out[k] = true;
  for (let [k, max] of [["pointerX", 640]])
    if (Number.isFinite(x[k])) out[k] = Math.max(0, Math.min(max, x[k]));
  if (x.click && Number.isFinite(x.click.x) && Number.isFinite(x.click.y))
    out.click = {
      x: Math.max(0, Math.min(640, x.click.x)),
      y: Math.max(0, Math.min(360, x.click.y)),
    };
  return out;
}
export function freshRun(type, seed = 1) {
  if (!NETWORK_TYPES.includes(type))
    throw Error("Unsupported network cabinet.");
  const r = seeded(seed),
    state =
      type === "pong"
        ? {
            x: 320,
            y: 180,
            vx: 260,
            vy: 90,
            py: 180,
            ai: 180,
            left: 0,
            right: 0,
            over: false,
            serve: 0,
          }
        : newArcade(type, r);
  return {
    version: 1,
    type,
    seed: seed >>> 0,
    rng: r.state(),
    tick: 0,
    state,
    trace: [],
    lastInput: null,
    verified: false,
  };
}
export function stepRun(run, inputs = [{}]) {
  if (run.state.over || run.tick >= 10800) {
    run.state.over = true;
    return run;
  }
  let input = inputs.map(sanitizeInput),
    key = JSON.stringify(input);
  if (key !== run.lastInput) {
    run.trace.push({ tick: run.tick, input: structuredClone(input) });
    run.lastInput = key;
  }
  const r = seeded(run.rng);
  if (run.type === "pong") {
    let dir = (x) => (x.down ? 1 : 0) - (x.up ? 1 : 0);
    run.state = advancePong(
      run.state,
      1 / 60,
      dir(input[0]),
      input.length > 1 ? dir(input[1]) : null,
    );
  } else {
    let merged = {};
    for (let x of input)
      for (let [k, v] of Object.entries(x))
        merged[k] = typeof v === "boolean" ? !!merged[k] || v : v;
    updateArcade(run.state, 1 / 60, merged, r);
  }
  run.rng = r.state();
  run.tick++;
  if (run.tick === 10800) run.state.over = true;
  return run;
}
export function verifyRun(run) {
  if (
    run.version !== 1 ||
    !Number.isSafeInteger(run.tick) ||
    run.tick < 0 ||
    run.tick > 10800 ||
    run.trace.length > 10800
  )
    return false;
  let replay = freshRun(run.type, run.seed),
    i = 0,
    input = [{}];
  for (let t = 0; t < run.tick; t++) {
    while (i < run.trace.length && run.trace[i].tick === t)
      input = run.trace[i++].input;
    stepRun(replay, input);
  }
  return (
    replay.rng === run.rng &&
    JSON.stringify(replay.state) === JSON.stringify(run.state) &&
    i === run.trace.length
  );
}
