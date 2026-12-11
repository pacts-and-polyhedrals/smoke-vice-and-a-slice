// Pure, serializable game rules. No Foundry globals; randomness is supplied by the authority.
export const copy = (x) => structuredClone(x);
export const int = (x, min, max) => {
  const n = Number(x);
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw Error(`Choose a whole number ${min}–${max}.`);
  return n;
};
export const q = (m) =>
  m <= -4 ? -2 : m < 0 ? -1 : m === 0 ? 0 : m <= 3 ? 1 : m <= 7 ? 2 : 3;
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (r, n) => Math.min(n - 1, Math.floor(r() * n));
export function shuffle(a, r) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = pick(r, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const deck = (r) =>
  shuffle(
    Array.from({ length: 52 }, (_, i) => ({
      id: i,
      rank: (i % 13) + 2,
      suit: Math.floor(i / 13),
    })),
    r,
  );
export const cardName = (c) =>
  `${{ 11: "J", 12: "Q", 13: "K", 14: "A" }[c.rank] || c.rank}${["♣", "♦", "♥", "♠"][c.suit]}`;
export const total21 = (cards) => {
  let n = cards.reduce((s, c) => s + Math.min(c.rank, 10), 0),
    aces = cards.filter((c) => c.rank === 14).length;
  while (aces-- && n + 10 <= 21) n += 10;
  return n;
};
export const natural = (h) => h.length === 2 && total21(h) === 21;
export function rank5(cs) {
  const ranks = cs.map((c) => c.rank).sort((a, b) => b - a),
    groups = [...new Set(ranks)]
      .map((v) => [ranks.filter((x) => x === v).length, v])
      .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const u = [...new Set(ranks)],
    flush = cs.every((c) => c.suit === cs[0].suit),
    straight =
      u.length === 5
        ? u[0] - u[4] === 4
          ? u[0]
          : u.join(",") === "14,5,4,3,2"
            ? 5
            : 0
        : 0;
  if (flush && straight) return [8, straight];
  if (groups[0][0] === 4) return [7, groups[0][1], groups[1][1]];
  if (groups[0][0] === 3 && groups[1][0] === 2)
    return [6, groups[0][1], groups[1][1]];
  if (flush) return [5, ...ranks];
  if (straight) return [4, straight];
  if (groups[0][0] === 3)
    return [3, groups[0][1], ...groups.slice(1).map((g) => g[1])];
  if (groups[0][0] === 2 && groups[1][0] === 2)
    return [
      2,
      Math.max(groups[0][1], groups[1][1]),
      Math.min(groups[0][1], groups[1][1]),
      groups[2][1],
    ];
  if (groups[0][0] === 2)
    return [1, groups[0][1], ...groups.slice(1).map((g) => g[1])];
  return [0, ...ranks];
}
export function compare(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0) ? 1 : -1;
  return 0;
}
export function best7(cards) {
  let best = null;
  for (let a = 0; a < cards.length - 4; a++)
    for (let b = a + 1; b < cards.length - 3; b++)
      for (let c = b + 1; c < cards.length - 2; c++)
        for (let d = c + 1; d < cards.length - 1; d++)
          for (let e = d + 1; e < cards.length; e++) {
            let v = rank5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compare(v, best) > 0) best = v;
          }
  return best;
}
export function rank3(cs) {
  let r = cs.map((c) => c.rank).sort((a, b) => b - a),
    f = cs.every((c) => c.suit === cs[0].suit),
    st =
      r[0] - r[2] === 2 && new Set(r).size === 3
        ? r[0]
        : r.join(",") === "14,3,2"
          ? 3
          : 0;
  if (f && st) return [5, st];
  if (r[0] === r[2]) return [4, r[0]];
  if (st) return [3, st];
  if (f) return [2, ...r];
  if (r[0] === r[1] || r[1] === r[2])
    return [1, r[1], r[0] === r[1] ? r[2] : r[0]];
  return [0, ...r];
}
export function sidePots(players, board) {
  const levels = [...new Set(players.map((p) => p.bet).filter(Boolean))].sort(
      (a, b) => a - b,
    ),
    payouts = players.map(() => 0);
  let prev = 0;
  for (const level of levels) {
    let contributors = players
        .map((p, i) => ({ p, i }))
        .filter((x) => x.p.bet >= level),
      amount = (level - prev) * contributors.length;
    prev = level;
    let eligible = contributors.filter((x) => !x.p.folded);
    if (!eligible.length) {
      for (const x of contributors)
        payouts[x.i] += level - (levels[levels.indexOf(level) - 1] || 0);
      continue;
    }
    let best = eligible.reduce((a, b) =>
        compare(
          best7([...a.p.hand, ...board]),
          best7([...b.p.hand, ...board]),
        ) >= 0
          ? a
          : b,
      ),
      winners = eligible.filter(
        (x) =>
          compare(
            best7([...x.p.hand, ...board]),
            best7([...best.p.hand, ...board]),
          ) === 0,
      );
    let each = Math.floor(amount / winners.length),
      odd = amount % winners.length;
    for (const x of winners) payouts[x.i] += each + (odd-- > 0 ? 1 : 0);
  }
  return payouts;
}
export function farkleScore(dice) {
  if (!dice.length) return 0;
  const n = Array(7).fill(0);
  dice.forEach((d) => n[int(d, 1, 6)]++);
  if (dice.length === 6) {
    if (n.slice(1).every((v) => v === 1)) return 1500;
    if (n.filter((v) => v === 2).length === 3) return 1500;
  }
  let score = 0;
  for (let d = 1; d <= 6; d++) {
    if (n[d] >= 3) {
      score += (d === 1 ? 1000 : d * 100) * 2 ** (n[d] - 3);
      n[d] = 0;
    }
    if (d === 1 || d === 5) score += n[d] * (d === 1 ? 100 : 50);
    else if (n[d]) return null;
  }
  return score;
}
function return1500() {
  return 1500;
}
export function roulettePayout(kind, selection, n, stake) {
  stake = int(stake, 1, 20);
  const red = new Set([
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
  ]);
  if (kind === "straight") return n === int(selection, 0, 36) ? stake * 36 : 0;
  if (kind === "red" || kind === "black")
    return n !== 0 && (kind === "red" ? red.has(n) : !red.has(n))
      ? stake * 2
      : 0;
  if (kind === "odd" || kind === "even")
    return n !== 0 && n % 2 === (kind === "odd" ? 1 : 0) ? stake * 2 : 0;
  if (kind === "low" || kind === "high")
    return n !== 0 && (kind === "low" ? n <= 18 : n >= 19) ? stake * 2 : 0;
  if (kind === "dozen")
    return n > 0 && Math.ceil(n / 12) === int(selection, 1, 3) ? stake * 3 : 0;
  throw Error("Unknown roulette bet.");
}
export const slot = (stops) => {
  const s = stops.map((n) => (n < 6 ? "Lemon" : n < 9 ? "Cherry" : "Bell"));
  return {
    symbols: s,
    pay: s.every((v) => v === s[0])
      ? { Lemon: 2, Cherry: 15, Bell: 50 }[s[0]]
      : 0,
  };
};
const label = (id, s) => s.log.unshift({ text: id, ...s.lastRoll });
const done = (s, won = true, text = "Finished") => {
  s.phase = "complete";
  s.won = won;
  s.result = text;
  return s;
};
const roll = (s, stat, tn, ctx, mod = 0) => {
  const a = ctx.roll(stat, tn, mod);
  s.lastRoll = {
    stat,
    tn,
    total: a.total,
    margin: a.total - tn,
    q: q(a.total - tn),
  };
  return s.lastRoll.q;
};
function opponent(s, ctx, stat = "aim", tn = 13) {
  return ctx.npcRoll ? ctx.npcRoll(stat, tn) : 7 + pick(ctx.random, 12);
}
function turn(s) {
  s.turn = (s.turn + 1) % s.players.length;
}
function requireTurn(s, who) {
  if (s.players[s.turn].id !== who) throw Error("Wait for your turn.");
}
function rollDice(r, n) {
  return Array.from({ length: n }, () => pick(r, 6) + 1);
}
function nextDice(s, r) {
  s.dice = rollDice(r, s.remaining || 6);
  s.kept = [];
  s.canKeep =
    s.dice.some((d) => d === 1 || d === 5) ||
    s.dice.some((d) => s.dice.filter((x) => x === d).length >= 3);
  if (!s.canKeep && farkleScore(s.dice) == null) {
    s.turnScore = 0;
    s.remaining = 6;
    turn(s);
    s.message = "Farkled! Next player.";
    s.dice = [];
  }
}
export function createGame(type, players, random = Math.random) {
  const s = {
    type,
    players: players.map((p) => ({ ...p, score: 0 })),
    phase: "active",
    turn: 0,
    round: 0,
    log: [],
    message: "Choose an action.",
    lastRoll: null,
  };
  switch (type) {
    case "darts":
      s.scores = players.map(() => 301);
      s.visit = 301;
      s.dart = 0;
      break;
    case "pool":
      s.remaining = players.map(() => 7);
      s.position = 0;
      break;
    case "snooker":
      s.reds = 6;
      s.colour = false;
      s.clear = 2;
      break;
    case "arm":
      s.leverage = 0;
      s.beat = 0;
      break;
    case "air":
    case "football":
      s.possession = 0;
      s.setup = 0;
      break;
    case "shove":
      s.marks = players.map(() => Array(5).fill(0));
      s.throws = 0;
      break;
    case "bowling":
      s.frames = players.map(() => []);
      s.ball = 0;
      s.pins = 10;
      break;
    case "quiz":
      s.question = 0;
      break;
    case "liar":
      s.counts = players.map(() => 5);
      s.hands = s.counts.map((n) => rollDice(random, n));
      s.bid = null;
      break;
    case "farkle":
      s.turnScore = 0;
      s.remaining = 6;
      s.dice = [];
      s.target = 2000;
      break;
    case "domino": {
      let tiles = [];
      for (let a = 0; a < 7; a++)
        for (let b = a; b < 7; b++) tiles.push([a, b]);
      tiles = shuffle(tiles, random);
      s.hands = players.map(() => tiles.splice(0, 7));
      s.stock = tiles;
      s.ends = [];
      s.passes = 0;
      break;
    }
    case "slots":
    case "roulette":
    case "racebook":
    case "wheel":
    case "fortune":
    case "love":
      break;
    case "blackjack":
      s.deck = deck(random);
      s.hand = [s.deck.pop(), s.deck.pop()];
      s.dealer = [s.deck.pop(), s.deck.pop()];
      s.multiplier = 1;
      s.round = 1;
      if (natural(s.hand) || natural(s.dealer)) finishBlackjack(s);
      break;
    case "threecard":
      s.deck = deck(random);
      s.hand = s.deck.splice(0, 3);
      s.dealer = s.deck.splice(0, 3);
      break;
    case "poker": {
      s.deck = deck(random);
      s.hands = players.map(() => s.deck.splice(0, 2));
      s.board = s.deck.splice(0, 5);
      s.street = 0;
      s.bets = players.map(() => 0);
      s.folded = players.map(() => false);
      s.acted = [];
      break;
    }
    case "bingo":
      s.draws = shuffle(
        Array.from({ length: 90 }, (_, i) => i + 1),
        random,
      );
      s.called = [];
      s.tickets = players.map(() =>
        shuffle(
          Array.from({ length: 90 }, (_, i) => i + 1),
          random,
        )
          .slice(0, 15)
          .sort((a, b) => a - b),
      );
      break;
    case "puzzle":
      s.board = [1, 2, 3, 4, 5, 6, 7, 8, 0];
      for (let m = 0; m < 40; m++) {
        let z = s.board.indexOf(0),
          ns = [
            z - 3,
            z + 3,
            z % 3 ? z - 1 : -1,
            z % 3 < 2 ? z + 1 : -1,
          ].filter((i) => i >= 0 && i < 9),
          i = ns[pick(random, ns.length)];
        [s.board[z], s.board[i]] = [s.board[i], s.board[z]];
      }
      s.attempts = 0;
      break;
    case "blocks":
      s.grid = Array(72).fill(0);
      s.piece = pick(random, 3) + 1;
      s.next = pick(random, 3) + 1;
      break;
    case "snake":
      s.body = [
        [2, 2],
        [1, 2],
        [0, 2],
      ];
      s.food = [4, 2];
      s.moves = 0;
      break;
    case "maze":
      s.pos = [0, 0];
      s.visited = ["0,0"];
      s.teas = 4;
      s.lives = 3;
      break;
    case "drinking":
      s.strain = 0;
      break;
    case "social":
      s.rapport = 0;
      s.patience = 3;
      s.used = [];
      break;
    case "promotion":
      s.audience = 0;
      s.budget = 0;
      s.used = [];
      break;
    case "bar":
      s.satisfaction = 0;
      s.orders = 0;
      break;
    case "deals":
      s.quantity = 1;
      s.negotiated = false;
      break;
    case "syndicate":
      s.trust = 0;
      s.pressure = 0;
      s.units = 0;
      s.capital = 0;
      break;
    case "club":
      s.energy = 3;
      s.attendance = 10;
      s.cost = 0;
      s.margin = 0;
      break;
    case "bowling":
      break;
    case "pool":
      break;
    default:
      s.progress = 0;
      s.lives = 3;
      s.energy = 3;
      s.fatigue = 0;
      s.lastChoice = "";
      s.wins = 0;
  }
  return s;
}
export function bowlingScore(frames) {
  let sum = 0;
  for (let i = 0; i < Math.min(10, frames.length); i++) {
    let f = frames[i].rolls ?? frames[i];
    if (i === 9) {
      sum += f.reduce((a, b) => a + b, 0);
      continue;
    }
    let next = frames.slice(i + 1).flatMap((f) => f.rolls ?? f);
    if (f[0] === 10) {
      if (next.length < 2) return sum;
      sum += 10 + next[0] + next[1];
    } else if (f.length >= 2 && f[0] + f[1] === 10) {
      if (!next.length) return sum;
      sum += 10 + next[0];
    } else sum += f.reduce((a, b) => a + b, 0);
  }
  return sum;
}
function finishBlackjack(s) {
  while (total21(s.dealer) < 17) s.dealer.push(s.deck.pop());
  let a = total21(s.hand),
    b = total21(s.dealer);
  s.returnUnits =
    a > 21
      ? 0
      : natural(s.dealer)
        ? natural(s.hand)
          ? 1
          : 0
        : natural(s.hand)
          ? 2.5
          : b > 21 || a > b
            ? 2
            : a === b
              ? 1
              : 0;
  done(
    s,
    s.returnUnits > 1,
    `You ${a}, dealer ${b}. ${s.returnUnits > 1 ? "Won" : s.returnUnits === 1 ? "Push" : "Lost"}.`,
  );
}
function challenge(s, action, ctx, choices, rounds = 5, target = 8) {
  const c = choices[action];
  if (!c) throw Error("Choose a listed action.");
  let grade = roll(s, c[0], c[1], ctx, c[2] || 0),
    points = Math.max(0, grade + 1);
  s.players[s.turn].score += points;
  s.progress += grade >= 0 ? 1 : 0;
  if (grade < 0) s.lives -= grade === -2 ? 2 : 1;
  s.round++;
  label(`${action}: ${points} points`, s);
  if (s.round >= rounds || s.lives <= 0)
    done(
      s,
      s.players[s.turn].score >= target,
      `${s.players[s.turn].score} points · ${s.lives > 0 ? "set finished" : "out of lives"}`,
    );
  return s;
}
// Every activity routes to a game-specific transition. A client never supplies its die total or payout.
export function stepGame(input, who, action, args = {}, ctx) {
  const s = copy(input);
  if (s.phase !== "active") throw Error("This game has ended.");
  requireTurn(s, who);
  const r = ctx.random,
    p = s.players[s.turn];
  s.message = "";
  s.lastRoll = null;
  if (action === "concede") {
    done(s, false, "Conceded.");
    s.winner =
      s.players.length > 1
        ? s.players[(s.turn + 1) % s.players.length].id
        : null;
    return s;
  }
  switch (s.type) {
    case "darts": {
      let wedge = int(args.wedge ?? 20, 1, 20),
        ring = args.ring || "single";
      if (!["single", "double", "treble", "bull25", "bull50"].includes(ring))
        throw Error("Choose a dart ring.");
      let g = roll(
        s,
        "aim",
        ring === "single"
          ? 10
          : ring === "double" || ring === "bull25"
            ? 13
            : 16,
        ctx,
      );
      let scored =
        g >= 0
          ? ring === "bull25"
            ? 25
            : ring === "bull50"
              ? 50
              : wedge * { single: 1, double: 2, treble: 3 }[ring]
          : g === -1
            ? wedge
            : [
                20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9,
                12, 5,
              ][
                ([
                  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14,
                  9, 12, 5,
                ].indexOf(wedge) +
                  (pick(r, 2) ? 1 : 19)) %
                  20
              ];
      let n = s.scores[s.turn] - scored,
        finish = ring === "double" || ring === "bull50";
      s.dart++;
      if (n < 0 || n === 1 || (n === 0 && (!finish || g < 0))) {
        s.scores[s.turn] = s.visit;
        s.message = "Bust — visit restored.";
        s.dart = 3;
      } else {
        s.scores[s.turn] = n;
        s.message = `Scored ${scored}.`;
        if (n === 0) {
          s.winner = p.id;
          done(s, true, `${p.name} checked out!`);
        }
      }
      label(s.message, s);
      if (s.dart === 3 && s.phase === "active") {
        turn(s);
        s.dart = 0;
        s.visit = s.scores[s.turn];
      }
      break;
    }
    case "pool": {
      if (action === "safety") {
        let g = roll(s, "sav", 13, ctx);
        s.position = g >= 0 ? 2 : 0;
        turn(s);
      } else if (action === "pot") {
        let g = roll(s, "aim", 13 + s.position + (args.difficult ? 3 : 0), ctx);
        s.position = 0;
        if (g >= 0) {
          if (s.remaining[s.turn] > 0) s.remaining[s.turn]--;
          else {
            s.winner = p.id;
            done(s, true, `${p.name} pots the black.`);
          }
        } else {
          if (g === -2) s.position = -2;
          turn(s);
        }
      } else throw Error("Pot or play safety.");
      s.message = `Balls left ${s.remaining.join(" / ")}; black after clearing.`;
      label(action, s);
      break;
    }
    case "snooker": {
      let ball = s.colour
        ? int(args.ball ?? 7, 2, 7)
        : s.reds > 0
          ? 1
          : s.clear;
      if (action === "safety") {
        roll(s, "sav", 13, ctx);
        turn(s);
      } else if (action === "pot") {
        let g = roll(s, "aim", ball === 1 ? 13 : 12 + ball, ctx);
        if (g >= 0) {
          p.score += ball;
          if (s.reds > 0 && !s.colour) {
            s.reds--;
            s.colour = true;
          } else if (s.colour) s.colour = false;
          else s.clear++;
        } else {
          if (g === -2)
            s.players[(s.turn + 1) % s.players.length].score += Math.max(
              4,
              ball,
            );
          turn(s);
        }
      } else throw Error("Pot or safety.");
      if (s.clear > 7) finishScores(s);
      label(`Ball on ${ball}`, s);
      break;
    }
    case "arm": {
      let a = ["press", "brace", "feint"].indexOf(action);
      if (a < 0) throw Error("Choose a stance.");
      let b = pick(r, 3),
        stat = ["mus", "grt", "sav"][a],
        cyclic = (a - b + 3) % 3 === 2 ? 2 : 0,
        g = roll(s, stat, opponent(s, ctx, stat), ctx, cyclic);
      s.leverage += g >= 0 ? (g >= 2 ? 2 : 1) : -1;
      s.beat++;
      s.message = `Opponent ${["press", "brace", "feint"][b]}. Leverage ${s.leverage}.`;
      if (Math.abs(s.leverage) >= 3 || s.beat >= 5)
        done(
          s,
          s.leverage > 0,
          s.leverage > 0 ? "Pin! You win." : "Opponent wins the round.",
        );
      label(s.message, s);
      break;
    }
    case "air":
    case "football": {
      let allowed =
        s.type === "air"
          ? ["left", "centre", "right"]
          : ["pass", "shoot", "intercept"];
      if (!allowed.includes(action)) throw Error("Choose a table action.");
      if (action === "pass") {
        if ((s.passes || 0) >= 2)
          throw Error("Two setup passes used; shoot or intercept.");
        s.passes = (s.passes || 0) + 1;
        let g = roll(s, "mov", 10, ctx);
        s.setup = g >= 0 ? 1 : 0;
        if (++s.round % 3 === 0) turn(s);
      } else {
        let matched =
            s.type === "air" && pick(r, 3) === allowed.indexOf(action),
          g = roll(
            s,
            action === "intercept" ? "sav" : "aim",
            opponent(s, ctx, "mov") + (matched ? 2 : 0),
            ctx,
            s.setup,
          );
        s.setup = 0;
        s.passes = 0;
        if (g >= 0) p.score++;
        else s.players[(s.turn + 1) % s.players.length].score++;
        turn(s);
      }
      if (s.players.some((x) => x.score >= (s.type === "air" ? 7 : 5)))
        finishScores(s);
      label(action, s);
      break;
    }
    case "shove": {
      let bed = int(args.bed ?? 3, 1, 5) - 1,
        g = roll(
          s,
          "aim",
          action === "bump" ? 16 : action === "precise" ? 13 : 10,
          ctx,
        );
      if (g >= 0) s.marks[s.turn][bed] = Math.min(3, s.marks[s.turn][bed] + 1);
      s.throws++;
      if (s.marks[s.turn].every((x) => x === 3)) {
        s.winner = p.id;
        done(s, true, `${p.name} fills every bed.`);
      }
      if (s.throws === 5) {
        s.throws = 0;
        turn(s);
      }
      label(`Bed ${bed + 1}`, s);
      break;
    }
    case "bowling": {
      let fs = s.frames[s.turn];
      if (!fs.length || fs.at(-1).complete)
        fs.push({ rolls: [], complete: false });
      let obj = fs.at(-1),
        f = obj.rolls,
        frame = fs.length,
        first = f.length === 0,
        g = roll(s, "aim", action === "hook" ? 16 : 13, ctx),
        pins = first
          ? Math.min(
              s.pins,
              [0, 3, 6, 8, 9, 10][g + 2] +
                (action === "hook" && g >= 1 ? 1 : 0),
            )
          : Math.min(
              s.pins,
              [0, 1, Math.ceil(s.pins / 2), s.pins, s.pins, s.pins][g + 2],
            );
      f.push(pins);
      s.pins -= pins;
      if (frame < 10) {
        if (pins === 10 || f.length === 2) {
          obj.complete = true;
          s.pins = 10;
          turn(s);
        }
      } else {
        let extra = f[0] === 10 || f[0] + (f[1] || 0) === 10;
        if ((!extra && f.length === 2) || f.length === 3) {
          obj.complete = true;
          s.pins = 10;
          turn(s);
        } else if (s.pins === 0) s.pins = 10;
      }
      for (let i = 0; i < s.players.length; i++)
        s.players[i].score = bowlingScore(s.frames[i]);
      if (s.frames.every((x) => x.length === 10 && x.at(-1).complete))
        finishScores(s);
      label(`${pins} pins`, s);
      break;
    }
    case "quiz": {
      const qs = s.questions || ctx.questions;
      if (!qs?.length)
        throw Error("The GM must configure a private quiz bank.");
      let item = qs[s.question % qs.length];
      if (action !== "answer") throw Error("Submit an answer.");
      let a = String(args.answer || "")
        .trim()
        .toLowerCase();
      let ok = item.answers
        .map((x) => String(x).trim().toLowerCase())
        .includes(a);
      p.score += ok ? 1 : 0;
      s.message = ok ? "Correct." : `Answer: ${item.answers[0]}`;
      s.question++;
      if (s.question === 10) done(s, p.score >= 6, `${p.score}/10 correct`);
      label(s.message, s);
      break;
    }
    case "liar": {
      if (action === "bid") {
        let qty = int(
            args.quantity,
            1,
            s.counts.reduce((a, b) => a + b, 0),
          ),
          face = int(args.face, 1, 6);
        if (
          s.bid &&
          (qty < s.bid.quantity ||
            (qty === s.bid.quantity && face <= s.bid.face))
        )
          throw Error("Increase quantity or face.");
        s.bid = { quantity: qty, face, by: s.turn };
        turn(s);
      } else if (action === "call") {
        if (!s.bid) throw Error("No bid to call.");
        let count = s.hands.flat().filter((d) => d === s.bid.face).length,
          loser = count >= s.bid.quantity ? s.turn : s.bid.by;
        s.counts[loser]--;
        s.message = `${count} matching dice. ${s.players[loser].name} loses a die.`;
        if (s.counts.some((n) => n === 0)) {
          s.winner = s.players[s.counts.findIndex((n) => n > 0)].id;
          done(s, true, s.message);
        } else {
          s.hands = s.counts.map((n) => rollDice(r, n));
          s.bid = null;
          s.turn = loser;
        }
        label(s.message, s);
      } else throw Error("Bid or call.");
      break;
    }
    case "farkle": {
      if (action === "roll") {
        if (s.dice.length && !s.kept.length)
          throw Error("Keep a scoring combination before rerolling.");
        if (s.dice.length) {
          let values = s.kept.map((i) => s.dice[i]),
            score = farkleScore(values);
          if (score == null || score === 0)
            throw Error("Those dice do not score.");
          s.turnScore += score;
          s.remaining = s.dice.length - s.kept.length || 6;
        }
        nextDice(s, r);
      } else if (action === "keep") {
        const ids = [
          ...new Set(
            (args.indices || []).map((x) => int(x, 0, s.dice.length - 1)),
          ),
        ];
        if (!ids.length || !farkleScore(ids.map((i) => s.dice[i])))
          throw Error("Select scoring dice.");
        s.kept = ids;
      } else if (action === "bank") {
        let score =
          s.turnScore +
          (s.kept.length ? farkleScore(s.kept.map((i) => s.dice[i])) || 0 : 0);
        if (score < 300) throw Error("Bank at least 300.");
        p.score += score;
        if (p.score >= s.target) {
          s.winner = p.id;
          done(s, true, `${p.name} reaches ${p.score}.`);
        } else {
          turn(s);
          s.turnScore = 0;
          s.dice = [];
          s.kept = [];
          s.remaining = 6;
        }
      } else throw Error("Roll, keep or bank.");
      break;
    }
    case "domino": {
      let hand = s.hands[s.turn];
      if (action === "play") {
        let i = int(args.index, 0, hand.length - 1),
          t = [...hand[i]],
          side = args.side === "left" ? "left" : "right";
        if (!s.ends.length) s.ends = t;
        else {
          let e = side === "left" ? s.ends[0] : s.ends[1];
          if (!t.includes(e)) throw Error("Tile does not match.");
          let other = t[0] === e ? t[1] : t[0];
          s.ends[side === "left" ? 0 : 1] = other;
        }
        hand.splice(i, 1);
        s.passes = 0;
        if (!hand.length) {
          s.winner = p.id;
          done(s, true, `${p.name} clears their rack.`);
        } else turn(s);
      } else if (action === "draw") {
        if (
          !s.ends.length ||
          hand.some((t) => t.includes(s.ends[0]) || t.includes(s.ends[1]))
        )
          throw Error("Play a legal tile before drawing.");
        if (s.stock.length) {
          hand.push(s.stock.pop());
        } else {
          s.passes++;
          turn(s);
          if (s.passes >= s.players.length) {
            let pip = s.hands.map((h) => h.flat().reduce((a, b) => a + b, 0)),
              min = Math.min(...pip);
            s.winner = s.players[pip.indexOf(min)].id;
            done(s, true, "Blocked board — lowest pips wins.");
          }
        }
      } else throw Error("Play or draw/pass.");
      break;
    }
    case "slots": {
      let out = slot([pick(r, 10), pick(r, 10), pick(r, 10)]);
      s.symbols = out.symbols;
      s.returnUnits = out.pay;
      done(
        s,
        out.pay > 0,
        `${out.symbols.join(" · ")} — total return £${out.pay}`,
      );
      break;
    }
    case "blackjack": {
      if (!["hit", "stand", "double"].includes(action))
        throw Error("Hit, stand or double.");
      if (action === "double") {
        if (s.hand.length !== 2)
          throw Error("Double on your first decision only.");
        s.multiplier = 2;
        s.hand.push(s.deck.pop());
        finishBlackjack(s);
      } else if (action === "hit") {
        s.hand.push(s.deck.pop());
        if (total21(s.hand) >= 21) finishBlackjack(s);
      } else finishBlackjack(s);
      break;
    }
    case "roulette": {
      s.number = pick(r, 37);
      s.returnUnits = roulettePayout(
        args.kind || "red",
        args.selection ?? 0,
        s.number,
        1,
      );
      done(
        s,
        s.returnUnits > 0,
        `Wheel lands ${s.number}. Return ${s.returnUnits}× stake.`,
      );
      break;
    }
    case "threecard": {
      if (!["fold", "play"].includes(action)) throw Error("Fold or play.");
      s.multiplier = action === "play" ? 2 : 1;
      let a = rank3(s.hand),
        b = rank3(s.dealer),
        qual = b[0] > 0 || b[1] >= 12,
        cmp = compare(a, b);
      s.returnUnits =
        action === "fold" ? 0 : !qual ? 3 : cmp > 0 ? 4 : cmp === 0 ? 2 : 0;
      done(
        s,
        s.returnUnits > 2,
        `Your ${s.hand.map(cardName).join(" ")}; dealer ${s.dealer.map(cardName).join(" ")}. ${!qual ? "Dealer does not qualify." : cmp > 0 ? "You win." : cmp === 0 ? "Push." : "Dealer wins."}`,
      );
      break;
    }
    case "poker": {
      if (!["check", "call", "raise", "fold"].includes(action))
        throw Error("Choose a poker action.");
      let top = Math.max(...s.bets);
      if (action === "fold") s.folded[s.turn] = true;
      else if (action === "raise") {
        let n = int(args.amount, top + 2, 20);
        s.bets[s.turn] = n;
        s.acted = [];
      } else if (action === "call") s.bets[s.turn] = top;
      else if (s.bets[s.turn] < top)
        throw Error("Call or fold the outstanding bet.");
      s.acted.push(s.turn);
      let active = s.players.map((_, i) => i).filter((i) => !s.folded[i]);
      if (active.length === 1) {
        s.winner = s.players[active[0]].id;
        done(s, true, "All other players folded.");
      } else if (
        active.every(
          (i) => s.acted.includes(i) && s.bets[i] === Math.max(...s.bets),
        )
      ) {
        s.street++;
        s.acted = [];
        if (s.street === 4) {
          let results = sidePots(
            s.players.map((x, i) => ({
              ...x,
              bet: s.bets[i] + 1,
              folded: s.folded[i],
              hand: s.hands[i],
            })),
            s.board,
          );
          s.pokerReturns = results;
          s.winner = s.players[results.indexOf(Math.max(...results))].id;
          done(s, true, "Showdown — best five of seven.");
        }
      }
      do {
        turn(s);
      } while (s.folded[s.turn] && s.phase === "active");
      break;
    }
    case "racebook": {
      let runner = int(args.runner ?? 1, 1, 6);
      s.number = pick(r, 6) + 1;
      s.returnUnits = runner === s.number ? 5 : 0;
      done(
        s,
        runner === s.number,
        `Runner ${s.number} wins. ${runner === s.number ? "5× total return." : "Ticket loses."}`,
      );
      break;
    }
    case "bingo": {
      if (action !== "call") throw Error("Call the next ball.");
      s.called.push(s.draws.pop());
      s.message = `Called ${s.called.at(-1)}`;
      let wins = s.tickets.map((t, i) => ({
        i,
        n: t.filter((n) => s.called.includes(n)).length,
      }));
      for (const w of wins) s.players[w.i].score = w.n;
      if (wins.some((w) => w.n === 15)) {
        s.winner = s.players[wins.find((w) => w.n === 15).i].id;
        done(
          s,
          true,
          `${s.players[wins.find((w) => w.n === 15).i].name}: full house.`,
        );
      }
      break;
    }
    case "wheel": {
      s.number = pick(r, 12);
      s.prize =
        s.number < 5
          ? "Small cosmetic ticket"
          : s.number < 8
            ? "Soft drink voucher"
            : s.number < 10
              ? "Practice token"
              : s.number === 10
                ? "Poster cosmetic"
                : "Featured mascot badge";
      done(s, true, `Won: ${s.prize}`);
      break;
    }
    case "blocks": {
      let col = int(args.column ?? 2, 0, 5),
        row = 11;
      while (row >= 0 && s.grid[row * 6 + col]) row--;
      if (row < 0) {
        done(s, false, "Top out.");
        break;
      }
      s.grid[row * 6 + col] = s.piece;
      let seen = new Set(),
        group = [],
        todo = [row * 6 + col];
      while (todo.length) {
        let k = todo.pop();
        if (seen.has(k) || s.grid[k] !== s.piece) continue;
        seen.add(k);
        group.push(k);
        let x = k % 6,
          y = Math.floor(k / 6);
        for (let [nx, ny] of [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ])
          if (nx >= 0 && nx < 6 && ny >= 0 && ny < 12) todo.push(ny * 6 + nx);
      }
      if (group.length >= 4) {
        for (let k of group) s.grid[k] = 0;
        p.score += group.length * 10;
        for (let x = 0; x < 6; x++) {
          let vals = [];
          for (let y = 11; y >= 0; y--)
            if (s.grid[y * 6 + x]) vals.push(s.grid[y * 6 + x]);
          for (let y = 11; y >= 0; y--) s.grid[y * 6 + x] = vals[11 - y] || 0;
        }
      }
      s.piece = s.next;
      s.next = pick(r, 3) + 1;
      if (++s.round === 36) done(s, p.score >= 80, `${p.score} block points`);
      break;
    }
    case "snake": {
      let d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[
        action
      ];
      if (!d) throw Error("Choose a direction.");
      let head = [s.body[0][0] + d[0], s.body[0][1] + d[1]],
        eat = head[0] === s.food[0] && head[1] === s.food[1],
        body = eat ? s.body : s.body.slice(0, -1);
      if (
        head.some((x) => x < 0 || x > 7) ||
        body.some((x) => x[0] === head[0] && x[1] === head[1])
      ) {
        done(s, false, `Queue collision. ${p.score} points.`);
        break;
      }
      s.body.unshift(head);
      if (!eat) s.body.pop();
      else {
        p.score += 10;
        let free = [];
        for (let x = 0; x < 8; x++)
          for (let y = 0; y < 8; y++)
            if (!s.body.some((z) => z[0] === x && z[1] === y))
              free.push([x, y]);
        if (!free.length) {
          done(s, true, "Queue fills the precinct!");
          break;
        }
        s.food = free[pick(r, free.length)];
      }
      if (++s.moves === 100) done(s, true, `${p.score} points in 100 moves`);
      break;
    }
    case "maze": {
      let d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[
        action
      ];
      if (!d) throw Error("Choose a direction.");
      let next = [s.pos[0] + d[0], s.pos[1] + d[1]];
      if (next.some((x) => x < 0 || x > 4)) throw Error("Wall at the edge.");
      s.pos = next;
      let key = next.join(",");
      if (!s.visited.includes(key)) {
        s.visited.push(key);
        p.score += 10;
        if ((next[0] + next[1]) % 3 === 0 && roll(s, "mov", 13, ctx) < 0)
          s.lives--;
      }
      if (s.visited.length === 25 || s.lives <= 0 || ++s.round === 60)
        done(
          s,
          s.visited.length === 25,
          `${p.score} crumbs; ${s.lives} lives.`,
        );
      break;
    }
    case "puzzle": {
      let i = action === "graft" ? 0 : int(args.index, 0, 8),
        blank = s.board.indexOf(0),
        a = [i % 3, Math.floor(i / 3)],
        b = [blank % 3, Math.floor(blank / 3)];
      if (action === "graft") {
        let g = roll(s, "grf", 13, ctx);
        if (g >= 0) done(s, true, "Graft opens the fictional terminal.");
        else if (++s.attempts === 3)
          done(s, false, "Three attempts: alarm clock fills.");
      } else {
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1)
          throw Error("Slide a tile beside the blank.");
        [s.board[i], s.board[blank]] = [s.board[blank], s.board[i]];
        s.round++;
        if (s.board.every((x, j) => x === (j + 1) % 9))
          done(s, true, `Solved in ${s.round} moves.`);
      }
      break;
    }
    case "drinking": {
      if (action === "withdraw") {
        done(s, s.strain < 3, `${p.score} crowd points; bowed out.`);
        break;
      }
      let ch = { sip: [10, 1], keepup: [13, 2], showoff: [16, 3] }[action];
      if (!ch) throw Error("Choose a pace.");
      let g = roll(s, "grt", ch[0], ctx);
      if (g >= 0) p.score += ch[1];
      else s.strain += g === -2 ? 2 : 1;
      if (++s.round === 4 || s.strain >= 3)
        done(s, s.strain < 3, `${p.score} points · strain ${s.strain}.`);
      label(action, s);
      break;
    }
    case "social": {
      if (action === "leave") {
        done(s, s.rapport > 0, `Rapport ${s.rapport}; conversation ended.`);
        break;
      }
      let stat = { listen: "sav", charm: "frt", banter: "frt", stand: "btl" }[
        action
      ];
      if (!stat) throw Error("Choose a conversational approach.");
      let g = roll(s, stat, 13 + (s.used.includes(action) ? 2 : 0), ctx);
      s.used.push(action);
      if (g >= 0) s.rapport = Math.min(3, s.rapport + 1);
      else s.patience -= g === -2 ? 2 : 1;
      if (++s.round === 3 || s.patience <= 0)
        done(
          s,
          s.rapport > 0,
          `Rapport ${s.rapport}; ${s.patience > 0 ? "an introduction is offered" : "they need space"}.`,
        );
      label(action, s);
      break;
    }
    case "promotion": {
      let stat = { design: "grf", outreach: "frt", research: "sav" }[action];
      if (!stat) throw Error("Choose a promotion channel.");
      let g = roll(s, stat, 13, ctx);
      if (g >= 0) s.audience += g >= 2 ? 2 : 1;
      if (s.used.includes(action)) s.audience = Math.max(0, s.audience - 1);
      s.used.push(action);
      if (++s.round === 3)
        done(s, true, `Expected audience: ${10 + s.audience * 5}.`);
      label(action, s);
      break;
    }
    case "bar": {
      let stat = {
        order: "frt",
        prepare: "grf",
        serve: "mov",
        complaint: "sav",
      }[action];
      if (!stat) throw Error("Choose a shift role.");
      if (roll(s, stat, 13, ctx) >= 0) s.satisfaction++;
      if (++s.round === 6) {
        s.earned = 10 + Math.min(10, s.satisfaction * 2);
        done(s, true, `Shift complete: £${s.earned} wage including tips.`);
      }
      label(action, s);
      break;
    }
    case "deals": {
      if (action === "decline") {
        done(s, false, "Offer declined.");
        break;
      }
      if (action === "negotiate") {
        if (s.negotiated) throw Error("One negotiation per offer.");
        s.negotiated = true;
        let g = roll(s, "frt", 13, ctx);
        s.priceFactor = g >= 0 ? 1.1 : 0.9;
        s.message = "Offer adjusted. Accept or decline.";
      } else if (action === "accept") {
        s.sale = true;
        done(
          s,
          true,
          "Firm offer accepted; inventory and payment settle together.",
        );
      } else throw Error("Accept, negotiate or decline.");
      break;
    }
    case "syndicate": {
      let stat = {
        contract: "frt",
        dispute: "btl",
        research: "sav",
        reinvest: "grf",
        pause: "sav",
      }[action];
      if (!stat) throw Error("Choose a business action.");
      let g = roll(s, stat, 13, ctx);
      if (g >= 0) {
        s.trust++;
        s.capital += action === "contract" ? 10 : 0;
      } else s.pressure++;
      if (++s.round === 3) {
        s.earned = s.capital;
        done(
          s,
          s.trust >= 2,
          `Trust ${s.trust}, pressure ${s.pressure}, service fees £${s.capital}.`,
        );
      }
      label(action, s);
      break;
    }
    case "club": {
      let stat = {
        welcome: "frt",
        technical: "grf",
        floor: "mov",
        accounts: "sav",
        nerve: "btl",
      }[action];
      if (!stat) throw Error("Choose a club-night role.");
      let g = roll(s, stat, 13, ctx);
      if (g >= 0) {
        s.attendance += 5;
        s.margin += 4;
      } else s.cost += 5;
      if (++s.round === 5) {
        s.earned = Math.max(0, 10 + s.margin - s.cost);
        done(
          s,
          s.earned > 10,
          `${s.attendance} attendance · contracted net fee £${s.earned}.`,
        );
      }
      label(action, s);
      break;
    }
    case "dj": {
      if (!["build", "hold", "switch"].includes(action))
        throw Error("Choose a transition.");
      let g = roll(
        s,
        action === "build" ? "grf" : action === "hold" ? "frt" : "sav",
        13 + (s.lastChoice === action ? 2 : 0),
        ctx,
      );
      if (g >= 0) {
        if (action === "build") s.energy = Math.min(6, s.energy + 1);
        if (action === "hold" && s.energy >= 3 && s.energy <= 5) p.score += 2;
        if (action === "switch") {
          p.score += 2;
          s.fatigue = 0;
        }
      } else s.energy = Math.max(0, s.energy - 1);
      if (s.energy === 6) s.fatigue++;
      s.lastChoice = action;
      if (++s.round === 5) {
        p.score += s.energy - s.fatigue;
        done(s, p.score >= 6, `${p.score} set points.`);
      }
      label(action, s);
      break;
    }
    case "claw": {
      let g = roll(s, "aim", args.rare ? 16 : 13, ctx),
        chance = g === -2 ? 0 : g === -1 ? 0.2 : g >= 2 ? 0.8 : 0.6;
      if (args.rare) chance = Math.max(0, chance - 0.2);
      let won = r() < chance;
      s.prize = won
        ? args.rare
          ? "Rare borough mascot"
          : "Original plush pigeon"
        : null;
      done(s, won, won ? `Caught ${s.prize}!` : "Claw slips.");
      break;
    }
    case "fortune":
      s.prize = FORTUNES[pick(r, FORTUNES.length)];
      done(s, true, s.prize);
      break;
    case "love":
      s.prize = [
        "Joint Tenancy Risk",
        "Would Share Chips",
        "Mutual Overdraft",
        "A Very Good Bad Idea",
      ][pick(r, 4)];
      done(s, true, `${s.prize} — optional fictional conversation prompt.`);
      break;
    case "tennis": {
      let c = ["baseline", "net", "lob"].indexOf(action);
      if (c < 0) throw Error("Choose a tennis approach.");
      let npc = pick(r, 3),
        bonus = (c - npc + 3) % 3 === 2 ? 2 : 0,
        g = roll(
          s,
          ["aim", "mov", "sav"][c],
          opponent(s, ctx, "mov"),
          ctx,
          bonus,
        );
      if (g >= 0) p.score++;
      else s.players[(s.turn + 1) % s.players.length].score++;
      if (
        s.players.some((x) => x.score >= 7) &&
        Math.abs(s.players[0].score - s.players[1].score) >= 2
      )
        finishScores(s);
      if (++s.round === 40) finishScores(s);
      label(action, s);
      break;
    }
    case "golf": {
      let c = { putt: 10, bank: 13, obstacle: 16 }[action];
      if (!c) throw Error("Choose a putt.");
      let g = roll(s, "aim", c, ctx);
      s.progress += g >= 0 ? (g >= 2 ? 2 : 1) : 0;
      p.score++;
      s.round++;
      if (s.progress >= 3 || s.round % 6 === 0) {
        s.progress = 0;
        s.wins++;
      }
      if (s.wins === 6)
        done(s, p.score <= 24, `${p.score} strokes across six holes.`);
      label(action, s);
      break;
    }
    case "triathlon": {
      let tn = { cautious: 10, steady: 13, push: 16 }[action];
      if (!tn) throw Error("Choose a pace.");
      let stat = s.round < 2 ? "grt" : s.round < 4 ? "whl" : "mov",
        g = roll(s, stat, tn, ctx);
      let t =
        10 -
        g +
        (action === "cautious" ? 2 : action === "push" ? (g >= 0 ? -2 : 3) : 0);
      p.score += t;
      if (action === "push") s.fatigue++;
      if (++s.round === 6)
        done(
          s,
          p.score <= 60,
          `${p.score + 4} Watch minutes including transitions.`,
        );
      label(action, s);
      break;
    }
    case "fishing": {
      if (!["reel", "slacken", "read"].includes(action))
        throw Error("Choose a fishing action.");
      let g = roll(s, action === "read" ? "sav" : "mov", 13, ctx);
      if (g >= 0) s.progress++;
      else s.lives--;
      if (s.progress === 3) {
        s.prize = ["Canal Carp", "Old Boot", "Lost Badge"][pick(r, 3)];
        done(s, true, `Landed: ${s.prize}`);
      } else if (s.lives === 1) done(s, false, "The line goes slack.");
      label(action, s);
      break;
    }
    default: {
      const spec = CHALLENGES[s.type];
      if (!spec) throw Error(`Missing engine ${s.type}`);
      challenge(s, action, ctx, spec.choices, spec.rounds, spec.target);
      if (s.type === "keepie" && s.lastRoll.q < 0)
        done(s, false, `Dropped the ball after ${p.score} points.`);
      break;
    }
  }
  s.log = s.log.slice(0, 40);
  return s;
}
function finishScores(s) {
  let best = Math.max(...s.players.map((x) => x.score)),
    win = s.players.filter((x) => x.score === best);
  s.winner = win.length === 1 ? win[0].id : null;
  done(
    s,
    true,
    win.length === 1
      ? `${win[0].name} wins with ${best}.`
      : `Tie on ${best}; pot split.`,
  );
}
export const CHALLENGES = {
  pong: {
    choices: { straight: ["aim", 13], angle: ["aim", 16], lob: ["mov", 13] },
    rounds: 7,
    target: 12,
  },
  bricks: {
    choices: { weakwall: ["grf", 13], angle: ["aim", 16] },
    rounds: 6,
    target: 10,
  },
  invaders: {
    choices: { shoot: ["aim", 13], cover: ["mov", 13], repair: ["grf", 13] },
    rounds: 5,
    target: 8,
  },
  orbital: {
    choices: { blast: ["aim", 13], drift: ["mov", 13], navigate: ["sav", 13] },
    rounds: 5,
    target: 8,
  },
  platform: {
    choices: { jump: ["mov", 13], service: ["grf", 13], permit: ["sav", 13] },
    rounds: 6,
    target: 10,
  },
  arena: {
    choices: {
      guard: ["mus", 13],
      repair: ["grf", 13],
      distract: ["frt", 13],
      scout: ["sav", 13],
    },
    rounds: 5,
    target: 8,
  },
  racing: {
    choices: { safe: ["whl", 10], racing: ["whl", 13], shortcut: ["whl", 16] },
    rounds: 6,
    target: 10,
  },
  gallery: {
    choices: {
      normal: ["aim", 13],
      weakpoint: ["aim", 16],
      reload: ["grf", 10],
    },
    rounds: 6,
    target: 10,
  },
  pinball: {
    choices: { bumper: ["aim", 10], ramp: ["aim", 13], jackpot: ["aim", 16] },
    rounds: 12,
    target: 20,
  },
  cups: {
    choices: { throw: ["aim", 13], bank: ["aim", 16], rerack: ["sav", 10] },
    rounds: 6,
    target: 10,
  },
  karaoke: {
    choices: {
      sincere: ["frt", 13],
      swagger: ["btl", 13],
      showmanship: ["mov", 13],
    },
    rounds: 3,
    target: 6,
  },
  dance: {
    choices: {
      footwork: ["mov", 13],
      stamina: ["grt", 13],
      presence: ["frt", 13],
      nerve: ["btl", 13],
    },
    rounds: 4,
    target: 7,
  },
  basketball: {
    choices: {
      dribble: ["mov", 13],
      pass: ["sav", 13],
      inside: ["aim", 13],
      outside: ["aim", 16],
      block: ["mus", 13],
    },
    rounds: 8,
    target: 14,
  },
  boxing: {
    choices: {
      jab: ["aim", 13],
      clinch: ["mus", 13],
      footwork: ["mov", 13],
      guard: ["grt", 13],
    },
    rounds: 9,
    target: 15,
  },
  sound: {
    choices: {
      clean: ["grf", 13],
      selection: ["sav", 13],
      presence: ["frt", 13],
    },
    rounds: 3,
    target: 6,
  },
  keepie: {
    choices: { safe: ["mov", 10], flourish: ["mov", 13], trick: ["mov", 16] },
    rounds: 5,
    target: 8,
  },
};
export const QUESTIONS = [
  { q: "What does FRT stand for in The Smoke?" },
  { q: "Which device keeps the in-game time?" },
  { q: "Who leads The Chainring at the start?" },
  { q: "What is the phone called?" },
  { q: "How many Heat stars are possible?" },
  { q: "What stat is used for driving?" },
  { q: "Which faction is linked to pirate radio?" },
  { q: "What is the main cash symbol?" },
  { q: "A normal six-sided die has how many faces?" },
  { q: "What is a score of zero called in tennis?" },
];
export const FORTUNES = [
  "You will meet a tall, dark direct debit.",
  "Your lucky number is the one the landlord has not called yet.",
  "A pigeon knows what you did. It is open to negotiation.",
  "Good news: the future is bright. Bad news: it is the police helicopter.",
  "A fresh start awaits. Bring correct change.",
  "An old friend has a new invoice.",
];
export function publicGame(s, viewer) {
  const t = copy(s);
  if (t.type === "quiz") {
    t.questionText =
      t.phase === "complete" ? null : s.questions?.[s.question]?.q || null;
    delete t.questions;
  }
  delete t.deck;
  delete t.draws;
  if (t.type === "blackjack" && t.phase !== "complete")
    t.dealer = [t.dealer[0], { hidden: true }];
  if (t.type === "threecard" && t.phase !== "complete") {
    t.dealer = [];
    if (viewer !== t.players[0].id) t.hand = [];
  }
  if (["liar", "domino", "poker"].includes(t.type)) {
    let i = t.players.findIndex((p) => p.id === viewer);
    t.hand = i >= 0 ? t.hands[i] : [];
    t.handCounts = t.hands.map((h) => h.length);
    delete t.hands;
    if (t.type === "domino") {
      t.stockCount = t.stock.length;
      delete t.stock;
    }
    if (t.type === "poker")
      t.board =
        t.phase === "complete"
          ? t.board
          : t.board.slice(0, [0, 3, 4, 5][t.street]);
  }
  if (t.type === "bingo") {
    let i = t.players.findIndex((p) => p.id === viewer);
    t.ticket = i >= 0 ? t.tickets[i] : [];
    delete t.tickets;
  }
  return t;
}

