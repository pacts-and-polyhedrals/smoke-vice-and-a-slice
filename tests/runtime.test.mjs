import test from "node:test";
import assert from "node:assert/strict";
import { addons } from "./fixtures/adapter.mjs";
const NS = "smoke-vice-and-a-slice";
let seq = 0;
class Collection extends Array {
  get(id) {
    return this.find((x) => x.id === id);
  }
}
class Doc {
  constructor(data = {}) {
    Object.assign(this, data);
    this.id ??= data._id ?? "doc" + ++seq;
    this.flags ??= {};
    this.system ??= { cash: 1000, states: {} };
    this.items ??= new Collection();
    this.name ??= this.id;
  }
  getFlag(ns, k) {
    return this.flags[ns]?.[k];
  }
  testUserPermission(u) {
    return u.isGM || u.id === this.owner;
  }
  async update(p) {
    if (this.fail && Object.keys(p).includes("system.cash")) {
      this.fail = false;
      throw Error("injected disconnected document write");
    }
    for (let [k, v] of Object.entries(p)) {
      let parts = k.split("."),
        o = this;
      while (parts.length > 1) {
        let key = parts.shift();
        o[key] ??= {};
        o = o[key];
      }
      let last = parts[0];
      if (last.startsWith("-=")) delete o[last.slice(2)];
      else o[last] = v;
    }
    return this;
  }
  toObject() {
    const { actor, parent, ...data } = this;
    return structuredClone(data);
  }
  async deleteEmbeddedDocuments(type, ids) {
    if (this.failDelete) {
      this.failDelete = false;
      throw Error("injected travel interruption");
    }
    let target = type === "Token" ? this.tokens : this.items;
    for (let id of ids) {
      let i = target.findIndex((t) => t.id === id);
      if (i >= 0) target.splice(i, 1);
    }
  }
  async createEmbeddedDocuments(type, ds) {
    let docs = ds.map(
      (d) => new Doc({ ...d, parent: this, actor: game.actors.get(d.actorId) }),
    );
    (type === "Token" ? this.tokens : this.items).push(...docs);
    return docs;
  }
}
const gm = { id: "gm", isGM: true, active: true },
  u1 = { id: "u1", isGM: false },
  u2 = { id: "u2", isGM: false };
globalThis.game = {
  users: new Collection(gm, u1, u2),
  user: gm,
  system: { id: "the-smoke", version: "0.5.27-rc.14" },
  smoke: { addons },
  journal: new Collection(),
  actors: new Collection(),
  scenes: new Collection(),
  time: {
    worldTime: 0,
    async advance(n) {
      this.worldTime += n;
    },
  },
  settings: {
    values: new Map(),
    get(ns, k) {
      return this.values.get(k) ?? (k === "timePolicy" ? "record" : {});
    },
    async set(ns, k, v) {
      this.values.set(k, v);
      return v;
    },
  },
  paused: false,
};
game.users.activeGM = gm;
globalThis.foundry = {
  applications: { api: { ApplicationV2: class {} } },
  utils: {
    randomID: () => ("id" + ++seq).padEnd(20, "x"),
    escapeHTML: (x) => x,
  },
};
globalThis.Roll = class {
  async evaluate() {
    return { total: 30 };
  }
};
globalThis.Hooks = { callAll() {} };
globalThis.ui = { notifications: { error() {} } };
globalThis.JournalEntry = {
  implementation: {
    create: async (data) => {
      let d = new Doc(data);
      game.journal.push(d);
      return d;
    },
  },
};
const rt = await import("../module/runtime.mjs");
await rt.loadAdapter();
function actor(id, owner) {
  let a = new Doc({
    id,
    owner,
    type: "character",
    name: id,
    system: { cash: 1000, states: { onARoll: false, offGame: false } },
  });
  game.actors.push(a);
  return a;
}
const a = actor("alice", "u1"),
  b = actor("bob", "u2");
let scene = new Doc({
  id: "scene",
  grid: { size: 100 },
  walls: [],
  tokens: new Collection(),
});
game.scenes.push(scene);
for (let ac of [a, b])
  scene.tokens.push(
    new Doc({
      id: "t" + ac.id,
      actorId: ac.id,
      actor: ac,
      actorLink: true,
      width: 1,
      height: 1,
      x: 100,
      y: 100,
      parent: scene,
    }),
  );
