import { travel, recoverJourney } from "./maps.mjs";
import { createRecord } from "./registry.mjs";
import { pruneRecords } from "./records.mjs";
import { executeBusiness, recoverBusinesses } from "./expansion-runtime.mjs";
import { executeNetwork } from "./network-runtime.mjs";
import { NS, ACTIVITIES, activity } from "./catalog.mjs";
import {
  createGame,
  stepGame,
  publicGame,
  copy,
  pick,
  QUESTIONS,
  cardName,
  dartsChoice,
  farkleScore,
  statForAction,
} from "./engines.mjs";
import {
  Mutex,
  trimPatch,
  applyDelta,
  applyItem,
  reserveCost,
  maxHouseReturn,
  validateTerms,
  planMoney,
} from "./ledger.mjs";
const queue = new Mutex();
let deps = null;
const pending = new Map();
export const leader = () =>
  game.users.activeGM ??
  game.users
    .filter((u) => u.active && u.isGM)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
export const isLeader = () => leader()?.id === game.user.id;
export const owned = (actor) =>
  actor?.type === "character" &&
  (game.user.isGM || actor.testUserPermission(game.user, "OWNER"));
const stamp = () => Number(game.time.worldTime || 0),
  id = () => foundry.utils.randomID(20),
  esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const json = (x) => JSON.stringify(x);
const sessions = () =>
  game.journal.filter((j) => j.getFlag(NS, "privateSession"));
const state = (j) => j.getFlag(NS, "truth");
// The Smoke's add-on API (0.5.27-rc.14+). No private system imports and no pinned build: a newer Smoke works for as long
// as it offers this API version.
export const REQUIRED_ADDON_API = 1;
const addonAPI = () =>
  game.system?.id === "the-smoke" ? game.smoke?.addons : null;
export const allowedBuild = () =>
  Number(addonAPI()?.apiVersion || 0) >= REQUIRED_ADDON_API;
export const unsupportedMessage = () =>
  game.system?.id !== "the-smoke"
    ? "Vice & A Slice needs The Smoke game system."
    : `Vice & A Slice needs The Smoke 0.5.27-rc.14 or newer (add-on API ${REQUIRED_ADDON_API}). This world runs ${game.system.version}; update the system.`;
export async function loadAdapter() {
  if (!allowedBuild()) throw Error(unsupportedMessage());
  if (!deps) {
    const api = addonAPI();
    deps = {
      prepareRoll: api.rolls.prepare,
      venueProblem: api.venues.problem,
      mapIdOf: api.venues.mapIdOf,
      venueCatalog: api.venues.catalog,
      withActionLocks: api.locks.run,
    };
  }
  return deps;
}
export function segmentCross(a, b, c, d) {
  const orient = (p, q, r) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return (
    orient(a, b, c) * orient(a, b, d) < 0 &&
    orient(c, d, a) * orient(c, d, b) < 0
  );
}
export function physicalProblem(scene, token, prop, reach = 2.4) {
  if (
    !scene ||
    !token ||
    !prop ||
    prop.hidden ||
    token.hidden ||
    token.actor?.id !== token.actorId
  )
    return "Move your linked character beside the activity.";
  if (!token.actorLink)
    return "Use a linked character token so money and kit refer to the character.";
  let g = scene.grid.size || 100,
    centre = (t) => [t.x + (t.width * g) / 2, t.y + (t.height * g) / 2],
    a = centre(token),
    b = centre(prop);
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) / g > reach)
    return "Stand beside this activity (within 2.4 squares).";
  if (Number(token.elevation || 0) !== Number(prop.elevation || 0))
    return "This activity is on another level.";
  for (let wall of scene.walls || []) {
    if (wall.door && wall.ds === 1) continue;
    if (wall.move === 0) continue;
    if (segmentCross(a, b, wall.c.slice(0, 2), wall.c.slice(2, 4)))
      return "A wall or closed door blocks this activity.";
  }
  return null;
}
export async function validateLocation(actor, payload, record = null) {
  const scene = game.scenes.get(payload.sceneId),
    token = scene?.tokens.get(payload.tokenId),
    prop = scene?.tokens.get(payload.propId);
  if (!token || token.actor?.id !== actor.id)
    throw Error("Choose your own character on the activity map.");
  const flag = prop?.getFlag(NS, "placement");
  if (!flag) throw Error("Choose a Vice & A Slice activity object.");
  if (record && record.propId !== prop.id)
    throw Error("Return to this game’s activity object.");
  const problem = physicalProblem(scene, token, prop, flag.reach || 2.4);
  if (problem) throw Error(problem);
  if (flag.closed) throw Error("This activity is closed.");
  const adapter = await loadAdapter();
  if (flag.counterKey) {
    let p = adapter.venueProblem(actor, flag.counterKey, {
      token,
      ignoreLocation: true,
    });
    if (p) throw Error(p);
  }
  return { scene, token, prop, placement: flag };
}
const hiddenDoc = async (name, flag) =>
  createRecord({
    name,
    ownership: { default: 0 },
    flags: { [NS]: flag },
    pages: [],
  });