export function dartsChoice(score) {
  if (score <= 40 && score % 2 === 0)
    return { wedge: score / 2, ring: "double" };
  if (score <= 40 || score === 61) return { wedge: 1, ring: "single" };
  if (score <= 60) return { wedge: score - 40, ring: "single" };
  return { wedge: 20, ring: "treble" };
}

// Identify the actual skill for a decision, so unrelated restrictions (e.g. Gagged Front)
// do not block darts, card decisions or conceding an interrupted game.
export function statForAction(s, action) {
  if (action === "concede") return null;
  const fixed = {
    darts: "aim",
    shove: "aim",
    bowling: "aim",
    maze: "mov",
    claw: "aim",
    golf: "aim",
  };
  if (fixed[s.type]) return fixed[s.type];
  if (s.type === "pool" || s.type === "snooker")
    return action === "safety" ? "sav" : "aim";
  if (s.type === "arm")
    return { press: "mus", brace: "grt", feint: "sav" }[action] || null;
  if (s.type === "air") return "aim";
  if (s.type === "football")
    return { pass: "mov", shoot: "aim", intercept: "sav" }[action] || null;
  if (s.type === "puzzle") return action === "graft" ? "grf" : null;
  if (s.type === "drinking") return action === "withdraw" ? null : "grt";
  const actions = {
    social: { listen: "sav", charm: "frt", banter: "frt", stand: "btl" },
    promotion: { design: "grf", outreach: "frt", research: "sav" },
    bar: { order: "frt", prepare: "grf", serve: "mov", complaint: "sav" },
    deals: { negotiate: "frt" },
    syndicate: {
      contract: "frt",
      dispute: "btl",
      research: "sav",
      reinvest: "grf",
      pause: "sav",
    },
    club: {
      welcome: "frt",
      technical: "grf",
      floor: "mov",
      accounts: "sav",
      nerve: "btl",
    },
    dj: { build: "grf", hold: "frt", switch: "sav" },
    tennis: { baseline: "aim", net: "mov", lob: "sav" },
  };
  if (actions[s.type]) return actions[s.type][action] || null;
  if (s.type === "triathlon")
    return s.round < 2 ? "grt" : s.round < 4 ? "whl" : "mov";
  if (s.type === "fishing") return action === "read" ? "sav" : "mov";
  return CHALLENGES[s.type]?.choices[action]?.[0] || null;
}
