import { newTournament, tournamentStep } from "./tournaments.mjs";
import { registered, registerDocument, createRecord } from "./registry.mjs";
import { Mutex } from "./ledger.mjs";
import { onSocket, emitSocket } from "./socket.mjs";
const gate = new Mutex();
import { NS, activity } from "./catalog.mjs";
import {
  freshRun,
  stepRun,
  sanitizeInput,
  verifyRun,
} from "./network-engine.mjs";
const activeGM = () =>
  game.users.activeGM ??
  game.users
    .filter((u) => u.active && u.isGM)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
const leader = () => activeGM()?.id === game.user.id;
const uid = () => foundry.utils.randomID(20);
let timer = null,
  busy = false;
const live = new Map(),
  inputs = new Map(),
  // Latest live frame per cabinet, from the authority GM's socket broadcast (or this client, when it is the authority).
  frames = new Map();
// Throttle for the spectator copy on the public journal while a cabinet runs: every 5 s of play (300 ticks).
const PUBLISH_EVERY_TICKS = 300;
const sessions = () =>
  game.journal.filter(
    (j) => registered(j, "network") && j.getFlag(NS, "networkTruth"),
  );
export const networkSessions = () =>
  game.journal
    .filter(
      (j) => registered(j, "networkPublic") && j.getFlag(NS, "networkPublic"),
    )
    .map((j) => {
      const base = { id: j.getFlag(NS, "networkFor"), ...j.getFlag(NS, "networkPublic") },
        f = frames.get(base.id);
      // A live frame only counts from this cabinet's authority, for its current epoch, and never rolls back a revision.
      return f &&
        f.epoch === base.epoch &&
        f.authority === base.authority &&
        f.sender === base.authority &&
        f.revision >= base.revision &&
        Number(f.view?.tick ?? 0) >= Number(base.tick ?? 0)
        ? { ...base, ...f.view }
        : base;
    });