let prop = new Doc({
  id: "prop",
  width: 0.7,
  height: 0.7,
  x: 200,
  y: 100,
  parent: scene,
  flags: {
    [NS]: {
      placement: {
        activities: Array.from(
          { length: 55 },
          (_, i) => "vs" + String(i + 1).padStart(2, "0"),
        ),
        fictional: true,
      },
    },
  },
});
scene.tokens.push(prop);
let n = 0;
async function request(ac, type, extra = {}) {
  let cmd = {
    id: ("command" + ++n).padEnd(20, "x"),
    type,
    sceneId: scene.id,
    propId: prop.id,
    tokenId: "t" + ac.id,
    ...extra,
  };
  await rt.receive(ac, { flags: { [NS]: { request: cmd } } }, ac.owner);
  return { ...ac.getFlag(NS, "responses")[cmd.id], cmd };
}
function truth(id) {
  return game.journal.get(id).getFlag(NS, "truth");
}
async function lobby(activityId, practice = false, stake = 0) {
  let r = await request(a, "create", { activityId, practice, stake });
  assert.equal(r.error, null);
  return r.result.sessionId;
}
async function ready(ac, id) {
  let r = await request(ac, "ready", {
    sessionId: id,
    revision: truth(id).revision,
  });
  assert.equal(r.error, null);
}
async function start(id) {
  return request(a, "start", { sessionId: id, revision: truth(id).revision });
}
test("physical range, linked resources, elevation and walls", () => {
  let t = scene.tokens.get("talice");
  assert.equal(rt.physicalProblem(scene, t, prop), null);
  t.x = 1000;
  assert.match(rt.physicalProblem(scene, t, prop), /Stand beside/);
  t.x = 100;
  t.actorLink = false;
  assert.match(rt.physicalProblem(scene, t, prop), /linked/);
  t.actorLink = true;
  t.elevation = 3;
  assert.match(rt.physicalProblem(scene, t, prop), /another level/);
  t.elevation = 0;
  scene.walls = [{ c: [190, 0, 190, 300], move: 1 }];
  assert.match(rt.physicalProblem(scene, t, prop), /wall/);
  scene.walls = [];
});
test("actual updater identity rejects another owner; no caller userId trust", async () => {
  let cmd = {
    id: "forgedcommand0000",
    type: "create",
    activityId: "vs01",
    practice: true,
    stake: 0,
    sceneId: "scene",
    tokenId: "talice",
    propId: "prop",
    userId: "u1",
  };
  await rt.receive(a, { flags: { [NS]: { request: cmd } } }, "u2");
  assert.match(a.getFlag(NS, "responses")[cmd.id].error, /owner/);
});
test("funded two-PC darts: accepted terms, debit, result, payout and replay", async () => {
  let before = a.system.cash + b.system.cash,
    id = await lobby("vs01", false, 5);
  let join = await request(b, "join", {
    sessionId: id,
    revision: truth(id).revision,
  });
  assert.equal(join.error, null);
  await ready(a, id);
  await ready(b, id);
  assert.equal((await start(id)).error, null);
  assert.equal(a.system.cash + b.system.cash, before - 12);
  let j = game.journal.get(id),
    s = structuredClone(truth(id));
  s.game.scores[0] = 40;
  s.game.visit = 40;
  await j.update({ [`flags.${NS}.truth`]: s });
  let r = await request(a, "move", {
    sessionId: id,
    revision: s.revision,
    action: "throw",
    args: { wedge: 20, ring: "double" },
  });
  assert.equal(r.error, null);
  assert.equal(truth(id).phase, "complete");
  assert.equal(a.system.cash + b.system.cash, before - 2);
  let cash = a.system.cash;
  await rt.receive(a, { flags: { [NS]: { request: r.cmd } } }, a.owner);
  assert.equal(a.system.cash, cash);
  assert.ok(rt.myViews(a).find((v) => v.sessionId === id).receipt);
});
test("crash between participant debits resumes without double debit", async () => {
  let id = await lobby("vs01", false, 2);
  await request(b, "join", { sessionId: id, revision: truth(id).revision });
  await ready(a, id);
  await ready(b, id);
  let ac = a.system.cash,
    bc = b.system.cash;
  b.fail = true;
  let r = await start(id);
  assert.match(r.error, /injected/);
  assert.equal(a.system.cash, ac - 3);
  assert.equal(b.system.cash, bc);
  await rt.recover();
  assert.equal(a.system.cash, ac - 3);
  assert.equal(b.system.cash, bc - 3);
  assert.equal(truth(id).phase, "active");
  await rt.voidSession(id, "Injected connection loss recovery test");
  assert.equal(a.system.cash, ac);
  assert.equal(b.system.cash, bc);
  await assert.rejects(() => rt.voidSession(id, "second reversal"), /terminal/);
});
test("casino outcome and settlement persist before UI with no hidden deck projection", async () => {
  await rt.fundHouse(100);
  let id = await lobby("vs14", false, 2);
  await ready(a, id);
  let r = await start(id);
  assert.equal(r.error, null);
  if (truth(id).phase === "active") {
    r = await request(a, "move", {
      sessionId: id,
      revision: truth(id).revision,
      action: "stand",
    });
    assert.equal(r.error, null);
  }
  assert.equal(truth(id).phase, "complete");
  let view = rt.myViews(a).find((v) => v.sessionId === id);
  assert.equal(view.game.deck, undefined);
  assert.ok(view.receipt.operationId);
  let cash = a.system.cash;
  await rt.recover();
  assert.equal(a.system.cash, cash);
});
test("practice can never pay wages or consume inventory", async () => {
  let id = await lobby("vs43", true, 0),
    cash = a.system.cash;
  await ready(a, id);
  await start(id);
  for (let i = 0; i < 6; i++) {
    let r = await request(a, "move", {
      sessionId: id,
      revision: truth(id).revision,
      action: "serve",
    });
    assert.equal(r.error, null);
  }
  assert.equal(truth(id).phase, "complete");
  assert.equal(a.system.cash, cash);
});
test("a player cannot move another seat or replay stale revision", async () => {
  let id = await lobby("vs01", true, 0);
  await request(b, "join", { sessionId: id, revision: truth(id).revision });
  await ready(a, id);
  await ready(b, id);
  await start(id);
  let r = await request(b, "move", {
    sessionId: id,
    revision: truth(id).revision,
    action: "throw",
    args: { wedge: 20, ring: "double" },
  });
  assert.match(r.error, /turn/);
  r = await request(a, "move", {
    sessionId: id,
    revision: 0,
    action: "throw",
    args: { wedge: 20, ring: "double" },
  });
  assert.match(r.error, /changed/);
  await rt.voidSession(id, "Clean test lobby after refused command");
});
test("private projections use owner-only Journals, not observable Actor flags", async () => {
  let id = await lobby("vs10", true, 0);
  await ready(a, id);
  await start(id);
  let viewDoc = game.journal.find(
    (j) =>
      j.getFlag(NS, "privateViewFor") === id &&
      j.getFlag(NS, "viewActor") === a.id,
  );
  assert.equal(viewDoc.ownership.default, 0);
  assert.equal(viewDoc.ownership.u1, 2);
  assert.equal(viewDoc.ownership.u2, undefined);
  assert.equal(a.getFlag(NS, "views"), undefined);
  assert.equal(viewDoc.getFlag(NS, "view").game.hands, undefined);
  assert.equal(viewDoc.getFlag(NS, "view").game.hand.length, 5);
  let pub = rt.publicSessions().find((s) => s.sessionId === id);
  assert.equal(pub.game.hand.length, 0);
  await rt.voidSession(id, "Private projection security test cleanup");
});
test("fictional sale consumes one unit before paying, and never consumes a high", async () => {
  let item = new Doc({
    id: "stock",
    name: "Fictional test stock",
    type: "drug",
    system: { quantity: 2, street: 15, value: 10 },
  });
  a.items.push(item);
  let events = [],
    iu = item.update.bind(item),
    au = a.update.bind(a);
  item.update = async (p) => {
    if ("system.quantity" in p) events.push("stock");
    return iu(p);
  };
  a.update = async (p) => {
    if ("system.cash" in p && p["system.cash"] > a.system.cash)
      events.push("payment");
    return au(p);
  };
  let r = await request(a, "create", {
    activityId: "vs44",
    practice: false,
    stake: 0,
    itemId: "stock",
  });
  assert.equal(r.error, null);
  let id = r.result.sessionId;
  await ready(a, id);
  await start(id);
  let before = a.system.cash;
  r = await request(a, "move", {
    sessionId: id,
    revision: truth(id).revision,
    action: "accept",
  });
  assert.equal(r.error, null);
  assert.equal(item.system.quantity, 1);
  assert.equal(a.system.cash, before + 15);
  assert.deepEqual(events, ["stock", "payment"]);
  assert.equal(a.items.filter((i) => i.type === "condition").length, 0);
  a.update = au;
  item.update = iu;
});

