# The Smoke: Vice & A Slice

**0.3.0-alpha.1 — wired into The Smoke's add-on API; lighter network arcade; tidy records.**

55 playable Character Play / untimed-board activities, 12 original local/network arcade cabinets, five original Scenes, persistent businesses, physical right-click props, PC/NPC tables and GM-controlled cash settlement for **The Smoke 0.5.27-rc.14 or newer on Foundry 14**. No premium minigame module dependency. The Smoke system files are not replaced.

The module talks to The Smoke only through the system's add-on API (`game.smoke.addons`, version 1). It no longer pins one system build: any Smoke release that offers add-on API 1 works. If the world runs an older Smoke, the module stays switched off and says which version it needs.

## Install on The Forge

1. Download the module ZIP.
2. Open your Forge Games Configuration and **Summon Import Wizard**.
3. Choose the ZIP. For this custom package, turn off **Install found packages from the Bazaar** if shown.
4. Analyze and import. It should identify module **smoke-vice-and-a-slice**.
5. Stop/start the Foundry server, open the world and enable **The Smoke: Vice & A Slice** in **Manage Modules**.
6. Reload every connected client.

Once the GitHub release is published, you can instead install from the manifest URL: `https://github.com/pacts-and-polyhedrals/smoke-vice-and-a-slice/releases/latest/download/module.json`. Until then, use the ZIP. Do not paste a downloaded file path into Foundry’s Manifest URL box.

Forge’s own guide: https://forums.forge-vtt.com/t/how-to-upload-a-modified-version-of-a-module-system/10510

## Install on self-hosted Foundry

Extract the ZIP so the manifest is exactly at:

`Data/modules/smoke-vice-and-a-slice/module.json`

Restart Foundry, open the Smoke world, enable the module and reload clients. Avoid an extra nested copy of the folder.

Foundry’s guide: https://foundryvtt.com/article/modules/

## First game

1. Log in as the active GM. Open **Game Settings → Configure Settings → Vice & A Slice → Games & Events**, or press **Alt+V**.
2. Open **GM** in the module window.
3. Open a mapped venue scene, then choose **Install current venue preset**. Alternatively, select a game and **Place activity object**. The fictional test hub offers all 55 for testing.
4. Check the activity tokens’ positions. Move them to sensible places in their rooms, clear of exits/walls. Presets never redraw maps or change core counters.
5. Move a **linked character** beside a prop. Right-click it, then left-click **Games & Events**.
6. Pick an activity and choose **Free practice** first. Create a lobby, click **Ready**, then **Start game**.
7. Use **Sessions** to rejoin after closing the window. Closing it does not refund a committed wager.

**Whole imported city:** GM Tools also offers **Install presets in imported venues**. This only processes already imported Scenes with matching venue codes; it does not automatically import all of Smoke’s interiors. Repeating the installer preserves existing source-keyed props and moved positions.

## Campaign Dough

- Dough is the existing linked Actor’s `system.cash`.
- Practice is free and never pays cash/prizes or consumes sale stock.
- Public casino stakes are small whole-pound amounts. Casino entry has no extra hire fee.
- Blackjack reserves **two stakes**; unused double-down reserve is returned. Use even stakes because blackjack pays 3:2.
- Three-card poker reserves ante plus possible play. Folding returns the unused play reserve.
- Hold’em reserves **21 betting units per PC**, then returns unused amounts at cash-out. It requires at least two PCs.
- Other PC pots require two ready players accepting the same terms; solo NPC games cannot be used to bet against an unfunded NPC.
- The active GM must fund the **house bank** before casino or paid-service play. The bank reserves its worst-case liability before commitment. GM funding is explicitly authored fictional sponsorship, not a player mint-money control.
- Transactions store private staged receipts. Repeated actions, recovery and window reopen do not generate a fresh payout.
- One active module game per character. Finish or have the GM void it before committing another.

## The 12 direct arcade cabinets