const clone = (x) => structuredClone(x);
function publicView(s) {
  return {
    name: activity(s.activityId)?.name || s.run.type,
    activityId: s.activityId,
    sceneId: s.sceneId,
    propId: s.propId,
    seats: s.seats,
    host: s.host,
    epoch: s.epoch,
    phase: s.phase,
    revision: s.revision,
    tick: s.run.tick,
    state: s.run.state,
    type: s.run.type,
    verified: s.run.verified,
    authority: s.authority,
  };
}
/** Live frame to every client over the socket: no Document write. */
function broadcast(j, s) {
  const v = publicView(s),
    f = {
      epoch: s.epoch,
      authority: s.authority,
      sender: game.user.id,
      revision: s.revision,
      view: { tick: v.tick, state: v.state, phase: v.phase, verified: v.verified, revision: v.revision },
    };
  frames.set(j.id, f);
  emitSocket("arcadeFrame", { networkId: j.id, frame: f });
}
async function publish(j, s) {
  let p = game.journal.find(
    (x) =>
      registered(x, "networkPublic") && x.getFlag(NS, "networkFor") === j.id,
  );
  const v = publicView(s);
  if (p) await p.update({ [`flags.${NS}.networkPublic`]: v });
  else
    await registerDocument(
      await createRecord({
        name: v.name + " — live cabinet",
        ownership: { default: 2 },
        pages: [],
        flags: { [NS]: { networkFor: j.id, networkPublic: v } },
      }),
      "networkPublic",
    );
}
async function save(j, s) {
  await j.update({ [`flags.${NS}.networkTruth`]: clone(s) });
}
function session(j) {
  return live.get(j.id) || clone(j.getFlag(NS, "networkTruth"));
}
export function executeNetwork(actor, c, user, helpers) {
  return gate.run(() => execute(actor, c, user, helpers));
}
async function execute(actor, c, user, { validateLocation }) {
  if (c.action.startsWith("tournament"))
    return executeTournament(actor, c, user, validateLocation);

  if (!leader()) throw Error("The active GM hosts network play.");
  if (c.action === "create") {
    let prior = sessions().find(
      (j) => j.getFlag(NS, "networkCreated") === c.id,
    );
    if (prior) return { networkId: prior.id };
    let loc = await validateLocation(actor, c),
      a = activity(c.activityId);
    if (!a || !loc.placement.activities.includes(a.id))
      throw Error("Cabinet does not offer this game.");
    if (
      sessions().some((j) => {
        let s = session(j);
        return (
          ["lobby", "running", "paused"].includes(s.phase) &&
          ((s.propId === loc.prop.id && s.sceneId === loc.scene.id) ||
            s.seats.includes(actor.id))
        );
      })
    )
      throw Error("Cabinet or player already has a live session.");
    let tournament = null,
      match = null;
    if (c.tournamentId) {
      tournament = game.journal.get(c.tournamentId);
      if (!registered(tournament, "tournament"))
        throw Error("Tournament missing.");
      let t = tournament.getFlag(NS, "tournament");
      match = t.matches.find((m) => !m.winner && m.players.includes(actor.id));
      if (
        t.phase !== "active" ||
        !match ||
        t.sceneId !== loc.scene.id ||
        t.propId !== loc.prop.id
      )
        throw Error("No bracket match at this cabinet.");
    }
    let seed = crypto.getRandomValues(new Uint32Array(1))[0],
      s = {
        activityId: a.id,
        sceneId: loc.scene.id,
        propId: loc.prop.id,
        seats: [actor.id],
        host: actor.id,
        phase: "lobby",
        revision: 0,
        epoch: uid(),
        authority: game.user.id,
        tournamentId: c.tournamentId || null,
        matchId: match?.id || null,
        run: freshRun(a.engine, seed),
      };
    let j = await registerDocument(
      await createRecord({
        name: a.name + " — authoritative replay",
        ownership: { default: 0 },
        pages: [],
        flags: { [NS]: { networkCreated: c.id, networkTruth: s } },
      }),
      "network",
    );
    live.set(j.id, s);
    await publish(j, s);
    return { networkId: j.id };
  }
  let j = game.journal.get(c.networkId);
  if (!registered(j, "network") || !j?.getFlag(NS, "networkTruth"))
    throw Error("Network session missing.");
  let s = session(j);
  if (s.authority !== game.user.id) {
    s.authority = game.user.id;
    s.epoch = uid();
    s.phase = s.phase === "running" ? "paused" : s.phase;
    live.set(j.id, s);
  }
  const history = j.getFlag(NS, "networkHistory") || {};
  if (history[c.id]) {
    if (history[c.id] !== JSON.stringify(c))
      throw Error("Conflicting network replay.");
    return { networkId: j.id };
  }
  if (c.revision !== s.revision) throw Error("Cabinet changed; refresh.");
  if (c.action === "join") {
    if (s.phase !== "lobby" || s.seats.length >= 2)
      throw Error("Cabinet has no open seat.");
    if (
      sessions().some((x) => {
        let q = session(x);
        return (
          ["lobby", "running", "paused"].includes(q.phase) &&
          q.seats.includes(actor.id)
        );
      })
    )
      throw Error("Finish your current cabinet first.");
    if (s.tournamentId) {
      let t = game.journal.get(s.tournamentId).getFlag(NS, "tournament"),
        m = t.matches.find((m) => m.id === s.matchId);
      if (!m.players.includes(actor.id))
        throw Error("This seat belongs to the bracket opponent.");
    }
    await validateLocation(actor, {
      ...c,
      sceneId: s.sceneId,
      propId: s.propId,
    });
    s.seats.push(actor.id);
  } else {
    if (!s.seats.includes(actor.id) && !user.isGM)
      throw Error("Spectators cannot control the cabinet.");
    if (c.action === "start" || c.action === "resume") {
      if (actor.id !== s.host && !user.isGM)
        throw Error("Host controls the start.");
      if (!["lobby", "paused"].includes(s.phase))
        throw Error("Cannot start now.");
      if (s.tournamentId && s.seats.length !== 2)
        throw Error("Both bracket opponents must join.");
      for (let id of s.seats) {
        let a = game.actors.get(id),
          scene = game.scenes.get(s.sceneId),
          token = scene?.tokens.find((t) => t.actorId === id && t.actorLink);
        await validateLocation(a, {
          sceneId: s.sceneId,
          propId: s.propId,
          tokenId: token?.id,
        });
      }
      s.phase = "running";
      inputs.delete(j.id);
    } else if (c.action === "pause") {
      if (s.phase !== "running") throw Error("Game is not running.");
      s.phase = "paused";
      inputs.delete(j.id);
    } else if (c.action === "finish") {
      if (actor.id !== s.host && !user.isGM)
        throw Error("Host or GM closes the cabinet.");
      s.phase = "abandoned";
      inputs.delete(j.id);
    } else throw Error("Unknown cabinet action.");
  }
  s.revision++;
  live.set(j.id, s);
  await j.update({
    [`flags.${NS}.networkTruth`]: clone(s),
    [`flags.${NS}.networkHistory.${c.id}`]: JSON.stringify(c),
  });
  await publish(j, s);
  return { networkId: j.id };
}
// Inputs arrive over the module socket (or directly, when the authority GM is playing). They only steer a running
// cabinet the sender's character is seated at; nothing here touches money or results.
export function acceptArcadeInput(p, u) {
  if (!leader() || !p || !u) return;
  const actor = game.actors.get(p.actorId);
  if (!actor || !(u.isGM || actor.testUserPermission(u, "OWNER"))) return;
  let j = game.journal.get(p.networkId);
  if (!registered(j, "network") || !j?.getFlag(NS, "networkTruth")) return;
  let s = session(j);
  if (
    s.phase !== "running" ||
    s.epoch !== p.epoch ||
    !s.seats.includes(actor.id) ||
    !Number.isSafeInteger(p.seq) ||
    p.seq < 0
  )
    return;
  let rows = inputs.get(j.id) || {},
    old = rows[actor.id],
    now = performance.now();
  if (old && (p.seq <= old.seq || now - old.at < 40)) return;
  rows[actor.id] = { seq: p.seq, at: now, input: sanitizeInput(p.input) };
  inputs.set(j.id, rows);
}
/** Client side: send this seat's controls to the authority. */
export function submitArcadeInput(payload) {
  if (leader()) return acceptArcadeInput(payload, game.user);
  emitSocket("arcadeInput", payload);
}
onSocket("arcadeInput", (data, user) => acceptArcadeInput(data, user));
onSocket("arcadeFrame", (data, user) => {
  if (!user?.isGM || !data?.networkId || !data.frame) return;
  // Only this cabinet's recorded authority may move it, and a frame never replaces a newer one.
  const pub = game.journal.find(
      (x) => registered(x, "networkPublic") && x.getFlag(NS, "networkFor") === data.networkId,
    ),
    base = pub?.getFlag(NS, "networkPublic");
  if (!base || base.authority !== user.id || data.frame.authority !== user.id) return;
  const prev = frames.get(data.networkId);
  if (prev && prev.epoch === data.frame.epoch && Number(prev.view?.tick ?? 0) > Number(data.frame.view?.tick ?? 0)) return;
  frames.set(data.networkId, { ...data.frame, sender: user.id });
});
export function pumpNetwork() {
  return gate.run(pump);
}
async function pump() {
  if (busy || !leader()) return;
  busy = true;
  try {
    for (let j of sessions()) {
      let s = session(j);
      if (s.authority !== game.user.id) {
        s.authority = game.user.id;
        s.epoch = uid();
        if (s.phase === "running") s.phase = "paused";
        s.revision++;
        live.set(j.id, s);
        inputs.delete(j.id);
        await save(j, s);
        await publish(j, s);
        continue;
      }
      if (s.phase === "complete") {
        await settleTournament(j, s);
        continue;
      }
      if (s.phase !== "running") continue;
      if (game.paused) {
        s.phase = "paused";
        s.revision++;
        await save(j, s);
        await publish(j, s);
        continue;
      }
      const rows = inputs.get(j.id) || {},
        now = performance.now(),
        stateInputs = s.seats.map((id) => {
          let v = rows[id];
          return v && now - v.at < 750 ? clone(v.input) : {};
        });
      // Fixed six ticks per broadcast: slow hosts slow the cabinet rather than accepting client time.
      for (let n = 0; n < 6 && !s.run.state.over; n++) {
        stepRun(s.run, stateInputs);
        for (let x of stateInputs)
          for (let k of ["click", "tapLeft", "tapRight", "tapDown", "reload"])
            delete x[k];
      }
      for (let v of Object.values(rows))
        for (let k of ["click", "tapLeft", "tapRight", "tapDown", "reload"])
          delete v.input[k];
      if (s.run.state.over) {
        s.run.verified = verifyRun(s.run);
        s.phase = "complete";
        s.revision++;
        await save(j, s);
        await settleTournament(j, s);
        live.set(j.id, s);
        await publish(j, s);
        continue;
      } else if (s.run.tick % 120 === 0) await save(j, s);
      live.set(j.id, s);
      if (!leader()) continue;
      broadcast(j, s);
      if (s.run.tick % PUBLISH_EVERY_TICKS === 0) await publish(j, s);
    }
  } finally {
    busy = false;
  }
}
export function startNetworkHost() {
  if (timer) return;
  for (let j of sessions()) {
    let s = clone(j.getFlag(NS, "networkTruth"));
    if (["running", "paused", "lobby"].includes(s.phase)) {
      s.authority = null;
      live.set(j.id, s);
    }
  }
  timer = setInterval(
    () => void pumpNetwork().catch((e) => console.error("Vice arcade host", e)),
    100,
  );
}
export function stopNetworkHost() {
  clearInterval(timer);
  timer = null;
}
export async function verifyNetwork(id) {
  if (!leader()) throw Error("Active GM only.");
  let j = game.journal.get(id),
    s = j?.getFlag(NS, "networkTruth");
  if (!registered(j, "network") || !s) throw Error("Replay missing.");
  return verifyRun(s.run);
}
export const verifiedScores = () =>
  networkSessions()
    .filter((s) => s.phase === "complete" && s.verified)
    .sort(
      (a, b) =>
        (b.state.score ?? b.state.left ?? 0) -
        (a.state.score ?? a.state.left ?? 0),
    );

