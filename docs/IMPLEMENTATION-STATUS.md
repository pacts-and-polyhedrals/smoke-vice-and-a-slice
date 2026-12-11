# Implementation status — 0.3.0-alpha.1

> 0.3.0-alpha.1 changes the integration and housekeeping, not the games. See RELEASE-NOTES.md. The notes below describe the 0.2.0 feature set, which is unchanged.

The full design remains in BUILD-PLAN.md. This release is a functional alpha with explicit reduced presets, not completion of that entire specification.

## Present

- All 55 catalogue entries have runnable Character Play / untimed-board state transitions, legal-action controls, terminal results and saved sessions.
- 12 original direct cabinets: local practice and GM-hosted network sessions, two-human Pong, shared crew controls in eleven classics, spectators, deterministic replay verification, saved scores and free Pong knockout brackets.
- Persistent registered business ledgers: partner roles and shares, bank/deposits/withdrawal approval, finite stock, payroll, contacts, narrative clocks, funded supply contracts, event calendars, bearer tickets, capacity, waitlists, refunds and closeout.
- Five original map backgrounds and installable Scenes, walls/doors, physical props, entrance/return links and recoverable linked-PC transfers.
- GM-only world registry for the new authoritative ledgers, network records and transfer receipts.
- Safe right-click action menu for module-owned props; Shift-right-click native editing reserved for GMs.
- Venue-code presets, distinct game tokens, imported-venue batch installation, idempotent placement keys.
- Real Smoke roll preparation, existing condition penalties, linked cash and stock.
- Two-PC accepted terms and pots, NPC support for supported tables, owner-scoped commands, private truth/views.
- Finite GM-funded bank, worst-case casino reserve, staged debits/payouts, persisted outcome before display, recovery and compensating refunds.
- Free practice, manual/shared Watch accounting, optional isolated auto-time.
- Private GM-authored quiz bank, original comic fortunes and cosmetic claims.
- Actual fictional drug-Item quantity sale and funded payment; no accidental consumption.
- Short nightclub, promoter, DJ, bar and syndicate contract activities.

## Reduced rules compared with the complete plan

- Pool/snooker use character ball-count/position abstractions, not full ball geometry or all sporting fouls.
- Arm wrestling is one five-beat bout, not a multi-round championship.
- Air hockey/table football are turn-based rallies. Shove ha’penny uses the five-bed short preset.
- Bowling implements ten frames and bonus-ball scoring with a character pin model.
- Liar’s dice uses no wild ones; Farkle ends at the first 2,000-point bank in the short preset, without the planned balancing final round.
- Dominoes is a single draw/blocked round, without a 100-point series or highest-double opening enforcement.
- Fruit machine uses the verified three-symbol paytable only. No Hold/Nudge profile.
- Blackjack supports hit/stand/double, dealer soft-17 stand and 3:2 naturals. No split/insurance/surrender.
- Roulette offers one bet per private spin; straight and standard outside/dozen bets. No combined shared-wheel bet board or inside adjacency bets.
- Three-card poker uses the simplified house rules, no Pair Plus/ante bonus.
- Hold’em has private hands, four betting streets, showdown evaluation, fixed maximum reserves and side-pot arithmetic. No blinds, variable stack buy-ins, true all-in workflow or cash-game table management; PC-only.
- Bingo uses fifteen-number tickets and a full-house prize only, not complete British ticket-layout/line awards.
- Prize wheel awards cosmetics; finite featured-prize inventory management is not present.
- Many arcade Character Play modes use a quality/limited-lives challenge. Separate direct local/network engines are free. Only GM-hosted complete input replays produce verified scores; they do not award cash. Two-seat non-Pong games share controls over one game state.
- Tennis uses a short first-seven/win-two rally preset, not complete deuce/set/service rules. Mini-golf and triathlon use abstract legs/holes, not new physical courses or mission checkpoint proofs.
- The original social/contract game sessions retain their short presets. The separate Business tab supplies persistent business records; automatic linking of every social performance result into faction or business progress remains unbuilt.

## Not built yet

- Production latency/prediction tuning, authenticated low-latency socket transport, independently controlled two-avatar versions of all classics, wagered real-time cabinets and paid multi-game tournament ladders. The implemented transport uses authenticated Actor/Journal Document replication.
- Full direct-physics sporting tables, all longer rules variants, universal Quick Settle mode and detailed cheating mechanics.
- Rich staff/NPC editors and dialogue trees, automatic event-performance/popularity conversion, unattended NPC demand simulation, reusable credentials integrated into core door checks, and automated faction/mission bridges. Business inventory remains abstract lots separate from owned drug Items.
- Painted map art, authored sound/music packs and finished cabinet illustrations. Five original vector maps and their Scene/wall/prop data are present; sporting outcomes still use reduced Character Play rules.
- Compendium packaging of the twelve planned missions and automatic bridges into existing mission/faction progression.
- Automatic application of new intoxication/injury/Heat consequences; results require GM adjudication.
- ~~A public system extension registry.~~ Done in 0.3.0 with The Smoke 0.5.27-rc.14: the module uses `game.smoke.addons` and registers its props with the system's right-click menu.
- Published GitHub/Bazaar release, hosted manifest/update URL and live Foundry/Forge acceptance.

The release manifest and UI call this an alpha for those reasons. It must not be promoted as the completed 55-game full-specification release merely because every catalogue entry can be launched.

See AFTER-HOURS-EXPANSION.md for the exact implemented business, mapping and network protocols, setup routes, limits and live acceptance gates.
