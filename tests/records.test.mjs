// 0.3.0: records live in one folder, finished ones are tidied, and receipt flags stop growing.
import test from "node:test";
import assert from "node:assert/strict";
const NS = "smoke-vice-and-a-slice";
let n = 0;
class Doc {
  constructor({ flags = {}, type, created = ++n, ...rest } = {}) {
    Object.assign(this, rest);
    this.id ??= "j" + n;
    this.flags = { [NS]: flags };
    this.type = type;
    this._stats = { createdTime: created };
  }
  getFlag(ns, k) {
    return this.flags[ns]?.[k];
  }
}
const registry = {};
const settings = new Map([["expansionRegistry", registry], ["recordsKept", 5]]);
globalThis.game = {
  user: { id: "gm", isGM: true },
  journal: [],
  actors: [],
  folders: [],
  settings: {
    get: (ns, k) => settings.get(k),
    set: async (ns, k, v) => settings.set(k, v),
  },
};
const created = [];
globalThis.Folder = {
  implementation: {
    create: async (d) => {
      const f = new Doc({ flags: d.flags[NS], type: d.type, name: d.name });
      game.folders.push(f);
      game.folders.get = (id) => game.folders.find((x) => x.id === id);
      return f;
    },
  },
};
globalThis.JournalEntry = {
  implementation: {
    create: async (d) => (created.push(d), d),
    deleteDocuments: async (ids) => {
      game.journal = game.journal.filter((j) => !ids.includes(j.id));
    },
  },
};
const { createRecord, recordFolder } = await import("../module/registry.mjs");
const { prunable, pruneRecords, keepCount } = await import("../module/records.mjs");
const { trimPatch } = await import("../module/ledger.mjs");

test("every record goes in one GM folder, created once", async () => {
  const [a, b] = await Promise.all([createRecord({ name: "one" }), createRecord({ name: "two" })]);
  assert.equal(game.folders.length, 1, "two records at once still make one folder");
  assert.equal(game.folders[0].name, "Vice & A Slice — records");
  assert.ok(a.folder && a.folder === b.folder);
  assert.equal(await recordFolder(), a.folder);
  game.user = { id: "p1", isGM: false };
  assert.equal(await recordFolder(), null, "players never create folders");
  game.user = { id: "gm", isGM: true };
});

function session(phase, at, extra = {}) {
  const j = new Doc({ flags: { privateSession: true, truth: { phase, start: at, receipt: phase === "complete" ? { at } : undefined }, ...extra } });
  const view = new Doc({ flags: { privateViewFor: j.id, viewActor: "alice" } }),
    pub = new Doc({ flags: { publicFor: j.id } });
  game.journal.push(j, view, pub);
  return j;
}
function cabinet(phase, extra = {}) {
  const j = new Doc({ flags: { networkTruth: { phase, ...extra } } }),
    pub = new Doc({ flags: { networkFor: j.id, networkPublic: { phase } } });
  registry[j.id] = "network";
  registry[pub.id] = "networkPublic";
  game.journal.push(j, pub);
  return j;
}

test("finished records beyond the kept number are removed with their views; nothing unfinished is", async () => {
  game.journal = [];
  assert.equal(keepCount(), 5);
  const finished = [];
  for (let i = 0; i < 9; i++) finished.push(session(i % 3 === 0 ? "cancelled" : "complete", 100 + i));
  const live = session("active", 1),
    lobby = session("lobby", 2),
    stuck = session("complete", 0, { pending: { id: "op" } });
  const proof = cabinet("complete");
  const t = new Doc({ flags: { tournament: { matches: [{ id: "m", sessionId: proof.id }] } } });
  registry[t.id] = "tournament";
  game.journal.push(t);
  const bracket = cabinet("complete", { tournamentId: t.id });
  const running = cabinet("running");
  const oldCabinets = [];
  for (let i = 0; i < 22; i++) oldCabinets.push(cabinet(i % 2 ? "complete" : "abandoned"));
  for (let i = 0; i < 12; i++) {
    const trip = new Doc({ flags: { journey: { complete: true } } });
    registry[trip.id] = "journey";
    game.journal.push(trip);
  }
  const openTrip = new Doc({ flags: { journey: { complete: false } } });
  registry[openTrip.id] = "journey";
  game.journal.push(openTrip);

  const doomed = new Set(prunable().map((d) => d.id));
  for (const j of finished.slice(0, 4)) {
    assert.ok(doomed.has(j.id), "older finished games go");
    assert.ok(game.journal.filter((v) => v.getFlag(NS, "privateViewFor") === j.id || v.getFlag(NS, "publicFor") === j.id).every((v) => doomed.has(v.id)), "with every view");
  }
  for (const j of finished.slice(4)) assert.ok(!doomed.has(j.id), "the five newest stay");
  for (const j of [live, lobby, stuck, proof, bracket, running, t, openTrip]) assert.ok(!doomed.has(j.id), "unfinished, pending, proof and brackets stay");
  assert.equal(oldCabinets.filter((j) => doomed.has(j.id)).length, 2, "cabinets keep 4 × 5 = 20");
  assert.equal(game.journal.filter((j) => j.getFlag(NS, "journey") && doomed.has(j.id)).length, 2, "trips keep 2 × 5 = 10");

  const before = game.journal.length;
  const { removed } = await pruneRecords();
  assert.equal(removed, doomed.size);
  assert.equal(game.journal.length, before - removed);
  assert.ok([...doomed].every((id) => !(id in settings.get("expansionRegistry"))), "and leave the authority registry");
  assert.equal(prunable().length, 0, "a second pass removes nothing");
});

test("receipt trimming keeps the newest and drops the oldest in the same write", () => {
  const money = {};
  for (let i = 0; i < 50; i++) money["op" + i] = { delta: 1, at: 1000 + i };
  money.late = { delta: 1, at: 5000 };
  money.early = { delta: 1, at: 1 };
  const patch = trimPatch(money, "flags.x.money", 50, (v) => v.at);
  assert.deepEqual(Object.keys(patch).sort(), ["flags.x.money.-=early", "flags.x.money.-=op0", "flags.x.money.-=op1"].sort(), "52 + the new one: 3 oldest go, 49 + new = 50");
  assert.deepEqual(trimPatch({ a: 1 }, "p", 50), {}, "nothing to trim");
  const ordered = trimPatch({ a: 1, b: 1, c: 1 }, "p", 2);
  assert.deepEqual(Object.keys(ordered), ["p.-=a", "p.-=b"], "insertion order when there is no timestamp");
});