async function bank() {
  let j = game.journal.find((j) => j.getFlag(NS, "bank"));
  if (!j)
    j = await hiddenDoc("Vice & A Slice — House Bank", {
      bank: true,
      balance: 0,
      operations: {},
      reservations: {},
    });
  return j;
}
async function bankChange(op, delta, reservation = null) {
  let j = await bank(),
    ops = j.getFlag(NS, "operations") || {};
  if (ops[op]) return;
  let b = j.getFlag(NS, "balance") || 0;
  if (!Number.isSafeInteger(delta) || b + delta < 0)
    throw Error(
      "The house bank cannot cover this operation. Ask the GM to fund the house.",
    );
  let patch = {
    ...trimPatch(ops, `flags.${NS}.operations`, 200),
    [`flags.${NS}.balance`]: b + delta,
    [`flags.${NS}.operations.${op}`]: { delta, at: stamp() },
  };
  if (reservation)
    patch[`flags.${NS}.reservations.${reservation.id}`] = reservation;
  await j.update(patch);
}
// Foundry Roll evaluation is async. Precompute an authoritative pool per command and persist the chosen state before writes.
async function context(actor, gameState, action) {
  const stat = statForAction(gameState, action);
  let total = null;
  if (stat) {
    const prep = deps.prepareRoll(actor, stat, {
      tn: 13,
      vehicle: false,
      hustle: 0,
      context: { kind: "vice" },
    });
    total = Number((await new Roll(prep.built.formula).evaluate()).total);
  }
  const npc = Number((await new Roll("1d6x=6 + 1d6x=6 + 3").evaluate()).total);
  return {
    random,
    roll: (requested, tn, mod = 0) => {
      if (requested !== stat || total == null)
        throw Error("Activity skill mapping is incomplete.");
      return { total: total + mod };
    },
    npcRoll: () => npc,
    questions: QUESTIONS,
  };
}
async function npcContext() {
  const total = Number(
    (await new Roll("1d6x=6 + 1d6x=6 + 3").evaluate()).total,
  );
  const defence = Number(
    (await new Roll("1d6x=6 + 1d6x=6 + 3").evaluate()).total,
  );
  return {
    random,
    roll: () => ({ total }),
    npcRoll: () => defence,
    questions: QUESTIONS,
  };
}
function aiCommand(g) {
  switch (g.type) {
    case "darts": {
      let left = g.scores[g.turn];
      return ["throw", dartsChoice(left)];
    }
    case "pool":
    case "snooker":
      return ["pot", { ball: 7 }];
    case "air":
      return [["left", "centre", "right"][pick(random, 3)], {}];
    case "football":
      return ["shoot", {}];
    case "shove":
      return ["precise", { bed: g.marks[g.turn].findIndex((n) => n < 3) + 1 }];
    case "bowling":
      return ["straight", {}];
    case "liar": {
      let count = g.counts.reduce((a, b) => a + b, 0);
      if (
        g.bid &&
        (g.bid.quantity >= Math.max(2, count / 3) || random() < 0.25)
      )
        return ["call", {}];
      return [
        "bid",
        {
          quantity: g.bid ? g.bid.quantity + 1 : 1,
          face: g.bid ? g.bid.face : pick(random, 6) + 1,
        },
      ];
    }
    case "farkle":
      if (!g.dice.length) return ["roll", {}];
      if (!g.kept.length) {
        let inds = g.dice
          .map((d, i) => (d === 1 || d === 5 ? i : -1))
          .filter((i) => i >= 0);
        if (!inds.length && farkleScore(g.dice)) inds = g.dice.map((_, i) => i);
        if (!inds.length) {
          const face = g.dice.find(
            (d) => g.dice.filter((x) => x === d).length >= 3,
          );
          inds = g.dice
            .map((d, i) => (d === face ? i : -1))
            .filter((i) => i >= 0);
        }
        return ["keep", { indices: inds }];
      }
      return [
        g.turnScore + (farkleScore(g.kept.map((i) => g.dice[i])) || 0) >= 300
          ? "bank"
          : "roll",
        {},
      ];
    case "domino": {
      let h = g.hands[g.turn],
        i = h.findIndex(
          (t) =>
            !g.ends.length || t.includes(g.ends[0]) || t.includes(g.ends[1]),
        );
      return i < 0
        ? ["draw", {}]
        : [
            "play",
            {
              index: i,
              side:
                !g.ends.length || h[i].includes(g.ends[1]) ? "right" : "left",
            },
          ];
    }
    case "tennis":
      return [["baseline", "net", "lob"][pick(random, 3)], {}];
    default:
      return ["concede", {}];
  }
}
async function runAI(g) {
  for (
    let i = 0;
    i < 80 && g.phase === "active" && g.players[g.turn].npc;
    i++
  ) {
    const [action, args] = aiCommand(g);
    g = stepGame(g, g.players[g.turn].id, action, args, await npcContext());
  }
  return g;
}
async function publish(j) {
  let s = state(j);
  for (let seat of s.seats) {
    let actor = game.actors.get(seat.id);
    if (!actor) continue;
    let view = {
      sessionId: j.id,
      activityId: s.activityId,
      host: s.host,
      phase: s.phase,
      terms: s.terms,
      seats: s.seats,
      sceneId: s.sceneId,
      propId: s.propId,
      revision: s.revision,
      game: s.game ? publicGame(s.game, seat.id) : null,
      result: s.result || null,
      start: s.start,
      minutes: activity(s.activityId)?.minutes,
      receipt: s.receipt || null,
      mode: "Character Play",
    };
    const ownership = { default: 0 };
    for (const user of game.users)
      if (actor.testUserPermission(user, "OWNER")) ownership[user.id] = 2;
    let privateView = game.journal.find(
      (v) =>
        v.getFlag(NS, "viewActor") === actor.id &&
        v.getFlag(NS, "privateViewFor") === j.id,
    );
    if (!privateView)
      privateView = await createRecord({
        name: `Vice & A Slice — ${actor.name} — ${activity(s.activityId).name}`,
        ownership,
        pages: [],
        flags: { [NS]: { viewActor: actor.id, privateViewFor: j.id } },
      });
    await privateView.update({ ownership, [`flags.${NS}.view`]: view });
  }
  let pub = game.journal.find((x) => x.getFlag(NS, "publicFor") === j.id);
  if (!pub)
    pub = await createRecord({
      name: `Vice & A Slice — ${activity(s.activityId).name}`,
      ownership: { default: 2 },
      pages: [],
      flags: { [NS]: { publicFor: j.id } },
    });
  await pub.update({
    [`flags.${NS}.view`]: {
      sessionId: j.id,
      activityId: s.activityId,
      phase: s.phase,
      seats: s.seats,
      sceneId: s.sceneId,
      propId: s.propId,
      terms: s.terms,
      revision: s.revision,
      game: s.game ? publicGame(s.game, null) : null,
    },
  });
}
async function recoverOperation(j) {
  let op = j.getFlag(NS, "pending");
  if (!op) return;
  for (let item of op.items || []) {
    let a = game.actors.get(item.actorId),
      doc = a?.items.get(item.itemId);
    if (!doc) throw Error("Reserved stock missing; GM review required.");
    await applyItem(doc, op.id, item.quantity);
  }
  for (let m of op.money || []) {
    const actor = game.actors.get(m.actorId);
    if (!actor)
      throw Error("A participant Actor is missing; GM recovery required.");
    await applyDelta(actor, op.id + "_" + m.actorId, m.delta, m.extra || {});
  }
  if (op.bank)
    await bankChange(op.id + "_bank", op.bank.delta, op.bank.reservation);
  if (op.prize) {
    let actor = game.actors.get(op.prize.actorId);
    if (!actor.items.some((i) => i.getFlag(NS, "claim") === op.id))
      await actor.createEmbeddedDocuments("Item", [
        {
          name: op.prize.name,
          type: "gear",
          img: `modules/${NS}/assets/prize.svg`,
          system: {
            value: 0,
            quantity: 1,
            description:
              "Original Vice & A Slice cosmetic. No cash resale value.",
          },
          flags: { [NS]: { claim: op.id, cosmetic: true } },
        },
      ]);
  }
  if (op.clockTarget != null && stamp() < op.clockTarget)
    await game.time.advance(op.clockTarget - stamp());
  await j.update({
    [`flags.${NS}.truth`]: op.next,
    [`flags.${NS}.history.${op.id}`]: {
      signature: op.signature,
      at: stamp(),
      result: op.result,
    },
    [`flags.${NS}.-=pending`]: null,
  });
  await publish(j);
  return op.result;
}
async function commit(j, op) {
  await j.update({ [`flags.${NS}.pending`]: op });
  return recoverOperation(j);
}
function makeOp(command, next) {
  return {
    id: command.id,
    signature: json(command),
    next,
    money: [],
    items: [],
    result: { sessionId: command.sessionId },
    bank: null,
  };
}
function seat(actor) {
  return { id: actor.id, name: actor.name };
}
function ownUser(actor, userId) {
  const u = game.users.get(userId);
  if (!u || (!actor?.testUserPermission(u, "OWNER") && !u.isGM))
    throw Error("Only the character’s owner may send this command.");
  return u;
}
async function execute(actor, cmd, userId) {
  if (!isLeader()) return;
  const requestingUser = ownUser(actor, userId);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(cmd?.id || ""))
    throw Error("Invalid command reference.");
  if (!allowedBuild()) throw Error(unsupportedMessage());
  await loadAdapter();
  if (cmd.type === "travel") return travel(actor, cmd, { validateLocation });
  if (cmd.type === "business")
    return executeBusiness(actor, cmd, requestingUser, { validateLocation });
  if (cmd.type === "network")
    return executeNetwork(actor, cmd, requestingUser, { validateLocation });
  let j = cmd.sessionId
    ? game.journal.get(cmd.sessionId)
    : sessions().find((x) => x.getFlag(NS, "createdBy") === cmd.id);
  if (j?.getFlag(NS, "pending")) await recoverOperation(j);
  let old = j?.getFlag(NS, "history")?.[cmd.id];
  if (old) {
    if (old.signature !== json(cmd)) throw Error("Conflicting command replay.");
    await publish(j);
    return old.result;
  }
  if (cmd.type === "create") {
    if (j) return { sessionId: j.id };
    const a = activity(cmd.activityId);
    if (!a) throw Error("Unknown activity.");
    const loc = await validateLocation(actor, cmd);
    if (!(loc.placement.activities || []).includes(a.id))
      throw Error("This activity is not offered here.");
    let terms = validateTerms(a, {
      practice: cmd.practice,
      stake: cmd.stake,
      fee: cmd.practice ? 0 : a.fee,
    });
    if (
      !cmd.practice &&
      a.daily &&
      actor.getFlag(NS, "daily")?.[a.id] === Math.floor(stamp() / 86400)
    )
      throw Error(
        "Already played for a reward this Watch day. Choose practice.",
      );
    if (!cmd.practice && a.engine === "deals") {
      let item = actor.items.get(cmd.itemId);
      if (item?.type !== "drug" || Number(item.system.quantity) < 1)
        throw Error("Select an owned drug Item with stock.");
      if (!loc.placement.fictional)
        throw Error("Illicit business is restricted to fictional premises.");
    }
    let s = {
      version: 1,
      activityId: a.id,
      host: actor.id,
      seats: [seat(actor)],
      terms,
      phase: "lobby",
      sceneId: cmd.sceneId,
      propId: cmd.propId,
      tokenIds: { [actor.id]: cmd.tokenId },
      start: stamp(),
      revision: 0,
      game: null,
    };
    if (a.engine === "deals") {
      let item = actor.items.get(cmd.itemId);
      s.offer = {
        actorId: actor.id,
        itemId: item?.id,
        price: cmd.practice
          ? 15
          : Math.floor(
              Number(item?.system?.street || item?.system?.value || 0),
            ),
        quantity: 1,
      };
      if (!s.offer.price)
        throw Error("This stock has no authored street value.");
    }
    j = await hiddenDoc(`VS private — ${a.name}`, {
      privateSession: true,
      createdBy: cmd.id,
      truth: s,
    });
    await publish(j);
    return { sessionId: j.id };
  }
  if (!j?.getFlag(NS, "privateSession")) throw Error("Game session not found.");
  let s = copy(state(j)),
    a = activity(s.activityId);
  if (cmd.revision !== s.revision)
    throw Error("Game changed. Refresh before choosing again.");
  if (cmd.type === "join") {
    if (s.phase !== "lobby" || s.seats.length >= 6 || !a.multiplayer)
      throw Error("This lobby cannot accept another player.");
    if (s.seats.some((x) => x.id === actor.id)) throw Error("Already seated.");
    await validateLocation(actor, cmd, s);
    s.seats.push(seat(actor));
    s.tokenIds[actor.id] = cmd.tokenId;
    s.revision++;
    let op = makeOp(cmd, s);
    return commit(j, op);
  }
  if (!s.seats.some((x) => x.id === actor.id))
    throw Error("You are not seated in this game.");
  if (cmd.type === "ready") {
    if (s.phase !== "lobby") throw Error("This game has started.");
    await validateLocation(actor, cmd, s);
    let me = s.seats.find((x) => x.id === actor.id);
    me.ready = true;
    s.revision++;
    let cost = reserveCost(a, s.terms);
    if (
      sessions().some(
        (other) =>
          other.id !== j.id &&
          ["active", "settling"].includes(state(other)?.phase) &&
          state(other)?.seats.some((p) => p.id === actor.id),
      )
    )
      throw Error("Finish your current game before accepting another seat.");
    if (Number(actor.system.cash) < cost)
      throw Error(`You need £${cost} for entry and reserve.`);
    let op = makeOp(cmd, s);
    // A ready vote is consent only; money is committed when all seats are ready and the host starts.
    return commit(j, op);
  }
  if (cmd.type === "start") {
    if (s.host !== actor.id || s.phase !== "lobby")
      throw Error("Only the host starts this lobby.");
    if (!s.seats.every((x) => x.ready))
      throw Error("Each participant must accept the terms with Ready.");
    if (s.seats.length < a.minimum)
      throw Error(`This activity needs ${a.minimum} PCs.`);
    if (s.terms.stake && !a.casino && s.seats.length < 2)
      throw Error("Funded skill pots require two consenting PCs.");
    for (let p of s.seats) {
      if (
        sessions().some(
          (other) =>
            other.id !== j.id &&
            ["active", "settling"].includes(state(other)?.phase) &&
            state(other)?.seats.some((x) => x.id === p.id),
        )
      )
        throw Error("A participant is already playing another game.");
      let ac = game.actors.get(p.id);
      await validateLocation(
        ac,
        { sceneId: s.sceneId, tokenId: s.tokenIds[p.id], propId: s.propId },
        s,
      );
      if (
        !s.terms.practice &&
        a.daily &&
        ac.getFlag(NS, "daily")?.[a.id] === Math.floor(stamp() / 86400)
      )
        throw Error("A participant already used this daily reward.");
    }
    let players = s.seats.map((x) => ({ ...x }));
    if (a.multiplayer && players.length === 1)
      players.push({ id: "house", name: "The Local", npc: true });
    s.game = createGame(a.engine, players, random);
    if (a.engine === "quiz") {
      const bank = game.journal.find((j) => j.getFlag(NS, "quizBank"));
      const qs = bank?.getFlag(NS, "questions");
      if (!Array.isArray(qs) || qs.length < 10)
        throw Error(
          "GM: save at least ten private quiz questions in GM Tools before starting.",
        );
      s.game.questions = copy(qs.slice(0, 10));
    }
    s.phase = s.game.phase === "complete" ? "settling" : "active";
    s.start = stamp();
    s.revision++;
    let op = makeOp(cmd, s),
      reserve = s.terms.practice ? 0 : maxHouseReturn(a, s.terms.stake);
    if (
      !s.terms.practice &&
      ["bar", "syndicate", "club", "deals"].includes(a.engine)
    )
      reserve =
        a.engine === "deals"
          ? Math.ceil(s.offer.price * 1.1)
          : a.engine === "bar"
            ? 20
            : a.engine === "syndicate"
              ? 30
              : 30;
    const b = await bank();
    if ((b.getFlag(NS, "balance") || 0) < reserve)
      throw Error(
        `House needs £${reserve} available. GM: fund the house from module settings.`,
      );
    s.houseReserve = reserve;
    if (reserve)
      op.bank = {
        delta: -reserve,
        reservation: { id: j.id, amount: reserve, status: "held" },
      };
    for (let p of s.seats) {
      let ac = game.actors.get(p.id),
        cost = reserveCost(a, s.terms);
      if (Number(ac.system.cash) < cost)
        throw Error(`${ac.name} cannot cover £${cost}.`);
      op.money.push({
        actorId: p.id,
        delta: -cost,
        extra:
          !s.terms.practice && a.daily
            ? { [`flags.${NS}.daily.${a.id}`]: Math.floor(stamp() / 86400) }
            : {},
      });
    }
    await commit(j, op);
    if (s.phase === "settling") await settle(j);
    return { sessionId: j.id };
  }
  if (cmd.type === "cancel") {
    if (s.phase !== "lobby" || s.host !== actor.id)
      throw Error("Only an unstarted lobby can be cancelled.");
    s.phase = "cancelled";
    s.result = "Cancelled before commitment; no charge.";
    s.revision++;
    return commit(j, makeOp(cmd, s));
  }
  if (cmd.type === "move") {
    if (s.phase !== "active" || game.paused)
      throw Error(game.paused ? "Game paused." : "This game is not active.");
    await validateLocation(actor, cmd, s);
    if (!a.actions.includes(cmd.action) && cmd.action !== "concede")
      throw Error("Action is not available for this activity.");
    let ctx = await context(actor, s.game, cmd.action);
    s.game = stepGame(s.game, actor.id, cmd.action, cmd.args || {}, ctx);
    const actorRolled = Boolean(s.game.lastRoll);
    s.game = await runAI(s.game);
    s.revision++;
    if (s.game.phase === "complete") s.phase = "settling";
    const op = makeOp(cmd, s);
    if (
      actorRolled &&
      (actor.system.states?.onARoll || actor.system.states?.offGame)
    )
      op.money.push({
        actorId: actor.id,
        delta: 0,
        extra: {
          "system.states.onARoll": false,
          "system.states.offGame": false,
        },
      });
    await commit(j, op);
    if (s.phase === "settling") await settle(j);
    return { sessionId: j.id };
  }
  throw Error("Unknown command.");
}
async function settle(j) {
  let s = copy(state(j));
  if (s.phase !== "settling") return;
  const a = activity(s.activityId),
    opId = "settle_" + j.id;
  let existing = j.getFlag(NS, "history")?.[opId];
  if (existing) return;
  let op = {
    id: opId,
    signature: opId,
    money: [],
    items: [],
    next: s,
    result: { sessionId: j.id },
    bank: null,
  };
  let payouts = s.terms.practice
    ? Object.fromEntries(s.seats.map((x) => [x.id, 0]))
    : planMoney(s.seats, s.terms, s.game);
  if (a.engine === "deals" && s.game.sale && !s.terms.practice) {
    let p = s.offer,
      pay = Math.floor(p.price * (s.game.priceFactor || 1));
    payouts[p.actorId] = pay;
    op.items.push({ actorId: p.actorId, itemId: p.itemId, quantity: 1 });
  }
  if (
    s.game.prize &&
    !s.terms.practice &&
    ["claw", "wheel", "fishing"].includes(a.engine)
  )
    op.prize = { actorId: s.host, name: s.game.prize };
  let total = Object.values(payouts).reduce((a, b) => a + b, 0),
    intake = s.seats.length * reserveCost(a, s.terms);
  let bankDelta =
    (s.houseReserve || 0) +
    (s.terms.casino
      ? intake
      : !s.terms.stake
        ? intake
        : s.seats.length * s.terms.fee) -
    (!s.terms.casino && s.terms.stake
      ? Math.max(
          0,
          total -
            s.seats.length * s.terms.stake * (a.engine === "poker" ? 21 : 1),
        )
      : total);
  if (s.terms.practice) bankDelta = 0;
  if (bankDelta)
    op.bank = {
      delta: bankDelta,
      reservation: { id: j.id, status: "settled", amount: 0 },
    };
  for (let [actorId, amount] of Object.entries(payouts))
    op.money.push({ actorId, delta: amount });
  s.phase = "complete";
  s.revision++;
  s.result = s.game.result;
  s.receipt = {
    operationId: opId,
    stake: s.terms.stake,
    fee: s.terms.fee,
    payouts,
    at: stamp(),
    minutes: a.minutes,
    timePolicy: game.settings.get(NS, "timePolicy"),
    practice: s.terms.practice,
  };
  const concurrent = sessions().some(
    (x) => x.id !== j.id && ["active", "settling"].includes(state(x)?.phase),
  );
  if (game.settings.get(NS, "timePolicy") === "auto" && !concurrent) {
    let target = s.start + a.minutes * 60;
    op.clockTarget = Math.max(stamp(), target);
  } else
    s.receipt.timeNote = `${a.minutes} Watch minutes recorded; GM settles shared timeline.`;
  await commit(j, op);
  Hooks.callAll("smokeViceActivityComplete", {
    sessionId: j.id,
    activityId: a.id,
    actors: s.seats.map((x) => x.id),
    outcome: s.game.result,
    proofId: opId,
    practice: s.terms.practice,
  });
}
async function acknowledge(actor, requestId, result, error = null) {
  // The last 20 replies are kept so a re-delivered request is still recognised; older ones are dropped in this write.
  await actor.update({
    ...trimPatch(actor.getFlag(NS, "responses"), `flags.${NS}.responses`, 20),
    [`flags.${NS}.responses.${requestId}`]: { result, error, at: stamp() },
  });
}
export async function receive(actor, changes, userId) {
  const cmd = changes.flags?.[NS]?.request ?? changes[`flags.${NS}.request`];
  if (!cmd || !isLeader()) return;
  return queue.run(async () => {
    try {
      const response = actor.getFlag(NS, "responses")?.[cmd.id];
      if (response) {
        const history = sessions().find(
          (j) => j.getFlag(NS, "history")?.[cmd.id],
        );
        if (
          history &&
          history.getFlag(NS, "history")[cmd.id].signature !== json(cmd)
        )
          throw Error("Conflicting command replay.");
        return;
      }
      await loadAdapter();
      let result = await deps.withActionLocks(
        [
          "venue-economy",
          ...game.actors
            .filter((a) => a.type === "character")
            .map((a) => "actor:" + a.id),
        ],
        () => execute(actor, cmd, userId),
      );
      await acknowledge(actor, cmd.id, result);
    } catch (e) {
      console.error("Vice & A Slice", e);
      await acknowledge(actor, cmd.id, null, e.message);
    }
  });
}
export async function send(actor, payload) {
  if (!owned(actor)) throw Error("Choose an owned character.");
  if (!leader()) throw Error("A GM must be connected.");
  let cmd = { ...payload, id: payload.id || id() };
  const promise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(cmd.id);
      reject(
        Error(
          "GM response timed out. Use Reconnect; do not start a new paid game.",
        ),
      );
    }, 20000);
    pending.set(cmd.id, { resolve, reject, timer });
  });
  try {
    await actor.update({ [`flags.${NS}.request`]: cmd });
  } catch (e) {
    let entry = pending.get(cmd.id);
    clearTimeout(entry?.timer);
    pending.delete(cmd.id);
    throw e;
  }
  return promise;
}
export function responses(actor) {
  const data = actor.getFlag(NS, "responses") || {};
  for (let [k, v] of Object.entries(data)) {
    let p = pending.get(k);
    if (!p) continue;
    clearTimeout(p.timer);
    pending.delete(k);
    v.error ? p.reject(Error(v.error)) : p.resolve(v.result);
  }
}
const resourceLock = (fn) =>
  deps.withActionLocks(
    [
      "venue-economy",
      ...game.actors
        .filter((a) => a.type === "character")
        .map((a) => "actor:" + a.id),
    ],
    fn,
  );
