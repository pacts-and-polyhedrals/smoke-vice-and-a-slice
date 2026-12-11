// Pure persistent campaign economy. All amounts are whole fictional pounds.
export const BUSINESS_KINDS = ["arcade", "bar", "club", "syndicate"];
export const NIGHT_NAMES = [
  "Bangers & Cash",
  "No Dough, Just Show",
  "Dead Air, Live Wires",
  "Till the Wheels Come Off",
  "Pint of No Return",
];
const clone = (x) => structuredClone(x);
export function integer(x, min = 0, max = 1000000) {
  if (!Number.isSafeInteger(x) || x < min || x > max)
    throw Error(`Expected a whole number from ${min} to ${max}.`);
  return x;
}
const text = (x) =>
  String(x ?? "")
    .trim()
    .slice(0, 120);
export function newBusiness(
  {
    name,
    kind = "bar",
    owner,
    sceneId,
    propId,
    capacity = 40,
    fictional = true,
  },
  now = 0,
) {
  if (!BUSINESS_KINDS.includes(kind) || !owner || !text(name))
    throw Error("Name, owner and business kind required.");
  if (!fictional)
    throw Error("Create campaign businesses only at fictional premises.");
  return {
    schema: 1,
    name: text(name),
    kind,
    sceneId,
    propId,
    fictional: true,
    revision: 0,
    cash: 0,
    refundReserve: 0,
    partners: { [owner]: { role: "owner", share: 100 } },
    capacity: integer(capacity, 1, 500),
    staff: [],
    lots: [],
    events: [],
    contracts: [],
    contacts: {},
    clocks: { trust: 0, rival: 0, suspicion: 0 },
    turn: -1,
    actions: 0,
    proposals: [],
    ledger: [],
    createdAt: now,
  };
}
export function businessView(s, actor, gm = false) {
  if (gm || s.partners[actor]) return clone(s);
  return {
    name: s.name,
    kind: s.kind,
    sceneId: s.sceneId,
    propId: s.propId,
    capacity: s.capacity,
    revision: s.revision,
    lots: s.lots
      .filter((l) => l.purchased && l.uses.includes("bar"))
      .map((l) => ({
        id: l.id,
        name: l.name,
        price: l.price,
        quantity: l.quantity - l.reserved,
      })),
    events: s.events.map((e) => ({
      id: e.id,
      name: e.name,
      start: e.start,
      end: e.end,
      price: e.price,
      capacity: e.capacity,
      status: e.status,
      sold: e.tickets.filter((t) => !t.refunded).length,
      mine: e.tickets
        .filter((t) => t.actor === actor)
        .map((t) => ({ id: t.id, admitted: t.admitted, refunded: t.refunded })),
    })),
  };
}
export function businessStep(input, actor, command, now, gm = false) {
  let s = clone(input),
    effects = [],
    c = command,
    role = s.partners[actor]?.role,
    member = !!role,
    finance = gm || ["owner", "finance"].includes(role),
    manager = gm || ["owner", "finance", "manager"].includes(role);
  if (c.revision !== s.revision)
    throw Error("Business changed; refresh the ledger.");
  const need = (ok, msg = "Your business role cannot do this.") => {
    if (!ok) throw Error(msg);
  };
  const cash = (n) => {
    integer(n);
    need(
      s.cash - s.refundReserve >= n,
      "Insufficient unreserved business cash.",
    );
    s.cash -= n;
  };
  const transfer = (id, delta) => effects.push({ actorId: id, delta });
  const event = () => {
    let e = s.events.find((x) => x.id === c.eventId);
    need(e, "Event not found.");
    return e;
  };
  const lot = () => {
    let l = s.lots.find((x) => x.id === c.lotId);
    need(l, "Stock lot not found.");
    return l;
  };
  const action = () => {
    let turn = Math.floor(now / 86400);
    if (s.turn !== turn) {
      s.turn = turn;
      s.actions = 0;
    }
    need(s.actions < 3, "Three crew actions per Watch day.");
    s.actions++;
  };
  switch (c.action) {
    case "deposit": {
      let n = integer(c.amount, 1);
      s.cash += n;
      transfer(actor, -n);
      break;
    }
    case "withdraw": {
      need(finance);
      let n = integer(c.amount, 1);
      if (n > 20 && !gm) {
        need(
          !s.proposals.some((p) => p.actor === actor),
          "Finish your pending withdrawal first.",
        );
        s.proposals.push({ id: c.id, actor, amount: n, at: now });
      } else {
        cash(n);
        transfer(actor, n);
      }
      break;
    }
    case "approve": {
      need(finance);
      let p = s.proposals.find((p) => p.id === c.proposalId);
      need(p, "Proposal missing.");
      need(
        gm || p.actor !== actor,
        "A different finance partner must approve.",
      );
      cash(p.amount);
      transfer(p.actor, p.amount);
      s.proposals = s.proposals.filter((x) => x !== p);
      break;
    }
    case "reject": {
      need(finance);
      s.proposals = s.proposals.filter((p) => p.id !== c.proposalId);
      break;
    }
    case "partners": {
      need(gm || role === "owner");
      let ps = c.partners;
      need(ps && Object.keys(ps).length <= 12);
      need(
        Object.values(ps).reduce((n, p) => n + integer(p.share, 0, 100), 0) ===
          100,
        "Shares must total 100.",
      );
      need(
        Object.values(ps).some((p) => p.role === "owner"),
        "An owner must remain.",
      );
      need(
        Object.values(ps).every((p) =>
          ["owner", "finance", "manager", "staff"].includes(p.role),
        ),
      );
      s.partners = clone(ps);
      break;
    }
    case "leave": {
      need(member);
      need(role !== "owner", "Transfer ownership before leaving.");
      need(
        s.partners[actor].share === 0,
        "Transfer your share before leaving.",
      );
      delete s.partners[actor];
      break;
    }
    case "staff": {
      need(manager);
      need(c.staff.length <= 30);
      s.staff = c.staff.map((x) => ({
        name: text(x.name),
        wage: integer(x.wage, 0, 1000),
        role: text(x.role),
      }));
      break;
    }
    case "stock": {
      need(gm, "GM authors finite stock offers.");
      need(!s.lots.some((l) => l.id === c.id));
      s.lots.push({
        id: c.id,
        name: text(c.name),
        templateId: text(c.templateId || "fictional-sealed-stock"),
        quantity: integer(c.quantity, 1, 10000),
        reserved: 0,
        unitCost: integer(c.unitCost),
        price: integer(c.price),
        purchased: false,
        receipt: null,
        uses: (c.uses || ["bar", "contract"]).filter((x) =>
          ["bar", "contract"].includes(x),
        ),
      });
      break;
    }
    case "buyStock": {
      need(finance);
      action();
      let l = lot();
      need(!l.purchased, "This finite offer has already been purchased.");
      cash(l.quantity * l.unitCost);
      l.purchased = true;
      l.receipt = c.id;
      break;
    }
    case "sale": {
      let l = lot();
      need(
        l.purchased && l.uses.includes("bar"),
        "This stock is not available at the bar.",
      );
      let n = integer(c.quantity, 1, 100);
      need(l.quantity - l.reserved >= n, "Not enough unreserved stock.");
      l.quantity -= n;
      s.cash += n * l.price;
      transfer(actor, -n * l.price);
      break;
    }
    case "event": {
      need(manager);
      need(
        s.events.length < 100,
        "Archive finished events before adding more.",
      );
      let start = integer(c.start, Math.ceil(now)),
        end = integer(c.end, start + 60);
      let cap = integer(c.capacity, 1, s.capacity);
      need(
        !s.events.some(
          (e) =>
            !["cancelled", "closed"].includes(e.status) &&
            start < e.end &&
            end > e.start,
        ),
        "An event already occupies this time.",
      );
      let costs = integer(c.costs || 0);
      cash(costs);
      s.events.push({
        id: c.id,
        name: text(c.name) || NIGHT_NAMES[0],
        start,
        end,
        capacity: cap,
        price: integer(c.price, 0, 1000),
        costs,
        status: "scheduled",
        tickets: [],
        waitlist: [],
        receipts: 0,
        refunds: 0,
        barIncome: 0,
      });
      break;
    }
    case "ticket": {
      let e = event();
      need(e.status === "scheduled" && now < e.end, "Ticket sales closed.");
      need(
        !e.tickets.some((t) => t.actor === actor && !t.refunded),
        "One ticket per character.",
      );
      if (e.tickets.filter((t) => !t.refunded).length >= e.capacity) {
        if (!e.waitlist.includes(actor)) e.waitlist.push(actor);
        break;
      }
      e.tickets.push({
        id: c.id,
        actor,
        paid: e.price,
        admitted: false,
        refunded: false,
      });
      e.waitlist = e.waitlist.filter((x) => x !== actor);
      s.cash += e.price;
      s.refundReserve += e.price;
      e.receipts += e.price;
      transfer(actor, -e.price);
      break;
    }
    case "refund": {
      let e = event(),
        t = e.tickets.find((t) => t.actor === actor && !t.refunded);
      need(t && !t.admitted, "No unused ticket to refund.");
      need(
        now < e.start || e.status === "cancelled",
        "Voluntary refunds close at doors.",
      );
      need(e.status !== "closed", "Event already closed.");
      t.refunded = true;
      s.cash -= t.paid;
      s.refundReserve -= t.paid;
      e.refunds += t.paid;
      transfer(actor, t.paid);
      break;
    }
    case "admit": {
      need(manager);
      let e = event(),
        t = e.tickets.find((t) => t.id === c.ticketId);
      need(
        e.status === "scheduled" && now >= e.start && now < e.end,
        "Event is not open.",
      );
      need(t && !t.refunded && !t.admitted, "Invalid or used ticket.");
      t.admitted = true;
      break;
    }
    case "cancelEvent": {
      need(manager);
      let e = event();
      need(e.status === "scheduled", "Event is not scheduled.");
      e.status = "cancelled";
      for (let t of e.tickets.filter((t) => !t.refunded)) {
        t.refunded = true;
        s.cash -= t.paid;
        s.refundReserve -= t.paid;
        e.refunds += t.paid;
        transfer(t.actor, t.paid);
      }
      break;
    }
    case "postpone": {
      need(manager);
      let e = event();
      need(e.status === "scheduled" && now < e.start, "Postpone before doors.");
      let start = integer(c.start, Math.ceil(now) + 60),
        end = integer(c.end, start + 60);
      need(
        !s.events.some(
          (x) =>
            x !== e &&
            x.status === "scheduled" &&
            start < x.end &&
            end > x.start,
        ),
        "Booking clash.",
      );
      e.start = start;
      e.end = end;
      break;
    }
    case "closeEvent": {
      need(manager);
      let e = event();
      need(
        e.status === "scheduled" && now >= e.end,
        "Close after the booked end time.",
      );
      e.status = "closed";
      s.refundReserve -= e.tickets
        .filter((t) => !t.refunded)
        .reduce((n, t) => n + t.paid, 0);
      e.net = e.receipts - e.refunds - e.costs;
      break;
    }
    case "contract": {
      need(gm, "GM authors and funds contracts.");
      let reward = integer(c.reward, 0, 100000);
      s.contracts.push({
        id: c.id,
        name: text(c.name),
        quantity: integer(c.quantity, 1, 10000),
        templateId: text(c.templateId || "fictional-sealed-stock"),
        reward,
        escrow: reward,
        deadline: integer(c.deadline, Math.ceil(now) + 60),
        status: "offered",
        lotId: null,
      });
      transfer(actor, -reward);
      break;
    }
    case "acceptContract": {
      need(manager);
      action();
      let k = s.contracts.find((x) => x.id === c.contractId),
        l = lot();
      need(
        k && k.status === "offered" && now < k.deadline,
        "Contract unavailable.",
      );
      need(
        l.purchased &&
          l.uses.includes("contract") &&
          l.templateId === k.templateId &&
          l.quantity - l.reserved >= k.quantity,
        "Matching unreserved stock required.",
      );
      l.reserved += k.quantity;
      k.lotId = l.id;
      k.status = "active";
      break;
    }
    case "proof": {
      need(gm);
      let k = s.contracts.find((x) => x.id === c.contractId);
      need(
        k && k.status === "active" && text(c.reason),
        "Active contract and delivery evidence required.",
      );
      k.proof = { at: now, reason: text(c.reason) };
      break;
    }
    case "fulfilContract": {
      need(manager);
      action();
      let k = s.contracts.find((x) => x.id === c.contractId);
      need(
        k && k.status === "active" && now <= k.deadline,
        "Active contract has expired.",
      );
      need(k.proof, "GM must record delivery proof before settlement.");
      let l = s.lots.find((x) => x.id === k.lotId);
      need(l && l.reserved >= k.quantity);
      l.quantity -= k.quantity;
      l.reserved -= k.quantity;
      s.cash += k.escrow;
      k.escrow = 0;
      k.status = "complete";
      s.clocks.trust = Math.min(6, s.clocks.trust + 1);
      break;
    }
    case "failContract": {
      need(manager);
      let k = s.contracts.find((x) => x.id === c.contractId);
      need(
        k && ["active", "offered"].includes(k.status),
        "Contract already settled.",
      );
      if (k.lotId) s.lots.find((l) => l.id === k.lotId).reserved -= k.quantity; // Escrow stays recorded for explicit GM restitution.
      k.status = "failed";
      s.clocks.rival = Math.min(6, s.clocks.rival + 1);
      break;
    }
    case "returnEscrow": {
      need(gm);
      let k = s.contracts.find((x) => x.id === c.contractId);
      need(k && k.status === "failed" && k.escrow > 0);
      transfer(k.sponsor, k.escrow);
      k.escrow = 0;
      break;
    }
    case "payStaff": {
      need(finance);
      let day = Math.floor(now / 86400);
      need(s.lastPayroll !== day, "Staff already paid this Watch day.");
      let n = s.staff.reduce((n, x) => n + x.wage, 0);
      cash(n);
      s.lastPayroll = day;
      break;
    }
    case "distribute": {
      need(finance);
      let n = integer(c.amount, 1);
      need(gm || n <= 20, "Large distributions require GM approval.");
      cash(n);
      let ps = Object.entries(s.partners)
        .filter(([, p]) => p.share > 0)
        .map(([id, p]) => ({
          id,
          amount: Math.floor((n * p.share) / 100),
          remainder: (n * p.share) % 100,
        }))
        .sort((a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id));
      let left = n - ps.reduce((sum, p) => sum + p.amount, 0);
      for (let p of ps) {
        if (left > 0) {
          p.amount++;
          left--;
        }
        if (p.amount) transfer(p.id, p.amount);
      }
      break;
    }
    case "contact": {
      need(manager);
      action();
      let key = text(c.contact);
      need(key && !["__proto__", "constructor", "prototype"].includes(key));
      let old = s.contacts[key] || { trust: 0, meetings: 0 };
      s.contacts[key] = {
        trust: Math.min(6, old.trust + 1),
        meetings: old.meetings + 1,
        lastSeen: now,
      };
      break;
    }
    case "clock": {
      need(gm);
      need(["trust", "rival", "suspicion"].includes(c.clock) && text(c.reason));
      s.clocks[c.clock] = integer(c.value, 0, 6);
      break;
    }
    default:
      throw Error("Unknown business action.");
  }
  if (c.action === "contract") s.contracts.at(-1).sponsor = actor;
  need(
    s.cash >= s.refundReserve && s.refundReserve >= 0,
    "Refund reserve invariant failed.",
  );
  s.revision++;
  s.ledger.push({
    id: c.id,
    actor,
    action: c.action,
    at: now,
    cash: s.cash,
    reserve: s.refundReserve,
    effects: clone(effects),
    reason: text(c.reason),
  });
  return { state: s, effects };
}
