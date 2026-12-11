import { NS } from "./catalog.mjs";
export const registered = (doc, kind) => {
  const r = game.settings.get(NS, "expansionRegistry");
  return !!doc && r && typeof r === "object" && r[doc.id] === kind;
};
export async function registerDocument(doc, kind) {
  if (!game.user.isGM)
    throw Error("Only the GM can register authoritative module records.");
  const prior = game.settings.get(NS, "expansionRegistry");
  let registry =
    prior && typeof prior === "object" ? structuredClone(prior) : {};
  registry[doc.id] = kind;
  await game.settings.set(NS, "expansionRegistry", registry);
  return doc;
}
// Every journal this module writes lives in one GM folder ("Vice & A Slice — records"), so sessions, views, ledgers
// and replays never spread through the Journal sidebar. Players see only the entries they have permission for.
let folderId = null,
  folderPending = null;
export async function recordFolder() {
  if (!game.user?.isGM || !globalThis.Folder?.implementation) return null;
  if (folderId && game.folders?.get?.(folderId)) return folderId;
  const found = game.folders?.find?.(
    (f) => f.type === "JournalEntry" && f.getFlag?.(NS, "records"),
  );
  if (found) return (folderId = found.id);
  folderPending ??= Folder.implementation
    .create({
      name: "Vice & A Slice — records",
      type: "JournalEntry",
      color: "#8f1d2c",
      sorting: "a",
      flags: { [NS]: { records: true } },
    })
    .then((f) => (folderId = f?.id ?? null))
    .catch(() => null)
    .finally(() => {
      folderPending = null;
    });
  return folderPending;
}
export async function createRecord(data) {
  const folder = await recordFolder();
  return JournalEntry.implementation.create(folder ? { ...data, folder } : data);
}
/** Delete module records and drop them from the authority registry in one settings write. */
export async function removeRecords(docs) {
  const list = [...new Set(docs.filter(Boolean))];
  if (!list.length || !game.user?.isGM) return 0;
  const ids = list.map((d) => d.id);
  if (typeof JournalEntry?.implementation?.deleteDocuments === "function")
    await JournalEntry.implementation.deleteDocuments(ids);
  else for (const d of list) await d.delete?.();
  const prior = game.settings.get(NS, "expansionRegistry");
  if (prior && typeof prior === "object" && ids.some((id) => id in prior)) {
    const next = structuredClone(prior);
    for (const id of ids) delete next[id];
    await game.settings.set(NS, "expansionRegistry", next);
  }
  return ids.length;
}