Pong, Break & Enter, Pigeon Squadron, Orbital Nuisance, Maze Expectations, Queue Jump, Block & Roll, Council Quest, Estate of Play, Ring Road Rage, Last Orders at High Noon and Pin & Tonic.

Select the cabinet in **Games** and choose the direct-practice button. Controls appear below its canvas. Focus loss pauses. Character Play remains available separately. For shared play, choose **Create network arcade lobby**, then start from **Arcade**. Pong supports opposing human paddles; the other eleven support two-player shared crew controls. Other users can spectate. The GM simulates and verifies runs; these are free sessions with no cash prizes. Arcade also offers persistent free Pong knockout brackets.

## Private quizzes

The active GM supplies a bank of 10–200 questions in **GM → Private quiz bank**. Each row is `{"q":"Question?","answers":["accepted answer","alternate"]}`. The bank and each session’s answer keys live in GM-only Journals. Players receive the current question, then its revealed answer after submitting. The package does not ship a supposedly secret answer key in a publicly fetched client module.

## Fictional business play

**Small Talk, Small Bags** uses one owned drug Item, an authored street price and a finite funded buyer bank. Accepting a campaign offer removes one Item quantity and pays once; it does not consume the drug or apply its high. These props are restricted to explicitly fictional premises.

**Business ledger & tickets** on the right-click menu opens persistent ownership, roles/shares, cash, staff, finite lots, supply contracts, contacts, club calendars, tickets, capacity and refunds. GM: create a business at a fictional prop, then deposit existing character Dough. Internal ledgers persist across sessions. Contract escrow requires a sponsoring character and delivery proof from the GM. Faction Renown and existing NPC/mission canon remain under existing system/GM control. See `docs/AFTER-HOURS-EXPANSION.md` for the full operating rules.

## Five new maps

On a street Scene, right-click a fictional prop → **Business ledger & tickets** → **Install five venue maps + entrances on current scene** (GM). Review and move the entrances to appropriate anchors. The installer creates the Insert Inn, Bowl Movement, Par for the Curse, Court in the Act and Deuce Estate, with original SVG backgrounds, Scene data, activity props and return links. Linked PCs use **Games & Events → Enter / Leave venue** at the entrance. Repeat installation preserves existing Scenes and moved props. Back up the world before upgrading custom modules.

## Time and conditions

The default records each game’s Watch duration for the GM to resolve on the shared timeline. Optional auto mode advances only when no other module game is active. Existing character conditions affect checks through Smoke’s own roll preparation. This alpha does not automatically apply new intoxication, injuries, Heat or faction rewards; the result screen supports GM adjudication. Selling stock never applies consumption effects.

## Recovery

Use **Reconnect** after a connection loss. Active GM Tools has **Recover interrupted operations** and **Void and refund committed funds** with a written reason. Voids are compensating ledger entries, not history deletion. A partially applied operation is recovered before a new command or reversal; ambiguous missing Actors/Items require GM review.

Business recovery uses staged once-only cash effects. Network authority handoff pauses the saved checkpoint and requires explicit resume. Keep the same active GM during financial operations. Active-GM handover and hostile concurrent GM clients have not been validated in a live Foundry server. This client-side module does not promise database transactions or security against the world’s administrators.

## Release scope and validation

See `docs/IMPLEMENTATION-STATUS.md` for exact differences from the design and `docs/VERIFICATION.md` for evidence. **No live Foundry/Forge session was available during this build.** It needs The Smoke 0.5.27-rc.14 or newer and checks for the system's add-on API (version 1) rather than one exact build.

Developer checks, with Node 24+:

```bash
npm test
npm run check
```

Tests have no required npm dependencies. Optional browser QA uses Playwright and Chromium; instructions are in `tests/browser/README.md`.

## Removing the module

Disable it and reload all clients. Core Smoke files remain untouched. Module-owned prop Actors/Tokens, private ledgers, public game Journals and owner-only view Journals and per-Actor receipt flags remain for recovery/history; do not delete financial records during unresolved games. Finish or explicitly void active games before removing those records.