export async function recover() {
  if (!isLeader()) return;
  await loadAdapter();
  return queue.run(() =>
    resourceLock(async () => {
      for (const actor of game.actors.filter((a) => a.type === "character"))
        await recoverJourney(actor);
      await recoverBusinesses();
      for (let j of sessions()) {
        try {
          if (j.getFlag(NS, "pending")) await recoverOperation(j);
          if (state(j)?.phase === "settling") await settle(j);
          else if (
            state(j)?.seats.some(
              (seat) =>
                myViews(game.actors.get(seat.id)).find(
                  (v) => v.sessionId === j.id,
                )?.revision !== state(j).revision,
            )
          )
            await publish(j);
        } catch (e) {
          ui.notifications.error(`Vice recovery: ${j.name}: ${e.message}`);
        }
      }
      try {
        await pruneRecords();
      } catch (e) {
        console.warn("Vice & A Slice | tidying records", e);
      }
    }),
  );
}
/** GM tool: keep the most recent finished records and delete the rest, now. */
export async function tidyRecords() {
  if (!isLeader() || !game.user.isGM) throw Error("Active GM only.");
  await loadAdapter();
  return queue.run(() => resourceLock(() => pruneRecords()));
}
export async function fundHouse(amount) {
  if (!isLeader() || !game.user.isGM) throw Error("Active GM only.");
  amount = Number(amount);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000)
    throw Error("Fund £1–100000.");
  await loadAdapter();
  return queue.run(() =>
    deps.withActionLocks(["venue-economy"], async () => {
      await bankChange("fund_" + id(), amount);
      return (await bank()).getFlag(NS, "balance");
    }),
  );
}
export async function houseBalance() {
  if (!game.user.isGM) return null;
  return (await bank()).getFlag(NS, "balance") || 0;
}
export function myViews(actor) {
  return game.journal
    .filter((j) => j.getFlag(NS, "viewActor") === actor?.id)
    .map((j) => j.getFlag(NS, "view"))
    .filter(Boolean)
    .sort((a, b) => b.start - a.start);
}
export const publicSessions = () =>
  game.journal
    .filter((j) => j.getFlag(NS, "publicFor"))
    .map((j) => j.getFlag(NS, "view"))
    .filter(Boolean);
