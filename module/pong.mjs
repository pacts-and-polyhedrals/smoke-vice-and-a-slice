// Original local practice cabinet. No campaign payouts or networked-score claims.
let pong = null;
export function openPong() {
  pong ??= new Pong();
  pong.render({ force: true });
}
export function advancePong(s, dt, input = 0, opponent = null) {
  s = structuredClone(s);
  if (s.over) return s;
  let h = 360,
    w = 640,
    pad = 72;
  s.py = Math.max(pad / 2, Math.min(h - pad / 2, s.py + input * 300 * dt));
  let target = s.y;
  s.ai +=
    opponent == null
      ? Math.max(-210 * dt, Math.min(210 * dt, target - s.ai))
      : opponent * 300 * dt;
  s.ai = Math.max(pad / 2, Math.min(h - pad / 2, s.ai));
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (s.y < 6) {
    s.y = 6;
    s.vy = Math.abs(s.vy);
  }
  if (s.y > h - 6) {
    s.y = h - 6;
    s.vy = -Math.abs(s.vy);
  }
  if (
    s.vx < 0 &&
    s.x <= 30 &&
    s.x >= 10 &&
    Math.abs(s.y - s.py) < pad / 2 + 6
  ) {
    s.x = 30;
    s.vx = Math.min(460, Math.abs(s.vx) * 1.05);
    s.vy = (s.y - s.py) * 7;
  }
  if (
    s.vx > 0 &&
    s.x >= 610 &&
    s.x <= 630 &&
    Math.abs(s.y - s.ai) < pad / 2 + 6
  ) {
    s.x = 610;
    s.vx = -Math.min(460, Math.abs(s.vx) * 1.05);
    s.vy = (s.y - s.ai) * 7;
  }
  if (s.x < 0 || s.x > w) {
    let missedLeft = s.x < 0;
    if (missedLeft) s.right++;
    else s.left++;
    s.x = 320;
    s.y = 180;
    s.vx = missedLeft ? 260 : -260;
    s.vy = 90;
    s.serve = 1;
  }
  s.over = s.left === 7 || s.right === 7;
  return s;
}
const fresh = () => ({
  x: 320,
  y: 180,
  vx: 260,
  vy: 90,
  py: 180,
  ai: 180,
  left: 0,
  right: 0,
  over: false,
  serve: 0,
});
class Pong extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "vice-rent-pong",
    classes: ["smoke-vice-app"],
    window: { title: "Rent-Pong · local practice", resizable: true },
    position: { width: 720, height: 550 },
  };
  constructor() {
    super();
    this.s = fresh();
    this.keys = new Set();
    this.paused = true;
    this.frame = 0;
    this.acc = 0;
    this.last = 0;
    this.timer = null;
  }
  async _renderHTML() {
    let e = document.createElement("div");
    e.innerHTML =
      '<section class="vs-pong"><h2>Rent-Pong</h2><p>Local free practice · first 7 · no cash or campaign score</p><canvas width="640" height="360" tabindex="0" aria-label="Pong practice. W/S or arrow keys move. Space pauses."></canvas><p><button type="button" data-pong="pause">Play / Pause</button> <button type="button" data-pong="restart">New game</button></p><p>W/S or ↑/↓ · pointer/touch to move · Space pauses. Losing focus pauses.</p></section>';
    return e;
  }
  _replaceHTML(e, c) {
    c.replaceChildren(e);
  }
  _onRender(c, o) {
    super._onRender(c, o);
    cancelAnimationFrame(this.timer);
    let canvas = this.element.querySelector("canvas");
    const down = (e) => {
        if (["ArrowUp", "ArrowDown", "w", "s", " "].includes(e.key)) {
          e.preventDefault();
          if (e.key === " ") this.paused = !this.paused;
          else this.keys.add(e.key);
        }
      },
      up = (e) => this.keys.delete(e.key);
    canvas.addEventListener("keydown", down);
    canvas.addEventListener("keyup", up);
    canvas.addEventListener("blur", () => {
      this.paused = true;
      this.keys.clear();
    });
    let drag = false;
    canvas.addEventListener("pointerdown", (e) => {
      drag = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.focus();
    });
    canvas.addEventListener("pointerup", () => (drag = false));
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      let r = canvas.getBoundingClientRect();
      this.s.py = Math.max(
        36,
        Math.min(324, ((e.clientY - r.top) * 360) / r.height),
      );
    });
    this.element.querySelector('[data-pong="pause"]').onclick = () => {
      this.paused = !this.paused;
      canvas.focus();
    };
    this.element.querySelector('[data-pong="restart"]').onclick = () => {
      this.s = fresh();
      this.paused = true;
    };
    this.last = performance.now();
    const frame = (t) => {
      let dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.paused && !game.paused && !this.s.over) {
        this.acc += dt;
        while (this.acc >= 1 / 60) {
          let input =
            (this.keys.has("s") || this.keys.has("ArrowDown") ? 1 : 0) -
            (this.keys.has("w") || this.keys.has("ArrowUp") ? 1 : 0);
          this.s = advancePong(this.s, 1 / 60, input);
          this.acc -= 1 / 60;
        }
      }
      this.draw(canvas);
      this.timer = requestAnimationFrame(frame);
    };
    this.timer = requestAnimationFrame(frame);
  }
  draw(canvas) {
    const ctx = canvas.getContext("2d"),
      s = this.s;
    ctx.fillStyle = "#101e20";
    ctx.fillRect(0, 0, 640, 360);
    ctx.strokeStyle = "#345354";
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(320, 0);
    ctx.lineTo(320, 360);
    ctx.stroke();
    ctx.fillStyle = "#e6c879";
    ctx.fillRect(18, s.py - 36, 10, 72);
    ctx.fillStyle = "#f0eee3";
    ctx.fillRect(612, s.ai - 36, 10, 72);
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${s.left}   ${s.right}`, 320, 50);
    if (this.paused || s.over) {
      ctx.fillStyle = "#000b";
      ctx.fillRect(100, 130, 440, 90);
      ctx.fillStyle = "#f0eee3";
      ctx.font = "22px sans-serif";
      ctx.fillText(
        s.over
          ? s.left === 7
            ? "You win!"
            : "The Local wins"
          : "Paused · Play to serve",
        320,
        181,
      );
    }
  }
  async close(o) {
    cancelAnimationFrame(this.timer);
    this.paused = true;
    return super.close(o);
  }
}
