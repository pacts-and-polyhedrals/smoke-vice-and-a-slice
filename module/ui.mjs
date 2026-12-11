import { expansionHTML, expansionAction } from "./expansion-ui.mjs";
import { NS, ACTIVITIES, activity } from "./catalog.mjs";
import { cardName, CHALLENGES, total21 } from "./engines.mjs";
import {
  send,
  owned,
  myViews,
  publicSessions,
  houseBalance,
  fundHouse,
  placeActivities,
  installVenuePreset,
  voidSession,
  recover,
  loadAdapter,
  configureQuiz,
  installImportedVenues,
  tidyRecords,
} from "./runtime.mjs";
import { openPong } from "./pong.mjs";
import { openArcade, ARCADE_TYPES } from "./arcade.mjs";
const esc = (v) => foundry.utils.escapeHTML(String(v ?? ""));
const money = (n) => "£" + Number(n || 0);
let app = null;
export const openHub = (prop = null) => {
  app ??= new ViceApplication();
  if (prop) app.prop = prop;
  app.render({ force: true });
  return app;
};
// Redraws are batched (150 ms) and wait while the player is typing in the hub, so a stake or a quiz answer is never
// wiped mid-entry by someone else's update.
let refreshTimer = null;
export const refresh = () => {
  if (!app?.rendered) return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    if (!app?.rendered) return;
    const focus = globalThis.document?.activeElement;
    if (focus && app.element?.contains?.(focus) && /^(INPUT|TEXTAREA)$/.test(focus.tagName)) {
      focus.addEventListener("blur", refresh, { once: true });
      return;
    }
    app.render({ force: true });
  }, 150);
};
const button = (action, label, extra = "") =>
  `<button type="button" data-vs="${action}" ${extra}>${esc(label)}</button>`;