export const networkTournaments = () =>
  game.journal
    .filter((j) => registered(j, "tournament"))
    .map((j) => ({ id: j.id, ...j.getFlag(NS, "tournament") }));
async function executeTournament(actor, c, user, validateLocation) {
  if (c.action === "tournamentCreate") {
    if (!user.isGM) throw Error("GM authors tournaments.");
    let loc = await validateLocation(actor, c);
    if (
      activity(c.activityId)?.engine !== "pong" ||
      !loc.placement.activities.includes(c.activityId)
    )
      throw Error("Knockout brackets currently use Pong.");
    let old = game.journal.find(
      (j) =>
        registered(j, "tournament") &&
        j.getFlag(NS, "tournamentCreated") === c.id,
    );
    if (old) return { tournamentId: old.id };
    let t = newTournament({
      name: c.name,
      activityId: c.activityId,
      sceneId: loc.scene.id,
      propId: loc.prop.id,
      host: actor.id,
    });
    let j = await registerDocument(
      await createRecord({
        name: t.name,
        ownership: { default: 2 },
        pages: [],
        flags: { [NS]: { tournament: t, tournamentCreated: c.id } },
      }),
      "tournament",
    );
    return { tournamentId: j.id };
  }
  let j = game.journal.get(c.tournamentId);
  if (!registered(j, "tournament")) throw Error("Tournament missing.");
  let old = j.getFlag(NS, "tournamentHistory")?.[c.id];
  if (old) {
    if (old !== JSON.stringify(c))
      throw Error("Conflicting tournament replay.");
    return { tournamentId: j.id };
  }
  let t = j.getFlag(NS, "tournament");
  if (c.action === "tournamentSignup")
    await validateLocation(actor, {
      ...c,
      sceneId: t.sceneId,
      propId: t.propId,
    });
  t = tournamentStep(
    t,
    actor.id,
    { ...c, action: c.action === "tournamentSignup" ? "signup" : "open" },
    user.isGM,
  );
  await j.update({
    [`flags.${NS}.tournament`]: t,
    [`flags.${NS}.tournamentHistory.${c.id}`]: JSON.stringify(c),
  });
  return { tournamentId: j.id };
}
async function settleTournament(j, s) {
  if (!s.tournamentId || !s.run.verified) return;
  let d = game.journal.get(s.tournamentId);
  if (!registered(d, "tournament")) return;
  let t = d.getFlag(NS, "tournament"),
    m = t.matches.find((m) => m.id === s.matchId);
  if (!m || m.winner) return;
  if (s.run.state.left === s.run.state.right) return; // Draw at cap needs a replay; no fabricated winner.
  let winner = s.seats[s.run.state.left > s.run.state.right ? 0 : 1];
  if (!winner) return;
  t = tournamentStep(
    t,
    s.host,
    {
      action: "result",
      revision: t.revision,
      matchId: s.matchId,
      winner,
      sessionId: j.id,
      proof: "verified-input-replay",
    },
    true,
  );
  await d.update({ [`flags.${NS}.tournament`]: t });
}
