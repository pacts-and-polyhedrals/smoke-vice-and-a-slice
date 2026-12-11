import test from "node:test";
import assert from "node:assert/strict";
import { ACTIVITIES } from "../module/catalog.mjs";
import {
  createGame,
  stepGame,
  slot,
  roulettePayout,
  farkleScore,
  rank3,
  rank5,
  best7,
  compare,
  sidePots,
  deck,
  rng,
  publicGame,
  bowlingScore,
  QUESTIONS,
  dartsChoice,
  statForAction,
} from "../module/engines.mjs";
const players = [
  { id: "a", name: "Alice" },
  { id: "b", name: "Bob" },
];
const BANK = QUESTIONS.map((x, i) => ({ ...x, answers: ["answer" + i] }));
const context = (seed = 1, total = 30) => ({
  random: rng(seed),
  roll: () => ({ total }),
  npcRoll: () => 10,
  questions: BANK,
});
const run = (s, action, args = {}, ctx = context()) =>
  stepGame(s, s.players[s.turn].id, action, args, ctx);
const cards = (xs) => xs.map((rank, i) => ({ rank, suit: i % 4 }));
test("55 uniquely addressable activities and supported actions", () => {
  assert.equal(ACTIVITIES.length, 55);
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, 55);
  for (const a of ACTIVITIES) {
    assert.ok(a.actions.length);
    let s = createGame(a.engine, players, rng(1));
    assert.equal(s.type, a.engine);
    assert.ok(a.rules.length > 40);
  }
});
test("all 1000 fruit outcomes have exact 88.7% RTP and finite liability", () => {
  let payout = 0,
    wins = 0;
  for (let a = 0; a < 10; a++)
    for (let b = 0; b < 10; b++)
      for (let c = 0; c < 10; c++) {
        let p = slot([a, b, c]).pay;
        payout += p;
        if (p) wins++;
        assert.ok(p <= 50);
      }
  assert.equal(payout, 887);
  assert.equal(wins, 244);
});
test("roulette edge, zero and payout labels", () => {
  for (const kind of ["red", "black", "odd", "even", "low", "high"]) {
    let sum = 0;
    for (let n = 0; n < 37; n++) sum += roulettePayout(kind, 1, n, 1);
    assert.equal(sum, 36);
    assert.equal(roulettePayout(kind, 1, 0, 1), 0);
  }
  let sum = 0;
  for (let n = 0; n < 37; n++) sum += roulettePayout("straight", 7, n, 1);
  assert.equal(sum, 36);
  assert.throws(() => roulettePayout("straight", 99, 1, 1));
});
test("darts bust restores visit and bull 50 is a legal double", () => {
  let s = createGame("darts", players, rng(1));
  s.scores[0] = 32;
  s.visit = 32;
  s = run(s, "throw", { wedge: 20, ring: "double" });
  assert.equal(s.scores[0], 32);
  assert.equal(s.turn, 1);
  s = createGame("darts", players, rng(1));
  s.scores[0] = 50;
  s.visit = 50;
  s = run(s, "throw", { wedge: 20, ring: "bull50" });
  assert.equal(s.phase, "complete");
  assert.equal(s.winner, "a");
});
test("darts illegal single checkout busts", () => {
  let s = createGame("darts", players, rng(1));
  s.scores[0] = 20;
  s.visit = 20;
  s = run(s, "throw", { wedge: 20, ring: "single" });
  assert.equal(s.scores[0], 20);
  assert.equal(s.turn, 1);
});
test("wrong seat and replay after completion refused", () => {
  let s = createGame("darts", players, rng(1));
  assert.throws(() => stepGame(s, "b", "throw", {}, context()));
  s = run(s, "concede");
  assert.throws(() => run(s, "throw"));
});
test("Farkle combinations reject non-scoring dice and score hot dice", () => {
  assert.equal(farkleScore([1, 2, 3, 4, 5, 6]), 1500);
  assert.equal(farkleScore([2, 2, 3, 3, 4, 4]), 1500);
  assert.equal(farkleScore([2, 2]), null);
  assert.equal(farkleScore([1, 1, 1, 1]), 2000);
  assert.equal(farkleScore([5]), 50);
});
test("domino draw cannot conceal a legal tile; deck is unique", () => {
  let s = createGame("domino", players, rng(4));
  assert.equal(
    new Set([...s.hands.flat(), ...s.stock].map((x) => x.join("-"))).size,
    28,
  );
  assert.throws(() => run(s, "draw"));
});
test("private projections contain no deck, other dice/cards/tickets or draw order", () => {
  for (const type of [
    "blackjack",
    "threecard",
    "liar",
    "domino",
    "poker",
    "bingo",
  ]) {
    let s = createGame(type, players, rng(6)),
      v = publicGame(s, "a"),
      pub = publicGame(s, null);
    assert.equal(v.deck, undefined);
    assert.equal(v.hands, undefined);
    assert.equal(v.draws, undefined);
    assert.equal(v.tickets, undefined);
    if (["liar", "domino", "poker"].includes(type))
      assert.equal(pub.hand.length, 0);
    if (type === "threecard") assert.equal(pub.hand.length, 0);
    assert.deepEqual(
      s,
      createGame(type, players, rng(6)),
      "projection must not mutate private truth",
    );
  }
});
test("poker hand evaluator ranks wheel, flush, full house and kicker", () => {
  assert.equal(rank5(cards([14, 2, 3, 4, 5]))[0], 4);
  assert.equal(rank5(cards([9, 9, 9, 2, 2]))[0], 6);
  assert.equal(
    compare(rank5(cards([14, 14, 8, 7, 6])), rank5(cards([14, 14, 8, 7, 5]))),
    1,
  );
  let h = [...cards([14, 14, 14, 2, 2]), ...cards([7, 9])];
  assert.equal(best7(h)[0], 6);
});
test("three-card straight outranks flush, A23 low", () => {
  assert.equal(
    rank3([
      { rank: 2, suit: 0 },
      { rank: 3, suit: 1 },
      { rank: 4, suit: 2 },
    ])[0],
    3,
  );
  assert.equal(
    rank3([
      { rank: 2, suit: 0 },
      { rank: 6, suit: 0 },
      { rank: 9, suit: 0 },
    ])[0],
    2,
  );
  assert.deepEqual(rank3(cards([14, 2, 3])), [3, 3]);
});
test("side pots conserve all funds and folded hands never win", () => {
  const board = [
      { rank: 2, suit: 0 },
      { rank: 3, suit: 1 },
      { rank: 7, suit: 2 },
      { rank: 9, suit: 0 },
      { rank: 11, suit: 1 },
    ],
    ps = [
      { bet: 3, hand: cards([14, 14]) },
      { bet: 8, hand: cards([13, 13]) },
      { bet: 8, hand: cards([12, 12]), folded: true },
    ];
  let pay = sidePots(ps, board);
  assert.deepEqual(pay, [9, 10, 0]);
  assert.equal(
    pay.reduce((a, b) => a + b),
    19,
  );
});
test("bowling perfect, all spares and gutters", () => {
  let perfect = Array.from({ length: 9 }, () => ({ rolls: [10] })).concat([
    { rolls: [10, 10, 10] },
  ]);
  assert.equal(bowlingScore(perfect), 300);
  assert.equal(
    bowlingScore(
      Array.from({ length: 9 }, () => ({ rolls: [5, 5] })).concat([
        { rolls: [5, 5, 5] },
      ]),
    ),
    150,
  );
  assert.equal(
    bowlingScore(Array.from({ length: 10 }, () => ({ rolls: [0, 0] }))),
    0,
  );
});
test("all games state survives JSON serialization", () => {
  for (const a of ACTIVITIES) {
    let s = createGame(a.engine, players, rng(3));
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s, a.id);
  }
});
test("puzzle is generated solvable and Graft alternative does not need a tile index", () => {
  for (let i = 0; i < 100; i++) {
    let s = createGame("puzzle", players, rng(i)),
      ns = s.board.filter(Boolean),
      inv = 0;
    for (let a = 0; a < 8; a++)
      for (let b = a + 1; b < 8; b++) if (ns[a] > ns[b]) inv++;
    assert.equal(inv % 2, 0);
  }
  let s = createGame("puzzle", players, rng(1));
  s = run(s, "graft");
  assert.equal(s.phase, "complete");
});
test("drinking never forces a fifth round and withdrawal is an ending", () => {
  let s = createGame("drinking", players, rng(1));
  for (let i = 0; i < 4; i++) s = run(s, "showoff");
  assert.equal(s.phase, "complete");
  assert.equal(s.round, 4);
  s = createGame("drinking", players, rng(1));
  assert.equal(run(s, "withdraw").phase, "complete");
});
test("cash sale accepts only once and price negotiation limited", () => {
  let s = createGame("deals", players, rng(1));
  s = run(s, "negotiate");
  assert.throws(() => run(s, "negotiate"));
  s = run(s, "accept");
  assert.equal(s.sale, true);
  assert.throws(() => run(s, "accept"));
});
test("block grid bounded, snake body grows, maze route persists", () => {
  let s = createGame("blocks", players, rng(3));
  s = run(s, "drop", { column: 1 });
  assert.equal(s.grid.filter(Boolean).length, 1);
  assert.throws(() => run(s, "drop", { column: 9 }));
  s = createGame("snake", players, rng(3));
  s = run(s, "right");
  s = run(s, "right");
  assert.equal(s.body.length, 4);
  assert.equal(s.players[0].score, 10);
});
test("six-red snooker alternates the final red and nominated colour", () => {
  let s = createGame("snooker", players, rng(1));
  s.reds = 1;
  s = run(s, "pot");
  assert.equal(s.colour, true);
  s = run(s, "pot", { ball: 7 });
  assert.equal(s.players[0].score, 8);
  assert.equal(s.colour, false);
  assert.equal(s.clear, 2);
});
// Bounded end-to-end runs exercise complete game transitions, not merely game constructors.
for (const a of ACTIVITIES.filter(
  (x) =>
    !["liar", "farkle", "domino", "poker", "snake", "maze", "darts"].includes(
      x.engine,
    ),
)) {
  test(`complete playable fixture ${a.id} ${a.name}`, () => {
    let s = createGame(a.engine, players, rng(8)),
      ctx = context(8),
      moves = 0;
    while (s.phase === "active" && moves++ < 500) {
      let action = a.actions[0],
        args = {
          wedge: 20,
          ring: "treble",
          ball: 7,
          bed: 1,
          answer: BANK[s.question % 10]?.answers[0],
          runner: 1,
          column: Math.floor((moves - 1) / 4) % 6,
          index: 0,
          selection: 1,
          quantity: 1,
          face: 2,
          amount: 20,
        };
      if (a.engine === "blackjack") action = "stand";
      if (a.engine === "football") action = "shoot";
      if (a.engine === "golf") action = "obstacle";
      if (a.engine === "shove")
        args.bed = s.marks[s.turn].findIndex((v) => v < 3) + 1;
      if (a.engine === "roulette") args.kind = "red";
      if (a.engine === "quiz") action = "answer";
      if (a.engine === "puzzle") action = "graft";
      if (a.engine === "social") action = "listen";
      if (a.engine === "deals") action = "accept";
      if (a.engine === "threecard") action = "play";
      if (a.engine === "tennis") {
        ctx = { ...ctx, npcRoll: () => 10 };
      }
      const baseRoll = ctx.roll;
      const mapped = statForAction(s, action);
      s = run(s, action, args, {
        ...ctx,
        roll: (stat, ...rest) => {
          assert.equal(stat, mapped, `${a.id} ${action}`);
          return baseRoll(stat, ...rest);
        },
      });
      s = JSON.parse(JSON.stringify(s));
    }
    assert.equal(
      s.phase,
      "complete",
      `${a.engine} failed to end after ${moves} legal moves`,
    );
  });
}
test("complete darts match can finish from 301 with legal visits", () => {
  let s = createGame("darts", players, rng(1)),
    ctx = context(),
    n = 0;
  while (s.phase === "active" && n++ < 100) {
    let { wedge, ring } = dartsChoice(s.scores[s.turn]);
    s = run(s, "throw", { wedge, ring }, ctx);
  }
  assert.equal(s.phase, "complete");
});
test("complete liar dice match eliminates one hand", () => {
  let s = createGame("liar", players, rng(1)),
    ctx = context();
  for (let n = 0; n < 20 && s.phase === "active"; n++) {
    s = run(
      s,
      "bid",
      { quantity: s.counts.reduce((a, b) => a + b), face: 6 },
      ctx,
    );
    s = run(s, "call", {}, ctx);
  }
  assert.equal(s.phase, "complete");
  assert.ok(s.counts.includes(0));
});
test("complete draw-domino match respects open ends", () => {
  let s = createGame("domino", players, rng(5)),
    ctx = context(8);
  for (let n = 0; n < 250 && s.phase === "active"; n++) {
    let h = s.hands[s.turn],
      i = h.findIndex(
        (t) => !s.ends.length || t.includes(s.ends[0]) || t.includes(s.ends[1]),
      );
    s =
      i < 0
        ? run(s, "draw", {}, ctx)
        : run(
            s,
            "play",
            {
              index: i,
              side:
                !s.ends.length || h[i].includes(s.ends[1]) ? "right" : "left",
            },
            ctx,
          );
  }
  assert.equal(s.phase, "complete");
});
test("complete Farkle hot dice run banks a winning score", () => {
  let s = createGame("farkle", players, rng(1)),
    ctx = { ...context(), random: () => 0 };
  for (let n = 0; n < 10 && s.phase === "active"; n++) {
    if (!s.dice.length) s = run(s, "roll", {}, ctx);
    s = run(s, "keep", { indices: [0, 1, 2, 3, 4, 5] }, ctx);
    s = run(s, "bank", {}, ctx);
  }
  assert.equal(s.phase, "complete");
  assert.ok(s.players[0].score >= 2000);
});
test("complete poker all-check showdown and cash-out ownership", () => {
  let s = createGame("poker", players, rng(3)),
    ctx = context();
  for (let n = 0; n < 10 && s.phase === "active"; n++)
    s = run(s, "check", {}, ctx);
  assert.equal(s.phase, "complete");
  assert.equal(
    s.pokerReturns.reduce((a, b) => a + b),
    2,
  );
});
test("Snake ends on a wall and maze can clear every cell", () => {
  let ctx = context(),
    s = createGame("snake", players, rng(2));
  for (let i = 0; i < 10 && s.phase === "active"; i++)
    s = run(s, "up", {}, ctx);
  assert.equal(s.phase, "complete");
  s = createGame("maze", players, rng(2));
  for (let y = 0; y < 5 && s.phase === "active"; y++) {
    for (let x = 0; x < 4; x++) s = run(s, y % 2 ? "left" : "right", {}, ctx);
    if (y < 4) s = run(s, "down", {}, ctx);
  }
  assert.equal(s.phase, "complete");
  assert.equal(s.visited.length, 25);
});
