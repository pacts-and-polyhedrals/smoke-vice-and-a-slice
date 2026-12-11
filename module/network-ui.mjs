import { NS } from "./catalog.mjs";
import { networkSessions, submitArcadeInput } from "./network-runtime.mjs";
import { drawArcade } from "./arcade.mjs";
let sequence = Date.now() * 1000;
const windows = new Map();
export function openNetwork(id, actor) {
  let app = windows.get(id);
  if (!app) {
    app = new NetworkCabinet(id, actor);
    windows.set(id, app);
  }
  app.actor = actor;
  app.render({ force: true });
  return app;
}
class NetworkCabinet extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["smoke-vice-app"],
    window: { title: "Vice & A Slice · Network cabinet", resizable: true },
    position: { width: 720, height: 560 },
  };
  constructor(id, actor) {
    super();
    this.idKey = id;
    this.actor = actor;
    this.keys = new Set();
    this.taps = {};
    this.frame = null;
    this.inputTimer = null;
    this.lastEpoch = null;
    this.lastInput = null;
    this.lastSent = 0;
  }
  async _renderHTML() {
    let e = document.createElement("section");
    e.className = "vs-pong";
    e.innerHTML =
      '<h2>Network cabinet</h2><p data-status></p><canvas width="640" height="360" tabindex="0" aria-label="Network arcade. Arrow keys or WASD, Space fire or jump. Click to aim. P pauses your input."></canvas><p>Click the screen to control · WASD / arrows · Space fire/jump · R reload · click to aim. Focus loss releases controls. The host manages pause/resume from Arcade.</p>';
    return e;
  }
  _replaceHTML(e, c) {
    c.replaceChildren(e);
  }
  _onRender(c, o) {
    super._onRender(c, o);
    cancelAnimationFrame(this.frame);
    clearInterval(this.inputTimer);
    let canvas = this.element.querySelector("canvas");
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
        ].includes(e.key)
      ) {
        e.preventDefault();
        if (!this.keys.has(e.key)) {
          if (["ArrowLeft", "a"].includes(e.key)) this.taps.tapLeft = true;
          if (["ArrowRight", "d"].includes(e.key)) this.taps.tapRight = true;
          if (["ArrowDown", "s"].includes(e.key)) this.taps.tapDown = true;
        }
        this.keys.add(e.key);
      }
    });
    canvas.addEventListener("keyup", (e) => this.keys.delete(e.key));
    canvas.addEventListener("blur", () => {
      this.keys.clear();
      this.taps = {};
    });
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus();
      let r = canvas.getBoundingClientRect();
      this.taps.click = {
        x: ((e.clientX - r.left) * 640) / r.width,
        y: ((e.clientY - r.top) * 360) / r.height,
      };
    });
    const tick = () => {
      const s = networkSessions().find((x) => x.id === this.idKey);
      if (s) {
        this.element.querySelector("[data-status]").textContent =
          `${s.name} · ${s.phase} · ${s.seats.includes(this.actor?.id) ? (s.type === "pong" ? "Your paddle: " + (s.seats[0] === this.actor?.id ? "left" : "right") : "Crew controls · shared score") : "Spectating"} · ${s.verified ? "Replay verified" : s.tick + " authority ticks"}`;
        if (s.type === "pong") this.drawPong(canvas, s);
        else drawArcade(canvas, s.state, s.phase !== "running");
      }
      this.frame = requestAnimationFrame(tick);
    };
    tick();
    this.inputTimer = setInterval(() => {
      let s = networkSessions().find((x) => x.id === this.idKey);
      if (
        !s ||
        !game.users.get(s.authority)?.active ||
        s.phase !== "running" ||
        !this.actor ||
        !s.seats.includes(this.actor.id)
      )
        return;
      let has = (...ks) => ks.some((k) => this.keys.has(k));
      let input = {
        left: has("a", "ArrowLeft"),
        right: has("d", "ArrowRight"),
        up: has("w", "ArrowUp"),
        down: has("s", "ArrowDown"),
        fire: has(" "),
        jump: has(" "),
        reload: has("r"),
        ...this.taps,
      };
      const tapped = Object.keys(this.taps).length > 0;
      this.taps = {};
      // Send on change, on a tap, or as a 300 ms heartbeat while anything is held (the host drops input older than 750 ms).
      const key = JSON.stringify(input),
        now = Date.now(),
        held = Object.values(input).some((v) => v === true);
      if (!tapped && key === this.lastInput && (!held || now - this.lastSent < 300)) return;
      this.lastInput = key;
      this.lastSent = now;
      try {
        submitArcadeInput({
          networkId: s.id,
          actorId: this.actor.id,
          epoch: s.epoch,
          seq: ++sequence,
          input,
        });
      } catch (e) {
        console.warn("Vice input", e);
      }
    }, 100);
  }
  drawPong(canvas, v) {
    let c = canvas.getContext("2d"),
      s = v.state;
    c.fillStyle = "#102124";
    c.fillRect(0, 0, 640, 360);
    c.fillStyle = "#e6c879";
    c.fillRect(18, s.py - 36, 10, 72);
    c.fillRect(612, s.ai - 36, 10, 72);
    c.beginPath();
    c.arc(s.x, s.y, 6, 0, Math.PI * 2);
    c.fill();
    c.font = "bold 32px sans-serif";
    c.textAlign = "center";
    c.fillText(`${s.left} : ${s.right}`, 320, 45);
    if (v.phase !== "running") {
      c.fillStyle = "#000a";
      c.fillRect(120, 145, 400, 60);
      c.fillStyle = "white";
      c.font = "22px sans-serif";
      c.fillText(v.phase, 320, 184);
    }
  }
  async close(o) {
    cancelAnimationFrame(this.frame);
    clearInterval(this.inputTimer);
    this.keys.clear();
    windows.delete(this.idKey);
    return super.close(o);
  }
}