const select = (name, options, value = "") =>
  `<select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const field = (label, body) => `<label>${esc(label)}${body}</label>`;
const num = (name, value, min, max) =>
  `<input name="${name}" type="number" value="${value}" min="${min}" max="${max}" step="1">`;
const card = (c) =>
  c.hidden
    ? '<span class="vs-card back" aria-label="Hidden card">?</span>'
    : `<span class="vs-card ${[1, 2].includes(c.suit) ? "red" : ""}">${esc(cardName(c))}</span>`;
export class ViceApplication extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "smoke-vice-and-a-slice",
    classes: ["smoke-vice-app"],
    window: {
      title: "The Smoke · Vice & A Slice",
      icon: "fa-solid fa-dice",
      resizable: true,
    },
    position: { width: 860, height: 730 },
  };
  constructor(...args) {
    super(...args);
    this.tab = "games";
    this.selected = "vs01";
    this.actorId = null;
    this.sessionId = null;
    this.category = "All";
    this.practice = true;
    this.prop = null;
    this.busy = false;
  }
  actors() {
    return game.actors.filter(owned);
  }
  actor() {
    return game.actors.get(this.actorId) || this.actors()[0];
  }
  current() {
    return myViews(this.actor()).find((v) => v.sessionId === this.sessionId);
  }
  async _renderHTML() {
    let actor = this.actor(),
      a = activity(this.selected),
      view = this.current(),
      offered = this.prop?.getFlag(NS, "placement")?.activities || [],
      bank = game.user.isGM ? await houseBalance() : null;
    let html = `<section class="vs-shell"><header class="vs-hero"><div><span class="vs-kicker">THE SMOKE · AFTER HOURS</span><h1>Vice <em>&</em> A Slice</h1><p>A little flutter. A proper night out.</p></div><div class="vs-chip">${esc(game.modules?.get?.(NS)?.version ?? "")}<br>After Hours</div></header><div class="vs-toolbar">${field(
      "Your character",
      select(
        "actor",
        this.actors().map((a) => [a.id, a.name]),
        actor?.id,
      ),
    )}<strong class="vs-dough">Dough ${money(actor?.system.cash)}</strong>${button("reconnect", "Reconnect")}</div><nav>${["games", "sessions", "business", "arcade", "help", ...(game.user.isGM ? ["gm"] : [])].map((t) => button("tab", t.toUpperCase(), `data-tab="${t}" class="${t === this.tab ? "selected" : ""}"`)).join("")}</nav>${this.busy ? '<p role="status">Waiting for the GM…</p>' : ""}${!actor ? "<p>Assign a character to this user, then open Games again.</p>" : ""}`;
    if (["business", "arcade"].includes(this.tab)) html += expansionHTML(this);
    else if (this.tab === "games") {
      html += `<div class="vs-layout"><aside>${field(
        "Browse",
        select(
          "category",
          [
            ["All", "All activities"],
            ...new Set(ACTIVITIES.map((a) => a.category)),
          ].map((x) => (Array.isArray(x) ? x : [x, x])),
          this.category,
        ),
      )}<div class="vs-list">${ACTIVITIES.filter(
        (x) => this.category === "All" || x.category === this.category,
      )
        .map((x) =>
          button(
            "select",
            `${String(x.n).padStart(2, "0")} · ${x.name}`,
            `data-id="${x.id}" class="${x.id === a.id ? "selected" : ""}"`,
          ),
        )
        .join(
          "",
        )}</div></aside><article><span class="vs-kicker">${esc(a.category)}</span><h2>${esc(a.name)}</h2><p>${esc(a.rules)}</p>${
        CHALLENGES[a.engine]
          ? `<dl>${Object.entries(CHALLENGES[a.engine].choices)
              .map(
                ([k, c]) =>
                  `<dt>${esc(k)}</dt><dd>${c[0].toUpperCase()} · TN ${c[1]}</dd>`,
              )
              .join("")}</dl>`
          : ""
      }<div class="vs-meta"><span>${a.minutes} Watch minutes</span><span>${a.multiplayer ? "PC / NPC table" : "Solo / house activity"}</span><span>Entry ${money(a.fee)}</span></div><p class="vs-note">${this.prop ? `Object: ${esc(this.prop.name)}${offered.includes(a.id) ? "" : " · This game is not offered by the selected prop."}` : "Right-click a Games & Events prop on the scene to play. The browser alone does not bypass location."}</p><div class="vs-form">${field(
        "Mode",
        select(
          "practice",
          [
            ["true", "Free practice · no cash or prizes"],
            ["false", "Campaign · pay entry / reserve stake"],
          ],
          String(this.practice),
        ),
      )}${field("Stake per seat", num("stake", a.engine === "blackjack" ? 2 : a.casino ? 1 : 0, 0, 20))}${a.engine === "deals" ? field("Owned stock", select("item", actor?.items.filter((i) => i.type === "drug" && Number(i.system.quantity) > 0).map((i) => [i.id, `${i.name} × ${i.system.quantity}`]) || [])) : ""}</div>${button("create", "Create lobby", !this.prop || !offered.includes(a.id) || !actor ? "disabled" : "")}${this.prop?.getFlag(NS, "placement")?.travelTo ? button("travel", "Enter / Leave venue") : ""}${["pong", ...ARCADE_TYPES].includes(a.engine) ? button("net-create", "Create network arcade lobby", !this.prop || !offered.includes(a.id) ? "disabled" : "") : ""}${a.engine === "pong" ? button("pong", "Play real-time Pong · free local practice") : ARCADE_TYPES.includes(a.engine) ? button("arcade", "Play direct cabinet · free local practice") : ""}<p class="vs-note">All 55 entries use Character Play or an untimed board. Direct cabinets offer local practice and GM-hosted network play. Persistent businesses and GM-hosted network cabinets are available in the Business and Arcade tabs. Sporting physics and longer rule variants remain reduced presets.</p></article></div>`;
    } else if (this.tab === "sessions") {
      const views = myViews(actor),
        pub = publicSessions().filter(
          (s) =>
            s.phase === "lobby" && !s.seats.some((p) => p.id === actor?.id),
        );
      html += `<div class="vs-session-list">${views.map((v) => button("session", `${activity(v.activityId)?.name} · ${v.phase}`, `data-id="${v.sessionId}"`)).join("")}</div>${pub.length ? `<h2>Open tables</h2>${pub.map((v) => button("join", `Join ${activity(v.activityId).name} · ${v.seats.length} seated`, `data-id="${v.sessionId}"`)).join("")}` : ""}${view ? this.gameHTML(view) : "<p>Select a session or join a lobby. Closing this window never cancels a committed game.</p>"}`;
    } else if (this.tab === "help")
      html += `<article class="vs-help"><h2>Getting a night started</h2><ol><li>GM: install this module on The Smoke 0.5.27-rc.14 or newer, on Foundry 14.</li><li>Open a venue scene. In GM Tools, place an activity object or install this venue’s preset. Review its position and move it away from walls and exits.</li><li>Player: move your linked character beside that object, right-click it and choose Games & Events.</li><li>Select game and practice/campaign terms. Each PC must click Ready. Host then starts.</li><li>Play through the controls. Resume from Sessions after a disconnect. No window-close refunds.</li></ol><h3>Cash and house games</h3><p>Campaign costs are confirmed in the lobby. Blackjack and three-card poker reserve two stakes. Poker reserves 21 betting units. Unused reserve returns in the final receipt. GM-funded house bankroll is required for casino/service payouts; no money is created by a client score.</p><h3>Watch time</h3><p>Default: duration is recorded for the GM’s shared timeline. Optional auto mode only advances when no other module game is active. Game pause blocks new moves.</p><h3>Privacy and recovery</h3><p>Private game truth stays in GM-only journals. Each actor receives only its own projection. Commands use owned actor flags and Foundry update identity, not caller-supplied user IDs. Reconnect resumes saved state; GM can recover or void with a written reason.</p><h3>Release Scope</h3><p>This is an installable alpha implementing all 55 catalogue entries in playable character/board presets. Several are explicitly shorter rulesets than the full plan. Includes five new venue maps, persistent shared businesses and networked arcade play. Compendium missions, automatic faction awards and several full sporting/rules variants remain outside this alpha. Existing police/combat/travel remain untouched. Live Foundry/Forge validation is still required.</p></article>`;
    else if (this.tab === "gm")
      html += `<article><h2>GM Tools</h2><p>House bank: <strong>${money(bank)}</strong></p>${field("Fund house from fictional sponsorship", num("fund", 100, 1, 100000))}${button("fund", "Add GM-authored bank funding")}<hr><p>Presets use existing venue codes and counters. Review the generated marker position. Business actions are limited to fictional premises.</p>${button("preset", "Install current venue preset")}${button("allpresets", "Install presets in imported venues")}<h3>Place selected activity</h3><p>${esc(a.name)}. Places a visible token at the scene’s centre. Move the prop to the intended room before inviting players.</p>${field(
        "Fictional premises",
        select("fictional", [
          ["false", "No — leisure activities only"],
          ["true", "Yes — explicitly fictional venue"],
        ]),
      )}${button("place", "Place activity object")}${button("placeall", "Place all 55 at fictional test hub")}<hr><h3>Private quiz bank</h3><p>Enter at least ten questions as JSON: [{"q":"Question?","answers":["accepted answer"]}, …]. Stored in a GM-only Journal; questions are sent to players one at a time.</p><textarea name="quizBank" rows="5" placeholder="Paste ten question records"></textarea>${button("quizbank", "Save private quiz bank")}<hr>${button("recover", "Recover interrupted operations")}${button("tidy", "Tidy finished records now")}<p class="vs-note">Finished games, cabinets and venue transfers beyond the most recent ones (Module Settings → Finished records kept) are deleted automatically when the GM connects. Unfinished games and tournament proof are never removed.</p><h3>Void a session</h3>${field(
        "Session",
        select(
          "voidSession",
          publicSessions()
            .filter((s) => !["complete", "void", "cancelled"].includes(s.phase))
            .map((s) => [
              s.sessionId,
              activity(s.activityId).name + " · " + s.phase,
            ]),
        ),
      )}${field("Audit reason", '<input name="reason" minlength="8" placeholder="Describe the technical fault">')}${button("void", "Void and refund committed funds")}<p>Voiding writes a compensating receipt; it does not delete the history or undo unrelated character play.</p></article>`;
    return Object.assign(document.createElement("div"), {
      innerHTML: html + "</section>",
    });
  }
  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }
  gameHTML(v) {
    const a = activity(v.activityId),
      g = v.game,
      me = this.actor()?.id;
    let html = `<article class="vs-game"><h2>${esc(a.name)}</h2><p>${esc(a.rules)}</p><div class="vs-meta"><span>${esc(v.phase)}</span><span>${v.terms.practice ? "PRACTICE" : `Entry ${money(v.terms.fee)} · stake ${money(v.terms.stake)}`}</span><span>Revision ${v.revision}</span></div><p>${v.seats.map((s) => `${esc(s.name)} ${s.ready ? "✓ Ready" : "· not ready"}`).join(" / ")}</p>`;
    if (v.phase === "lobby")
      return (
        html +
        button("ready", "Ready · I accept these terms") +
        (v.host === me
          ? button("start", "Start game") +
            button("cancel", "Cancel unstarted lobby")
          : "") +
        "</article>"
      );
    if (!g) return html + "</article>";
    html += `<div class="vs-scores">${g.players.map((p, i) => `<div class="${g.turn === i ? "active" : ""}"><strong>${esc(p.name)}</strong><span>${g.scores ? g.scores[i] : p.score}</span>${g.handCounts ? `<small>${g.handCounts[i]} in hand</small>` : ""}</div>`).join("")}</div>${g.message ? `<p role="status">${esc(g.message)}</p>` : ""}`;
    if (g.hand)
      html += `<p>Your hand: ${g.hand.map((c) => (typeof c === "number" ? `<span class="vs-die">${c}</span>` : Array.isArray(c) ? `<span class="vs-domino">${c.join(" | ")}</span>` : card(c))).join(" ")}${g.type === "blackjack" ? ` · ${total21(g.hand)}` : ""}</p>`;
    if (g.dealer) html += `<p>Dealer: ${g.dealer.map(card).join(" ")}</p>`;
    if (g.board && g.type === "poker")
      html += `<p>Board: ${g.board.map(card).join(" ")}</p><p>Bets: ${g.bets.join(" / ")} betting units · ${["preflop", "flop", "turn", "river"][g.street] || "showdown"}</p>`;
    if (g.type === "darts")
      html += `<p>Dart ${g.dart + 1} of 3 · Double-out</p>`;
    if (g.type === "pool")
      html += `<p>Balls left: ${g.remaining.join(" / ")}. Clear your group, then black.</p>`;
    if (g.type === "snooker")
      html += `<p>Reds: ${g.reds}. ${g.colour ? "Nominate colour" : g.reds ? "Red on" : "Clear colour " + g.clear}</p>`;
    if (g.type === "quiz" && g.phase === "active")
      html += `<h3>Question ${g.question + 1}</h3><p>${esc(g.questionText || "Waiting for the quiz host")}</p>`;
    if (g.type === "liar")
      html += `<p>Dice counts ${g.counts.join(" / ")} · ${g.bid ? `Bid ${g.bid.quantity} × ${g.bid.face}` : "No bid yet"}</p>`;
    if (g.type === "farkle")
      html += `<p>Unbanked: ${g.turnScore} · ${g.dice.map((d, i) => `<label class="vs-check"><input type="checkbox" name="die" value="${i}" ${g.kept?.includes(i) ? "checked" : ""}><span class="vs-die">${d}</span></label>`).join("")}</p>`;
    if (g.type === "domino")
      html += `<p>Open ends: ${g.ends.join(" / ")} · Boneyard: ${g.stockCount}</p>`;
    if (g.type === "bingo")
      html += `<p>Your ticket: ${g.ticket?.map((n) => `<span class="vs-ball ${g.called.includes(n) ? "called" : ""}">${n}</span>`).join(" ")}</p><p>Calls: ${g.called.join(", ")}</p>`;
    if (g.type === "slots")
      html += `<div class="vs-reels">${(g.symbols || ["?", "?", "?"]).map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;
    if (g.type === "snake" || g.type === "maze") {
      let size = g.type === "snake" ? 8 : 5;
      html += `<div class="vs-board" style="--cols:${size}" aria-label="${g.type} board">`;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          let content =
            g.type === "snake"
              ? g.body.some((p) => p[0] === x && p[1] === y)
                ? "●"
                : g.food[0] === x && g.food[1] === y
                  ? "◆"
                  : "·"
              : g.pos[0] === x && g.pos[1] === y
                ? "●"
                : g.visited.includes(x + "," + y)
                  ? ""
                  : "◆";
          html += `<span aria-label="column ${x + 1} row ${y + 1}">${content}</span>`;
        }
      html += "</div>";
    }
    if (g.type === "blocks")
      html += `<p>Next blocks: ${g.piece} then ${g.next}</p><div class="vs-board" style="--cols:6">${g.grid.map((n) => `<span class="colour${n}">${n || "·"}</span>`).join("")}</div>`;
    if (g.type === "puzzle")
      html += `<div class="vs-board" style="--cols:3">${g.board.map((n, i) => (n ? button("move", n, `data-action="slide" data-index="${i}"`) : '<span aria-label="Blank">·</span>')).join("")}</div>`;
    if (g.type === "shove")
      html += `<p>Beds: ${g.marks.map((x) => x.join(" · ")).join(" / ")} · throw ${g.throws + 1}/5</p>`;
    if (g.type === "bowling")
      html += `<p>Frames: ${g.frames.map((f) => f.map((x) => x.rolls.join(",")).join(" | ")).join(" / ")} · ${g.pins} pins remain</p>`;
    if (g.type === "deals")
      html +=
        "<p>One inventory unit. Offer price comes from your Item’s authored street value; accepted offers consume stock only once.</p>";
    if (
      [
        "arm",
        "drinking",
        "social",
        "promotion",
        "bar",
        "syndicate",
        "club",
        "dj",
        "golf",
        "triathlon",
        "fishing",
      ].includes(g.type)
    )
      html += `<p class="vs-note">${Object.entries(g)
        .filter(
          ([k, val]) =>
            typeof val === "number" && !["turn", "type"].includes(k),
        )
        .map(([k, val]) => `${esc(k)} ${val}`)
        .join(" · ")}</p>`;
    if (g.phase === "complete" || v.phase === "complete")
      html += `<div class="vs-result"><h3>${esc(v.result || g.result)}</h3>${
        v.receipt
          ? `<p>Receipt ${esc(v.receipt.operationId)}</p><p>Total paid back: ${Object.entries(
              v.receipt.payouts,
            )
              .map(
                ([id, n]) =>
                  `${esc(game.actors.get(id)?.name || id)} ${money(n)}`,
              )
              .join(
                " / ",
              )}</p><p>${esc(v.receipt.timeNote || "Watch time reconciled")}</p>`
          : ""
      }</div>`;
    else if (g.players[g.turn]?.id === me) {
      html +=
        '<div class="vs-form">' +
        this.inputs(g) +
        '</div><div class="vs-actions">' +
        a.actions
          .filter((x) => !(g.type === "puzzle" && x === "slide"))
          .map((x) =>
            button("move", x.replaceAll("_", " "), `data-action="${x}"`),
          )
          .join("") +
        button("move", "Concede", `data-action="concede"`) +
        "</div>";
    } else
      html +=
        "<p>Waiting for the other player. Closing this window preserves the game.</p>";
    if (g.lastRoll)
      html += `<p class="vs-roll">${esc(g.lastRoll.stat.toUpperCase())} ${g.lastRoll.total} vs TN ${g.lastRoll.tn} · quality ${g.lastRoll.q}</p>`;
    if (g.log?.length)
      html += `<details><summary>Recent play</summary>${g.log
        .slice(0, 8)
        .map((l) => `<p>${esc(l.text)}</p>`)
        .join("")}</details>`;
    return html + "</article>";
  }
  inputs(g) {
    switch (g.type) {
      case "darts":
        return (
          field("Wedge", num("wedge", 20, 1, 20)) +
          field(
            "Ring",
            select(
              "ring",
              ["single", "double", "treble", "bull25", "bull50"].map((x) => [
                x,
                x,
              ]),
            ),
          )
        );
      case "snooker":
        return field("Colour", num("ball", 7, 2, 7));
      case "shove":
        return field("Bed", num("bed", 3, 1, 5));
      case "quiz":
        return field("Answer", '<input name="answer" autocomplete="off">');
      case "liar":
        return (
          field(
            "Quantity",
            num("quantity", (g.bid?.quantity || 0) + 1, 1, 30),
          ) + field("Face", num("face", g.bid?.face || 2, 1, 6))
        );
      case "domino":
        return (
          field(
            "Tile",
            select(
              "index",
              (g.hand || []).map((x, i) => [i, x.join(" | ")]),
            ),
          ) +
          field(
            "End",
            select("side", [
              ["left", "Left"],
              ["right", "Right"],
            ]),
          )
        );
      case "roulette":
        return (
          field(
            "Bet",
            select(
              "kind",
              [
                "red",
                "black",
                "odd",
                "even",
                "low",
                "high",
                "straight",
                "dozen",
              ].map((x) => [x, x]),
            ),
          ) +
          field("Number (straight 0–36; dozen 1–3)", num("selection", 1, 0, 36))
        );
      case "racebook":
        return field("Runner", num("runner", 1, 1, 6));
      case "poker":
        return field(
          "Raise total betting units",
          num("amount", Math.min(20, Math.max(...g.bets) + 2), 2, 20),
        );
      case "blocks":
        return field("Column (1–6)", num("column", 3, 1, 6));
      case "claw":
        return field(
          "Prize",
          select("rare", [
            ["false", "Common"],
            ["true", "Rare"],
          ]),
        );
      default:
        return "";
    }
  }
  _onRender(c, o) {
    super._onRender(c, o);
    this.element.querySelectorAll("[data-vs]").forEach((b) =>
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        this.act(b).catch((e) => ui.notifications.error(e.message));
      }),
    );
    for (let name of ["actor", "category", "practice"])
      this.element
        .querySelector(`[name="${name}"]`)
        ?.addEventListener("change", (ev) => {
          if (name === "actor") {
            this.actorId = ev.target.value;
            this.sessionId = null;
          }
          if (name === "category") this.category = ev.target.value;
          if (name === "practice") this.practice = ev.target.value === "true";
          refresh();
        });
  }
  value(name) {
    return this.element.querySelector(`[name="${name}"]`)?.value;
  }
  location(actor, prop = this.prop) {
    if (!prop) throw Error("Right-click a Games & Events prop first.");
    let scene = prop.parent,
      token = scene.tokens.find((t) => t.actorId === actor.id && t.actorLink);
    if (!token) throw Error("Place a linked character beside the activity.");
    return { sceneId: scene.id, tokenId: token.id, propId: prop.id };
  }
  async command(type, extras = {}) {
    const actor = this.actor(),
      v = type === "create" ? null : this.current();
    let prop = v ? game.scenes.get(v.sceneId)?.tokens.get(v.propId) : this.prop;
    this.busy = true;
    refresh();
    try {
      let out = await send(actor, {
        type,
        ...(v ? { sessionId: v.sessionId, revision: v.revision } : {}),
        ...this.location(actor, prop),
        ...extras,
      });
      if (out?.sessionId) this.sessionId = out.sessionId;
      this.tab = "sessions";
    } finally {
      this.busy = false;
      refresh();
    }
  }
  async act(b) {
    if (this.busy) return;
    let a = b.dataset.vs;
    if (
      a.startsWith("biz-") ||
      a.startsWith("net-") ||
      a === "maps-install" ||
      a === "travel"
    ) {
      this.busy = true;
      try {
        await expansionAction(this, b, { send, placeActivities });
      } finally {
        this.busy = false;
        refresh();
      }
      return;
    }
    if (a === "tab") {
      this.tab = b.dataset.tab;
      return refresh();
    }
    if (a === "select") {
      this.selected = b.dataset.id;
      return refresh();
    }
    if (a === "session") {
      this.sessionId = b.dataset.id;
      return refresh();
    }
    if (a === "reconnect") {
      this.tab = "sessions";
      await recover();
      return refresh();
    }
    if (a === "pong") return openPong();
    if (a === "arcade") {
      let spec = activity(this.selected);
      return openArcade(spec.engine, spec.name);
    }
    if (a === "create") {
      let practice = this.value("practice") === "true",
        stake = practice ? 0 : Number(this.value("stake")),
        itemId = this.value("item");
      return this.command("create", {
        activityId: this.selected,
        practice,
        stake,
        itemId,
      });
    }
    if (["ready", "start", "cancel"].includes(a)) return this.command(a);
    if (a === "join") {
      let p = publicSessions().find((x) => x.sessionId === b.dataset.id),
        prop = game.scenes.get(p.sceneId)?.tokens.get(p.propId);
      let out = await send(this.actor(), {
        type: "join",
        sessionId: p.sessionId,
        revision: p.revision,
        ...this.location(this.actor(), prop),
      });
      this.sessionId = out.sessionId;
      return refresh();
    }
    if (a === "move") {
      const g = this.current().game,
        args = {};
      for (let n of [
        "wedge",
        "ring",
        "ball",
        "bed",
        "answer",
        "quantity",
        "face",
        "index",
        "side",
        "kind",
        "selection",
        "runner",
        "amount",
        "column",
        "rare",
      ]) {
        let v = this.value(n);
        if (v !== undefined) args[n] = v;
      }
      if (args.column !== undefined) args.column = Number(args.column) - 1;
      args.rare = args.rare === "true";
      if (b.dataset.index !== undefined) args.index = Number(b.dataset.index);
      args.indices = [
        ...this.element.querySelectorAll('[name="die"]:checked'),
      ].map((x) => Number(x.value));
      return this.command("move", { action: b.dataset.action, args });
    }
    if (!game.user.isGM) throw Error("GM only.");
    await loadAdapter();
    if (a === "quizbank") {
      await configureQuiz(JSON.parse(this.value("quizBank")));
      return ui.notifications.info("Private quiz bank saved.");
    }
    if (a === "fund") {
      await fundHouse(Number(this.value("fund")));
      return refresh();
    }
    if (a === "recover") {
      await recover();
      return refresh();
    }
    if (a === "tidy") {
      const { removed } = await tidyRecords();
      ui.notifications.info(`Vice & A Slice: ${removed} finished record${removed === 1 ? "" : "s"} removed.`);
      return refresh();
    }
    if (a === "void") {
      await voidSession(this.value("voidSession"), this.value("reason"));
      return refresh();
    }
    if (a === "allpresets") {
      let result = await installImportedVenues();
      return ui.notifications.info(
        `${result.count} activity props checked/installed; ${result.skipped.length} skipped. Review room placements.`,
      );
    }
    if (a === "preset") {
      await installVenuePreset(canvas.scene);
      return ui.notifications.info(
        "Venue activity prop installed. Review its room placement.",
      );
    }
    if (a === "place" || a === "placeall") {
      if (!canvas.scene) throw Error("Open a scene first.");
      let ids =
        a === "placeall" ? ACTIVITIES.map((x) => x.id) : [this.selected];
      let point = canvas.stage.pivot;
      await placeActivities(canvas.scene, ids, {
        key: a === "placeall" ? "test-hub" : this.selected,
        name:
          a === "placeall"
            ? "Fictional Vice & A Slice test hub"
            : activity(this.selected).name,
        fictional: a === "placeall" || this.value("fictional") === "true",
        x: point.x || canvas.scene.width / 2,
        y: point.y || canvas.scene.height / 2,
      });
      return ui.notifications.info(
        "Visible activity prop placed. Move it into its room.",
      );
    }
  }
}
