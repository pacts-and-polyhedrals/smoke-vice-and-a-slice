// Cross-document writes are staged, never described as database-atomic.
// Idempotency receipts are only needed while an operation can still be replayed or recovered, so each document keeps
// its most recent ones and drops the oldest in the same write (0.3.0): no extra writes, and no endless growth.
export const RECEIPTS_KEPT = 50;
export function trimPatch(record, prefix, keep, order = (v) => 0) {
  const entries = Object.entries(record || {});
  if (entries.length < keep) return {};
  // Stable: equal order values keep their insertion order (oldest first).
  const sorted = entries
    .map((e, i) => [e, i])
    .sort((x, y) => order(x[0][1]) - order(y[0][1]) || x[1] - y[1])
    .map(([e]) => e);
  return Object.fromEntries(
    sorted.slice(0, entries.length - keep + 1).map(([k]) => [`${prefix}.-=${k}`, null]),
  );
}
export function planMoney(players, terms, game) {
  const deltas = {};
  for (const p of players) {
    let give = 0;
    if (terms.casino) {
      let unit = game.returnUnits || 0;
      if (game.type === "slots") give = unit;
      else if (game.type === "blackjack")
        give =
          unit * terms.stake * (game.multiplier || 1) +
          (2 - (game.multiplier || 1)) * terms.stake;
      else if (game.type === "threecard")
        give = unit * terms.stake + (game.multiplier === 1 ? terms.stake : 0);
      else give = unit * terms.stake;
    } else if (terms.stake > 0) {
      if (game.type === "poker") {
        const i = game.players.findIndex((x) => x.id === p.id),
          used = (game.bets[i] || 0) + 1,
          others = game.bets.reduce((a, b) => a + b, 0) + players.length;
        give =
          (21 - used) * terms.stake +
          (game.pokerReturns
            ? game.pokerReturns[i] * terms.stake
            : game.winner === p.id
              ? others * terms.stake
              : 0);
      } else if (game.winner === p.id) give = terms.stake * players.length;
      else if (game.winner == null) give = terms.stake;
    }
    give += game.earned || 0;
    deltas[p.id] = Math.floor(give);
  }
  return deltas;
}
export function reserveCost(a, terms) {
  if (terms.casino)
    return (
      (a.engine === "blackjack" || a.engine === "threecard" ? 2 : 1) *
      terms.stake
    );
  return terms.stake * (a.engine === "poker" ? 21 : 1) + terms.fee;
}
export function maxHouseReturn(a, stake) {
  return (
    { slots: 50, blackjack: 4, roulette: 36, threecard: 4, racebook: 5 }[
      a.engine
    ] * (a.engine === "slots" ? 1 : stake) || 0
  );
}
export function validateTerms(a, t) {
  let fee = Number(t.fee),
    stake = Number(t.stake);
  if (!Number.isSafeInteger(stake) || stake < 0 || stake > 20)
    throw Error("Stake must be a whole £0–20.");
  if (fee !== (t.practice ? 0 : a.fee)) throw Error("Incorrect entry fee.");
  if (t.practice && stake) throw Error("Practice cannot stake cash.");
  if (a.casino && !t.practice) {
    if (a.engine === "slots" && stake !== 1)
      throw Error("Fruit machine stake is £1.");
    if (a.engine === "blackjack" && (stake < 2 || stake % 2))
      throw Error("Blackjack uses even £2–20 stakes.");
    if (stake < 1) throw Error("Set a cash stake or choose practice.");
  }
  if (stake && !a.casino && !a.multiplayer)
    throw Error("This solo activity has no house wager.");
  return { practice: Boolean(t.practice), stake, fee, casino: a.casino };
}
export async function applyDelta(actor, op, delta, extra = {}) {
  if (actor.getFlag("smoke-vice-and-a-slice", "money")?.[op]) return false;
  let cash = Number(actor.system.cash || 0);
  if (!Number.isSafeInteger(delta) || cash + delta < 0)
    throw Error("Insufficient or invalid Dough.");
  await actor.update({
    ...trimPatch(
      actor.getFlag("smoke-vice-and-a-slice", "money"),
      "flags.smoke-vice-and-a-slice.money",
      RECEIPTS_KEPT,
      (v) => Number(v?.at || 0),
    ),
    ...extra,
    "system.cash": cash + delta,
    [`flags.smoke-vice-and-a-slice.money.${op}`]: { delta, at: Date.now() },
  });
  return true;
}
export async function applyItem(item, op, quantity) {
  if (item.getFlag("smoke-vice-and-a-slice", "spent")?.[op]) return false;
  let q = Number(item.system.quantity ?? 1);
  if (!Number.isSafeInteger(quantity) || quantity < 0 || q < quantity)
    throw Error("Stock is no longer available.");
  await item.update({
    ...trimPatch(
      item.getFlag("smoke-vice-and-a-slice", "spent"),
      "flags.smoke-vice-and-a-slice.spent",
      RECEIPTS_KEPT,
    ),
    "system.quantity": q - quantity,
    [`flags.smoke-vice-and-a-slice.spent.${op}`]: quantity,
  });
  return true;
}
export class Mutex {
  constructor() {
    this.tail = Promise.resolve();
  }
  run(fn) {
    let next = this.tail.catch(() => {}).then(fn);
    this.tail = next.catch(() => {});
    return next;
  }
}
