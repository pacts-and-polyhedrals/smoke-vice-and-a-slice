// 0.3.0-alpha.1: The Smoke integration goes through game.smoke.addons (system 0.5.27-rc.14+), not private files or a
// pinned system build; the props register with the system's right-click menu instead of patching Token.
import test from "node:test";
import assert from "node:assert/strict";
import { addons, registered } from "./fixtures/adapter.mjs";
const NS = "smoke-vice-and-a-slice";
const hooks = {};
globalThis.Hooks = {
  on: (n, f) => (hooks[n] ??= []).push(f),
  once: (n, f) => (hooks[n] ??= []).push(f),
  callAll() {},
};
globalThis.foundry = {
  applications: { api: { ApplicationV2: class {} } },
  utils: { randomID: () => "x".repeat(20), escapeHTML: (x) => x, debounce: (f) => f },
};
globalThis.ui = { notifications: { warn() {}, error() {}, info() {} } };
const gm = { id: "gm", isGM: true, active: true },
  player = { id: "p1", isGM: false };
globalThis.game = {
  system: { id: "the-smoke", version: "0.5.27-rc.13" },
  users: Object.assign([gm, player], { activeGM: gm, get: (id) => [gm, player].find((u) => u.id === id) }),
  user: gm,
  journal: [],
  actors: [],
  scenes: [],
  folders: [],
  settings: { get: () => ({}), register() {}, registerMenu() {} },
  keybindings: { register() {} },
  modules: new Map([[NS, { id: NS, version: "0.3.0-alpha.1" }]]),
  socket: { on() {}, emit() {} },
};
const rt = await import("../module/runtime.mjs");

test("refuses a Smoke build without the add-on API, with an update message", async () => {
  assert.equal(rt.allowedBuild(), false);
  await assert.rejects(rt.loadAdapter(), /0\.5\.27-rc\.14 or newer/);
  game.smoke = { addons: { ...addons, apiVersion: 0 } };
  assert.equal(rt.allowedBuild(), false, "an older API version is refused");
  game.system = { id: "another-system", version: "1.0.0" };
  game.smoke = { addons };
  assert.equal(rt.allowedBuild(), false, "another game system is refused");
  assert.match(rt.unsupportedMessage(), /needs The Smoke game system/);
});

test("any Smoke build that offers add-on API 1 works, with no version pin", async () => {
  for (const version of ["0.5.27-rc.14", "0.5.28", "0.6.0"]) {
    game.system = { id: "the-smoke", version };
    game.smoke = { addons };
    assert.equal(rt.allowedBuild(), true, version);
  }
  const deps = await rt.loadAdapter();
  assert.equal(deps.prepareRoll, addons.rolls.prepare);
  assert.equal(deps.venueProblem, addons.venues.problem);
  assert.equal(deps.withActionLocks, addons.locks.run);
  assert.equal(deps.venueCatalog, addons.venues.catalog);
});

test("props register with The Smoke's right-click menu; no Token patch", async () => {
  class Token {
    _onClickRight() {}
    _canHUD() {}
  }
  const before = { right: Token.prototype._onClickRight, hud: Token.prototype._canHUD };
  globalThis.CONFIG = { Token: { objectClass: Token } };
  globalThis.canvas = { tokens: { placeables: [] } };
  const main = await import("../module/main.mjs");
  for (const f of hooks.init) f();
  for (const f of hooks.ready) await f();
  (await import("../module/network-runtime.mjs")).stopNetworkHost();
  assert.equal(Token.prototype._onClickRight, before.right);
  assert.equal(Token.prototype._canHUD, before.hud);
  const provider = registered.get(NS);
  assert.ok(provider, "registered with game.smoke.addons.interactions");
  const prop = { getFlag: (ns, k) => (ns === NS && k === "placement" ? { activities: ["vs01"] } : undefined) };
  const other = { getFlag: () => undefined };
  assert.equal(provider.matches(prop, player), true);
  assert.equal(provider.matches(other, player), false);
  assert.deepEqual(
    provider.actions(prop, player).map((a) => a.title),
    ["Games & Events", "Watch / Resume games", "Rules & Prices", "Business ledger & tickets", "Network arcade / Spectate"],
  );
  assert.ok(provider.actions(prop, gm).some((a) => a.title === "Configure activities"), "GM gets the setup entry");
  assert.ok(provider.actions(prop, player).every((a) => typeof a.fn === "function" && a.icon));
  assert.equal(typeof main.propActions, "function");
});

test("the toolbar button is added from init, once, and opens the hub once per press", () => {
  const controls = { tokens: { tools: { select: {}, target: {} } } };
  for (const f of hooks.getSceneControlButtons) f(controls);
  for (const f of hooks.getSceneControlButtons) f(controls);
  const tool = controls.tokens.tools.viceAndSlice;
  assert.ok(tool && tool.button && tool.order === 3);
  assert.equal(tool.onClick, undefined, "onChange only: Foundry 13+ fires it for button tools");
  const legacy = [{ name: "token", tools: [] }];
  for (const f of hooks.getSceneControlButtons) f(legacy);
  assert.equal(legacy[0].tools.length, 1);
});

test("the hub redraws only for changes it shows", async () => {
  const { affectsHub } = await import("../module/main.mjs");
  const mine = { type: "character", testUserPermission: (u) => u.id === "p1" },
    theirs = { type: "character", testUserPermission: () => false };
  game.user = player;
  assert.equal(affectsHub(mine, { system: { cash: 40 } }), true, "my Dough");
  assert.equal(affectsHub(mine, { system: { resources: { health: { value: 3 } } } }), false, "my HP: not shown in the hub");
  assert.equal(affectsHub(theirs, { system: { cash: 40 } }), false, "someone else's Dough");
  assert.equal(affectsHub(mine, { flags: { [NS]: { request: {} } } }), false, "command traffic");
  assert.equal(affectsHub(mine, { flags: { [NS]: { responses: {}, "-=money": null } } }), false, "receipts and replies");
  assert.equal(affectsHub(mine, { flags: { [NS]: { daily: {} } } }), true, "a daily reward used");
  game.user = gm;
  assert.equal(affectsHub(theirs, { system: { cash: 1 } }), true, "the GM sees everyone's Dough");
});
