// Original real-time cabinet practice. These runs do not authorize campaign money or prizes.
export const ARCADE_TYPES = [
  "bricks",
  "invaders",
  "orbital",
  "maze",
  "snake",
  "blocks",
  "platform",
  "arena",
  "racing",
  "gallery",
  "pinball",
];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
  distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  hit = (x, y, r, b) =>
    x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h;
export function newArcade(type, r = Math.random) {
  let s = {
    type,
    time: 0,
    score: 0,
    lives: 3,
    over: false,
    won: false,
    round: 1,
    tick: 0,
    cooldown: 0,
    objects: [],
    shots: [],
    fx: [],
    message: "",
    x: 320,
    y: 310,
    vx: 0,
    vy: 0,
  };
  switch (type) {
    case "bricks":
      s.x = 320;
      s.y = 280;
      s.vx = 150;
      s.vy = -190;
      s.pad = 320;
      s.objects = Array.from({ length: 48 }, (_, i) => ({
        x: 43 + (i % 12) * 46,
        y: 48 + Math.floor(i / 12) * 21,
        w: 42,
        h: 15,
        hp: i < 12 ? 2 : 1,
      }));
      break;
    case "invaders":
      s.objects = Array.from({ length: 28 }, (_, i) => ({
        x: 90 + (i % 7) * 65,
        y: 48 + Math.floor(i / 7) * 35,
        w: 27,
        h: 18,
      }));
      s.direction = 1;
      s.enemyShots = [];
      break;
    case "orbital":
      s.x = 320;
      s.y = 180;
      s.angle = -Math.PI / 2;
      s.objects = Array.from({ length: 8 }, (_, i) => ({
        x: r() * 640,
        y: r() * 260,
        r: 22,
        vx: (r() - 0.5) * 90,
        vy: (r() - 0.5) * 90,
      }));
      break;
    case "snake":
      s.body = [
        [3, 5],
        [2, 5],
        [1, 5],
      ];
      s.dir = [1, 0];
      s.food = [8, 5];
      s.size = 16;
      s.period = 0.18;
      break;
    case "maze": {
      s.cell = 0;
      s.eaten = [];
      s.width = 15;
      s.height = 11;
      s.walls = [];
      for (let y = 0; y < 11; y++)
        for (let x = 0; x < 15; x++)
          if (y % 2 === 1 && x % 3 === 2 && !(x === 2 && y === 1))
            s.walls.push(y * 15 + x);
      s.objects = [{ cell: 164 }, { cell: 150 }, { cell: 14 }];
      s.power = 0;
      s.period = 0.16;
      break;
    }
    case "blocks":
      s.grid = Array(84).fill(0);
      s.col = 2;
      s.row = 0;
      s.colour = 1 + Math.floor(r() * 3);
      s.period = 0.45;
      break;
    case "platform":
      s.x = 25;
      s.y = 200;
      s.vx = 0;
      s.vy = 0;
      s.ground = false;
      s.objects = [
        { x: 0, y: 330, w: 180, h: 30 },
        { x: 220, y: 290, w: 130, h: 20 },
        { x: 390, y: 250, w: 140, h: 20 },
        { x: 560, y: 330, w: 180, h: 30 },
        { x: 780, y: 280, w: 180, h: 20 },
        { x: 1000, y: 230, w: 170, h: 20 },
        { x: 1220, y: 330, w: 220, h: 30 },
      ];
      s.keys = [
        { x: 280, y: 260 },
        { x: 850, y: 250 },
        { x: 1100, y: 200 },
      ];
      break;
    case "arena":
      s.x = 320;
      s.y = 180;
      s.hp = 6;
      s.objects = Array.from({ length: 4 }, (_, i) => ({
        x: 40 + i * 180,
        y: 40,
        r: 12,
        hp: 2,
        hit: 0,
      }));
      break;
    case "racing":
      s.x = 320;
      s.y = 52;
      s.angle = 0;
      s.speed = 0;
      s.checkpoint = 0;
      s.lap = 0;
      break;
    case "gallery":
      s.ammo = 6;
      s.objects = [];
      s.spawn = 0;
      break;
    case "pinball":
      s.x = 320;
      s.y = 300;
      s.vx = 70;
      s.vy = -290;
      s.bumpers = [
        { x: 200, y: 95 },
        { x: 320, y: 70 },
        { x: 440, y: 95 },
        { x: 270, y: 170 },
        { x: 370, y: 170 },
      ];
      break;
    default:
      throw Error("Unknown direct cabinet.");
  }
  return s;
}
function lose(s) {
  s.lives--;
  if (s.lives <= 0) {
    s.over = true;
    s.won = false;
  }
  s.x = s.type === "platform" ? 25 : 320;
  s.y = s.type === "platform" ? 200 : 280;
  s.vx = s.type === "bricks" ? 150 : s.type === "pinball" ? 70 : 0;
  s.vy = s.type === "bricks" ? -190 : s.type === "pinball" ? -290 : 0;
  s.cooldown = 1;
}
function finish(s, won) {
  s.over = true;
  s.won = won;
  return s;
}
function moveDirection(input) {
  return input.left
    ? [-1, 0]
    : input.right
      ? [1, 0]
      : input.up
        ? [0, -1]
        : input.down
          ? [0, 1]
          : null;
}
export function updateArcade(s, dt, input = {}, r = Math.random) {
  if (s.over) return s;
  dt = clamp(dt, 0, 1 / 20);
  s.time += dt;
  s.tick += dt;
  s.cooldown = Math.max(0, s.cooldown - dt);
  switch (s.type) {
    case "bricks": {
      s.pad =
        input.pointerX != null
          ? clamp(input.pointerX, 45, 595)
          : clamp(
              s.pad + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 400 * dt,
              45,
              595,
            );
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 6 || s.x > 634) {
        s.x = clamp(s.x, 6, 634);
        s.vx = -s.vx;
      }
      if (s.y < 6) {
        s.y = 6;
        s.vy = Math.abs(s.vy);
      }
      if (s.vy > 0 && s.y >= 316 && s.y <= 328 && Math.abs(s.x - s.pad) < 51) {
        s.y = 315;
        s.vy = -Math.abs(s.vy);
        s.vx = (s.x - s.pad) * 5;
      }
      for (let b of s.objects)
        if (b.hp > 0 && hit(s.x, s.y, 6, b)) {
          b.hp--;
          s.vy = -s.vy;
          s.score += b.hp ? 10 : 20;
          break;
        }
      if (s.y > 370) lose(s);
      if (s.objects.every((b) => !b.hp)) finish(s, true);
      break;
    }
    case "invaders": {
      s.x = clamp(
        s.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 280 * dt,
        15,
        625,
      );
      if (input.fire && s.cooldown === 0) {
        s.shots.push({ x: s.x, y: 300 });
        s.cooldown = 0.22;
      }
      let edge = false;
      for (let b of s.objects) {
        b.x += s.direction * 28 * dt;
        if (b.x < 10 || b.x > 605) edge = true;
      }
      if (edge) {
        s.direction *= -1;
        for (let b of s.objects) b.y += 12;
      }
      if (s.tick > 0.7) {
        s.tick = 0;
        if (s.objects.length) {
          let b = s.objects[Math.floor(r() * s.objects.length)];
          s.enemyShots.push({ x: b.x + 14, y: b.y + 20 });
        }
      }
      for (let shot of s.shots) {
        shot.y -= 340 * dt;
        let b = s.objects.find((b) => hit(shot.x, shot.y, 3, b));
        if (b) {
          s.objects.splice(s.objects.indexOf(b), 1);
          shot.y = -20;
          s.score += 20;
        }
      }
      s.shots = s.shots.filter((b) => b.y > 0);
      for (let b of s.enemyShots) {
        b.y += 180 * dt;
        if (Math.abs(b.x - s.x) < 17 && b.y > 298 && b.y < 330) {
          b.y = 400;
          lose(s);
        }
      }
      s.enemyShots = s.enemyShots.filter((b) => b.y < 380);
      if (s.objects.some((b) => b.y > 285)) finish(s, false);
      if (!s.objects.length) finish(s, true);
      break;
    }
    case "orbital": {
      s.angle += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 3.2 * dt;
      if (input.up) {
        s.vx += Math.cos(s.angle) * 130 * dt;
        s.vy += Math.sin(s.angle) * 130 * dt;
      }
      s.vx *= 0.998;
      s.vy *= 0.998;
      s.x = (s.x + s.vx * dt + 640) % 640;
      s.y = (s.y + s.vy * dt + 360) % 360;
      if (input.fire && s.cooldown === 0) {
        s.shots.push({
          x: s.x,
          y: s.y,
          vx: Math.cos(s.angle) * 330 + s.vx,
          vy: Math.sin(s.angle) * 330 + s.vy,
          life: 1.2,
        });
        s.cooldown = 0.2;
      }
      for (let a of s.objects) {
        a.x = (a.x + a.vx * dt + 640) % 640;
        a.y = (a.y + a.vy * dt + 360) % 360;
        if (distance(a, s) < a.r + 9 && s.cooldown === 0) {
          lose(s);
          s.cooldown = 1;
        }
      }
      let fragments = [];
      for (let shot of s.shots) {
        shot.x = (shot.x + shot.vx * dt + 640) % 640;
        shot.y = (shot.y + shot.vy * dt + 360) % 360;
        shot.life -= dt;
        let a = s.objects.find((a) => !a.dead && distance(a, shot) < a.r);
        if (a) {
          a.dead = true;
          shot.life = 0;
          s.score += a.r > 12 ? 20 : 50;
          if (a.r > 12)
            for (let sign of [-1, 1])
              fragments.push({
                x: a.x,
                y: a.y,
                r: 10,
                vx: a.vy * sign + 30,
                vy: a.vx * sign - 20,
              });
        }
      }
      s.objects = s.objects.filter((a) => !a.dead).concat(fragments);
      s.shots = s.shots.filter((b) => b.life > 0);
      if (!s.objects.length) finish(s, true);
      break;
    }
    case "snake": {
      let d = moveDirection(input);
      if (d && (d[0] !== -s.dir[0] || d[1] !== -s.dir[1])) s.nextDir = d;
      if (s.tick >= s.period) {
        s.tick = 0;
        if (s.nextDir) s.dir = s.nextDir;
        s.nextDir = null;
        let h = [s.body[0][0] + s.dir[0], s.body[0][1] + s.dir[1]],
          eat = h[0] === s.food[0] && h[1] === s.food[1],
          body = eat ? s.body : s.body.slice(0, -1);
        if (
          h.some((x) => x < 0 || x >= 16) ||
          body.some((p) => p[0] === h[0] && p[1] === h[1])
        ) {
          finish(s, false);
          break;
        }
        s.body.unshift(h);
        if (eat) {
          s.score += 10;
          s.period = Math.max(0.075, s.period - 0.004);
          let empty = [];
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < 16; x++)
              if (!s.body.some((p) => p[0] === x && p[1] === y))
                empty.push([x, y]);
          if (!empty.length) finish(s, true);
          else s.food = empty[Math.floor(r() * empty.length)];
        } else s.body.pop();
      }
      break;
    }
    case "maze": {
      if (s.tick < s.period) break;
      s.tick = 0;
      let d = moveDirection(input);
      if (d) {
        let x = s.cell % 15,
          y = Math.floor(s.cell / 15),
          nx = x + d[0],
          ny = y + d[1],
          n = ny * 15 + nx;
        if (nx >= 0 && nx < 15 && ny >= 0 && ny < 11 && !s.walls.includes(n)) {
          s.cell = n;
          if (!s.eaten.includes(n)) {
            s.eaten.push(n);
            s.score += 10;
            if ([0, 14, 150, 164].includes(n)) s.power = 35;
          }
        }
      }
      if (s.power > 0) s.power--;
      for (let enemy of s.objects) {
        let x = enemy.cell % 15,
          y = Math.floor(enemy.cell / 15),
          moves = [
            [x - 1, y],
            [x + 1, y],
            [x, y - 1],
            [x, y + 1],
          ].filter(
            ([x, y]) =>
              x >= 0 &&
              x < 15 &&
              y >= 0 &&
              y < 11 &&
              !s.walls.includes(y * 15 + x),
          );
        moves.sort((a, b) => {
          let goal = s.cell,
            dist = (a) =>
              Math.abs(a[0] - (goal % 15)) +
              Math.abs(a[1] - Math.floor(goal / 15));
          return s.power ? dist(b) - dist(a) : dist(a) - dist(b);
        });
        if (moves.length) enemy.cell = moves[0][1] * 15 + moves[0][0];
        if (enemy.cell === s.cell) {
          if (s.power) {
            enemy.cell = 164;
            s.score += 100;
          } else {
            lose(s);
            s.cell = 0;
            enemy.cell = 164;
          }
        }
      }
      if (s.eaten.length === 165 - s.walls.length) finish(s, true);
      break;
    }
    case "blocks": {
      let move = input.tapLeft ? -1 : input.tapRight ? 1 : 0;
      s.col = clamp(s.col + move, 0, 5);
      if (s.tick >= s.period || input.tapDown) {
        s.tick = 0;
        if (s.row < 13 && !s.grid[(s.row + 1) * 6 + s.col]) s.row++;
        else {
          let i = s.row * 6 + s.col;
          if (s.grid[i]) {
            finish(s, false);
            break;
          }
          s.grid[i] = s.colour;
          let seen = new Set(),
            todo = [i],
            group = [];
          while (todo.length) {
            let k = todo.pop();
            if (seen.has(k) || s.grid[k] !== s.colour) continue;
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
              if (nx >= 0 && nx < 6 && ny >= 0 && ny < 14)
                todo.push(ny * 6 + nx);
          }
          if (group.length >= 4) {
            for (let k of group) s.grid[k] = 0;
            s.score += group.length * 10;
            for (let x = 0; x < 6; x++) {
              let vals = [];
              for (let y = 13; y >= 0; y--)
                if (s.grid[y * 6 + x]) vals.push(s.grid[y * 6 + x]);
              for (let y = 13; y >= 0; y--)
                s.grid[y * 6 + x] = vals[13 - y] || 0;
            }
          }
          s.row = 0;
          s.col = 2;
          s.colour = 1 + Math.floor(r() * 3);
        }
      }
      break;
    }
    case "platform": {
      let oldY = s.y;
      s.x = clamp(
        s.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 180 * dt,
        10,
        1430,
      );
      if (input.jump && s.ground) {
        s.vy = -330;
        s.ground = false;
      }
      s.vy += 650 * dt;
      s.y += s.vy * dt;
      s.ground = false;
      for (let b of s.objects)
        if (
          s.vy >= 0 &&
          s.x + 10 > b.x &&
          s.x - 10 < b.x + b.w &&
          oldY + 12 <= b.y + 1 &&
          s.y + 12 >= b.y
        ) {
          s.y = b.y - 12;
          s.vy = 0;
          s.ground = true;
        }
      for (let k of s.keys)
        if (!k.taken && distance(s, k) < 25) {
          k.taken = true;
          s.score += 100;
        }
      if (s.y > 390) lose(s);
      if (s.x > 1390) {
        if (s.keys.every((k) => k.taken)) finish(s, true);
        else s.message = "Collect all three permits before the exit.";
      }
      break;
    }
    case "arena": {
      s.x = clamp(
        s.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 160 * dt,
        12,
        628,
      );
      s.y = clamp(
        s.y + ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * 160 * dt,
        12,
        348,
      );
      if (input.fire && s.cooldown === 0) {
        for (let e of s.objects)
          if (distance(e, s) < 65) {
            e.hp--;
            s.score += 10;
            e.hit = 0.25;
          }
        s.cooldown = 0.4;
      }
      for (let e of s.objects) {
        let dist = Math.max(1, distance(e, s));
        e.x += ((s.x - e.x) / dist) * (35 + s.round * 8) * dt;
        e.y += ((s.y - e.y) / dist) * (35 + s.round * 8) * dt;
        e.hit = Math.max(0, e.hit - dt);
        if (dist < 23 && s.tick > 0.8) {
          s.hp--;
          s.tick = 0;
        }
      }
      s.objects = s.objects.filter((e) => e.hp > 0);
      if (!s.objects.length) {
        s.round++;
        if (s.round > 5) finish(s, true);
        else
          s.objects = Array.from({ length: s.round + 3 }, (_, i) => ({
            x: 25 + i * 75,
            y: 25,
            r: 12,
            hp: 2,
            hit: 0,
          }));
      }
      if (s.hp <= 0) finish(s, false);
      break;
    }
    case "racing": {
      s.speed = clamp(
        s.speed + ((input.up ? 130 : 0) - (input.down ? 200 : 30)) * dt,
        -60,
        250,
      );
      s.angle +=
        ((input.right ? 1 : 0) - (input.left ? 1 : 0)) *
        2.3 *
        dt *
        (Math.abs(s.speed) > 10 ? 1 : 0);
      s.x += Math.cos(s.angle) * s.speed * dt;
      s.y += Math.sin(s.angle) * s.speed * dt;
      let dx = (s.x - 320) / 280,
        dy = (s.y - 180) / 145,
        outer = dx * dx + dy * dy,
        ix = (s.x - 320) / 180,
        iy = (s.y - 180) / 75,
        inner = ix * ix + iy * iy;
      if (outer > 1 || inner < 1) {
        s.speed *= 0.94;
        s.x = clamp(s.x, 22, 618);
        s.y = clamp(s.y, 22, 338);
      }
      let checkpoints = [
        { x: 555, y: 180 },
        { x: 320, y: 305 },
        { x: 85, y: 180 },
        { x: 320, y: 52 },
      ];
      if (distance(s, checkpoints[s.checkpoint]) < 65) {
        s.checkpoint++;
        s.score += 100;
        if (s.checkpoint === 4) {
          s.checkpoint = 0;
          s.lap++;
          if (s.lap === 3) finish(s, true);
        }
      }
      break;
    }
    case "gallery": {
      s.spawn -= dt;
      if (input.reload) s.ammo = 6;
      if (s.spawn <= 0) {
        s.spawn = 0.7;
        s.objects.push({
          x: 50 + r() * 540,
          y: 75 + r() * 220,
          r: 22,
          friendly: r() < 0.2,
          life: 1.4,
        });
      }
      if (input.click && s.ammo > 0) {
        s.ammo--;
        let e = s.objects.find((e) => distance(e, input.click) < e.r);
        if (e) {
          s.score += e.friendly ? -50 : 25;
          if (e.friendly) s.lives--;
          e.life = 0;
        }
      }
      for (let e of s.objects) e.life -= dt;
      s.objects = s.objects.filter((e) => e.life > 0);
      if (s.lives <= 0) finish(s, false);
      if (s.time >= 60) finish(s, s.score > 0);
      break;
    }
    case "pinball": {
      s.vy += 240 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 160 || s.x > 480) {
        s.x = clamp(s.x, 160, 480);
        s.vx = -s.vx * 0.9;
      }
      if (s.y < 20) {
        s.y = 20;
        s.vy = Math.abs(s.vy);
      }
      for (let b of s.bumpers) {
        let d = distance(s, b);
        if (d < 22) {
          let dx = (s.x - b.x) / Math.max(d, 1),
            dy = (s.y - b.y) / Math.max(d, 1);
          s.x = b.x + dx * 23;
          s.y = b.y + dy * 23;
          s.vx = dx * 220;
          s.vy = dy * 220;
          s.score += 10;
        }
      }
      if (
        s.y > 290 &&
        s.y < 330 &&
        ((input.left && s.x < 320) || (input.right && s.x >= 320))
      ) {
        s.vy = -310;
        s.vx = s.x < 320 ? 100 : -100;
        s.score += 5;
        s.y = 288;
      }
      if (s.y > 380) lose(s);
      break;
    }
  }
  if (s.time > 180 && !s.over && s.type !== "pinball") finish(s, s.score > 0);
  return s;
}
let cabinet = null;
export function openArcade(type, title) {
  if (!ARCADE_TYPES.includes(type))
    throw Error("This direct practice cabinet is not available.");
  cabinet ??= new Arcade();
  cabinet.type = type;
  cabinet.title = title;
  cabinet.s = newArcade(type);
  cabinet.paused = true;
  cabinet.render({ force: true });
}
class Arcade extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "vice-direct-arcade",
    classes: ["smoke-vice-app"],
    window: { title: "Vice & A Slice · direct practice", resizable: true },
    position: { width: 730, height: 560 },
  };
  constructor() {
    super();
    this.keys = new Set();
    this.taps = new Set();
    this.paused = true;
    this.timer = 0;
    this.acc = 0;
    this.pointer = null;
    this.click = null;
  }
  async _renderHTML() {
    let d = document.createElement("div");
    d.innerHTML =
      '<section class="vs-pong"><h2></h2><p>Free local practice · no campaign payouts or verified scores</p><canvas width="640" height="360" tabindex="0" aria-label="Arcade practice. Arrows move, Space acts, R reloads. P pauses."></canvas><p><button type="button" data-play>Play / Pause</button> <button type="button" data-restart>New run</button></p><p>Arrows / WASD · Space jump/fire · R reload · click for gallery · P pause. Focus loss pauses.</p></section>';
    d.querySelector("h2").textContent = this.title;
    return d;
  }
  _replaceHTML(d, c) {
    c.replaceChildren(d);
  }
  _onRender(c, o) {
    super._onRender(c, o);
    cancelAnimationFrame(this.timer);
    const canvas = this.element.querySelector("canvas");
    this.element.querySelector("[data-play]").onclick = () => {
      this.paused = !this.paused;
      canvas.focus();
    };
    this.element.querySelector("[data-restart]").onclick = () => {
      this.s = newArcade(this.type);
      this.paused = true;
    };
    canvas.addEventListener("keydown", (e) => {
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          " ",
          "w",
          "a",
          "s",
          "d",
          "r",
          "p",
        ].includes(e.key)
      ) {
        e.preventDefault();
        if (!this.keys.has(e.key)) this.taps.add(e.key);
        this.keys.add(e.key);
        if (e.key === "p" && !e.repeat) this.paused = !this.paused;
      }
    });
    canvas.addEventListener("keyup", (e) => this.keys.delete(e.key));
    canvas.addEventListener("blur", () => {
      this.paused = true;
      this.keys.clear();
      this.taps.clear();
    });
    canvas.addEventListener("pointermove", (e) => {
      let r = canvas.getBoundingClientRect();
      this.pointer = ((e.clientX - r.left) * 640) / r.width;
    });
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus();
      let r = canvas.getBoundingClientRect();
      this.click = {
        x: ((e.clientX - r.left) * 640) / r.width,
        y: ((e.clientY - r.top) * 360) / r.height,
      };
    });
    let last = performance.now();
    const frame = (t) => {
      let dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!this.paused && !game.paused) {
        this.acc += dt;
        while (this.acc >= 1 / 60) {
          let k = this.keys,
            ts = this.taps,
            input = {
              left: k.has("ArrowLeft") || k.has("a"),
              right: k.has("ArrowRight") || k.has("d"),
              up: k.has("ArrowUp") || k.has("w"),
              down: k.has("ArrowDown") || k.has("s"),
              jump: k.has(" "),
              fire: k.has(" "),
              reload: ts.has("r"),
              tapLeft: ts.has("ArrowLeft") || ts.has("a"),
              tapRight: ts.has("ArrowRight") || ts.has("d"),
              tapDown: ts.has("ArrowDown") || ts.has("s"),
              pointerX: this.pointer,
              click: this.click,
            };
          updateArcade(this.s, 1 / 60, input);
          this.taps.clear();
          this.click = null;
          this.acc -= 1 / 60;
        }
      }
      drawArcade(canvas, this.s, this.paused);
      this.timer = requestAnimationFrame(frame);
    };
    this.timer = requestAnimationFrame(frame);
  }
  async close(o) {
    cancelAnimationFrame(this.timer);
    return super.close(o);
  }
}
export function drawArcade(canvas, s, paused) {
  let c = canvas.getContext("2d");
  c.fillStyle = "#0d1d20";
  c.fillRect(0, 0, 640, 360);
  c.font = "13px sans-serif";
  c.fillStyle = "#e6c879";
  c.fillText(
    `SCORE ${s.score}   LIVES ${s.lives}   ${Math.floor(s.time)}s`,
    16,
    20,
  );
  const rect = (x, y, w, h, colour = "#e6c879") => {
      c.fillStyle = colour;
      c.fillRect(x, y, w, h);
    },
    circle = (x, y, r, colour = "#e6c879") => {
      c.fillStyle = colour;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    };
  switch (s.type) {
    case "bricks":
      for (let b of s.objects)
        if (b.hp) rect(b.x, b.y, b.w, b.h, b.hp === 2 ? "#73bec3" : "#e6c879");
      rect(s.pad - 45, 322, 90, 8);
      circle(s.x, s.y, 6, "#fff");
      break;
    case "invaders":
      for (let b of s.objects) {
        rect(b.x, b.y, b.w, b.h, "#73bec3");
        rect(b.x + 4, b.y - 4, 4, 4);
        rect(b.x + 19, b.y - 4, 4, 4);
      }
      rect(s.x - 14, 310, 28, 14);
      for (let b of s.shots) rect(b.x, b.y, 3, 9, "#fff");
      for (let b of s.enemyShots) rect(b.x, b.y, 4, 8, "#cd83a4");
      break;
    case "orbital":
      for (let a of s.objects) {
        c.strokeStyle = "#73bec3";
        c.beginPath();
        c.arc(a.x, a.y, a.r, 0, 7);
        c.stroke();
      }
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.angle);
      c.strokeStyle = "#e6c879";
      c.beginPath();
      c.moveTo(13, 0);
      c.lineTo(-10, -8);
      c.lineTo(-5, 0);
      c.lineTo(-10, 8);
      c.closePath();
      c.stroke();
      c.restore();
      for (let b of s.shots) circle(b.x, b.y, 2, "#fff");
      break;
    case "snake":
      for (let p of s.body)
        rect(160 + p[0] * 19, 30 + p[1] * 19, 17, 17, "#73bec3");
      rect(160 + s.food[0] * 19, 30 + s.food[1] * 19, 17, 17);
      break;
    case "maze":
      for (let i = 0; i < 165; i++) {
        let x = 125 + (i % 15) * 26,
          y = 40 + Math.floor(i / 15) * 26;
        if (s.walls.includes(i)) rect(x, y, 24, 24, "#39666b");
        else if (!s.eaten.includes(i)) circle(x + 12, y + 12, 2);
      }
      circle(137 + (s.cell % 15) * 26, 52 + Math.floor(s.cell / 15) * 26, 9);
      for (let e of s.objects)
        circle(
          137 + (e.cell % 15) * 26,
          52 + Math.floor(e.cell / 15) * 26,
          9,
          s.power ? "#73bec3" : "#cd83a4",
        );
      break;
    case "blocks":
      for (let i = 0; i < 84; i++)
        rect(
          255 + (i % 6) * 22,
          36 + Math.floor(i / 6) * 22,
          20,
          20,
          ["#1b3437", "#e6c879", "#73bec3", "#cd83a4"][s.grid[i]],
        );
      rect(
        255 + s.col * 22,
        36 + s.row * 22,
        20,
        20,
        ["", "#e6c879", "#73bec3", "#cd83a4"][s.colour],
      );
      break;
    case "platform": {
      let cam = clamp(s.x - 250, 0, 800);
      for (let b of s.objects) rect(b.x - cam, b.y, b.w, b.h, "#39666b");
      for (let k of s.keys) if (!k.taken) circle(k.x - cam, k.y, 8);
      rect(s.x - cam - 9, s.y - 12, 18, 24);
      rect(1400 - cam, 270, 12, 60, "#73bec3");
      break;
    }
    case "arena":
      circle(s.x, s.y, 11);
      for (let e of s.objects)
        circle(e.x, e.y, e.r, e.hit ? "#fff" : "#cd83a4");
      c.fillText("HEARTS " + s.hp + "  WAVE " + s.round, 380, 20);
      break;
    case "racing": {
      c.fillStyle = "#30454a";
      c.beginPath();
      c.ellipse(320, 180, 280, 145, 0, 0, 7);
      c.fill();
      c.fillStyle = "#101e20";
      c.beginPath();
      c.ellipse(320, 180, 180, 75, 0, 0, 7);
      c.fill();
      rect(310, 35, 10, 30, "#fff");
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.angle);
      rect(-13, -7, 26, 14);
      c.restore();
      c.fillStyle = "#e6c879";
      c.fillText(
        "LAP " + (s.lap + 1) + "/3 · CHECKPOINT " + (s.checkpoint + 1),
        230,
        180,
      );
      break;
    }
    case "gallery":
      for (let e of s.objects) {
        circle(e.x, e.y, e.r, e.friendly ? "#73bec3" : "#cd83a4");
        c.fillStyle = "#0d1d20";
        c.textAlign = "center";
        c.fillText(e.friendly ? "FRIEND" : "TARGET", e.x, e.y + 4);
        c.textAlign = "left";
      }
      c.fillStyle = "#e6c879";
      c.fillText("AMMO " + s.ammo + " · R RELOAD", 400, 20);
      break;
    case "pinball":
      rect(155, 20, 5, 310, "#39666b");
      rect(480, 20, 5, 310, "#39666b");
      for (let b of s.bumpers) circle(b.x, b.y, 17, "#73bec3");
      rect(190, 315, 100, 8);
      rect(350, 315, 100, 8);
      circle(s.x, s.y, 7, "#fff");
      break;
  }
  if (paused || s.over) {
    rect(100, 135, 440, 90, "#071313e8");
    c.fillStyle = "#ecece1";
    c.font = "bold 22px sans-serif";
    c.textAlign = "center";
    c.fillText(
      s.over
        ? s.won
          ? "Run complete!"
          : "End of run"
        : "Paused · Play to begin",
      320,
      172,
    );
    c.font = "14px sans-serif";
    c.fillText(s.over ? "Score " + s.score : "Free local practice", 320, 200);
    c.textAlign = "left";
  } else if (s.message) {
    c.fillStyle = "#e6c879";
    c.fillText(s.message, 20, 350);
  }
}
