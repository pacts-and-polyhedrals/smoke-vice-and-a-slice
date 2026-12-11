import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDelta,
  applyItem,
  Mutex,
  planMoney,
  reserveCost,
  validateTerms,
} from "../module/ledger.mjs";
import { ACTIVITIES } from "../module/catalog.mjs";
class Doc {
  constructor(cash = 20) {
    this.system = { cash, quantity: 2 };
    this.flags = {};
  }
  getFlag(ns, k) {
    return this.flags[ns]?.[k];
  }
  async update(p) {
    for (let [k, v] of Object.entries(p)) {
      let parts = k.split("."),
        o = this;
      while (parts.length > 1) {
        let key = parts.shift();
        o[key] ??= {};
        o = o[key];
      }
      o[parts[0]] = v;
    }
  }
}
test("cash delta and marker are written together; retry never pays twice", async () => {
  let a = new Doc(20);
  assert.equal(await applyDelta(a, "receipt", -5), true);
  assert.equal(a.system.cash, 15);
  assert.equal(await applyDelta(a, "receipt", -5), false);
  assert.equal(a.system.cash, 15);
  await assert.rejects(() => applyDelta(a, "other", -16));
});
test("item consumption is separate from use/conditions and once-only", async () => {
  let i = new Doc();
  await applyItem(i, "sale1", 1);
  await applyItem(i, "sale1", 1);
  assert.equal(i.system.quantity, 1);
  await assert.rejects(() => applyItem(i, "sale2", 2));
});
test("mutex serializes both cash readers before writes", async () => {
  let m = new Mutex(),
    a = new Doc(10);
  await Promise.all([
    m.run(() => applyDelta(a, "one", -6)),
    m.run(async () => {
      await assert.rejects(() => applyDelta(a, "two", -6));
    }),
  ]);
  assert.equal(a.system.cash, 4);
});
test("blackjack reserve and refunds use total return not profit", () => {
  let a = ACTIVITIES.find((a) => a.engine === "blackjack"),
    t = validateTerms(a, { fee: 0, stake: 2, practice: false });
  assert.equal(reserveCost(a, t), 4);
  assert.equal(
    planMoney([{ id: "a" }], t, {
      type: "blackjack",
      returnUnits: 2.5,
      multiplier: 1,
    }).a,
    7,
  );
  assert.equal(
    planMoney([{ id: "a" }], t, {
      type: "blackjack",
      returnUnits: 0,
      multiplier: 1,
    }).a,
    2,
  );
  assert.equal(
    planMoney([{ id: "a" }], t, {
      type: "blackjack",
      returnUnits: 2,
      multiplier: 2,
    }).a,
    8,
  );
});
test("PvP pot and no-rake tie conserve stakes", () => {
  let ps = [{ id: "a" }, { id: "b" }],
    t = { stake: 5, fee: 1, casino: false };
  assert.deepEqual(planMoney(ps, t, { type: "darts", winner: "a" }), {
    a: 10,
    b: 0,
  });
  assert.deepEqual(planMoney(ps, t, { type: "darts", winner: null }), {
    a: 5,
    b: 5,
  });
});
test("invalid or asymmetric terms cannot commit", () => {
  let slots = ACTIVITIES.find((a) => a.engine === "slots");
  assert.throws(() =>
    validateTerms(slots, { stake: 10, fee: 0, practice: false }),
  );
  assert.throws(() =>
    validateTerms(slots, { stake: 1, fee: 0, practice: true }),
  );
  let bj = ACTIVITIES.find((a) => a.engine === "blackjack");
  assert.throws(() => validateTerms(bj, { stake: 3, fee: 0, practice: false }));
});
