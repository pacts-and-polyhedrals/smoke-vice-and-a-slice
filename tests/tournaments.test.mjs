import test from "node:test";
import assert from "node:assert/strict";
import { newTournament, tournamentStep } from "../module/tournaments.mjs";
test("five player knockout assigns byes and advances every round once", () => {
  let t = newTournament({ name: "Paddle", host: "a" });
  for (let p of ["a", "b", "c", "d", "e"])
    t = tournamentStep(t, p, { action: "signup", revision: t.revision });
  t = tournamentStep(t, "a", { action: "open", revision: t.revision });
  assert.equal(t.matches.filter((m) => m.round === 1).length, 4);
  assert.equal(t.matches.filter((m) => m.winner).length, 3);
  while (t.phase !== "complete") {
    let m = t.matches.find((m) => !m.winner);
    t = tournamentStep(
      t,
      "gm",
      {
        action: "result",
        revision: t.revision,
        matchId: m.id,
        winner: m.players[0],
        sessionId: "run",
        proof: "verified",
      },
      true,
    );
  }
  assert.equal(t.winner, "a");
  assert.equal(t.matches.length, 7);
  assert.throws(
    () =>
      tournamentStep(
        t,
        "gm",
        {
          action: "result",
          revision: t.revision,
          matchId: t.matches[0].id,
          winner: "a",
        },
        true,
      ),
    /Invalid/,
  );
});
test("tournament rejects late signups, guest opening and unverified player result", () => {
  let t = newTournament({ host: "a" });
  t = tournamentStep(t, "a", { action: "signup", revision: 0 });
  t = tournamentStep(t, "b", { action: "signup", revision: 1 });
  assert.throws(
    () => tournamentStep(t, "b", { action: "open", revision: 2 }),
    /host/,
  );
  t = tournamentStep(t, "a", { action: "open", revision: 2 });
  assert.throws(
    () => tournamentStep(t, "c", { action: "signup", revision: 3 }),
    /closed/,
  );
  assert.throws(
    () =>
      tournamentStep(t, "b", {
        action: "result",
        revision: 3,
        matchId: t.matches[0].id,
        winner: "b",
      }),
    /Authority/,
  );
});