export async function placeActivities(scene, activityIds, opts = {}) {
  if (!game.user.isGM) throw Error("GM only.");
  await loadAdapter();
  let ids = activityIds.filter((x) => activity(x));
  if (!ids.length) throw Error("Select at least one activity.");
  if (
    ids.some((x) =>
      ["deals", "syndicate", "club"].includes(activity(x).engine),
    ) &&
    !opts.fictional
  )
    throw Error("Business props require a fictional premise.");
  let key = opts.key || "games-hub";
  let existing = scene.tokens.find(
    (t) => t.getFlag(NS, "placement")?.key === key,
  );
  if (existing) return existing;
  let a = game.actors.find((a) => a.getFlag(NS, "propBase"));
  if (!a)
    a = await Actor.implementation.create({
      name: "Vice & A Slice activity prop",
      type: "npc",
      ownership: { default: 0 },
      img: `modules/${NS}/assets/cabinet.svg`,
      flags: { [NS]: { propBase: true } },
      prototypeToken: {
        actorLink: false,
        width: 0.7,
        height: 0.7,
        texture: { src: `modules/${NS}/assets/cabinet.svg` },
      },
    });
  let g = scene.grid.size || 100,
    x = Number(opts.x ?? g * 3),
    y = Number(opts.y ?? g * 3);
  let docs = await scene.createEmbeddedDocuments("Token", [
    {
      name: opts.name || "Vice & A Slice · Games & Events",
      actorId: a.id,
      actorLink: false,
      x,
      y,
      width: 0.7,
      height: 0.7,
      texture: { src: `modules/${NS}/assets/${activity(ids[0]).icon}.svg` },
      flags: {
        [NS]: {
          placement: {
            key,
            activities: ids,
            reach: 2.4,
            fictional: Boolean(opts.fictional),
            counterKey: opts.counterKey || null,
          },
        },
      },
    },
  ]);
  return docs[0];
}
export async function installVenuePreset(scene) {
  if (!scene) throw Error("Open a venue scene first.");
  await loadAdapter();
  let mapId = deps.mapIdOf(scene),
    code = String(mapId || "").replace("LDV-", "");
  let choices = ACTIVITIES.filter((a) => a.venues.includes(code));
  if (!choices.length)
    throw Error(
      "No automatic preset for this scene. Use Place selected activities.",
    );
  let fictional = [
      "CL7",
      "LY7",
      "HX8",
      "DA8",
      "DA7",
      "ON7",
      "HC8",
      "HR7",
      "ST8",
      "WS7",
      "OF8",
      "BF8",
      "HM7",
    ].includes(code),
    counter = scene.tokens.find((t) => t.getFlag("the-smoke", "venueCounter")),
    g = scene.grid.size || 100;
  const raw = await deps.venueCatalog(),
    venue = raw.maps.find((v) => v.id === mapId),
    rooms = venue?.zones.filter((z) => z.kind !== "street" && z.rect) || [];
  let result = [];
  for (let i = 0; i < choices.length; i++) {
    const a = choices[i],
      match = ["club", "syndicate", "poker"].includes(a.engine)
        ? /cash|office|private|counting/i
        : ["dj", "karaoke", "dance", "sound"].includes(a.engine)
          ? /booth|studio|floor|hall/i
          : a.engine === "boxing"
            ? /boxing/i
            : /bar|public|members|hall|front|reception/i;
    let room = rooms.find((z) => match.test(z.name)) || rooms[0];
    let x = counter?.x || 300,
      y = counter?.y || 300;
    if (room) {
      const [rx, ry, rw, rh] = room.rect;
      let cells = [];
      for (let yy = ry + g; yy < ry + rh - g / 2; yy += g)
        for (let xx = rx + g; xx < rx + rw - g / 2; xx += g)
          if (!scene.tokens.some((t) => Math.hypot(t.x - xx, t.y - yy) < g))
            cells.push([xx, yy]);
      if (cells.length) [x, y] = cells[Math.min(i, cells.length - 1)];
      else [x, y] = [rx + rw / 2, ry + rh / 2];
    }
    result.push(
      await placeActivities(scene, [a.id], {
        key: "preset-" + code + "-" + a.id,
        name: a.name,
        fictional,
        counterKey: counter?.getFlag("the-smoke", "venueCounter")?.key,
        x,
        y,
      }),
    );
  }
  return result;
}
export async function installImportedVenues() {
  if (!game.user.isGM) throw Error("GM only.");
  await loadAdapter();
  let count = 0,
    skipped = [];
  for (let scene of game.scenes) {
    let code = String(deps.mapIdOf(scene) || "").replace("LDV-", "");
    if (!ACTIVITIES.some((a) => a.venues.includes(code))) continue;
    try {
      count += (await installVenuePreset(scene)).length;
    } catch (e) {
      skipped.push({ scene: scene.name, error: e.message });
    }
  }
  return { count, skipped };
}
export async function voidSession(sessionId, reason) {
  if (!isLeader() || !game.user.isGM || String(reason).trim().length < 8)
    throw Error("Active GM only; give an audit reason.");
  await loadAdapter();
  return queue.run(() =>
    resourceLock(async () => {
      let j = game.journal.get(sessionId);
      if (!j?.getFlag(NS, "privateSession")) throw Error("Session not found.");
      if (j.getFlag(NS, "pending")) await recoverOperation(j);
      let s = copy(state(j));
      if (["complete", "cancelled", "void"].includes(s.phase))
        throw Error("This session is already terminal.");
      let op = {
        id: "void_" + j.id,
        signature: reason,
        next: s,
        money: [],
        items: [],
        result: { sessionId },
        bank: null,
      };
      if (s.phase === "active" || s.phase === "settling") {
        for (let p of s.seats)
          op.money.push({
            actorId: p.id,
            delta: reserveCost(activity(s.activityId), s.terms),
          });
        if (s.houseReserve)
          op.bank = {
            delta: s.houseReserve,
            reservation: { id: j.id, status: "void", amount: 0 },
          };
      }
      s.phase = "void";
      s.result = "GM reversal: " + reason;
      s.revision++;
      return commit(j, op);
    }),
  );
}

export async function configureQuiz(questions) {
  if (!isLeader() || !game.user.isGM) throw Error("Active GM only.");
  if (
    !Array.isArray(questions) ||
    questions.length < 10 ||
    questions.length > 200
  )
    throw Error("Enter 10–200 question records.");
  const rows = questions.map((x) => {
    if (
      typeof x.q !== "string" ||
      x.q.length < 3 ||
      x.q.length > 500 ||
      !Array.isArray(x.answers) ||
      !x.answers.length ||
      x.answers.some(
        (a) => typeof a !== "string" || !a.trim() || a.length > 200,
      )
    )
      throw Error("Each question needs q text and an answers array.");
    return { q: x.q, answers: x.answers.map((a) => a.trim().toLowerCase()) };
  });
  let j = game.journal.find((j) => j.getFlag(NS, "quizBank"));
  if (!j)
    j = await hiddenDoc("Vice & A Slice — Private quiz bank", {
      quizBank: true,
    });
  await j.update({ [`flags.${NS}.questions`]: rows });
}
