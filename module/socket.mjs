// Live, throwaway traffic (arcade inputs and frames) travels over the module socket instead of Document writes, so a
// running cabinet no longer saves an Actor and a JournalEntry ten times a second. Anything that matters (seats, money,
// results, tournament brackets) is still written to documents by the active GM through the owned-actor command path.
import { NS } from "./catalog.mjs";
export const CHANNEL = `module.${NS}`;
const handlers = new Map();
let installed = false;

export function onSocket(type, fn) {
  handlers.set(type, fn);
}
/** Send to every other client. Foundry never echoes a socket message back to its sender. */
export function emitSocket(type, data = {}) {
  game.socket?.emit?.(CHANNEL, { ...data, type, userId: game.user?.id });
}
/**
 * The sender: Foundry's own sender id when the server supplies one, otherwise the id in the message. A message that
 * claims a different user from the authenticated sender is dropped.
 */
export function senderOf(data, senderId) {
  if (typeof senderId === "string" && senderId) {
    if (data?.userId && data.userId !== senderId) return null;
    return game.users?.get?.(senderId) ?? null;
  }
  return game.users?.get?.(data?.userId) ?? null;
}
export function receiveSocket(data, senderId) {
  const fn = handlers.get(String(data?.type || ""));
  if (!fn) return;
  const user = senderOf(data, senderId);
  if (!user) return;
  try {
    fn(data, user);
  } catch (e) {
    console.warn("Vice & A Slice socket", e);
  }
}
export function installSocket() {
  if (installed || !game.socket?.on) return;
  installed = true;
  game.socket.on(CHANNEL, receiveSocket);
}
