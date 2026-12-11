import { registered, registerDocument, createRecord } from "./registry.mjs";
import { NS } from "./catalog.mjs";
import { newBusiness, businessStep, businessView } from "./business.mjs";
import { applyDelta } from "./ledger.mjs";
const truth = (j) =>
  registered(j, "business") ? j.getFlag(NS, "business") : null;
const hidden = (name, flags) =>
  createRecord({
    name,
    ownership: { default: 0 },
    pages: [],
    flags: { [NS]: flags },
  });
export const businessRecords = (actor) =>
  game.user.isGM
    ? game.journal
        .filter((j) => truth(j))
        .map((j) => ({ id: j.id, ...structuredClone(truth(j)) }))
    : game.journal
        .filter(
          (j) =>
            registered(j, "businessView") &&
            j.getFlag(NS, "businessView") &&
            (!j.getFlag(NS, "viewActor") ||
              j.getFlag(NS, "viewActor") === actor?.id),
        )
        .map((j) => ({
          id: j.getFlag(NS, "businessFor"),
          ...j.getFlag(NS, "businessView"),
        }));
async function publish(j) {
  let s = truth(j);
  for (let a of game.actors.filter((a) => a.type === "character")) {
    const permissions = { default: 0 };
    for (let u of game.users)
      if (!u.isGM && a.testUserPermission(u, "OWNER")) permissions[u.id] = 2;
    let v = game.journal.find(
      (x) =>
        registered(x, "businessView") &&
        x.getFlag(NS, "businessFor") === j.id &&
        x.getFlag(NS, "viewActor") === a.id,
    );
    // Only characters a player owns get a new view (0.3.0). An existing view is still updated, so a player who loses
    // a character also loses sight of its ledger.
    if (!v && Object.keys(permissions).length === 1) continue;
    let flags = {
      businessFor: j.id,
      viewActor: a.id,
      businessView: businessView(s, a.id),
    };
    if (v)
      await v.update({
        ownership: permissions,
        [`flags.${NS}.businessView`]: flags.businessView,
      });
    else
      await registerDocument(
        await createRecord({
          name: `${s.name} — ${a.name}`,
          ownership: permissions,
          pages: [],
          flags: { [NS]: flags },
        }),
        "businessView",
      );
  }
}
export async function recoverBusinesses() {
  for (let j of game.journal.filter((j) => truth(j))) {
    let p = j.getFlag(NS, "businessPending");
    if (p) {
      for (let [i, e] of p.effects.entries()) {
        let a = game.actors.get(e.actorId);
        if (!a) throw Error("Recovery needs missing actor " + e.actorId);
        await applyDelta(a, p.id + "_" + i, e.delta);
      }
      await j.update({
        [`flags.${NS}.business`]: p.state,
        [`flags.${NS}.businessHistory.${p.id}`]: p.signature,
        [`flags.${NS}.-=businessPending`]: null,
      });
    }
    await publish(j);
  }
}
export async function executeBusiness(actor, c, user, { validateLocation }) {
  if (c.action === "create") {
    if (!user.isGM)
      throw Error("GM authors business premises and initial ownership.");
    const old = game.journal.find(
      (j) =>
        registered(j, "business") && j.getFlag(NS, "businessCreated") === c.id,
    );
    if (old) return { businessId: old.id };
    let loc = await validateLocation(actor, c);
    if (!loc.placement.fictional) throw Error("Choose a fictional premise.");
    const owner = game.actors.get(c.owner || actor.id);
    if (!owner || owner.type !== "character")
      throw Error("Choose a character owner.");
    let s = newBusiness(
      {
        ...c,
        owner: owner.id,
        sceneId: loc.scene.id,
        propId: loc.prop.id,
        fictional: true,
      },
      game.time.worldTime,
    );
    let j = await registerDocument(
      await hidden(s.name + " — private business ledger", {
        business: s,
        businessCreated: c.id,
      }),
      "business",
    );
    await loc.prop.update({ [`flags.${NS}.placement.businessId`]: j.id });
    await publish(j);
    return { businessId: j.id };
  }
  const j = game.journal.get(c.businessId);
  if (!truth(j)) throw Error("Business missing.");
  if (j.getFlag(NS, "businessPending")) await recoverBusinesses();
  const old = j.getFlag(NS, "businessHistory")?.[c.id];
  if (old) {
    if (old !== JSON.stringify(c)) throw Error("Conflicting business replay.");
    return { businessId: j.id };
  }
  let s = truth(j);
  if (
    ["sale", "admit"].includes(c.action) ||
    (!s.partners[actor.id] && !user.isGM)
  ) {
    const loc = await validateLocation(actor, {
      ...c,
      sceneId: s.sceneId,
      propId: s.propId,
    });
    if (loc.prop.id !== s.propId)
      throw Error("Return to the business counter.");
  }
  if (c.action === "partners")
    for (let id of Object.keys(c.partners || {}))
      if (game.actors.get(id)?.type !== "character")
        throw Error("Partners must be actual characters.");
  let op = businessStep(s, actor.id, c, game.time.worldTime, user.isGM);
  const totals = {};
  for (let e of op.effects) {
    if (!game.actors.get(e.actorId)) throw Error("Missing recipient.");
    totals[e.actorId] = (totals[e.actorId] || 0) + e.delta;
  }
  for (let [id, delta] of Object.entries(totals))
    if (Number(game.actors.get(id).system.cash || 0) + delta < 0)
      throw Error("Insufficient character Dough.");
  await j.update({
    [`flags.${NS}.businessPending`]: {
      id: c.id,
      signature: JSON.stringify(c),
      ...op,
    },
  });
  await recoverBusinesses();
  return { businessId: j.id };
}
