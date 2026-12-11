// Free, persistent Pong knockout brackets. Match results require an authoritative verified replay.
export function newTournament({ name, activityId, sceneId, propId, host }) {
  return {
    name: String(name || "Paddle & Prejudice").slice(0, 120),
    activityId,
    sceneId,
    propId,
    host,
    revision: 0,
    phase: "registration",
    players: [],
    matches: [],
    winner: null,
  };
}
export function tournamentStep(input, actor, c, gm = false) {
  let s = structuredClone(input);
  if (c.revision !== s.revision) throw Error("Tournament changed; refresh.");
  if (c.action === "signup") {
    if (s.phase !== "registration" || s.players.length >= 16)
      throw Error("Registration closed or full.");
    if (s.players.includes(actor)) throw Error("Already registered.");
    s.players.push(actor);
  } else if (c.action === "open") {
    if (actor !== s.host && !gm) throw Error("Tournament host only.");
    if (s.phase !== "registration" || s.players.length < 2)
      throw Error("Need 2–16 registered players.");
    s.phase = "active";
    let size = 2;
    while (size < s.players.length) size *= 2;
    let seed = s.players.slice(),
      needed = size - seed.length,
      entries = [];
    for (let i = 0; i < needed; i++) entries.push([seed.shift()]);
    while (seed.length) entries.push([seed.shift(), seed.pop()]);
    s.matches = entries.map((players, i) => ({
      id: "round1_" + i,
      round: 1,
      players,
      winner: players.length === 1 ? players[0] : null,
      sessionId: null,
    }));
  } else if (c.action === "result") {
    if (!gm) throw Error("Authority only.");
    let m = s.matches.find((m) => m.id === c.matchId);
    if (!m || m.winner || !m.players.includes(c.winner))
      throw Error("Invalid bracket result.");
    m.winner = c.winner;
    m.sessionId = c.sessionId;
    m.proof = c.proof;
  } else throw Error("Unknown tournament action.");
  if (s.phase === "active") {
    let round = Math.max(...s.matches.map((m) => m.round)),
      ms = s.matches.filter((m) => m.round === round);
    if (ms.every((m) => m.winner)) {
      if (ms.length === 1) {
        s.phase = "complete";
        s.winner = ms[0].winner;
      } else
        for (let i = 0; i < ms.length; i += 2)
          s.matches.push({
            id: `round${round + 1}_${i / 2}`,
            round: round + 1,
            players: [ms[i].winner, ms[i + 1].winner],
            winner: null,
            sessionId: null,
          });
    }
  }
  s.revision++;
  return s;
}