test("persistent business staged cash write recovers exactly once with owner-only views", async () => {
  const { executeBusiness, recoverBusinesses, businessRecords } = await import(
    "../module/expansion-runtime.mjs"
  );
  let created = await executeBusiness(
    a,
    {
      id: "business_create_001",
      action: "create",
      name: "Persistent Pint",
      kind: "bar",
      owner: a.id,
      sceneId: scene.id,
      propId: prop.id,
      tokenId: "talice",
    },
    gm,
    { validateLocation: rt.validateLocation },
  );
  let j = game.journal.get(created.businessId),
    before = a.system.cash;
  const c = {
    id: "business_deposit_01",
    revision: 0,
    action: "deposit",
    amount: 25,
    businessId: j.id,
  };
  a.fail = true;
  await assert.rejects(
    () => executeBusiness(a, c, u1, { validateLocation: rt.validateLocation }),
    /injected/,
  );
  assert.ok(j.getFlag(NS, "businessPending"));
  await recoverBusinesses();
  assert.equal(a.system.cash, before - 25);
  assert.equal(j.getFlag(NS, "business").cash, 25);
  await recoverBusinesses();
  await executeBusiness(a, c, u1, { validateLocation: rt.validateLocation });
  assert.equal(a.system.cash, before - 25);
  const view = game.journal.find(
    (v) =>
      v.getFlag(NS, "businessFor") === j.id &&
      v.getFlag(NS, "viewActor") === a.id,
  );
  assert.equal(view.ownership.default, 0);
  assert.equal(view.ownership.u1, 2);
  assert.equal(view.ownership.u2, undefined);
  game.user = u2;
  let guest = businessRecords(b).find((x) => x.id === j.id);
  assert.equal(guest.cash, undefined);
  game.user = gm;
  const npcStyle = actor("pat_npc_style", undefined);
  await recoverBusinesses();
  assert.ok(
    !game.journal.some((v) => v.getFlag(NS, "businessFor") === j.id && v.getFlag(NS, "viewActor") === npcStyle.id),
    "a character no player owns gets no business view",
  );
  game.actors.splice(game.actors.indexOf(npcStyle), 1);
  b.owner = undefined;
  await recoverBusinesses();
  const bobView = game.journal.find((v) => v.getFlag(NS, "businessFor") === j.id && v.getFlag(NS, "viewActor") === b.id);
  assert.deepEqual(bobView.ownership, { default: 0 }, "a player who loses a character loses its business view");
  b.owner = "u2";
  await recoverBusinesses();
});
test("live Pong accepts authenticated seat input, rejects spoofing and pauses at authority handoff", async () => {
  const net = await import("../module/network-runtime.mjs");
  const helpers = { validateLocation: rt.validateLocation };
  let out = await net.executeNetwork(
      a,
      {
        id: "network_create_001",
        action: "create",
        activityId: "vs21",
        sceneId: scene.id,
        propId: prop.id,
        tokenId: "talice",
      },
      u1,
      helpers,
    ),
    id = out.networkId;
  await net.executeNetwork(
    b,
    {
      id: "network_join_0001",
      action: "join",
      networkId: id,
      revision: 0,
      tokenId: "tbob",
    },
    u2,
    helpers,
  );
  await net.executeNetwork(
    a,
    { id: "network_start_001", action: "start", networkId: id, revision: 1 },
    u1,
    helpers,
  );
  let v = net.networkSessions().find((s) => s.id === id),
    before = v.state.py;
  net.acceptArcadeInput(
    { networkId: id, actorId: a.id, epoch: v.epoch, seq: 1, input: { down: true } },
    u2,
  );
  await net.pumpNetwork();
  v = net.networkSessions().find((s) => s.id === id);
  assert.equal(v.state.py, before);
  net.acceptArcadeInput(
    { networkId: id, actorId: a.id, epoch: v.epoch, seq: 2, input: { down: true } },
    u1,
  );
  await net.pumpNetwork();
  v = net.networkSessions().find((s) => s.id === id);
  assert.ok(v.state.py > before);
  assert.equal(v.tick, 12);
  let oldEpoch = v.epoch,
    gm2 = { id: "gm2", active: true, isGM: true };
  game.users.push(gm2);
  game.users.activeGM = gm2;
  game.user = gm2;
  await net.pumpNetwork();
  v = net.networkSessions().find((s) => s.id === id);
  assert.equal(v.phase, "paused");
  assert.notEqual(v.epoch, oldEpoch);
  assert.equal(await net.verifyNetwork(id), true);
  game.users.activeGM = gm;
  game.user = gm;
});

