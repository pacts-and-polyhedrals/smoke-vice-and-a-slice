import { NS, activity } from "./catalog.mjs";
import { businessRecords } from "./expansion-runtime.mjs";
import {
  networkSessions,
  verifiedScores,
  networkTournaments,
} from "./network-runtime.mjs";
import { openNetwork } from "./network-ui.mjs";
import { installMaps } from "./maps.mjs";
import { NIGHT_NAMES } from "./business.mjs";
const esc = (x) => foundry.utils.escapeHTML(String(x ?? ""));
const btn = (action, label, attrs = "") =>
  `<button type="button" data-vs="${action}" ${attrs}>${esc(label)}</button>`;
const field = (name, label, value = "", type = "text") =>
  `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}"/></label>`;
const money = (x) => "£" + Number(x || 0);
export function expansionHTML(app) {
  const actor = app.actor();
  if (app.tab === "arcade") {
    let ss = networkSessions(),
      scores = verifiedScores();
    let tourneys = networkTournaments();
    return `<section class="vs-help"><h2>Paddle &amp; Prejudice</h2>${game.user.isGM ? `${field("tournament-name", "Free Pong tournament name", "Paddle & Prejudice")}${btn("net-tournamentCreate", "Author Pong bracket at current cabinet")}` : ""}${tourneys.map((t) => `<h3>${esc(t.name)} · ${esc(t.phase)}</h3><p>${t.players.map((id) => esc(game.actors.get(id)?.name || id)).join(" / ")}</p>${t.phase === "registration" ? `${btn("net-tournamentSignup", "Register at cabinet", `data-tournament="${t.id}"`)}${t.host === actor?.id || game.user.isGM ? btn("net-tournamentOpen", "Close registration & draw bracket", `data-tournament="${t.id}"`) : ""}` : ""}${t.matches.map((m) => `<p>Round ${m.round}: ${m.players.map((id) => esc(game.actors.get(id)?.name || id)).join(" v ")} · ${m.winner ? "Winner: " + esc(game.actors.get(m.winner)?.name || m.winner) : m.players.includes(actor?.id) ? btn("net-tournamentMatch", "Create assigned match", `data-tournament="${t.id}"`) : "awaiting match"}</p>`).join("")}`).join("")}</section><article class="vs-help"><h2>Insert Company</h2><p>GM-hosted live cabinets. Two-seat Pong is competitive; other cabinets use shared crew controls. Inputs expire after 750 ms without updates. Sessions are free; verified scores never mint Dough.</p>${ss.map((s) => `<section class="vs-panel"><h3>${esc(s.name)} · ${esc(s.phase)}</h3><p>${s.seats.map((id) => esc(game.actors.get(id)?.name || id)).join(" / ")} · ${s.tick} ticks</p>${btn("net-watch", "Open / Spectate", `data-id="${s.id}"`)}${s.phase === "lobby" && !s.seats.includes(actor?.id) && s.seats.length < 2 ? btn("net-join", "Join at cabinet", `data-id="${s.id}"`) : ""}${s.seats.includes(actor?.id) || game.user.isGM ? `${["lobby", "paused"].includes(s.phase) ? btn("net-start", s.phase === "paused" ? "Resume" : "Start", `data-id="${s.id}"`) : ""}${s.phase === "running" ? btn("net-pause", "Pause", `data-id="${s.id}"`) : ""}${["lobby", "running", "paused"].includes(s.phase) ? btn("net-finish", "Close session", `data-id="${s.id}"`) : ""}` : ""}</section>`).join("")}<h3>Verified cabinet scores</h3>${scores.length ? scores.map((s) => `<p>${esc(s.name)}: ${s.state.score ?? s.state.left ?? 0} · ${s.seats.map((id) => esc(game.actors.get(id)?.name)).join(" / ")}</p>`).join("") : "<p>No completed replays yet.</p>"}<p>Start a session from a cabinet’s Games tab. A GM must remain connected. Authority changes pause the last saved checkpoint; the host explicitly resumes.</p></article>`;
  }
  if (app.tab !== "business") return "";
  let records = businessRecords(actor);
  let unique = [...new Map(records.map((s) => [s.id, s])).values()];
  let s = unique.find((s) => s.id === app.businessId) || unique[0];
  if (s) app.businessId = s.id;
  let html = `<article class="vs-help"><h2>The Doughmain</h2><p>Persistent businesses use existing character cash and the campaign Watch. Ticket reserves cannot be spent. Sales consume finite stock. Admission records tickets; doors and bouncers remain GM-controlled.</p>${unique.map((x) => btn("biz-select", x.name, `data-id="${x.id}"`)).join("")}`;
  if (game.user.isGM)
    html += `<details><summary>Author a business at the selected fictional prop</summary><div class="vs-form">${field("biz-name", "Business name", "Bar None")}${field("biz-kind", "Kind: arcade, bar, club or syndicate", "bar")}${field("biz-owner", "Owner character ID", actor?.id)}${field("biz-capacity", "Capacity", 40, "number")}</div>${btn("biz-create", "Create business")}</details>${btn("maps-install", "Install five venue maps + entrances on current scene")}`;
  if (!s)
    return (
      html +
      "<p>No business is available yet. GM: right-click a fictional activity prop and create its ledger here.</p></article>"
    );
  let member = !!s.partners,
    attr = `data-id="${s.id}"`;
  html += `<h3>${esc(s.name)} · ${esc(s.kind)}</h3>${
    member
      ? `<p>Bank ${money(s.cash)} · reserved refunds ${money(s.refundReserve)} · revision ${s.revision}</p><p>Trust ${s.clocks.trust}/6 · rival pressure ${s.clocks.rival}/6 · local suspicion ${s.clocks.suspicion}/6 (separate from core Heat)</p><div class="vs-form">${field("biz-amount", "Dough", 10, "number")}${field("biz-contact", "Contact name", "The Local")}</div>${btn("biz-deposit", "Deposit", attr)}${btn("biz-withdraw", "Withdraw / propose", attr)}${btn("biz-distribute", "Distribute by shares", attr)}${btn("biz-payStaff", "Pay today’s staff", attr)}${btn("biz-contact", "Meet contact (crew action)", attr)}<h4>Partners</h4><p>${Object.entries(
          s.partners,
        )
          .map(
            ([id, p]) =>
              `${esc(game.actors.get(id)?.name || id)}: ${esc(p.role)}, ${p.share}%`,
          )
          .join(
            " · ",
          )}</p>${s.proposals.map((p) => `<p>${esc(p.actor)} requests ${money(p.amount)} ${btn("biz-approve", "Approve", `data-proposal="${p.id}"`)} ${btn("biz-reject", "Reject", `data-proposal="${p.id}"`)}</p>`).join("")}<details><summary>Edit partners and staff</summary><p>Roles: owner, finance, manager, staff. Shares total 100. Owner approval establishes withdrawal and profit rights.</p><label>Partners JSON<textarea name="biz-partners">${esc(JSON.stringify(s.partners))}</textarea></label>${btn("biz-partners", "Save partners")}<label>Staff JSON (name, role, wage)<textarea name="biz-staff">${esc(JSON.stringify(s.staff))}</textarea></label>${btn("biz-staff", "Save staff")}</details>`
      : ""
  }`;
  html += `<h4>Finite stock</h4>${field("biz-quantity", "Quantity per sale", 1, "number")}${(s.lots || []).map((l) => `<p>${esc(l.name)} × ${l.quantity}${l.reserved ? ` (${l.reserved} reserved)` : ""} · ${money(l.price)} ${member && !l.purchased ? btn("biz-buyStock", "Buy finite lot", `data-lot="${l.id}"`) : l.purchased !== false ? btn("biz-sale", "Buy at bar", `data-lot="${l.id}"`) : ""}</p>`).join("")}`;
  if (member)
    html += `<details><summary>Schedule a night</summary><div class="vs-form">${field("biz-event-name", "Night", NIGHT_NAMES[0])}${field("biz-start", "Doors in Watch minutes", 60, "number")}${field("biz-duration", "Duration in minutes", 240, "number")}${field("biz-ticket-price", "Ticket price", 5, "number")}${field("biz-event-capacity", "Event capacity", s.capacity, "number")}${field("biz-costs", "Upfront staff/performer/supply costs", 0, "number")}</div>${btn("biz-event", "Book night")}</details>`;
  html += `<h4>Calendar & tickets</h4>${s.events
    .map(
      (e) =>
        `<section class="vs-panel"><h4>${esc(e.name)} · ${esc(e.status)}</h4><p>Watch seconds ${e.start}–${e.end} · ${money(e.price)} · ${e.sold ?? e.tickets?.filter((t) => !t.refunded).length}/${e.capacity} sold</p>${e.status === "scheduled" ? btn("biz-ticket", "Buy ticket / join waitlist", `data-event="${e.id}"`) : ""}${btn("biz-refund", "Refund my unused ticket", `data-event="${e.id}"`)}${
          member
            ? `${btn("biz-cancelEvent", "Cancel & refund all", `data-event="${e.id}"`)}${btn("biz-closeEvent", "Close books after end", `data-event="${e.id}"`)}${btn("biz-postpone", "Postpone using schedule fields", `data-event="${e.id}"`)}${e.tickets
                .filter((t) => !t.refunded)
                .map(
                  (t) =>
                    `<p>${esc(game.actors.get(t.actor)?.name || t.actor)} ${t.admitted ? "Admitted" : btn("biz-admit", "Admit once", `data-event="${e.id}" data-ticket="${t.id}"`)}</p>`,
                )
                .join("")}`
            : (e.mine || [])
                .map(
                  (t) =>
                    `<p>Your ticket ${esc(t.id)} · ${t.refunded ? "refunded" : t.admitted ? "admitted" : "valid"}</p>`,
                )
                .join("")
        }</section>`,
    )
    .join("")}`;
  if (member)
    html += `<h4>Supply contracts</h4>${s.contracts.map((k) => `<p>${esc(k.name)} · ${k.quantity} ${esc(k.templateId)} · ${money(k.reward)} escrow · ${esc(k.status)} · deadline ${k.deadline}</p>${k.status === "offered" ? `<label>Matching lot ID<input name="lot-${k.id}"/></label>${btn("biz-acceptContract", "Reserve stock", `data-contract="${k.id}"`)}` : ""}${k.status === "active" && game.user.isGM ? btn("biz-proof", "Record delivery proof from reason field", `data-contract="${k.id}"`) : ""}${k.status === "active" ? btn("biz-fulfilContract", "Fulfil authored delivery", `data-contract="${k.id}"`) : ""}${["active", "offered"].includes(k.status) ? btn("biz-failContract", "Fail / release stock", `data-contract="${k.id}"`) : ""}${k.status === "failed" && game.user.isGM ? btn("biz-returnEscrow", "Return sponsor escrow", `data-contract="${k.id}"`) : ""}`).join("")}<p>${3 - s.actions} crew actions left on the recorded Watch day; a new Watch day refreshes on the next crew action.</p><details><summary>Ledger receipts (${s.ledger.length})</summary>${s.ledger
      .slice(-30)
      .reverse()
      .map(
        (x) =>
          `<p>${esc(x.action)} · ${x.at} · bank ${money(x.cash)} · ${esc(x.reason)}</p>`,
      )
      .join("")}</details>`;
  if (game.user.isGM)
    html += `<details><summary>Author stock offers / funded contracts / story clocks</summary><div class="vs-form">${field("biz-stock-name", "Stock / contract name", "Sealed fictional stock")}${field("biz-template", "Template ID", "fictional-sealed-stock")}${field("biz-stock-quantity", "Finite units", 10, "number")}${field("biz-unit-cost", "Unit wholesale cost", 2, "number")}${field("biz-price", "Unit bar price", 4, "number")}${field("biz-reward", "Contract reward from YOUR character cash", 25, "number")}${field("biz-deadline", "Deadline in Watch minutes", 1440, "number")}</div>${btn("biz-stock", "Author finite stock offer")}${btn("biz-contract", "Fund contract escrow")}<div class="vs-form">${field("biz-clock", "Clock: trust, rival, suspicion", "suspicion")}${field("biz-clock-value", "Value", 0, "number")}${field("biz-reason", "Visible reason", "Campaign adjudication")}</div>${btn("biz-clock", "Record clock change")}</details>`;
  return html + "</article>";
}
export async function expansionAction(app, b, { send, placeActivities }) {
  const action = b.dataset.vs,
    actor = app.actor(),
    v = (n) => app.value(n),
    n = (k) => Number(v(k)),
    now = Number(game.time.worldTime || 0);
  if (action === "maps-install") {
    await installMaps({ placeActivities, anchorSceneId: canvas.scene?.id });
    return true;
  }
  if (action === "travel") {
    let out = await send(actor, { type: "travel", ...app.location(actor) });
    await game.scenes.get(out.sceneId)?.view();
    return true;
  }
  if (action === "biz-select") {
    app.businessId = b.dataset.id;
    return true;
  }
  if (action.startsWith("net-")) {
    let s = networkSessions().find((x) => x.id === b.dataset.id);
    if (action === "net-watch") {
      openNetwork(s.id, actor);
      return true;
    }
    let cmd = action.slice(4);
    if (cmd.startsWith("tournament")) {
      let t = networkTournaments().find((t) => t.id === b.dataset.tournament);
      if (cmd === "tournamentMatch") {
        let out = await send(actor, {
          type: "network",
          action: "create",
          activityId: t.activityId,
          tournamentId: t.id,
          ...app.location(
            actor,
            game.scenes.get(t.sceneId)?.tokens.get(t.propId),
          ),
        });
        openNetwork(out.networkId, actor);
      } else
        await send(actor, {
          type: "network",
          action: cmd,
          activityId: "vs21",
          name: v("tournament-name"),
          tournamentId: t?.id,
          revision: t?.revision,
          ...app.location(
            actor,
            t ? game.scenes.get(t.sceneId)?.tokens.get(t.propId) : app.prop,
          ),
        });
      return true;
    }
    if (cmd === "create") {
      let out = await send(actor, {
        type: "network",
        action: "create",
        activityId: app.selected,
        ...app.location(actor),
      });
      app.tab = "arcade";
      openNetwork(out.networkId, actor);
      return true;
    }
    await send(actor, {
      type: "network",
      action: cmd === "start" && s.phase === "paused" ? "resume" : cmd,
      networkId: s.id,
      revision: s.revision,
      ...app.location(actor, game.scenes.get(s.sceneId)?.tokens.get(s.propId)),
    });
    return true;
  }
  if (!action.startsWith("biz-")) return false;
  let cmd = action.slice(4),
    s = businessRecords(actor).find((x) => x.id === app.businessId),
    payload = {
      type: "business",
      action: cmd,
      businessId: s?.id,
      revision: s?.revision,
    };
  if (cmd === "create")
    Object.assign(payload, {
      name: v("biz-name"),
      kind: v("biz-kind"),
      owner: v("biz-owner"),
      capacity: n("biz-capacity"),
      ...app.location(actor),
    });
  else {
    if (s) {
      let scene = game.scenes.get(s.sceneId) || app.prop?.parent,
        prop = scene?.tokens.get(s.propId) || app.prop;
      if (prop) Object.assign(payload, app.location(actor, prop));
    }
    Object.assign(payload, {
      amount: n("biz-amount"),
      quantity: n("biz-quantity"),
      lotId: b.dataset.lot,
      eventId: b.dataset.event,
      contractId: b.dataset.contract,
      proposalId: b.dataset.proposal,
      ticketId: b.dataset.ticket,
    });
    if (cmd === "event" || cmd === "postpone") {
      let start = Math.ceil(now + n("biz-start") * 60);
      Object.assign(payload, {
        name: v("biz-event-name"),
        start,
        end: start + n("biz-duration") * 60,
        price: n("biz-ticket-price"),
        capacity: n("biz-event-capacity"),
        costs: n("biz-costs"),
      });
    }
    if (cmd === "stock" || cmd === "contract")
      Object.assign(payload, {
        name: v("biz-stock-name"),
        templateId: v("biz-template"),
        quantity: n("biz-stock-quantity"),
        unitCost: n("biz-unit-cost"),
        price: n("biz-price"),
        reward: n("biz-reward"),
        deadline: Math.ceil(now + n("biz-deadline") * 60),
      });
    if (cmd === "partners") payload.partners = JSON.parse(v("biz-partners"));
    if (cmd === "staff") payload.staff = JSON.parse(v("biz-staff"));
    if (cmd === "contact") payload.contact = v("biz-contact");
    if (cmd === "proof") payload.reason = v("biz-reason");
    if (cmd === "clock")
      Object.assign(payload, {
        clock: v("biz-clock"),
        value: n("biz-clock-value"),
        reason: v("biz-reason"),
      });
    if (cmd === "acceptContract")
      payload.lotId = v("lot-" + b.dataset.contract);
  }
  let out = await send(actor, payload);
  if (out?.businessId) app.businessId = out.businessId;
  return true;
}
