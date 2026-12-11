import test from "node:test";
import assert from "node:assert/strict";
import {
  newBusiness,
  businessStep,
  businessView,
} from "../module/business.mjs";
function fixture() {
  let s = newBusiness({
    name: "Bar None",
    owner: "a",
    kind: "club",
    sceneId: "s",
    propId: "p",
    capacity: 2,
  });
  let n = 0;
  return {
    get s() {
      return s;
    },
    step(action, more = {}, actor = "a", now = 0, gm = false) {
      let out = businessStep(
        s,
        actor,
        { id: "receipt" + ++n, revision: s.revision, action, ...more },
        now,
        gm,
      );
      s = out.state;
      return out;
    },
  };
}
test("business funds, finance roles, second partner approval and distribution conserve pounds", () => {
  let f = fixture();
  assert.deepEqual(f.step("deposit", { amount: 100 }).effects, [
    { actorId: "a", delta: -100 },
  ]);
  f.step("partners", {
    partners: {
      a: { role: "owner", share: 60 },
      b: { role: "finance", share: 40 },
    },
  });
  f.step("withdraw", { amount: 30 });
  assert.equal(f.s.cash, 100);
  assert.throws(
    () => f.step("approve", { proposalId: f.s.proposals[0].id }),
    /different/,
  );
  let out = f.step("approve", { proposalId: f.s.proposals[0].id }, "b");
  assert.equal(out.state.cash, 70);
  assert.equal(out.effects[0].delta, 30);
  out = f.step("distribute", { amount: 10 });
  assert.deepEqual(out.effects, [
    { actorId: "a", delta: 6 },
    { actorId: "b", delta: 4 },
  ]);
});
test("tickets enforce capacity, waitlist, one character ticket and protected refund reserves", () => {
  let f = fixture();
  f.step("event", {
    name: "Bangers & Cash",
    start: 60,
    end: 600,
    capacity: 1,
    price: 5,
  });
  let eventId = f.s.events[0].id;
  f.step("ticket", { eventId }, "b");
  assert.equal(f.s.refundReserve, 5);
  assert.throws(() => f.step("withdraw", { amount: 1 }), /unreserved/);
  assert.throws(() => f.step("ticket", { eventId }, "b"), /One ticket/);
  f.step("ticket", { eventId }, "c");
  assert.equal(f.s.events[0].waitlist.length, 1);
  let out = f.step("cancelEvent", { eventId });
  assert.equal(out.effects[0].actorId, "b");
  assert.equal(out.effects[0].delta, 5);
  assert.equal(f.s.cash, 0);
  assert.equal(f.s.refundReserve, 0);
  assert.throws(() => f.step("cancelEvent", { eventId }), /scheduled/);
});
test("event admission is once-only, bounded by Watch and closeout releases reserves once", () => {
  let f = fixture();
  f.step("event", { start: 60, end: 600, capacity: 2, price: 5 });
  let eventId = f.s.events[0].id;
  f.step("ticket", { eventId }, "b");
  let ticketId = f.s.events[0].tickets[0].id;
  assert.throws(() => f.step("admit", { eventId, ticketId }), /not open/);
  f.step("admit", { eventId, ticketId }, "a", 60);
  assert.throws(() => f.step("refund", { eventId }, "b", 60), /unused/);
  assert.throws(() => f.step("admit", { eventId, ticketId }, "a", 60), /used/);
  f.step("closeEvent", { eventId }, "a", 600);
  assert.equal(f.s.refundReserve, 0);
  assert.equal(f.s.cash, 5);
  assert.throws(
    () => f.step("closeEvent", { eventId }, "a", 600),
    /Close after/,
  );
});
test("finite stock purchase, reservation, witnessed fulfilment and escrow consume no duplicated stock", () => {
  let f = fixture();
  f.step("deposit", { amount: 100 });
  f.step(
    "stock",
    {
      name: "Fictional sealed units",
      templateId: "sealed",
      quantity: 10,
      unitCost: 2,
      price: 4,
    },
    "a",
    0,
    true,
  );
  let lotId = f.s.lots[0].id;
  f.step("buyStock", { lotId });
  assert.equal(f.s.cash, 80);
  assert.throws(() => f.step("buyStock", { lotId }), /already/);
  let out = f.step(
    "contract",
    {
      name: "Crew supply",
      templateId: "sealed",
      quantity: 4,
      reward: 20,
      deadline: 1000,
    },
    "a",
    0,
    true,
  );
  assert.equal(out.effects[0].delta, -20);
  let contractId = f.s.contracts[0].id;
  f.step("acceptContract", { lotId, contractId });
  assert.equal(f.s.lots[0].reserved, 4);
  assert.throws(
    () => f.step("sale", { lotId, quantity: 7 }, "b"),
    /unreserved/,
  );
  assert.throws(() => f.step("fulfilContract", { contractId }), /proof/);
  f.step(
    "proof",
    { contractId, reason: "GM witnessed authored delivery" },
    "a",
    0,
    true,
  );
  f.step("fulfilContract", { contractId });
  assert.equal(f.s.lots[0].quantity, 6);
  assert.equal(f.s.lots[0].reserved, 0);
  assert.equal(f.s.cash, 100);
  assert.equal(f.s.contracts[0].escrow, 0);
  assert.throws(
    () => f.step("fulfilContract", { contractId }),
    /crew actions|expired/,
  );
});
test("guest views omit ownership, wholesale costs, contacts and other characters tickets", () => {
  let f = fixture();
  f.step("event", { start: 60, end: 600, capacity: 2, price: 5 });
  let eventId = f.s.events[0].id;
  f.step("ticket", { eventId }, "b");
  let v = businessView(f.s, "c");
  assert.equal(v.cash, undefined);
  assert.equal(v.partners, undefined);
  assert.equal(v.events[0].tickets, undefined);
  assert.deepEqual(v.events[0].mine, []);
  assert.equal(businessView(f.s, "b").events[0].mine.length, 1);
});
test("staff payroll and crew actions use Watch boundaries and forbid repeat payroll", () => {
  let f = fixture();
  f.step("deposit", { amount: 100 });
  f.step("staff", { staff: [{ name: "Sam", role: "bar", wage: 10 }] });
  f.step("payStaff");
  assert.throws(() => f.step("payStaff"), /already paid/);
  f.step("payStaff", {}, "a", 86400);
  assert.equal(f.s.cash, 80);
  for (let i = 0; i < 3; i++) f.step("contact", { contact: "Sam" }, "a", 86400);
  assert.throws(
    () => f.step("contact", { contact: "Sam" }, "a", 86400),
    /Three crew/,
  );
  f.step("contact", { contact: "Sam" }, "a", 172800);
  assert.equal(f.s.actions, 1);
});
test("invalid shares, unauthorised staff, stale revisions and real premises are rejected", () => {
  let f = fixture();
  assert.throws(
    () => f.step("partners", { partners: { b: { role: "staff", share: 50 } } }),
    /total/,
  );
  assert.throws(() => f.step("staff", { staff: [] }, "b"), /role/);
  assert.throws(
    () =>
      businessStep(f.s, "a", { revision: 99, action: "deposit", amount: 1 }, 0),
    /changed/,
  );
  assert.throws(
    () => newBusiness({ name: "Real", owner: "a", fictional: false }),
    /fictional/,
  );
});
test("failed contract releases reserved stock and returns exact escrow only once", () => {
  let f = fixture();
  f.step(
    "contract",
    { name: "Offer", quantity: 1, reward: 20, deadline: 60 },
    "a",
    0,
    true,
  );
  let contractId = f.s.contracts[0].id;
  f.step("failContract", { contractId });
  let out = f.step("returnEscrow", { contractId }, "a", 0, true);
  assert.deepEqual(out.effects, [{ actorId: "a", delta: 20 }]);
  assert.throws(() => f.step("returnEscrow", { contractId }, "a", 0, true));
});
test("profit rounding never awards a zero-share partner", () => {
  let f = fixture();
  f.step("deposit", { amount: 10 });
  f.step("partners", {
    partners: {
      a: { role: "owner", share: 60 },
      b: { role: "finance", share: 40 },
      z: { role: "staff", share: 0 },
    },
  });
  let out = f.step("distribute", { amount: 1 });
  assert.deepEqual(out.effects, [{ actorId: "a", delta: 1 }]);
});
