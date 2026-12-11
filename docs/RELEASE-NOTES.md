# Vice & A Slice 0.3.0-alpha.1

Integration release. It needs **The Smoke 0.5.27-rc.14 or newer**, which adds the add-on API this build uses. The games, prices and rules are unchanged from 0.2.0-alpha.1.

## Wired into The Smoke

- The module uses `game.smoke.addons` (add-on API 1) for rolls, venue counter rules, the venue catalogue, map ids and the shared economy locks. It no longer imports private system files by path.
- The exact `0.5.27-rc.3` version gate is gone. Any Smoke release offering add-on API 1 is accepted. On an older Smoke, the module stays off and names the version it needs.
- Activity props open The Smoke's own right-click action menu, through `game.smoke.addons.interactions`. The Token class is no longer patched. Shift + right-click still gives the GM Foundry's HUD.
- The toolbar button is added at `init`, so it appears straight away, and it opens the hub once per press.

## Network arcade

- Live inputs and frames travel over the module socket (`"socket": true`). A running cabinet no longer saves each player's Actor and a JournalEntry ten times a second.
- The public cabinet record is saved when something changes (start, pause, finish, authority handover) and every 5 seconds of play.
- Input is only sent when controls change, with a 300 ms heartbeat while a key is held.
- Only the cabinet's recorded authority GM can move it. A frame from a player or another GM is ignored, and an older frame never rolls a cabinet back. Inputs still only steer a seat the sender's character holds.

## Records and housekeeping

- Every journal the module writes goes in one folder, **Vice & A Slice — records**.
- When the GM connects, finished records beyond a kept number are deleted, together with their per-seat and public views. The number is set in Module Settings → **Finished records kept** (default 25; venue transfers ×2, arcade replays ×4). GM Tools also has **Tidy finished records now**.
- Unfinished games, games with a pending operation, and tournament proof replays are never deleted.
- Business views are only created for characters a player owns.
- Idempotency receipts on characters, items and the house bank are trimmed in the same write that adds a new one, so they no longer grow forever. Leftover 0.2.0 arcade-input flags are cleared once.
- The hub redraws only for changes it shows (an owned character's Dough, name or access, or this module's records). Redraws are batched, and wait while you are typing in the hub.

## Checks

- `npm test`: all module tests pass, including the new `integration` and `records` suites and a socket-traffic test.
- The Smoke rc.14 full suite passes, including its new `addon-api` test.
- Live Foundry / Forge acceptance is still required. See LIVE-ACCEPTANCE.md.

# Vice & A Slice 0.1.0-alpha.1

First installable module package. This is a separate add-on, not a Smoke system update.

Includes runnable presets for 55 activities, twelve local direct-practice cabinets, distinct venue activity props, safe player right-click menus, private sessions and owner-only views, PC/NPC tables, real Dough/stock operations, finite house funding, replay-safe staged settlement, recovery, compensated voids and configurable Watch-time handling.

The complete original build plan and a precise implementation-status checklist are included. Full networked arcades, longer sporting/casino variants, physical new maps, automatic mission/faction integration and persistent syndicate/club ownership are not shipped in this alpha.

Designed for Foundry 14 and the installable Smoke 0.5.27-rc.3 release. The module uses a pinned private adapter; other Smoke versions are deliberately refused until assessed. There is no hosted update manifest or published GitHub release yet.