test("live cabinet traffic uses the socket: no per-tick document writes; forged frames and inputs are ignored", async () => {
  const net = await import("../module/network-runtime.mjs"),
    socket = await import("../module/socket.mjs"),
    helpers = { validateLocation: rt.validateLocation };
  let k = 0;
  for (const v of net.networkSessions().filter((x) => ["lobby", "running", "paused"].includes(x.phase)))
    await net.executeNetwork(a, { id: "network_close_" + ++k, action: "finish", networkId: v.id, revision: v.revision }, gm, helpers);
  const sent = [];
  game.socket = { on() {}, emit: (channel, data) => sent.push({ channel, data }) };
  let out = await net.executeNetwork(a, { id: "network_create_002", action: "create", activityId: "vs21", sceneId: scene.id, propId: prop.id, tokenId: "talice" }, u1, helpers),
    id = out.networkId;
  await net.executeNetwork(b, { id: "network_join_0002", action: "join", networkId: id, revision: 0, tokenId: "tbob" }, u2, helpers);
  await net.executeNetwork(a, { id: "network_start_002", action: "start", networkId: id, revision: 1 }, u1, helpers);
  const truth = game.journal.get(id),
    pub = game.journal.find((j) => j.getFlag(NS, "networkFor") === id);
  let writes = 0;
  for (const doc of [truth, pub, a, b]) {
    const original = doc.update.bind(doc);
    doc.update = (p) => (writes++, original(p));
  }
  const start = net.networkSessions().find((s) => s.id === id);
  socket.receiveSocket({ type: "arcadeInput", userId: "u2", networkId: id, actorId: a.id, epoch: start.epoch, seq: 10, input: { down: true } }, "u2");
  socket.receiveSocket({ type: "arcadeInput", userId: "u1", networkId: id, actorId: a.id, epoch: start.epoch, seq: 11, input: { down: true } }, "u2");
  for (let i = 0; i < 5; i++) await net.pumpNetwork();
  let v = net.networkSessions().find((s) => s.id === id);
  assert.equal(v.state.py, start.state.py, "a non-owner, or a message claiming another user, cannot steer a paddle");
  socket.receiveSocket({ type: "arcadeInput", userId: "u1", networkId: id, actorId: a.id, epoch: start.epoch, seq: 12, input: { down: true } }, "u1");
  for (let i = 0; i < 5; i++) await net.pumpNetwork();
  v = net.networkSessions().find((s) => s.id === id);
  assert.ok(v.state.py > start.state.py, "the seated owner steers over the socket");
  assert.equal(v.tick, 60, "frames carry the live tick");
  assert.equal(writes, 0, "ten broadcasts, no Actor or JournalEntry writes");
  const frames = sent.filter((x) => x.data.type === "arcadeFrame");
  assert.equal(frames.length, 10);
  assert.ok(frames.every((x) => x.channel === "module." + NS && x.data.networkId === id));
  const forged = { networkId: id, frame: { ...frames.at(-1).data.frame, revision: 99, view: { ...frames.at(-1).data.frame.view, tick: 9999, state: { ...v.state, left: 99 } } } };
  socket.receiveSocket({ type: "arcadeFrame", userId: "u1", ...forged }, "u1");
  assert.equal(net.networkSessions().find((s) => s.id === id).tick, 60, "a player cannot forge a frame");
  game.users.get("gm2") ?? game.users.push({ id: "gm2", isGM: true, active: true });
  socket.receiveSocket({ type: "arcadeFrame", userId: "gm2", ...forged }, "gm2");
  assert.equal(net.networkSessions().find((s) => s.id === id).tick, 60, "nor a GM who is not this cabinet's authority");
  const real = frames.at(-1).data.frame;
  socket.receiveSocket({ type: "arcadeFrame", userId: "gm", networkId: id, frame: { ...real, view: { ...real.view, tick: 61 } } }, "gm");
  assert.equal(net.networkSessions().find((s) => s.id === id).tick, 61, "the authority's frames reach every client");
  socket.receiveSocket({ type: "arcadeFrame", userId: "gm", networkId: id, frame: real }, "gm");
  assert.equal(net.networkSessions().find((s) => s.id === id).tick, 61, "a late, older frame never rolls the cabinet back");
  await net.executeNetwork(a, { id: "network_pause_002", action: "pause", networkId: id, revision: 2 }, u1, helpers);
  assert.ok(writes > 0, "a phase change is saved");
  assert.equal(pub.getFlag(NS, "networkPublic").phase, "paused");
  game.socket = undefined;
});
test("unregistered business and scoreboard flags cannot forge authority or mint cash", async () => {
  let fake = new Doc({
    id: "forgedledger",
    flags: {
      [NS]: {
        business: {
          revision: 0,
          cash: 10000,
          partners: { [a.id]: { role: "owner", share: 100 } },
        },
        networkPublic: {
          phase: "complete",
          verified: true,
          state: { score: 999999 },
        },
      },
    },
  });
  game.journal.push(fake);
  const cash = a.system.cash;
  let r = await request(a, "business", {
    action: "withdraw",
    businessId: fake.id,
    revision: 0,
    amount: 10,
  });
  assert.match(r.error, /Business missing/);
  assert.equal(a.system.cash, cash);
  const { networkSessions } = await import("../module/network-runtime.mjs");
  assert.ok(!networkSessions().some((x) => x.state.score === 999999));
});

