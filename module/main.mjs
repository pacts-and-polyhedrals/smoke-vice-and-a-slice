import {
  startNetworkHost,
  verifyNetwork,
  networkSessions,
  networkTournaments,
} from "./network-runtime.mjs";
import { installMaps } from "./maps.mjs";
import { installSocket } from "./socket.mjs";
import { businessRecords } from "./expansion-runtime.mjs";
import { NS, ACTIVITIES } from "./catalog.mjs";
import { openHub, refresh } from "./ui.mjs";
import {
  receive,
  responses,
  recover,
  loadAdapter,
  placeActivities,
  installVenuePreset,
  voidSession,
  publicSessions,
  owned,
} from "./runtime.mjs";
const Menu = class extends foundry.applications.api.ApplicationV2 {
  render() {
    openHub();
    return this;
  }
};
function relevant(t) {
  let d = t?.document || t;
  return (
    d?.getFlag?.(NS, "placement") &&
    !d.hidden &&
    t.visible !== false &&
    t.isVisible !== false
  );
}
// Right-click: the props are registered with The Smoke's own safe action menu (game.smoke.addons.interactions,
// 0.5.27-rc.14). No Token prototype patch; Shift + right-click still opens Foundry's HUD for the GM.
const TABS = [
  ["Games & Events", "games", "fa-solid fa-dice"],
  ["Watch / Resume games", "sessions", "fa-solid fa-eye"],
  ["Rules & Prices", "help", "fa-solid fa-circle-info"],
  ["Business ledger & tickets", "business", "fa-solid fa-cash-register"],
  ["Network arcade / Spectate", "arcade", "fa-solid fa-gamepad"],
];
function openTab(doc, tab) {
  const app = openHub(doc);
  app.tab = tab;
  app.render({ force: true });
}
export function propActions(doc, user = game.user) {
  return [
    ...TABS,
    ...(user?.isGM ? [["Configure activities", "gm", "fa-solid fa-sliders"]] : []),
  ].map(([title, tab, icon]) => ({ title, icon, fn: () => openTab(doc, tab) }));
}
function registerProps() {
  game.smoke.addons.interactions.register(NS, {
    matches: (doc) => Boolean(doc?.getFlag?.(NS, "placement")),
    actions: (doc, user) => propActions(doc, user),
  });
}
// Only redraw the hub for changes it shows: an owned character's Dough, name or access, or this module's own records.
// Command traffic (request/response flags, money receipts) and everyone else's HP changes do not redraw it.
const QUIET_FLAGS = new Set(["request", "responses", "money", "arcadeInput"]);
export function affectsHub(actor, changes = {}) {
  if (!game.user?.isGM && !owned(actor)) return false;
  if (changes.system && "cash" in changes.system) return true;
  if ("name" in changes || changes.ownership) return true;
  const mine = changes.flags?.[NS];
  return Boolean(mine && Object.keys(mine).some((k) => !QUIET_FLAGS.has(k.replace(/^-=/, ""))));
}
let lastToolPress = 0;
function toolPressed() {
  // Foundry 13+ can fire a button tool twice; ignore a repeat inside half a second (as The Smoke's own tools do).
  const now = Date.now();
  if (now - lastToolPress < 500) return;
  lastToolPress = now;
  openHub();
}
Hooks.once("init", () => {
  Hooks.on("getSceneControlButtons", (controls) => {
    const tool = {
      name: "viceAndSlice",
      title: "Vice & A Slice · Games & Events",
      icon: "fa-solid fa-dice",
      button: true,
      onChange: toolPressed,
    };
    if (Array.isArray(controls)) {
      const group = controls.find((x) => x.name === "token" || x.name === "tokens");
      if (group?.tools && !group.tools.some((x) => x.name === tool.name)) group.tools.push(tool);
      return;
    }
    const group = controls.tokens ?? controls.token;
    if (!group?.tools || group.tools[tool.name]) return;
    group.tools[tool.name] = { ...tool, order: Object.keys(group.tools).length + 1 };
  });
  game.settings.register(NS, "expansionRegistry", {
    scope: "world",
    config: false,
    type: Object,
    default: {},
  });
  game.settings.register(NS, "recordsKept", {
    name: "Finished records kept",
    hint: "How many finished games, venue transfers (×2) and arcade replays (×4) to keep. Older finished records are deleted when the GM connects. Unfinished games and tournament proof are never deleted.",
    scope: "world",
    config: true,
    type: Number,
    default: 25,
    range: { min: 5, max: 200, step: 5 },
  });
  game.settings.register(NS, "timePolicy", {
    name: "Activity time",
    hint: "Record duration for the GM’s shared timeline, or auto-advance only when no other module game is active.",
    scope: "world",
    config: true,
    type: String,
    default: "record",
    choices: {
      record: "Record for GM timeline",
      auto: "Auto when no other module game is active",
    },
  });
  game.settings.registerMenu(NS, "open", {
    name: "Vice & A Slice",
    label: "Games & Events",
    hint: "Open games, current sessions and GM setup tools.",
    icon: "fa-solid fa-dice",
    type: Menu,
    restricted: false,
  });
  game.keybindings.register(NS, "open", {
    name: "Open Vice & A Slice",
    editable: [{ key: "KeyV", modifiers: ["Alt"] }],
    onDown: () => {
      let t = [...(game.user.targets || [])].find(relevant);
      openHub(t?.document);
      return true;
    },
  });
});
Hooks.once("ready", async () => {
  const module = game.modules.get(NS);
  module.api = Object.freeze({
    open: openHub,
    activities: () =>
      ACTIVITIES.map((a) => ({
        id: a.id,
        name: a.name,
        mode: a.implementedMode,
      })),
    place: placeActivities,
    installVenuePreset,
    recover,
    voidSession,
    sessions: publicSessions,
    businesses: businessRecords,
    networkSessions,
    networkTournaments,
    verifyNetwork,
    installMaps: (options = {}) => installMaps({ ...options, placeActivities }),
  });
  try {
    await loadAdapter();
    registerProps();
    installSocket();
    await recover();
    startNetworkHost();
  } catch (e) {
    ui.notifications.warn(e.message);
    return;
  }
  Hooks.on("canvasReady", refresh);
  Hooks.on("createActor", () => {
    void recover();
  });
  Hooks.on("updateActor", (a, c, o, userId) => {
    if (c.ownership) void recover();
    responses(a);
    void receive(a, c, userId);
    if (affectsHub(a, c)) refresh();
  });
  Hooks.on("updateJournalEntry", (j, changes) => {
    if (!j.flags?.[NS]) return;
    if (j.getFlag(NS, "networkPublic")) {
      const v = j.getFlag(NS, "networkPublic");
      if (j._viceSeenRevision === v.revision) return;
      j._viceSeenRevision = v.revision;
    }
    refresh();
  });
  Hooks.on("pauseGame", refresh);
  Hooks.on("updateUser", (u, changes) => {
    if ("character" in changes || "role" in changes) void recover();
  });
});
