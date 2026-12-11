import { registered, registerDocument, createRecord } from "./registry.mjs";
import { NS } from "./catalog.mjs";
export const MAPS = [
  {
    id: "insert-inn",
    name: "The Insert Inn",
    anchor: "HC8",
    width: 3200,
    height: 2400,
    spawn: [1550, 1550],
    rooms: [
      ["Cabinet floor", 100, 100, 1900, 1400],
      ["Tournament booths", 2000, 100, 1100, 700],
      ["Cafe", 2000, 800, 1100, 700],
      ["Repair bench", 100, 1750, 800, 550],
      ["Staff room", 900, 1750, 600, 550],
      ["Office", 1500, 1750, 500, 550],
      ["Accessible WC", 2000, 1750, 500, 550],
      ["Loading entry", 2500, 1750, 600, 550],
    ],
    props: [
      ["Rent-Pong", ["vs21"], 400, 400],
      [
        "Cabinet classics",
        [
          "vs22",
          "vs23",
          "vs24",
          "vs25",
          "vs26",
          "vs27",
          "vs28",
          "vs29",
          "vs30",
          "vs31",
          "vs32",
        ],
        900,
        400,
      ],
      ["Darts", ["vs01"], 1400, 400],
      ["Table games", ["vs02", "vs10", "vs11", "vs12"], 2200, 400],
      ["Bar & business", ["vs41", "vs43", "vs45", "vs46"], 2200, 1100],
      ["Counter curios", ["vs13", "vs33", "vs34", "vs35"], 400, 900],
    ],
  },
  {
    id: "bowl-movement",
    name: "Bowl Movement — Third Half Lanes",
    anchor: "LY5",
    width: 2800,
    height: 2000,
    spawn: [1300, 1750],
    rooms: [
      ["Lane 1", 100, 100, 600, 1200],
      ["Lane 2", 700, 100, 600, 1200],
      ["Lane 3", 1300, 100, 600, 1200],
      ["Lane 4", 1900, 100, 800, 1200],
      ["Shoe bar & lounge", 100, 1300, 2600, 600],
    ],
    props: [
      ["Lane 1", ["vs08"], 300, 1400],
      ["Lane 2", ["vs08"], 900, 1400],
      ["Lane 3", ["vs08"], 1500, 1400],
      ["Lane 4", ["vs08"], 2100, 1400],
      ["Lounge games", ["vs09", "vs36", "vs43"], 500, 1650],
    ],
  },
  {
    id: "par-for-the-curse",
    name: "Par for the Curse — Six Hole Festival",
    anchor: "BF8",
    width: 3200,
    height: 2400,
    spawn: [150, 2150],
    rooms: [
      ["1 · Deposit Required", 100, 100, 950, 950],
      ["2 · Council Tax", 1125, 100, 950, 950],
      ["3 · Ring Road", 2150, 100, 950, 950],
      ["4 · Rent Rise", 100, 1150, 950, 950],
      ["5 · Service Charge", 1125, 1150, 950, 950],
      ["6 · Final Notice", 2150, 1150, 950, 950],
    ],
    props: [
      ["Festival starter", ["vs49"], 350, 2150],
      ["Hole 1", ["vs49"], 250, 850],
      ["Hole 2", ["vs49"], 1275, 850],
      ["Hole 3", ["vs49"], 2300, 850],
      ["Hole 4", ["vs49"], 250, 1800],
      ["Hole 5", ["vs49"], 1275, 1800],
      ["Hole 6", ["vs49"], 2300, 1800],
    ],
  },
  {
    id: "court-in-the-act",
    name: "Court in the Act — Community Sports",
    anchor: "HM1 / HM6",
    width: 3000,
    height: 2200,
    spawn: [1400, 1950],
    rooms: [
      ["Basketball court", 100, 100, 1700, 1500],
      ["Training lanes", 1900, 100, 1000, 1500],
      ["Community pavilion", 100, 1700, 2800, 400],
    ],
    props: [
      ["Hoop There It Is", ["vs47"], 350, 1300],
      ["Keepie Uppity", ["vs55"], 2000, 1300],
      ["Graftathlon start", ["vs50"], 2200, 1750],
      ["Pavilion social", ["vs41", "vs43"], 400, 1750],
    ],
  },
  {
    id: "deuce-estate",
    name: "Deuce Estate — Public Tennis Courts",
    anchor: "ON2 / CG6",
    width: 3000,
    height: 2200,
    spawn: [1400, 1950],
    rooms: [
      ["Court 1", 100, 100, 1300, 1500],
      ["Court 2", 1600, 100, 1300, 1500],
      ["Accessible pavilion", 100, 1700, 2800, 400],
    ],
    props: [
      ["Court 1", ["vs48"], 350, 1350],
      ["Court 2", ["vs48"], 1850, 1350],
      ["Pavilion", ["vs41", "vs43"], 500, 1750],
    ],
  },
];
export async function installMaps({
  placeActivities,
  anchorSceneId = null,
} = {}) {
  if (!game.user.isGM) throw Error("GM only.");
  const placed = [];
  for (let m of MAPS) {
    let scene = game.scenes.find((s) => s.getFlag(NS, "mapId") === m.id);
    if (!scene) {
      const response = await fetch(`modules/${NS}/data/maps/${m.id}.json`);
      if (!response.ok) throw Error("Map data missing: " + m.id);
      let data = await response.json();
      scene = await Scene.implementation.create(data);
    }
    for (let [name, activities, x, y] of m.props)
      await placeActivities(scene, activities, {
        key: `map-${m.id}-${name}`,
        name,
        x,
        y,
        fictional: true,
      });
    await scene.update({
      [`flags.${NS}.entry`]: { x: m.spawn[0], y: m.spawn[1] },
      ...(anchorSceneId ? { [`flags.${NS}.anchorScene`]: anchorSceneId } : {}),
    });
    if (anchorSceneId) {
      let anchor = game.scenes.get(anchorSceneId);
      if (!anchor) throw Error("Anchor scene not found.");
      let entry = await placeActivities(anchor, ["vs41"], {
        key: "entry-" + m.id,
        name: "Enter " + m.name,
        x: 200 + placed.length * 100,
        y: 200,
        fictional: true,
      });
      await entry.update({ [`flags.${NS}.placement.travelTo`]: scene.id });
      await registerDocument(entry, "entrance");
      let exit = await placeActivities(scene, ["vs41"], {
        key: "exit-" + m.id,
        name: "Return to street",
        x: m.spawn[0] + 100,
        y: m.spawn[1],
        fictional: true,
      });
      await exit.update({
        [`flags.${NS}.placement.travelTo`]: anchor.id,
        [`flags.${NS}.placement.travelTarget`]: {
          x: entry.x,
          y: entry.y + 100,
        },
      });
      await registerDocument(exit, "entrance");
    }
    placed.push(scene.id);
  }
  return placed;
}
export async function travel(actor, c, { validateLocation }) {
  let prior = game.journal.find(
    (j) => registered(j, "journey") && j.getFlag(NS, "journey")?.id === c.id,
  );
  if (prior) {
    let r = prior.getFlag(NS, "journey");
    if (r.actorId !== actor.id) throw Error("Journey owner mismatch.");
    await recoverJourney(actor);
    return { sceneId: r.destination };
  }
  let loc = await validateLocation(actor, c);
  if (!registered(loc.prop, "entrance"))
    throw Error("GM must register this entrance.");
  let dest = game.scenes.get(loc.placement.travelTo);
  if (!dest) throw Error("This entrance has no destination.");
  if (
    game.journal.some(
      (j) =>
        registered(j, "journey") &&
        j.getFlag(NS, "journey")?.actorId === actor.id &&
        !j.getFlag(NS, "journey")?.complete,
    )
  )
    throw Error("GM must recover the previous map transfer.");
  let base = loc.placement.travelTarget ||
      dest.getFlag(NS, "entry") || { x: 400, y: 400 },
    target = null,
    g = dest.grid.size || 100;
  for (let dy = 0; dy <= 3 && !target; dy++)
    for (let dx = -dy; dx <= dy && !target; dx++) {
      let p = { x: base.x + dx * g, y: base.y + dy * g };
      if (p.x < 0 || p.y < 0 || p.x + g > dest.width || p.y + g > dest.height)
        continue;
      if (
        dest.tokens.some(
          (t) => Math.abs(t.x - p.x) < g && Math.abs(t.y - p.y) < g,
        )
      )
        continue;
      let a = [base.x + g / 2, base.y + g / 2],
        b = [p.x + g / 2, p.y + g / 2];
      if (
        dest.walls.some(
          (w) =>
            w.move !== 0 &&
            !(w.door && w.ds === 1) &&
            segmentsCross(a, b, w.c.slice(0, 2), w.c.slice(2)),
        )
      )
        continue;
      target = p;
    }
  if (!target)
    throw Error(
      "Destination entrance is occupied; clear space before entering.",
    );
  let receipt = {
    id: c.id,
    actorId: actor.id,
    source: loc.scene.id,
    token: loc.token.id,
    destination: dest.id,
    newToken: foundry.utils.randomID(),
    target,
    complete: false,
  };
  await registerDocument(
    await createRecord({
      name: "Vice map transfer",
      ownership: { default: 0 },
      pages: [],
      flags: { [NS]: { journey: receipt } },
    }),
    "journey",
  );
  await recoverJourney(actor);
  return { sceneId: dest.id };
}
function segmentsCross(a, b, c, d) {
  let f = (p, q, r) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0;
}
export async function recoverJourney(actor) {
  for (let j of game.journal.filter(
    (j) =>
      registered(j, "journey") &&
      j.getFlag(NS, "journey")?.actorId === actor.id,
  )) {
    let r = j.getFlag(NS, "journey");
    if (r.complete) continue;
    let src = game.scenes.get(r.source),
      dest = game.scenes.get(r.destination);
    if (!dest) throw Error("Travel destination missing.");
    let original = src?.tokens.get(r.token);
    if (original && original.actorId !== actor.id)
      throw Error("Travel source does not belong to this character.");
    if (!dest.tokens.get(r.newToken)) {
      if (!original) throw Error("Travel source token missing.");
      let data = original.toObject();
      delete data.id;
      data._id = r.newToken;
      data.x = r.target.x;
      data.y = r.target.y;
      data.actorLink = true;
      await dest.createEmbeddedDocuments("Token", [data], { keepId: true });
    }
    if (dest.tokens.get(r.newToken)?.actorId !== actor.id)
      throw Error("Travel destination token mismatch.");
    if (original) await src.deleteEmbeddedDocuments("Token", [r.token]);
    await j.update({ [`flags.${NS}.journey`]: { ...r, complete: true } });
  }
}
