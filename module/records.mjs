// Tidying finished records (0.3.0). Each game leaves a GM truth journal, one view per seat and a public view; each
// cabinet a replay and a live view; each venue transfer a receipt. Nothing ever removed them, so the Journal sidebar
// and the world database grew with every night out. The active GM now keeps the most recent finished ones and deletes
// the rest. Never touched: anything unfinished, anything with a pending operation, and any cabinet replay that is
// tournament proof.
import { NS } from "./catalog.mjs";
import { registered, removeRecords } from "./registry.mjs";
const TERMINAL = new Set(["complete", "cancelled", "void"]);
const CABINET_DONE = new Set(["complete", "abandoned"]);

export function keepCount() {
  try {
    const n = Number(game.settings.get(NS, "recordsKept"));
    return Number.isFinite(n) ? Math.max(5, Math.min(500, Math.floor(n))) : 25;
  } catch (_e) {
    return 25;
  }
}
/** Newest first: Watch time of the receipt or start, then the document's own creation time. */
function newestFirst(list, stateOf) {
  const key = (j) => {
    const s = stateOf(j);
    return [
      Number(s?.receipt?.at ?? s?.start ?? 0) || 0,
      Number(j._stats?.createdTime ?? 0) || 0,
    ];
  };
  return [...list].sort((a, b) => {
    const [ta, ca] = key(a),
      [tb, cb] = key(b);
    return tb - ta || cb - ca;
  });
}
const older = (list, keep, stateOf = () => null) =>
  newestFirst(list, stateOf).slice(keep);

export function prunable({ keep = keepCount() } = {}) {
  const doomed = [];
  const sessions = game.journal.filter(
    (j) =>
      j.getFlag(NS, "privateSession") &&
      !j.getFlag(NS, "pending") &&
      TERMINAL.has(j.getFlag(NS, "truth")?.phase),
  );
  for (const j of older(sessions, keep, (x) => x.getFlag(NS, "truth")))
    doomed.push(
      j,
      ...game.journal.filter(
        (v) =>
          v.getFlag(NS, "privateViewFor") === j.id ||
          v.getFlag(NS, "publicFor") === j.id,
      ),
    );
  const proof = new Set(
    game.journal
      .filter((j) => registered(j, "tournament"))
      .flatMap((j) =>
        (j.getFlag(NS, "tournament")?.matches || []).map((m) => m.sessionId),
      )
      .filter(Boolean),
  );
  const cabinets = game.journal.filter((j) => {
    const s = registered(j, "network") ? j.getFlag(NS, "networkTruth") : null;
    return s && CABINET_DONE.has(s.phase) && !s.tournamentId && !proof.has(j.id);
  });
  // Cabinets feed the verified high-score table, so more of them are kept.
  for (const j of older(cabinets, keep * 4))
    doomed.push(
      j,
      ...game.journal.filter(
        (v) =>
          registered(v, "networkPublic") && v.getFlag(NS, "networkFor") === j.id,
      ),
    );
  const trips = game.journal.filter(
    (j) => registered(j, "journey") && j.getFlag(NS, "journey")?.complete,
  );
  doomed.push(...older(trips, keep * 2));
  return [...new Set(doomed)];
}
export async function pruneRecords(options = {}) {
  if (!game.user?.isGM) return { removed: 0 };
  const removed = await removeRecords(prunable(options));
  // 0.2.0 wrote arcade input to character flags ten times a second; clear any leftovers once.
  for (const a of game.actors.filter((a) => a.getFlag?.(NS, "arcadeInput")))
    await a.update({ [`flags.${NS}.-=arcadeInput`]: null });
  return { removed };
}