test("interrupted Scene transfer recovers one linked token and ignores forged Actor journey flags", async () => {
  const { registerDocument } = await import("../module/registry.mjs"),
    { travel, recoverJourney } = await import("../module/maps.mjs");
  let destination = new Doc({
    id: "newvenue",
    width: 2400,
    height: 1800,
    grid: { size: 100 },
    walls: [],
    tokens: new Collection(),
    flags: { [NS]: { entry: { x: 400, y: 400 } } },
  });
  game.scenes.push(destination);
  await registerDocument(prop, "entrance");
  prop.flags[NS].placement.travelTo = destination.id;
  let before = a.system.cash;
  scene.failDelete = true;
  const command = {
    id: "scene_transfer_0001",
    sceneId: scene.id,
    propId: prop.id,
    tokenId: "talice",
  };
  await assert.rejects(
    () => travel(a, command, { validateLocation: rt.validateLocation }),
    /interruption/,
  );
  assert.equal(destination.tokens.length, 1);
  assert.ok(scene.tokens.get("talice"));
  await recoverJourney(a);
  assert.equal(destination.tokens.length, 1);
  assert.equal(scene.tokens.get("talice"), undefined);
  assert.equal(destination.tokens[0].actorId, a.id);
  assert.equal(destination.tokens[0].actorLink, true);
  assert.equal(a.system.cash, before);
  await travel(a, command, { validateLocation: rt.validateLocation });
  assert.equal(destination.tokens.length, 1);
  a.flags[NS].journey = {
    source: scene.id,
    token: "tbob",
    destination: destination.id,
    newToken: "hacked",
  };
  await recoverJourney(a);
  assert.ok(scene.tokens.get("tbob"));
  assert.equal(destination.tokens.length, 1);
});
