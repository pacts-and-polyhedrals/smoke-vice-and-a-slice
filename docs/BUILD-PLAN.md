# THE SMOKE: VICE & A SLICE
## A comprehensive Foundry VTT module design and build plan

**Tagline:** A little flutter. A proper night out. A very questionable business plan.

**Prepared for Ben Vale / Pacts & Polyhedrals — 23 October 2026**  
**Status:** proposed design specification, not implemented software. All new mechanics, prices, placements, NPCs and titles below are proposals unless explicitly marked as existing. Prices are fictional campaign pounds. “Dough” is the interface label for the existing cash balance, not a new currency.

## Contents

1. Verified release and integration baseline
2. Product vision and play contract
3. Foundry implementation research
4. GTA activity coverage and adaptation
5. Venue deployment across all twenty street maps
6. Universal right-click interaction specification
7. Common rules, engines, time and economy
8. Activity specifications: 55 playable activities
9. Nightlife, syndicates and persistent campaign play
10. Connected missions and worked evening
11. Technical architecture and data contracts
12. Build sequence and release scope
13. Verification, regression and acceptance
14. Production inventory and balancing
15. Sources and evidence limitations

---

## 1. Verified release and integration baseline

### 1.1 What was actually inspected

GitHub’s latest-release endpoint returned **v0.5.27-rc.3**, published **23 October 2026, 09:26 UTC**. The release is tagged with an `rc` suffix but GitHub currently reports `prerelease: false`. Treat its actual identifier literally; do not silently relabel it stable.

The installable `the-smoke-v0.5.27-rc.3.zip` was downloaded and its complete SHA-256 matched the digest supplied by GitHub:

`4d625437fd5815b92512fff50148ae6c44f797793f0a202df41938c08607353a`

The ZIP contains 1,609 entries and a manifest identifying `the-smoke`, version `0.5.27-rc.3`, minimum Foundry **14**. The tagged Git tree resolves to `b43ef419faf0afb0b926e42313a85f2a1dcebb25`, but its manifest still says `0.5.24` and some runtime files differ from the release asset. **The installable ZIP is the primary implementation baseline for this plan.** Before coding, reconcile the repository with this asset and record the resulting commit. Do not implement against the older tag snapshot by accident.

No live Foundry world was run during this planning task. Source inspection establishes available code and content, not proof that every existing feature works in a running campaign. Existing release notes report their own checks; those reports are not new test results from this task.

### 1.2 Existing content confirmed in the release

| Existing feature | Evidence inspected | Consequence for this module |
|---|---|---|
| Twenty linked street maps | `data/london-street-atlas.json` | Deploy activities across the entire map network. |
| 160 venue interiors plus 51 approach entries | `data/london-venues.json`: 211 records, of which 160 have `kind: venue` | An approach is not another interior. Reuse real room geometry. |
| 199 counter profiles | `data/venue-services.json` | Attach leisure offers to appropriate counters; avoid duplicate shops. |
| Safe player right-click menu | `module/interaction/player-context.mjs` | Extend this route; do not expose the GM/owner Token HUD. |
| Counter proximity and access checks | `module/world/venues.mjs`, `module/rules/venue-contract.mjs` | Reuse actor, location, hours and credential checks. |
| Receipted services and recovery | `module/world/transactions.mjs`, `venue-services.mjs`, `action-locks.mjs` | Extend receipts and locking to wagers, prizes and group pots. |
| A small betting service | `bookBet` and `settleBet` | Existing odd/even book: £1–20, once per Watch day, ten Watch minutes to settle. Preserve outstanding receipts. |
| Authoritative world-action leader | `module/world/net.mjs` | Requests run through one active GM; validate every action. |
| Linked character resources in rc.3 | `RELEASE-v0.5.27-rc.3.md` | Resolve the linked Actor, never charge a stale synthetic token copy. |
| Banana Watch and timed effects | `module/apps/banana-watch.mjs`, watch rules | Use game world seconds, not browser wall time. |
| Core Smoke dice and nine stats | `module/dice/formula.mjs`, `module/config.mjs`, `module/rules/core.mjs` | Use the actual exploding-dice rules and outcome names. |
| Twelve factions | `data/london-missions.json` | Extend established factions and ranks instead of replacing them. |
| Drug inventory, highs and comedowns | `data/london-items.json`, existing condition/item code | A sale is a quantity transfer; it must never trigger consumption. |
| Existing missions, radio, vehicles and chases | system runtime and data | Optional consequences connect to these features without owning their turn logic. |

The rc.3 release also has Blower ordering restrictions: drugs, weapons and under-counter goods are not ordinary courier orders. This module must not accidentally bypass them.

### 1.3 Proposed package identity

- Display title: **The Smoke: Vice & A Slice**.
- Module ID: `smoke-vice-and-a-slice`.
- Required system: `the-smoke`; initial tested target: installable `0.5.27-rc.3` on Foundry 14.
- Proposed editions within one package: **Local** (pubs), **Insert Coin** (arcades), **After Hours** (nightlife), **Big Fish** (campaign businesses). These are settings groups and release milestones, not separate purchases or currencies.
- A tiny, reviewed system integration patch is a prerequisite if no supported action-provider API exists. The module owns its games; the system owns character rules, venues, policing, travel and missions.

## 2. Product vision and play contract

A player enters a pub, right-clicks its dartboard, challenges a regular, wins a small pot, learns who books the basement, plays a set there, builds a relationship with a promoter and chooses whether to take a risky fictional syndicate job. The activities create reasons to inhabit the city between missions.

Five requirements define the product:

1. **Objects lead to play.** Dartboards, tables, cabinets, bar staff, promoters and ledgers are visible, named interaction targets. A room description alone is not a working minigame.
2. **Player decisions matter.** Each game has readable choices, feedback, a complete ending and rematch handling. A single generic roll with a different title is not sufficient.
3. **Characters matter too.** Default campaign mode uses Smoke stats and decisions; direct arcade mode can test player skill without making it compulsory for character progression.
4. **A night has continuity.** Staff remember behaviour, cash is finite, clubs have schedules, stock is real, competitions have winners and consequences are receipted.
5. **Nothing stalls the main game.** A minigame can pause, survive a disconnect and return to play. It never locks the combat console, automatically loops a check, or waits forever on a vanished client.

Offer three resolution modes per activity: **Play It** (interactive), **Character Play** (turn-based choices plus Smoke rolls), and **Quick Settle** (short, explicitly described resolution). Lock the selected mode before stakes are committed. Separate leaderboards by mode, rules version, difficulty and assists. Quick Settle offers the same campaign eligibility, but not a claim to a direct-play high score.

All wagering uses in-world Dough only. Criminal and drug-market actions remain fictional RPG systems. New organised crime premises and NPCs use invented identities; do not present real pubs, venues or their actual staff as drug sellers or syndicate members. The existing real-name venue catalogue can host proposed leisure activities as fictional game placements without claiming those facilities exist in reality.

## 3. Foundry implementation research

### 3.1 What other modules demonstrate

| Reference | Evidence level | How it is built / presented | Lesson for Smoke |
|---|---|---|---|
| **Farkle Dice**, Cibola8 | Repository code inspected, including `modules/init.js` | ApplicationV2 with Handlebars mixin; module socket messages; settings; macro/settings launcher; loaded-dice Item flags; optional Dice So Nice integration. | Keep a pure scoring engine behind a dedicated window; support die selection and readable turn feedback. Its socket design is a reference, not proof of transaction security. |
| **PF2e Tavern Games**, tatsumasagc | Repository code inspected: `scripts/tavern-games.mjs`, `scripts/main.mjs` | Separate GM/player ApplicationV2 windows; restricted world state and a public board; actor-owned request/view flags; `updateActor` user IDs; queued GM processing; secret cheating notices. | Separate private truth from public views and use document update identity for important requests where possible. Replace PF2e rules/currency with a Smoke adapter. |
| **Slot Machine Studio** | Official Foundry package description; internal code not inspected | Configurable machine Tiles, symbol/payline editing, currency configuration, RTP settings and a simulator. | Authored cabinet profiles and mathematical validation are essential; a reel animation is not a payout engine. |
| **Wayfinder Gamehub** | Publisher documentation; premium internals not inspected | Shared lobbies, spectators, four wagering modes, chip accounting; documented Wayfinder Core and socketlib dependency. | Model joins, spectators, departure and payout as first-class features. Avoid requiring its premium stack for Smoke. |
| **Gambit’s Games** | Official Foundry package description; internal code not inspected | Fishing HUD, configurable catches, blackjack-style 21, Hold ’Em, per-game manager. | Dedicated interactive windows can remain anchored to in-world targets. Catch/reward tables need configurable weights. |
| **Obligatory Fishing Minigame** | Official package/repository documentation | Fishing spots and system-aware ability integration. | Use a system adapter rather than hard-coded assumptions about D&D attributes. Verify compatibility before any optional bridge. |

These sources support the patterns above; premium module internals are not inferred. No third-party module is assumed to support Smoke out of the box. Check the exact license and asset rights before copying anything. Prefer original Smoke code and art, with optional adapters later.

### 3.2 Technical direction

Use Foundry 14 **ApplicationV2** for the hub, game table and venue dashboards. Render real-time games into a canvas inside an ApplicationV2 window; keep the board separate from scene-token movement. Use core Documents, flags, settings, Cards where appropriate, compendia and normal module packaging. Do not use an external game iframe or require remote scripts.

The current Smoke menu already patches token interaction internally. Its `playerActionsFor()` returns early for mission markers, counters, radio targets and graffiti. Merely attaching a minigame flag will not merge an action into those branches. The prerequisite integration patch must provide an explicit action registry with deduplication and priority, retaining the original menu and Shift-right-click owner behaviour. Do not invent a `getTokenHUDButtons` hook or assume a public registry already exists.

## 4. GTA activity coverage and adaptation

### 4.1 Research boundary

“GTA-level detail” here means the well-documented GTA V/Online leisure, casino, arcade and business loops, plus recognisable activities from earlier GTA titles. GTA’s ongoing updates and numerous mission-specific puzzles mean this is a scoped reference catalogue, not a claim that every activity in every GTA release has been enumerated. No unverified GTA VI activity is treated as fact. The module’s **55 activities below are its complete proposed build catalogue**.

Rockstar’s 2019 arcade announcement describes twelve playable retro classics. Later cabinets expand that selection. The useful lesson is multiple distinct play styles, shared premises, trophies and reasons to return—not simply a large launcher menu. [G1–G7]

### 4.2 Coverage matrix

| GTA reference family | Smoke implementation | Treatment |
|---|---|---|
| Darts, pool, bowling, air hockey, arm wrestling | 01–05, 08 | Full local contests with NPC/PC opponents. |
| Blackjack, roulette, three-card poker, slots, race betting, prize wheel | 13–16, 18, 20 | Fictional casino/bookroom rules and finite funds. |
| Tennis, golf, basketball and triathlon | 47–50 | Turn-based sports; new physical courts/courses clearly labelled. |
| Dancing and rhythm activities | 38–40, 54 | Original music cues; karaoke, dance, DJ and sound-system contests. |
| Strength tester | 04 variant | A distinct cabinet interaction using the same contest engine. |
| Claw, fortune and compatibility machines | 33–35 | Cosmetic rewards, relationships and story clues. |
| Arcade shooters, racers, puzzles and action games | 21–32 | Original genre games with Smoke identities. |
| Nightclub popularity and business management | 42, 43, 46 | Bookings, crowd, costs, staff, income and explicit closeout. |
| Drug-trading and street-buyer loops | 44, 45 | Abstract inventory, offer, relationship and consequence gameplay. |
| Mission hacking/lock puzzles | 53 | Fictional interfaces; existing Graft alternatives remain. |
| Keepie-uppy and recreational side activities | 51, 55 | Fishing and ball skill; optional downtime hooks. |
| Combat sports / cage contests | 52 | Sporting rules, surrender and existing injury integration. |
| Driving schools, vehicle/time trials, races, taxi and emergency-service work | Existing Smoke driving/jobs; 30 and 50 provide leisure analogues | Integrate start/end events; do not duplicate the chase or jobs systems. |
| Yoga / fitness | Recovery-class variant under 50 | No new healing engine; grants a social/fitness result only. |
| Cinema, fairground and spectator outings | Event templates under 41–42; wheel/claw | Social scenes, not falsely labelled full mechanical games. |
| Collectibles / photography | Clue and trophy layer across activities | Optional objectives, not a second open-world engine. |

### 4.3 Arcade translation ledger

The following names are research references, not names or assets to ship in Smoke. The original launch cabinet list and later additions were cross-checked against Rockstar’s announcement and specialist catalogues. [G1, G2, G3]

| GTA reference | Proposed Smoke title / engine |
|---|---|
| Space Monkey 3: Bananas Gone Bad | **Pigeon Squadron** / fixed-field shooter |
| Badlands Revenge II | **Last Orders at High Noon** / shooting gallery |
| The Wizard’s Ruin | **Council Quest** / action adventure |
| Race and Chase: Street Legal / Get Truckin’ / Crotch Rockets | **Ring Road Rage** / car, van and bike profiles |
| Defender of the Faith | **Orbital Nuisance** / rotating defence mode |
| Monkey’s Paradise | **Rent’s Due!** / traversal mode |
| Penetrator | **Borough Blaster** / lane shooter variant |
| Invade and Persuade II | **Council Quest: Clampdown** / scrolling action variant |
| Street Crimes: Gang Wars Edition | **Estate of Play** / cooperative arena mode |
| Madam Nazar | **Madame Overdraft** / fortune cabinet |
| Shiny Wasabi Kitty Claw | **Claw & Order** / prize crane |
| The Love Professor | **The Ex Factor** / consenting compatibility joke |
| QUB3D | **Block & Roll** / block puzzle |
| Axe of Fury | **Big Ben Energy** / strength tester |
| Camhedz | **Last Orders: Night Shift** / alternate gallery scenes |

Pong, brick breakers, maze chases, Snake and pinball are additional classic genres requested for breadth; this plan does not claim they are all GTA cabinets. New visual identity, rules presentation, sounds and level layouts must be original.

## 5. Venue deployment across all twenty street maps

### 5.1 Placement rules

Existing room IDs and venue codes are authoritative. New activity markers are proposed additions. A mapped pub does not establish that a dartboard, pool table or arcade machine is drawn on its map. Mark each install target as **existing room + new prop**, **needs furniture overlay**, or **NEED MAP** for a genuinely new space. Keep exits, counters, walk lanes and mission markers clear. Never overwrite scene walls or rebake the base map during automatic installation.

Criminal activities default to the fictional interiors CL7, LY7, DA8, HX8 and other explicitly fictional premises. Existing real-name venues receive leisure play only. Faction relationships in the existing fictional campaign do not establish claims about real operators.

### 5.2 District plan

| Street map | Existing venue anchors | Proposed local character / activities | New spatial work |
|---|---|---|---|
| Highbury & Albion Rd | HB4 Highbury Barn Tavern; HB6 Rose and Crown | Darts 01, quiz 09, dominoes 12; weekday locals ladder | Props and table overlays; no new building |
| Stoke Newington & Shacklewell | SN3 Auld Shillelagh; SN4 Red Lion; SN5 Shacklewell Arms | Darts, pool 02, live-music social 41; fictional pop-up karaoke 38 | Board/table/stage hotspots |
| Clapton | CL2 Princess of Wales; CL3 Crooked Billet; fictional CL7 Lea Bridge Social Rooms | Riverside social/fishing booking; CL7 pool, boxing 52 and syndicate meetings 45 | CL7 props fit existing Public Bar, Members Room and Boxing Room |
| Hackney Marshes | HM1 North Pavilion; HM6 Leyton Jubilee Park pavilion; fictional HM7 Orient Night Shed | Basketball 47, sports day 50, keepie-uppy 55; HM7 fictional stock contracts | Court/route overlays NEED MAP if no usable play area; depot is not a shop by default |
| Leyton & Ruckholt | LY2 Supporters Club; LY5 Score Leisure Centre; fictional LY7 Third Half Bookroom | Football table 06, bowling booking 08; LY7 casino and virtual book | Bowling lanes NEED MAP; LY7 table props in Betting Room |
| Canonbury & Newington Green | CG3 Canonbury Tavern; CG5 Alwyne Castle; CG6 Highbury Leisure Centre | Quiz, shove ha’penny 07, social league; leisure-centre tennis booking | Tennis court NEED MAP unless a reviewed exterior is usable |
| Dalston | DA2 Cafe OTO; DA3 Dalston Superstore; fictional DA7 Backspin Studio and DA8 Blue Hour Basement | Leisure music events at real-name anchors; DA7 rehearsals/DJ; DA8 complete fictional nightlife hub | Existing DA8 rooms: Entrance Bar, Club Floor, DJ Booth, Green Room, Cash Room, Loading Passage |
| Hackney Central & Homerton | HC4 Oslo Hackney; HC5 MOTH Club; fictional HC7 Chainring Storehouse and HC8 Clifden Crew Garage | Leisure tournaments; arcade repair/cabinet acquisition missions; sound-system contest 54 | Arcade annex NEED MAP; garage cabinet overlay |
| Homerton East & Wick Woodland | WW3 Adam and Eve; WW4 Spread Eagle; WW5 Kenton; WW6 Hub67 | Pool, darts, dominoes, community arcade day | Prop overlays; community events remain distinct from syndicates |
| Olympic Park North | ON1 VeloPark; ON2 Hockey and Tennis Centre; fictional ON7 North Echo Rehearsal Rooms | Cycling/tennis; ON7 rhythm practice, rehearsal and promoter work | Route/court review; rehearsal props in existing Hall/Studio |
| De Beauvoir | DB4 De Beauvoir Arms; DB5 Scolt Head; DB6 Talbot; fictional DB7 Split Second Archive | Pub games and quiz; trophy-clue investigation at DB7 | Table/board props; archive clues are journal content |
| Haggerston & London Fields | LF1 Lido; LF2 Prince Arthur; LF4 Spurstowe Arms; fictional LF8 Englefield Listening Flat | Swim leg, pub ladder, radio/social introductions | Swim overlay review; LF8 listening/social hotspot |
| South Hackney & Well Street | WS3 Gun; WS4 Lauriston; WS6 Empress; fictional WS7 Wickside Print Shop and WS8 Loan Office | Pub games; poster promotion 42; event accounts | New poster/event assets; no automatic loan or laundering service |
| Victoria Park & Hackney Wick | VW2 CRATE; VW3 Howling Hops; VW4 Grow; VW5 Number 90; fictional VW7 Wallis Tape Rooms | Leisure music/social events; canal fishing; VW7 fictional club-night production | Fishing points; club/recording props |
| Stratford & Stadium | ST2 London Stadium; ST3 Aquatics Centre; fictional ST8 Bridge Nine Broadcast Garage | Sports final, swim event, fictional broadcast games final | Sporting overlays; ST8 studio/garage markers |
| Hoxton West & Canal | HX1 Wenlock Arms; HX5 Narrowboat; fictional HX7 Tern Wharf Dispatch and HX8 Shepherdess Coin Rooms | Canal leisure, pub games; HX8 private gambling tournaments | HX8 Public Room/Counting Room/Private Table props |
| Haggerston Park & Hackney Rd | HR3 Signature Brew; HR4 Community Centre; HR6 Sebright Arms; fictional HR7 Queensbridge Sound Store | Music leisure, community bingo 19, cabinet/DJ support missions | Stage/table overlays; HR7 equipment interaction |
| Bethnal Green | BG3 York Hall; BG5 Library; fictional BG7 Lantern Case Flat and BG8 Recovery Rooms | Sporting boxing; quiet puzzle/quiz programme; investigation and recovery stories | Boxing ring overlay review; new gambling activity not assumed at library |
| Old Ford & Bow | OF3 Lord Morpeth; OF5 Trampery; fictional OF7 Roman Exchange and OF8 Printworks | Pub darts; pop-up arcade; fictional prize/cabinet resale; promotion | Pop-up arcade furniture; larger arcade hall NEED MAP |
| Bow Flyover & Mill Meads | BF2 View Tube; BF3 House Mill; fictional BF7 Delivery Depot and BF8 Breakfast Club | Community sports route finish, puzzle fair, benefit night | Festival/mini-golf course NEED MAP; existing rooms usable for social events |

### 5.3 Named fictional hub: The Insert Inn

**Proposed new premise, NEED MAP:** a retro arcade and late café, introduced as a fictional leased unit linked to HC8, not a replacement for a real venue. Rooms: public cabinet floor; tournament booths; café; repair bench; staff room; office; accessible toilet; loading entrance. First map target 3,200 × 2,400 with 100-pixel grid to match many existing venue interiors. Exact walls, doors, circulation and token clearances require visual review.

Initial machines: Rent-Pong, Break & Enter, Pigeon Squadron, Ring Road Rage, Block & Roll, Claw & Order. Later purchases add the remaining cabinets. Shared cabinet catalogue does not mean shared inventories or tills. Each machine has its own instance ID, placement, maintenance state and public score list.

## 6. Universal right-click interaction specification

### 6.1 Normal player flow

1. Player moves an owned, linked character token into the room and within the activity’s interaction range.
2. Player **right-clicks the visible activity prop/NPC token**, then **left-clicks the named action**. Existing Street Actions / Alt+I remains a fallback for devices that intercept right-click. Provide a discoverable long-press/target-and-actions route for touch use.
3. The safe menu shows context-appropriate options: **Play / Challenge**, **Join**, **Watch**, **Rules & Prices**, **High Scores**, **Leave Queue**. A bar instead shows **Order / Work a Shift / What’s On**. A fictional contact can show **Talk Business** if unlocked.
4. A compact lobby names the character, activity, opponent, price, stake, mode, estimated duration and world-time handling. No money moves until the player confirms the commitment.
5. The GM-side action checks actor ownership, current scene/token, visibility, distance, access, schedule, condition eligibility, seat availability and balances again.
6. On acceptance: reserve the seat and funds, persist a receipt and open the game. On rejection: state the exact reason, with no debit.
7. End: show result, stake return/profit separately, Dough before/after, time spent and any relationship/condition change. Offer **Rematch**, **Watch**, **Back to Venue**.

**Baseline reach:** use the existing venue counter’s configured reach when interacting with that counter; game props default to two grid squares centre-to-centre, same room or unobstructed legal approach. A wall, closed access zone or another floor prevents use. Do not equate visual closeness through a wall with access. Table participants remain in the assigned play zone; watching does not require ownership of a cabinet token.

### 6.2 Prop implementation

Use non-owned `npc` marker Actors because the current safe menu accepts NPC/vehicle tokens. Store activity identity under the module’s namespace, not by pretending the marker is a vehicle or ordinary person. Add a dedicated classification in the proposed provider registry. Hide **Pickpocket**, **Talk** and attacks where inappropriate; “Nick it” may appear only for an explicitly authored removable prize/object and must use the existing theft rules.

Artwork may be a Tile underneath; the Token is the clickable hotspot. A Tile alone is not sufficient for the normal token right-click flow. Avoid invisible click targets: show a modest cabinet/board icon and focus outline, with a GM toggle for hotspot labels. Players cannot drag, edit or duplicate these tokens. GM Shift-right-click retains Foundry management controls.

### 6.3 Action matrix

| Target | Normal menu | Conditional additions | Never expose to players |
|---|---|---|---|
| Dartboard / table / cabinet | Play, Join/Challenge, Watch, Rules, Scores | Queue, Tournament entry, Inspect fault | Set winner, edit RNG, change balances |
| Fruit machine | Play, Paytable, Recent receipts | Collect committed award, Report fault | Set reels, refill bank, alter odds |
| Bar staff | Order, What’s On, Talk | Work shift, Enter pub contest | Cash drawer, stock editor, staff state |
| DJ booth | View set, Request slot | Play booked set, Rehearse | Event profit, hidden NPC intentions |
| Promoter | Talk, What’s On | Pitch night, Sign booking, Review agreed terms | Other parties’ private contracts |
| Fictional syndicate contact | Talk | View offer, Accept contract, Review own ledger | GM truth, informant roles, rival stock |
| Event poster | Details, Set Satnav destination | Reserve ticket, Enter competition | Publish event, alter schedule |
| Office ledger | Inspect authorised records | Run owned business, Close books | Access to another owner’s private balances |

Simultaneous conflicting actions resolve through locks. Opening a window does not reserve a seat; confirmed admission does. A busy object offers Queue/Watch, not a silent failure.

## 7. Common rules, engines, time and economy

### 7.1 Smoke resolution

The existing formula is **Effort Die + Stat Die + the stat’s modifier**, with exploding dice. On a Roll and Off Your Game affect explosions through the core formula. Do not replace it with a d20 skill check. Use the existing roll preparation so conditions and valid perks apply exactly once.

For the new activities, default TNs are **10 routine**, **13 contested**, **16 demanding**, **19 specialist**. These are proposed balancing values, not claims about an existing universal difficulty table. Where a game specifies a more detailed target, that specification wins. NPC rolls use the same engine.

Map the existing outcome bands to a convenience grade **Q**:

| Margin | Existing name | Q |
|---|---|---:|
| ≤ −4 | Proper Mess | −2 |
| −3…−1 | Bad Luck | −1 |
| 0 | Just About | 0 |
| +1…+3 | Sorted | 1 |
| +4…+7 | Smashed It | 2 |
| ≥ +8 | Legendary | 3 |

Q is an activity scoring helper, not another character stat. A non-physical puzzle may use SAV or GRF; rapport uses FRT; darts use AIM; endurance uses GRT; nerve uses BTL; movement uses MOV; driving uses WHL and the relevant existing vehicle rules. No character stat changes a roulette number or a random card draw.

### 7.2 Common contest and quick-resolution rules

- **Opposed contest:** each declares a stance before rolls; compare totals after listed stance modifiers. Equal totals replay that beat unless the activity specifies a tiebreak. No automatic defender advantage.
- **Quick Settle for a skill contest:** best of three opposed checks with the activity’s named stat; choices still set stance or risk. Retain entry cost/time and earned trophy eligibility. Do not post a fabricated direct-play score.
- **Quick Settle for chance games:** run the actual rules without animation, including all player decisions needed by the game. Never replace a chance game with a favourable character check.
- **AI opponents:** profiles Local (d4 relevant stat), Regular (d6), Shark (d8), Champion (d10), standard effort d6 unless a normal rule changes it. AI strategy and difficulty are visible before staking; hidden hands remain private.
- **Independent NPC wallets:** all bets and purchase offers are capped by actual configured resources. NPC cash cannot refresh on window reopen.
- **PvP:** both parties accept the exact stake and rules. Spectators cannot commit another player’s funds. No more than one seat per linked Actor in the same game.

### 7.3 Time

Store `startWorldSeconds`, `elapsedWorldSeconds`, `targetDuration`, pause state and last-accounted point. The Banana Watch is already shared and may advance while players act. At resolution, apply only a positive duration shortfall: `max(0, targetDuration - elapsedWorldSeconds)`, subject to the table’s selected time policy.

Default **Shared Scene** policy: real-time elapsed Watch time counts normally; longer activity durations become a proposed scene time advance queued for the GM. The GM settles overlapping activities on a shared timeline; do not advance ten minutes separately for four players playing concurrently. **Self-play** can auto-advance when no other activity/conflict is active. **Manual** policy records duration without advancing. All policies show the behaviour before commitment.

Pause freezes game timers. A separate direct-play monotonic simulation clock controls arcade movement; it does not age conditions. Large GM Watch jumps process due events once and ask how active interactive games should finish. They do not silently force a player loss. Going backward never restores spent stock or repeats rewards.

### 7.4 Dough, pots and rewards

The Actor’s existing `system.cash` is the single source of truth. Keep `system.stash` separate. Initial release stakes are whole pounds; no hidden float rounding. Display “Dough £40”, not a second token balance. Cash games can offer a clearly labelled no-stakes practice mode.

- Arcade admission: default £1 per run; practice free, unranked.
- Pub/table hire: £1–3 per session. Ordinary friendly wagers default £1–10 and require acceptance.
- Gambling: £1–5 public play; private tables £5–20 after access. Higher stakes are a GM profile change, not an automatic progression entitlement.
- Escrow records who funded each pound. Pot payouts redistribute those funds; house-backed games reserve their maximum liability first.
- Do not allow a machine to accept a £1 spin with a £50 possible award if its uncommitted bank cannot cover £50.
- Distinguish returned stake, winnings, hire fee, rake and prize sponsorship in the receipt. Publish rake before commitment.
- A casual win gives local standing, not unlimited faction Renown or XP. Default: one qualifying local-standing award per activity/opponent/Watch day; one tournament milestone reward per event.
- Arcade trophies pay cosmetics/tickets, not repeatable cash for high-score farming. Tickets are non-transferable prize claims with recorded provenance; resale value defaults to zero.

### 7.5 Shared interruption rules

Before funds are committed: cancel freely. After commitment but before any hidden information/outcome is generated: cancel and refund according to the visible rules. After play starts: pause/rejoin or execute the named forfeit rule; never refund a losing hand simply by closing its window.

Disconnect grace defaults to 120 real seconds with no forced action while Foundry is paused. After grace, card games use a documented check/fold policy, skill contests offer pause or forfeit, and solo arcades save or end the run. Technical failure before a recoverable outcome may create a GM-reviewed reversal receipt. A reversal compensates exactly what was committed and marks the original operation void; it does not delete history.

All activity descriptions below inherit these interaction, settlement, accessibility and recovery requirements. Each needs a rules panel, a legal-action list, a terminal result screen and a reference fixture of at least one complete match.

## 8. Activity specifications — full proposed catalogue

### A. Pub, table and local contests

#### 01 — Oche Dokey! (darts)

**Activation:** right-click dartboard → **Oche Dokey! / Challenge**. Initial placements: HB4, SN3 and fictional CL7 Public Bar. 1–4 participants; solo practice or NPC; £1 board hire, optional accepted stake. Five to fifteen table minutes; 15 Watch minutes per short match.

**Rules:** 301 default, 501 optional; three darts per visit; single-out beginner or double-out standard fixed in the lobby. Score outer bull 25, inner bull 50, doubles/triples as drawn. Below zero, one remaining in double-out, or reaching zero without a legal finishing double busts the visit and restores its starting score. Bull 50 counts as a double finish. Display checkout suggestions as an optional assist.

**Character Play:** choose target wedge/ring and steady/rush per dart. TN single 10, double/bull25 13, treble/bull50 16. AIM success hits chosen ring; Bad Luck hits that wedge’s single; Proper Mess hits an adjacent wedge’s single chosen by an authoritative d2, clockwise/counterclockwise. Steady costs an extra Watch minute per visit and gives +1; rush no bonus. Direct play uses aim/release with configurable sway, its own leaderboard. First legal zero wins; tied tournament legs use a bull-off.

**Persistence/QA:** save score at visit start and each dart; test bust restoration, 170 checkout, bull finishes and reconnect after dart two. A championship awards a chalkboard portrait and one local milestone, not a repeatable faction reward.

#### 02 — Cue the Trouble (English pool)

**Activation:** pool-table token → **Rack Up**. Fictional CL7 or Insert Inn; proposed leisure overlays in SN4/WW5. Two players or doubles; £2 table, 15 Watch minutes; optional funded stake.

**Rules:** ship one documented house ruleset: seven reds/yellows and black, groups assigned on first legal post-break pot; ball-in-hand after a foul; no ambiguous mixture of US and English rules. A legal shot first contacts your group (or black when cleared), then pots a ball or reaches a cushion. Early black or black plus cue-ball scratch loses the frame. Break black respots and play continues; document this house rule.

**Character Play:** choose pot (AIM TN13), difficult pot (TN16), safety (SAV opposed13-equivalent defence), or position (AIM TN10). Successful pot keeps turn and removes a selected legal ball; Q≥2 also improves position, reducing next shot TN by 1 once. Failed pot ends turn; Proper Mess is a foul. Safety raises the opponent’s next shot TN by 2 if successful. Direct mode uses deterministic 2D collision physics with legal-first-contact tracking.

**QA:** record table positions, assignments, legal ball, scratch and visits. Test early black, break exceptions, both teams’ permissions, and a complete replayable frame.

#### 03 — Snookered, Mate (short snooker)

**Activation:** snooker table → **Play Six-Red Snooker**; fictional private-table expansion at HX8, NEED FURNITURE OVERLAY. Two players; £3 hire; 30 Watch minutes. Full fifteen-red is an optional longer preset, not required for the first release.

**Rules:** six reds worth 1; yellow/green/brown/blue/pink/black worth 2–7. Alternate red and nominated colour while reds remain; respot colours. After the final red and its nominated colour, clear colours in order. Fouls award at least 4, or the value of the ball on/contacted if higher. Foul-and-miss and free-ball rules are disabled in the advertised short house preset. A tied finish respots black for sudden death.

**Choices:** AIM TN13 red, TN14–19 colour by value, SAV safety opposed, BTL recover from a snooker at TN16. Q≥2 offers improved next-shot position; a Proper Mess commits a foul. Concede is available with exact score display. A later direct-play board can share pool physics; the initial complete implementation is Character Play with ball-state tracking.

**QA:** enforce legal colour nominations, respots, transition to ordered colours and tied black. Do not treat snooker as pool with different art.

#### 04 — Wrist Assessment / Big Ben Energy (arm wrestling and strength tester)

**Activation:** arm-wrestling table/NPC → **Wrist Assessment**; strength-tester cabinet → **Big Ben Energy**. CL7 Members Room or Insert Inn; arm contest £0–5 agreed pot, tester £1. Five Watch minutes.

**Arm rules:** best of three rounds. Each round begins at leverage 0; pin at +3/−3. Simultaneous stances: Press (MUS), Brace (GRT), Feint (SAV). Press beats Brace, Brace beats Feint, Feint beats Press for +2 roll total; otherwise no stance bonus. Opposed roll winner moves leverage one, or two on margin≥4; tied totals do not move. After five beats, farther leverage wins; zero starts one sudden-death beat. A contender can concede before any beat.

**Tester rules:** choose timing or technique; one MUS check TN13 with Q mapped to displayed strength score 0/200/400/600/800/1000. Direct timing modifies the displayed score within a 100-point band, never alters MUS permanently. Separate board from arm wins. No cash prizes from repeat attempts.

**QA:** simultaneous reveals, alternating left/right seating, round resets and no injury from ordinary losing. An optional GM-authored injury event is separate from the game’s automatic outcome.

#### 05 — Ice to See You (air hockey)

**Activation:** table → **Take a Mallet**. Insert Inn; £1, two players or NPC; first to seven, two-minute direct match cap; 10 Watch minutes. At cap, higher score wins; tie enters sudden death.

**Direct rules:** one mallet per half, fixed-step puck physics, legal goal mouth and rebounds. Pointer/keys/touch options; mallets cannot cross centre. **Character Play:** secretly choose left/right/centre attack and matching guard lane each rally. AIM attack versus MOV defence; matching guard +2. Winner of attack margin≥1 scores; failed attack gives possession to defender. Three scoreless exchanges trigger a neutral faceoff. First seven still wins; a short first-three preset is clearly advertised.

**Rewards:** arcade league record/trophy; accepted side pot settles once. A player cannot claim a goal from a client-supplied coordinate alone. Save scores and possession between rallies; pause physics on disconnect. Test tunnelling at high puck speed, centre restrictions and a goal simultaneous with time expiry.

#### 06 — Goal Diggers (table football)

**Activation:** foosball table → **Take a Side**. LY2 proposed leisure prop or Insert Inn; 2/4 players; £1; first five, 10 Watch minutes.

**Rules:** no spinning; defensive, midfield and striker rows. In Character Play a side chooses pass, shoot or intercept. Pass MOV TN10 grants +1 to the next shot; shoot AIM opposed MOV guard; intercept SAV opposed passer MOV changes possession on success. After two passes, the defence gains +1 anticipation; shoot rather than pass indefinitely. Shots with margin≥1 score; equal totals rebound to midfield. Teams alternate who chooses attack/defence; one disconnected teammate does not remove the other’s permissions.

**Direct mode:** rotate/translate selected rods with bounded speed; declared no-spin rule enforced mechanically. Distinct goalie control, ball recovery and kickoff after each goal. Persistent league tracks teams as sorted actor pairs. Test illegal rotation speed, own goals and sudden death after a capped match.

#### 07 — Shove Actually (shove ha’penny)

**Activation:** marked board → **Shove a Penny**. HB6/CG5 proposed pub props; 1–4 players; £1 board, 10 Watch minutes. No currency coin is physically consumed—the pennies are board pieces.

**Rules:** nine beds, five shoves per turn. A coin scores only wholly inside a bed without touching a line. First to claim three marks in each bed wins; default short preset uses five beds. Marks beyond three are wasted, keeping the rules simple. Equal finishing visits receive one balancing turn, then highest marks in a nominated centre bed wins sudden death.

**Character Play:** select bed and force: safe (AIM TN10 to broad nominated bed, one mark), precise (TN13, choose exact bed), bump (TN16, move one earlier coin into a nominated bed). Proper Mess knocks one unbanked current-turn coin out; past marks remain. Direct mode implements coin friction and collisions. Save positions until each turn is banked. Test line contact, final balancing turn and no money creation from prop coins.

#### 08 — Spare Me the Details (bowling)

**Activation:** lane booking terminal/NPC → **Book a Lane**. LY5 booking anchor; actual bowling lane interior **NEED MAP**, never claim existing lanes are present. 1–6 players; £3 each; 30 Watch minutes.

**Rules:** ten frames, two balls except strikes; tenth frame grants the standard spare/strike bonus balls. Track pending bonuses correctly. Direct mode: aim, power and spin with a fixed pin simulation. Character Play: choose straight AIM TN13 or hook AIM TN16. First-ball pins by Q: 0/3/6/8/9/10; hook gains one pin on Q≥1, capped ten. Second ball uses remaining-pin count as TN `10 + floor(remaining/2)` and Q maps to 0/1/half rounded up/all/all/all remaining. This is an explicit RPG approximation, not simulated pin physics.

**Rewards/QA:** winner receives funded pot or trophy. Test perfect 300, all spares, gutter zero, tenth-frame completion and score resume. Display unresolved bonus frames rather than inventing totals early.

#### 09 — Quizness as Usual (pub quiz)

**Activation:** quiz host/poster → **Enter Team**. HB4/DB5/HR4 proposed leisure events; 1–6 per team; £2 per entrant, sponsored pot; 45 Watch minutes, normally 10 real minutes in compressed play.

**Rules:** three rounds of five questions: London-in-the-fiction, music/pop culture with licensed/original text, and campaign observations. Teams submit one answer per question; host locks all before reveal. One point per answer, optional announced two-point picture question. Tie: estimate question, closest absolute error wins; exact tie splits cash.

**Character Play:** SAV can earn one clue per round at TN13; FRT can contest an ambiguous answer once, recorded for GM ruling. It cannot silently rewrite a wrong answer. Quick mode uses a distinct campaign-knowledge challenge and awards no trivia-score record. Question packs have difficulty, accepted variants, spoiler classification and seen IDs. Rotate without reusing the same pack for repeat rewards. Answer keys stay in GM-private records; players’ browsers must not receive the whole key in a public asset.

**QA:** late submissions, Unicode answers, team ownership, ties, spoiler filters and prize sponsorship.

#### 10 — Porky Pies (liar’s dice)

**Activation:** dice table → **Tell a Porky**. Fictional CL7/HX8, 2–6 players, five dice each, £1–10 funded pot; 15 Watch minutes.

**Rules:** each privately rolls current dice. Bid quantity and face over the whole table; next bid increases quantity or same quantity/higher face. **Default: no wild ones.** Call “Porky” to reveal. If actual matching count meets/exceeds bid, caller loses one die; otherwise bidder loses one. Last player with dice wins. An exact-call variant must be separately configured and shown, not mixed into the default.

**Character Play:** no roll changes faces. Once per round, SAV TN13 gives a bounded read (“cautious/confident/uncertain”) based on NPC strategy; it never exposes a PC’s hidden dice. FRT bluff influences NPC choices, not human clients’ actual information. Cheating is a separately declared GRF action with private evidence and consequences.

**QA:** private views, dead player seats, final two-player rounds and no reroll on reload. Fold/leave after betting follows forfeit rules, preserving all other players’ pot shares.

#### 11 — Farkle & Sons (press-your-luck dice)

**Activation:** dice cup → **Roll Your Luck**. Insert Inn or fictional CL7; 2–6; £1–5 pot; 15 Watch minutes. Short target 2,000; long target 10,000.

**Rules:** six dice. A single 1 scores100, single5 scores50; three1s1000, other triples face×100; each additional matching die doubles that triple value; straight1500; three pairs1500. Choose non-overlapping combinations, set them aside and bank or reroll remaining dice. No scoring die means the turn’s unbanked score is lost. Scoring all six unlocks hot dice. A turn may bank only at ≥300; once someone reaches target everyone else gets one final turn. Tied final totals split pot or play an announced no-stake tiebreak.

**Decisions:** selection validation must distinguish a triple from its component singles. BTL governs a roleplay read of an NPC, not die probabilities. Direct and Character modes use identical chance rules. Save each die set and kept selection. Test hot dice, overlapping triples, minimum banking and last-round ordering. This is an original implementation informed by the researched Farkle module, not a dependency on it.

#### 12 — Spots of Bother (dominoes)

**Activation:** domino table → **Draw Bones**. HB6/WW6/BF8 community leisure, 2–4; free or £1 accepted stake; 20 Watch minutes.

**Rules:** double-six set, seven tiles each for two players; five each for three/four, rest boneyard. Highest double starts; otherwise highest pip tile. Match either open end; draw until legal play or boneyard empty, then pass. First empty hand wins; blocked round goes to lowest pips, equal lowest splits round. Winner earns opponents’ remaining pips; first100 wins short match. Use no spinner branches in the default rules.

**Interface:** private rack, public ends and counts, legal tiles highlighted, rotate option. SAV help can explain legal moves without revealing other racks. NPC difficulty changes planning, not draw order. Save the shuffled tile order and every draw; no client receives unrevealed tiles. Test blocked boards, all passing, tile uniqueness and turn order after winner. Community sessions can award relationship credit once without making BF8 an illicit gambling den.

### B. Fruit machines, bookrooms and gambling

#### 13 — Rent’s Due! (fruit machine)

**Activation:** machine → **Have a Flutter**; Paytable always visible before payment. Fictional LY7/HX8 and optional leisure machine props elsewhere. One player per machine, £1 spin, one Watch minute. Three reels show lemons, cherries, bells, bars and landlords; original art and sounds.

**Baseline exact math:** three independent uniform reels with ten stops each: six Lemons, three Cherries, one Bell. Only all-three matches pay **total return**: Lemon £2, Cherry £15, Bell £50; otherwise £0. Exact return expectation is `(216×2 + 27×15 + 1×50)/1000 = £0.887`, i.e. **88.7% RTP** before any bonus system. Winning probability 24.4%; £1 max net loss, £49 max net profit. Display the actual shipped table. Bar/landlord art are reserved for other separately validated profiles, not extra unmodelled symbols.

**Interaction:** Spin → persisted outcome → reel animation → automatic credited result → receipt. Collect closes the result; it never pays again. Classic Hold/Nudge is a planned second profile: one limited hold/nudge decision per paid spin, full Markov/enumeration analysis required before enabling. Do not graft it onto the 88.7% table and keep advertising that RTP.

**QA:** enumerate all1,000 combinations; test bank liability, replayed collect, disconnect mid-animation and outcome persistence. No fake near-miss animation changes the generated symbols.

#### 14 — Twenty-One Problems (blackjack)

**Activation:** blackjack table → **Take a Seat**. Fictional HX8/LY7; 1–5 versus house; £2/£4/£10 even-denomination stakes so 3:2 stays whole pounds; five Watch minutes per hand.

**Rules:** six decks, dealer stands soft17, blackjack3:2, ordinary win1:1, push returns stake. Dealer peeks for blackjack with ace/ten up. Hit, stand, double on first two cards, split once; split aces get one card; split blackjack pays ordinary1:1. No insurance/surrender in initial rules. Debit extra split/double amounts before dealing. Bust loses immediately. The dealing order is persisted, not regenerated on a reload.

**Interface:** private seat actions, public dealer upcard and other visible hands, bet locks and clear legal buttons. FRT cannot influence card draw; cheating can create story consequences but is not a hidden “better luck” toggle. House reserves liability for splits/doubles. Save committed wagers, cards and turn; disconnected seat checks/stands only when legal under the visible timeout policy. Test natural versus21-in-three, soft totals, split aces, dealer peek and simultaneous settlement.

#### 15 — Wheel Be Seeing You (roulette)

**Activation:** roulette wheel → **Place Bets**. Fictional HX8; 1–8, £1–5 total per player per spin; two Watch minutes.

**Rules:** single-zero37-pocket wheel. Straight35:1, split17:1, street11:1, corner8:1, six-line5:1, dozen/column2:1, even-money1:1; these are profit ratios, stake returned on wins. Zero loses all outside bets. Support adjacency validation from a fixed board topology, not pixel guesses. All bets lock before a single authoritative0–36 draw. Shared wheel: everyone sees the same number.

**Choices:** board placement, undo before lock, repeat last bet with fresh consent. Show total committed and worst-case award. No stat roll alters the wheel. A posted spin result cannot be cancelled after reveal. Spectators see wagers only if table rules allow; public wins do not expose unrelated account balances. Test zero, overlapping bets, maximum liability across all players and a reconnect exactly as betting closes. Base house edge is1/37 with the stated standard paytable; verify implementation by enumeration.

#### 16 — Three’s a Crowd (three-card casino poker)

**Activation:** private table → **Play Three Cards**. Fictional LY7/HX8; 1–5 versus dealer, ante £1–5; five Watch minutes.

**Rules:** standard52-card deck, three cards each. Rank straight flush, three of a kind, straight, flush, pair, high card; A23 low straight, QKA high, no wrap. Player folds losing ante or plays matching ante. Dealer qualifies queen-high or better. Unqualified dealer: ante wins1:1, play pushes; qualified dealer: compare hands, both wagers win1:1/lose/push together. Initial preset excludes Pair Plus and ante bonuses to keep its economics explicit; label it a Smoke house ruleset, not standard casino equivalence.

**State:** ante, deal, private fold/play decisions, dealer reveal, comparison, settlement. Fund both possible wagers before starting or show the play requirement clearly. No reload to see a new hand. Save each player decision; nonresponders fold after grace if the table continues. Test flush-versus-straight ordering, qualification, ace straights, ties and multiplayer independent payouts. Calculate house return for the exact simplified paytable before shipping; do not borrow a published edge from a different ruleset.

#### 17 — Hold ’Em, Guv (Texas Hold ’Em)

**Activation:** poker table → **Buy In**. Fictional HX8 Private Table; 2–6; £10–40 buy-in, blinds1/2, no rake default; 30 Watch minutes per short session.

**Rules:** two hole cards, flop/turn/river, best five of seven. Check, call, bet, raise, fold, all-in; enforce minimum raises, reopening rules, side pots, eligibility and uncalled bet returns. Button/blinds rotate; heads-up button posts small blind and acts first preflop. Odd pound in split pot goes to first eligible player left of button. Show this before play. Cash-out only between hands.

**Privacy:** hole cards go only to owners/GM-private state; a spectator cannot inspect them via public flags. PC bluffs remain human choices. NPCs use deterministic strategy plus seeded stochastic choices with no access to other hidden hands. Reconnect restores hand and stack. Leaving mid-hand folds when action is due; no automatic cash refund for a folded hand. Test three-way all-ins, folded winners excluded, short raises and a complete conservation ledger. Poker is its own milestone because side-pot correctness is substantial work.

#### 18 — Rein It In (virtual race book)

**Activation:** fictional bookmaker terminal → **View the Next Race**. LY7 Betting Room; £1–5, solo/shared six-runner race; 10 Watch minutes between scheduled events.

**Rules:** entirely fictional generated races. Each runner has public win probability weight, form flavour and decimal total-return price. Initial equal field uses six runners at1/6 each and **5× total return**, giving5/6 RTP on a win bet. More varied fields use total return `floor((0.85/p)×100)/100`, with whole-pound payout flooring disclosed; enumerate actual rounded RTP. No place/exacta bets initially.

**Loop:** inspect card → choose runner/stake → lock → authoritative winner from weights → animate all clients → settle. SAV may reveal existing public-form explanation; it cannot change true chance. No real sports-feed dependence or real betting links. Preserve the current legacy odd/even `bookBet` service beside this feature; do not reinterpret its old receipts as race tickets. Save race ID/winner before presentation. Test all players sharing one result, zero remaining house liability, and late bets refused even if a player’s UI clock lags.

#### 19 — Eyes Down, Dough Up (bingo)

**Activation:** bingo caller → **Buy a Book**. HR4/BF8 community events; 1–20 seats; £1–3 fixed book; 30 Watch minutes.

**Rules:** British90-ball, three-row nine-column tickets, five numbers per row, fifteen per ticket, valid number ranges by column. Generate valid unique tickets. Prizes: one line, two lines, full house; allocate sponsor/pot shares before sales. One draw stream without replacement. Auto-daub accessibility option; manual daub is cosmetic, not a speed advantage. Valid claims checked against committed calls.

**Settlement:** claim window closes at the next call or configured shared deadline; all qualifying claims within that window split the announced award. After full house close the event and settle once. Tickets cannot be bought after first call. A disconnect leaves tickets eligible; a missing client does not erase their winning claim if auto-claim is enabled. Display house rules. Test simultaneous full houses, invalid number tickets, repeated calls, and pot conservation. Real-name community anchors receive ordinary leisure bingo without automatic criminal finance implications.

#### 20 — Spin Doctor (prize wheel)

**Activation:** event wheel → **Read Prizes / Spin**. Insert Inn or a fictional festival; one earned ticket per actor/event, no mandatory purchase; two Watch minutes.

**Rules:** twelve equally likely wedges: five small cosmetic tickets, three soft-drink vouchers, two practice tokens, one poster cosmetic, one featured prize. Vouchers bind to named venue/event and cannot be copied into cash. Featured prize has quantity1: once won, switch the entire wheel to its published exhausted profile before the next entry. Never keep showing an unavailable prize as winnable.

**Interaction:** eligible entry is reserved; chosen wedge persisted; animation broadcasts; claim delivered via issue-once receipt. Physical prizes become owned Items only after successful settlement; tickets cannot be redeemed twice across machines. Wheel art follows exact segment weights. Save eligibility, draw and delivery stage. Test last prize contested by two users, no-spin after award, and a feature prize delivery interrupted by reload. The wheel is an event reward, not an infinite daily cash dispenser.

### C. Insert Coin — original arcade games

Every cabinet below inherits £1 standard entry, free unranked practice, one active run per seat, a 120-second default direct run unless stated, and 5 Watch minutes. Campaign rewards are a first-clear cosmetic and limited event tickets; direct points never convert straight to Dough. Arcade skill and Character Play have separate boards. All original level geometry, names and visual assets are required.

#### 21 — Rent-Pong

**Activation:** twin-paddle cabinet → **Paddle Your Own Canoe**; Insert Inn and portable practice cabinet. One player versus NPC or two players; first7 or three-minute cap with sudden death.

**Direct rules:** paddles remain on their side; ball speed rises5% per paddle hit to a cap, rebound angle depends on contact offset, a miss awards one point, serve alternates. Pause before each serve. No random speed spike. Keyboard/touch/pointer controls; reduced-motion removes cabinet effects, not the ball. **Character Play:** choose straight/angle/lob; AIM versus MOV; cyclic stance advantage +2, winner scores. First7. Quick Settle is best-of-three AIM/MOV choice contests without a direct score.

**State/QA:** fixed-step simulation, scores, serve and inputs; test edge rebound, near-horizontal anti-stall, duplicate goal and late input. Two-player synchronization uses the real-time plan in section11. Do not ship a local-only canvas and label it multiplayer.

#### 22 — Break & Enter

**Activation:** brick cabinet → **Break the Borough**. Solo; three lives, three stages, 180-second cap.

**Rules:** move paddle, reflect ball into a12×6 brick field. Standard brick10, reinforced20 after two hits, bonus cell50. Lose life when ball leaves bottom; clear stage advances; final stage or time/lives ends run. Power-ups widen paddle for10 simulation seconds or slow ball20% for5 seconds, never persist to character stats. Cap multiplier at3 and reset it on loss.

**Character Play:** six turns; select weak wall (GRF TN13) or risky angle (AIM TN16). Q produces0/0/1/2/3/4 cleared rows; risky success adds one, failure loses one of three lives. First eighteen rows cleared wins; score separately. **QA:** multiple bricks on one collision, corner contacts, pause/resume timers, stage transitions and no score submission from arbitrary client totals. High-score rewards require recorded run validation.

#### 23 — Pigeon Squadron / Borough Blaster

**Activation:** shooter → **Defend the Chips**. Solo/co-op2; three lives each, five waves.

**Rules:** move horizontally and shoot descending invaders; avoid counterfire and protect chip-shop shutters. Basic target10, fast target20, bonus trolley50; friendly delivery cyclist hit costs25. Enemy movement uses authored patterns and seeded shots. Co-op shares wave progress but tracks accuracy separately; either player can rejoin at next wave after disconnect. Final boss has three marked weak points, each requiring two hits.

**Character Play:** per wave choose shoot (AIM13), cover (MOV13) or repair shutter (GRF13). Earn progress `max(0,Q+1)`, clear at6 team progress; failed cover/shoot risks one life, repair restores one shutter point to max3. At most three decisions per wave before surviving enemies damage shutters. Borough Blaster is a lane-layout variant with its own boards, not a new game engine. **QA:** friendly hits, co-op contributions, life limits and deterministic wave replay.

#### 24 — Orbital Nuisance

**Activation:** space cabinet → **Take Out the Rubbish**. Solo; three lives, 150-second cap.

**Rules:** rotate/thrust a small ship in wrapping space, shoot municipal space debris, avoid fragments. Large/medium/small debris score20/50/100. Big pieces split into two smaller pieces with conserved approximate momentum. Hyperskip is limited to two uses and chooses a prevalidated clear spawn from the seed; not an unlimited escape. Rotating-defence preset anchors the ship at centre and restricts enemies to rings, supplying a genuinely different cabinet variant.

**Character Play:** choose blast AIM13, drift MOV13 or navigate SAV13 each of five sectors. Two successes clear sector; failed blast/drift removes a life, navigate success gives +1 next roll but no damage. At most four choices per sector. **QA:** wraparound collisions, spawn safety, pause physics, projectile expiry and score bounded by spawned enemies.

#### 25 — Maze Expectations

**Activation:** maze cabinet → **Mind the Gap**. Solo; three lives, four original mazes.

**Rules:** collect100 crumbs per maze while avoiding ticket inspectors. Four power teas reverse pursuit for6 simulation seconds; caught inspector bonus100/200/400 within one tea. Inspectors have distinct visible movement tendencies; no copied maze layout. Clear all crumbs to advance; fruit-equivalent bonus is an original lost Oyster card. Direct controls buffer one upcoming turn for accessibility.

**Character Play:** view a compact node graph, choose routes, spend limited tea, resolve MOV13 at contested crossings and SAV13 to anticipate patrol. Each safe route yields ten crumbs; power tea bypasses one contest. Three failed crossings end run; collect forty crumbs for short-mode clear. Board is separate from direct. **QA:** unreachable crumbs, repeated bonuses, ghost/pursuer state resets and deterministic graph solvability. A save captures remaining crumbs, tea timers and pursuer positions, not just points.

#### 26 — Queue Jump

**Activation:** Snake-style cabinet → **Join the Queue**. Solo; 120-second run.

**Rules:** guide an ever-lengthening queue through a shopping precinct. Collect numbered service tickets for10 points, every fifth ticket50; wall/self contact ends run. Speed rises after every four tickets to a cap. No180-degree reversal into the immediately previous segment. Spawn food only in reachable empty cells. Classic bounded and wraparound presets have separate boards.

**Character Play:** turn-based grid with one step per decision and visible upcoming ticket; no reflex requirement. MOV check at five-ticket milestones determines whether one optional corner-cut token is earned, not whether a legal cell suddenly kills the queue. Quick mode is a six-decision routing puzzle. **QA:** full board win, input buffering, duplicate directional events, food never under body and a run continuing after window focus returns without an immediate involuntary death.

#### 27 — Block & Roll

**Activation:** puzzle cabinet → **Sort Your Blocks Out**. Solo, or versus2 with independent boards; 180-second sprint.

**Rules:** original paired-colour falling pieces in a6×12 well; match four orthogonally connected same-colour blocks to clear. Gravity causes cascades; score10 per block × cascade depth capped5. A two-piece preview, rotate, soft drop and one held pair. Overflow above row12 ends run. Avoid copying an exact commercial game’s art or branded presentation. Versus attacks send one garbage row per eight blocks cleared; top-out loses, simultaneous top-out ties.

**Character Play:** same board with untimed placement, identical sequence and its own leaderboard. SAV hint can preview one consequence, limited twice; it does not replace the puzzle. **QA:** flood-fill correctness, simultaneous clears, garbage insertion, piece sequence parity across clients and finite cascade resolution. Quick puzzle offers three authored board challenges with solution fixtures rather than inventing a direct sprint score.

#### 28 — Council Quest / Rent’s Due: The Climb

**Activation:** adventure cabinet → **Appeal the Decision**. Solo/co-op2, three lives, three short stages.

**Rules:** original side-view platform adventure through paperwork towers. Move/jump/use stamp; avoid gaps and roaming bailiffs; collect keys to unlock each exit. Three-hit shield per life, hearts restore one, checkpoint at each stage. Score100 per stage,10 per document and one-time100 completion bonus. A no-combat Climb profile focuses on moving platforms and ladders.

**Character Play:** node-based platform choices; MOV13 jump, GRF13 open service route, SAV13 find permit; failures cost shield, three successful route nodes reach exit. Co-op may assist one check with a documented +1, once per node. **QA:** platforms cannot trap a player permanently, checkpoint reload, independent co-op inputs, unreachable keys and no extra-life farming by repeatedly loading a checkpoint. Stage achievements must correspond to persisted stage completion.

#### 29 — Estate of Play

**Activation:** four-seat cabinet → **Defend the Block**. 1–4 cooperative players; five arena waves, ten-minute optional long run.

**Rules:** protect a community boiler from comic robotic debt collectors. Three actions: move, shove, special; distinct cooldowns, no friendly damage default. Each actor has three hearts; between waves choose repair boiler or revive a teammate, not both unless earned. Score per wave and protected boiler integrity. Difficulty scales at wave start to ready players; late join waits next wave. Do not scale already spawned enemies mid-wave.

**Character Play:** simultaneous roles Guard MUS, Repair GRF, Distract FRT, Scout SAV, TN13. Each success adds one progress plus one at Q≥2; need `players+2` progress per wave. Each failed Guard/Distract costs heart; insufficient team progress costs boiler integrity. End at zero boiler or wave5. **QA:** inactive seats, scaling1–4, revive limits and a win without a compulsory player twitch skill test.

#### 30 — Ring Road Rage

**Activation:** racer → **Mind the Bus Lane**. 1–4, car/van/bike profiles; three-lap race or90-second time trial.

**Rules:** original top-down circuit, steering/brake/accelerator, checkpoint order and off-track slowdown. Vehicle profiles vary acceleration, grip, turning radius and body tolerance. Traffic is authored arcade traffic, not live Smoke civilian tokens. Ghosts are validated input replays. Collision adds time/damage, not campaign Heat. Bike risk/reward differs from van, with separate boards. No real car handling claim.

**Character Play:** six sectors, choose safe line TN10, racing line13 or shortcut16 WHL. Sector seconds: base20 minus `2×Q`, plus safe-line3, shortcut−3 on success/+6 on failure; Proper Mess adds collision5. Apply the system’s vehicle roll preparation if using character/vehicle stats, with a cabinet profile adapter. Lowest time wins. **QA:** cutting checkpoints, finish crossing twice, pause manipulation and frame-rate independence. Campaign vehicle races remain an integration with existing travel/chase systems, not this arcade engine.

#### 31 — Last Orders at High Noon / Night Shift

**Activation:** light-gun cabinet → **Call Last Orders**. 1–2, three scenes,120 seconds.

**Rules:** original shooting gallery: targets pop for specified windows, innocents must not be hit. Target10, weak point25, innocent−50 and one life; three lives. Six-shot magazine, reload is an explicit button/edge zone; shooting an empty magazine produces feedback, no score. Night Shift swaps scene sets, targets and horror-comedy presentation, not proprietary reference assets.

**Character Play:** each scene reveals a short target tableau; player selects target/order and reload timing, AIM13 normal/16 weak point. Success scores; a Proper Mess on an obscured shot hits a clearly telegraphed bystander only when chosen risk permits. No unavoidable secret civilian penalty. **QA:** hitbox scaling across window sizes, one bullet cannot hit two targets unless authored, reload timing, co-op target contention and input timestamp bounds.

#### 32 — Pin & Tonic

**Activation:** pinball table → **Keep It Up**. Solo; three balls; five Watch minutes, no real-time cap.

**Rules:** two flippers, launch plunger, bumpers, lanes, drain and tilt. Original table objectives: hit three Borough lanes to light a jackpot ramp; collect jackpot1000; bumpers10, ramps100, lane50. Multiball is a later rules profile, disabled until physics/state tests exist. Nudge adds bounded table impulse; three nudges inside ten simulation seconds tilts, disabling flippers until drain. Ball save first5 seconds, once per ball.

**Character Play:** six shot opportunities per ball; choose bumper AIM10, ramp13, jackpot16 when lit; failure Q−2 drains, Q−1 loses opportunity, successes award shown points. MOV recovery once per ball at13 prevents one drain. **QA:** flipper collision stability, trapped-ball reset without bonus points, tilt timing and exactly three balls. Persist objective lamps and score on ball changes.

#### 33 — Claw & Order

**Activation:** crane → **Take Your Chances**. Insert Inn; solo, £1; two Watch minutes.

**Rules:** two-axis positioning, one drop and bounded sway. Inventory includes original plushies, badges and rare fictional mascot. Each prize has a visible broad difficulty band and exact internal grip profile; direct positioning determines overlap, seeded grip resolves pickup. Publish that grip has a chance element. Never present an unwinnable locked prize as a fair skill target.

**Character Play:** choose reachable prize, AIM13 to align; success grip chance60%, Q≥2 80%, failure20%, Proper Mess0. Rare prize TN16, chance one band lower. These percentages are proposal values; model reward cost before release. Prize quantity reserves when crane closes around it, releases on failed pickup, transfers once on success. **QA:** simultaneous attempts at last plush, empty bay, duplicated claim and retry after result generation. Prizes default to zero resale and first-award cosmetic identity.

#### 34 — Madame Overdraft

**Activation:** fortune cabinet → **See Your Financial Future**. Insert Inn; £1; two Watch minutes.

**Rules:** draw from weighted original fortune entries:70% joke,20% venue rumour,10% active campaign clue when an eligible clue exists. If none exists, replace clue weight with rumour before drawing. GM marks clues as public/secret and checks prerequisites; fortune never fabricates a canonical solution. Store drawn entry and actor/event seen history; no reroll on reopen.

**Choices:** select topic Love/Luck/Work/“Whatever It Is, I Didn’t Do It”; choice filters deck but never guarantees a profitable lead. SAV can interpret an ambiguous clue, revealing only GM-approved supplementary text. Rewards are narrative, not stat buffs. **QA:** exhausted pool, spoiler gating, unavailable mission links and no client receipt of the entire secret clue deck. Offline/cabinet fault before draw refunds; after draw, the same fortune remains available.

#### 35 — The Ex Factor

**Activation:** compatibility cabinet → **Test the Chemistry**. Two consenting PCs/NPCs; £1 shared fee; two Watch minutes.

**Rules:** both opt into a fictional comic relationship reading and choose one visible prompt privately. Match prompts against an original authored compatibility matrix, then add seeded flavour. Output playful categories such as “Joint Tenancy Risk” or “Would Share Chips”. Never infer real-player attraction, sexuality or personal traits. Declining has no campaign penalty.

**Campaign use:** at most one small rapport opportunity per pair/day; result offers an optional conversation prompt, not forced romance or control over either character. NPCs obey existing authored boundaries. No money/Rep award from retesting. Save actor pair and generated reading; either can hide it from public chat. **QA:** consent withdrawal before commit refunds; disconnect does not publish private answers; no accidental self-pair; repeated pair requests return the existing result for that event.

### D. Last orders — drinking, music and social play

#### 36 — Grit Expectations (drinking contest)

**Activation:** bar host → **Enter Grit Expectations**. Fictional DA8/CL7, 2–6; £2 entry, sponsor-funded prize; 20 Watch minutes. Entirely fictional character drinking; real players need not consume anything.

**Rules:** four rounds max. Choose Sip (GRT TN10,1 crowd point), Keep Up (TN13,2), Show Off (TN16,3), or bow out and retain points. A success earns points; failure earns none and adds one contest strain, Proper Mess two. At strain3, withdraw and apply only the existing relevant timed intoxication/condition through the core item/condition adapter. No new permanent condition schema. Highest points among completed/voluntarily withdrawn contestants wins; forced withdrawal cannot win on points. Tie: BTL social toast, no extra drink.

**Alternatives:** same mechanical contest with soft drinks/spice-free comic endurance if table content settings disable alcohol. Game effects still follow chosen fictional preset. Water/food is an existing purchasable action, not a magic condition reset. **QA:** condition application once, limits four rounds, rest restrictions, Watch expiry and no extra consumed inventory when a player double-clicks Ready.

#### 37 — Cup ’Til You Drop (cup toss)

**Activation:** cup table → **Set the Cups**. Fictional DA8 or an authored party;2/4 players, £1 table,10 Watch minutes.

**Rules:** six cups per side, two throws per team turn, AIM13 single/16 declared bank shot. Success removes chosen legal cup; Q≥2 on a bank shot allows a second adjacent cup. No forced character alcohol: cup removal is score, any associated fictional drinking is a separately selected preset. One rerack per team before its turn, rearranging remaining cups among authored layouts. All cups cleared wins; trailing team gets one equalising final turn. Tie sudden death is one cup, alternating first throw.

**Direct mode:** aim/power trajectory with clear bounce regions; no arbitrary instant hitboxes. Save cups, throws and rerack. **QA:** double-hit same cup, final-turn entitlement, ball collision and teammates acting out of turn. Fund pots before play; a spectator’s side bet is a separate explicit escrow contract.

#### 38 — Mic Check, Please (karaoke)

**Activation:** karaoke mic → **Pick a Tune**. DA8/ON7 or proposed leisure event;1–4, £1 or free booked slot,10 Watch minutes.

**Rules:** three sections: verse, chorus, finish. Choose sincere (FRT), swagger (BTL), or physical showmanship (MOV), TN13. Score each as `max(0,Q+1)`; repeating the same approach three times gives−1 final score for predictability. Optional direct rhythm lanes use original note charts; recording a real player’s microphone is off by default and unnecessary. No need to assess real vocal quality.

**Rewards:** score0–2 awkward but recoverable,3–5 warm,6–8 strong,9–12 headline moment; one rapport opportunity with a named willing audience NPC. A botched verse can become a comic scene without forced humiliation. **QA:** track ownership/licensing, chart offset settings, no external lyric scraping, reduced timing mode and no transmission of players’ audio to real services. Save each section result, set list and queued performers.

#### 39 — Moves Like Debt (dance-off)

**Activation:** floor hotspot/host → **Throw Shapes**. Fictional DA8;2–8; free or £2 event entry,15 Watch minutes.

**Rules:** four rounds, choose footwork MOV, stamina GRT, presence FRT, nerve BTL. TN13; Q maps to0/0/1/2/3/4 performance points. A consecutive repeated category increases TN by2; switching resets it. One prepared signature move per event gives+1 on its declared round. Direct option uses original rhythm chart with accessible wide-window preset and a separate board.

**Audience:** score combines performer points and a bounded one-time crowd preference chosen before the contest, not arbitrary GM changes after seeing a roll. Tie: one freely chosen new approach, then shared award if tied. **QA:** simultaneous choices/reveal, movement penalties from existing conditions exactly once, no universal bonus to future combat, and spectators cannot spam applause to manufacture score. An existing booking may unlock a performer slot but never guarantees victory.

#### 40 — Mix & Misdemeanours (DJ set)

**Activation:** DA8 DJ Booth `da8-3`, ON7 rehearsal room or DA7 Edit Desk → **Rehearse / Play Booked Set**. One DJ plus optional MC/technician; booked sets require valid slot; rehearsal free, event terms variable;30–60 Watch minutes.

**Rules:** five transitions. Each choose build, hold or switch genre based on visible crowd energy0–6 and a bounded preference cue. GRF13 mixing, SAV13 read or FRT13 MC can contribute. Successful build+1 energy, hold banks2 audience points at energy3–5, switch resets fatigue and adds2 if compatible cue identified. Failed build loses1 energy; energy6 adds fatigue and next unchanged transition−2. End scores points plus remaining energy minus fatigue.

**Direct option:** beat alignment/crossfader using included original loops; live radio streams are unsuitable for deterministic scoring and must remain listening only. **Rewards:** fee agreed beforehand, event satisfaction and booking reputation; no messages to real stations. **QA:** music rights, mute/reduced-flash, assistant contribution once per transition and fee split consent. Persist transition decisions; restarting audio never restarts the paid contract.

#### 41 — Front of House (socialising)

**Activation:** eligible NPC → **Have a Word / Join the Conversation**. Leisure across all venues; fictional DA8 hosts deeper business contacts.1–6; normally free,5 Watch minutes per exchange.

**Rules:** each NPC has public topic cues, private motivations, rapport−3…+3, patience3 and named memories. Choose listen SAV, charm FRT, banter FRT, stand ground BTL or leave. TN13 baseline; a relevant discovered topic lowers by2, repeating a failed line raises by2. Success gains one rapport or an agreed piece of information; Q≥2 offers an introduction if prerequisites exist. Failure costs patience, Proper Mess may end conversation. Three exchanges max before the NPC needs space.

**Rewards:** introductions, event invitations, rumours, negotiated prices within caps and authored mission links. Rapport never compels consent or grants automatic secret knowledge. No infinite gift-to-Renown loop. **QA:** distinguish per-NPC/per-player/per-crew memories; preserve journals; classify false rumours; hide GM motives. Recover to the same exchange after disconnect so a failed line cannot be rerolled for free.

#### 42 — Flyer Than Thou (promotion)

**Activation:** fictional promoter/poster desk → **Pitch a Night / Promote Booking**. DA8, WS7, OF8 and radio collaboration with AD; crew1–6; start budget £10–100;1–3 Watch days leading to event.

**Rules:** event has capacity, audience niches, price, advertised promises and a finite promotion budget. Three preparation slots: design GRF13, outreach FRT13, audience research SAV13. Each successful slot adds one audience token, Q≥2 adds two; advertising spend adds one per£10 up to three. Duplicate channel overuse loses one token. Expected attendance `min(capacity, base10 + tokens×5)` before event quality adjustments. These are proposed game figures, not real marketing predictions.

**Choices:** honest niche pitch, broad pitch or overpromise; overpromise adds two initial tokens but creates a delivery obligation and trust loss if missed. Publish one event ID; no duplicate poster-generated bookings. **QA:** cancellation/refunds, costs, capacity, existing venue access, Watch date and event publication permissions. Radio promotion creates fictional in-game content only; it sends nothing to a real broadcaster.

#### 43 — Bar None (bar shift)

**Activation:** fictional bar staff/manager → **Take a Shift**. DA8 Entrance Bar `da8-1`; crew1–4, no entry,30 Watch minutes; wage £10 plus capped tips£0–10 per short shift.

**Rules:** six order waves. Display two to four original mocktail/soft drink/fictional drink recipes from venue stock, each two or three components. Choose take order FRT, prepare GRF, serve MOV or resolve complaint SAV, TN13. In Character Play assign roles each wave; successful preparation+service earns one satisfaction, failed ingredient selection consumes that actual stock only after confirmation, not merely opening a menu. A customer can be refused/de-escalated with a social option.

**Direct mode:** timed matching and queue management with generous accessibility preset. Quality sets tips, not unlimited cash per click. Till receipts record customer fictional payments separately from wages; player cannot withdraw total bar revenue. **QA:** last ingredient race, tips once, split shift wages, order timeout and no double-count with club closeout. A shifted staff role does not grant Actor ownership of every customer.

### E. Dough, contacts and businesses

#### 44 — Small Talk, Small Bags (fictional street sales)

**Activation:** an authored eligible fictional buyer NPC → **Talk Business → Review Offer**. DA8/CL7 fictional premises,1–3 cooperating PCs;5 Watch minutes per encounter. No mass “sell to every pedestrian” button.

**Rules:** show requested game Item, quantity, total offered Dough and known attitude. Use the existing drug Item quantities and street/value metadata as campaign data, not real-world guidance. Default sale is one sealed inventory unit, maximum three for a known contact. Accept a firm funded offer without an extra roll; negotiate with FRT13 once to change price by at most±10%; SAV13 reveals a coded demand/reliability clue already authored for that NPC. Buyer has a finite budget and per-event demand.

**Outcomes:** accepted deal atomically removes units and transfers committed cash; declined deal changes neither. Failed negotiation may close the offer; an authored incident can start an RPG complication. Use abstract Suspicion and GM-reviewed witnessed-crime integration, not operational real-world police-evasion advice. No manufacturing, dosing or concealment mechanics are required.

**QA:** stale offers, two sellers, zero stock, sell-versus-consume separation, unavailable buyer cash and no ordinary Blower delivery bypass. Existing real-name bars receive no auto-generated illicit buyers.

#### 45 — The Doughmain (syndicate campaign)

**Activation:** fictional faction contact/office ledger → **Review Crew Business**. CL7 Members Room/Counting Office, LY7, DA8;1–6; contract-based, one Watch day per business turn.

**Rules:** a shared ledger tracks committed capital, owned stock, debts with explicit terms, venue agreements, Trust0–6, Rival Pressure0–6 and local Suspicion0–6. Choose up to three crew actions per business turn: secure an authored contract, hold a negotiation, fulfil a delivery mission, resolve a dispute, reinvest or pause trading. No real drug-making process; stock enters through authored fictional supply contracts with limited quantities and actual costs.

**Trade:** a contract specifies stock units, delivery endpoint, deadline, buyer budget and outcome branches. It creates a mission objective, not automatic profit merely because someone opened a scene. Completion settles inventory and money once; failure records lost deposit/returned stock/relationship consequence exactly as contracted. NPC crews have visible abstract capacity and a recorded one-action-per-turn limit.

**Victory/QA:** progression means durable relationships and a sustainable venture, not necessarily monopoly. Test shared permissions, treasurer withdrawal approvals, debt arithmetic, contract cancellation and a crew splitting up. No unlimited interest/price exploit or negative hidden balances. Detailed campaign systems appear in section9.

#### 46 — Till Death Do Us Party (club management)

**Activation:** owned/authorised DA8 office ledger in Cash Room `da8-5` → **Run Tonight**.1–6 partners; opening stake proposed£100–300, buy-in only through an explicit campaign agreement; one night split into five beats.

**Rules:** set entry fee£0–10, book entertainment, staff bar/door, allocate capacity and choose an event style. Five beats: doors, warm-up, peak, complication, close. Each PC gets one meaningful action per beat: welcome FRT, technician GRF, floor MOV/GRT, accounts SAV, nerves BTL. Success improves satisfaction/service; failure adds an explicit problem, never a mysterious cash subtraction.

**Accounting:** `profit = admission receipts + recorded bar margin + sponsorship − staff − performers − supplies − incident costs`; linked bar sales cannot be counted twice. Occupancy cannot exceed authored capacity. Legal event income and optional fictional illicit contracts remain separate ledger lines. Club ownership does not auto-generate stock from unrelated businesses.

**Persistent result:** reputation, reliable staff, booking relationships and finite bank. Closeout runs once after all beats; disconnected owners can review later. Test refund queue, last admission, staff wages, partner splits, bankruptcy and a night with zero turnout. GM “close now” resolves pending obligations transparently rather than granting maximum profit.

### F. Sports, downtime and mission-side puzzles

#### 47 — Hoop There It Is (basketball)

**Activation:** court marker → **Shoot Hoops / Start Half-Court**. HM1/HM6 sports anchors; actual court **NEED MAP** pending geometry review.1–6; practice free,£1 event entry;15 Watch minutes.

**Rules:** solo H-O-R-S-E or half-court first11, win by2/cap15. One-point inside/two outside. Character actions: dribble MOV opposed, pass SAV13 creates+1 next shot, shoot AIM13 inside/16 outside, block MUS opposed with declared risk. Failed risky block commits foul; two team fouls grant a free throw at AIM13. A team gets at most two setup actions before shot clock ends possession. No indefinite passes.

**State:** possession, teams, score, foul count, shot-clock steps. Direct mode can initially be a standalone shooting contest; do not label it a complete3D team simulator. Rewards are tournament milestones. Test rebound ownership, last shot at cap, team changes and no combat damage from routine fouls. Expand to full-court only after half-court rules are complete.

#### 48 — Deuce and Desist (tennis)

**Activation:** court/booking NPC → **Take the Court**. ON2 existing sports anchor, court overlay review; CG6 additional court NEED MAP.2/4;£2 per player,30 Watch minutes.

**Rules:** short one-set match first4 games, win by2; tiebreak at3–3 first7 win by2. Standard point scoring0/15/30/40/deuce/advantage; doubles service order fixed. Each rally choose baseline AIM, net MOV or lob SAV. Baseline beats lob, lob beats net, net beats baseline for+2, opposed rolls; winner gains rally pressure. At pressure2 win point; lost exchange resets your pressure. Serve AIM13, two faults lose point; a returned serve begins rally, not automatic point.

**Direct option:** later2D ball-and-court engine with bounce/line rules. Initial complete mode is Character Play. **QA:** deuce, advantage reversal, tiebreak service rotation, doubles sides and late rejoin. Fitness/condition penalties use existing roll preparation; tennis cannot secretly heal injuries.

#### 49 — Par for the Curse (mini-golf)

**Activation:** course sign → **Start a Round**. Proposed fictional pop-up at BF8/community festival, **NEED MAP: six-hole course**, plus standalone UI boards.1–4;£2;30 Watch minutes.

**Rules:** six original holes par2/3 with ramps, banks and comic roadworks. Lowest strokes wins; cap6 per hole, record6 and advance if not holed. Choose putt AIM10 open/13 bank/16 obstacle; Q≥2 holes a close shot, Q0–1 improves lie, failure leaves or worsens lie per authored hole graph. Tee starts far; two successful advances reach close. Each graph defines legal route and hazard reset plus one penalty stroke.

**Direct rules:** deterministic ball/friction/wall simulation with aim/power; no copied commercial course. Practice mode reveals ideal route; ranked run does not. Save hole, lie and strokes. **QA:** ball trapped recovery, out-of-bounds penalties, tied last hole and a6-stroke cap. Full-length golf is a later course/content project, not claimed complete because a minigolf window exists.

#### 50 — Graftathlon (swim, ride, run)

**Activation:** event marshal/poster → **Enter the Graftathlon**. LF1 swim start, ON1 cycling, HM1/BF8 running/finish; route must follow legal linked-map connections.1–6;£3 sponsored entry;60 Watch minutes minimum.

**Rules:** three legs, each two segments. Choose pace cautious TN10, steady13 or push16; swim/run use GRT or MOV as authored, ride WHL with the relevant bicycle. Base segment time10 minusQ minutes, cautious+2, push−2 on success/+3 on failure. Each push adds one fatigue; at3 fatigue apply a declared temporary activity penalty−1 until finish, not a new permanent condition. Transition costs2 minutes; correct owned/hired gear required.

**Integration:** use existing travel and map IDs for actual route objectives; entering a map alone never completes the whole leg. Character Play can abstract route while retaining recorded checkpoint proofs. Fitness/yoga class variant is a separate noncompetitive recovery scene, with no extra healing beyond core rules. **QA:** legal transitions, hired-bike return, offline participant, time jumps and no double clock advance for parallel racers.

#### 51 — Reel Estate (fishing)

**Activation:** authored canal-bank hotspot → **Cast a Line**. HX5/VW1 leisure anchors and safe mapped water approaches;1–6 independent spots;£1 bait or owned reusable gear;15 Watch minutes per attempt.

**Rules:** choose float/lure and near/deep spot from fictional catch table. Wait phase leads to bite; direct mode balances tension against a visible fish zone; too much tension3 seconds snaps, too little5 seconds loses catch, maintain target for8 cumulative seconds lands it. Accessibility option uses turn-based reel/slacken/read choices with SAV/MOV TN13 over three successes before two failures.

**Rewards:** fish, junk, cosmetic rare catch or GM-approved clue, each limited by authored weight and stock. Rare clue only after prerequisites; no infinite sale value from canal junk. Catch Item transfers once, consumable bait removed once, reusable rod remains. **QA:** no bite after closed window without recoverable session, two fish on one catch ID, water accessibility and loaded catch tables. Follow researched Foundry fishing patterns without assuming their Smoke compatibility.

#### 52 — Seconds Out, Rent In (sporting boxing)

**Activation:** boxing marshal/ring → **Enter a Bout**. Fictional CL7 Boxing Room `cl7-4`; BG3 sporting leisure overlay.2 or NPC;£2 event entry, optional sponsored purse;15 Watch minutes.

**Rules:** three rounds, three exchanges each. Stances jab AIM, clinch MUS, footwork MOV; cyclic+2 advantage. Opposed rolls award one judge point, margin≥4 two. Guard option GRT13 may cancel one opponent point while giving up attack. Routine amateur preset uses contest stamina3 instead of campaign Health; at0 the referee stops the bout. A clearly labelled hard-contact preset routes actual harm through existing combat rules and surrender controls, never a hidden setting.

**Rewards:** sporting reputation/purse from committed sponsor bank. Betting, if enabled, is a separate table with no player betting on a bout they can deliberately throw for a guaranteed house payout. **QA:** stoppage, equal judge scores, no automatic murder/assault Heat for a normal authorised sporting bout, and the existing combat state remains intact when exiting the minigame.

#### 53 — Terms & Conditions Apply (fictional access puzzles)

**Activation:** authorised mission terminal/lock prop → **Try the Puzzle / Use Graft**. Fictional DA7, HC8, ST8 and mission-authored premises;1–3; no default cost,5 Watch minutes.

**Rules:** three original abstract puzzle profiles: rotate conduit tiles to connect inlet/outlet; remember a sequence of3–6 lights; align three tumblers with feedback. These are fictional games, not instructions for real intrusion. Each puzzle has deterministic seed, known solution validator and maximum three attempts. GRF13 alternative advances a normal mission challenge with equivalent consequences; no player forced to solve a visual/timed puzzle to use their skilled character.

**Outcomes:** success emits one verified mission-action proof; failed attempt fills one alarm-clock segment, third failure calls the authored complication once. Opening the window is not success. Multiplayer can designate driver/analyst; spectators cannot submit. **QA:** impossible puzzle generation, colour-blind labels, previous-mission replay, spoofed proof and reload bypassing attempt count. Existing vehicle theft remains its existing interaction; this adds an opt-in puzzle, not a mandatory replacement.

#### 54 — Bass Case Scenario (sound-system showdown)

**Activation:** fictional car/portable rig/event marshal → **Enter the Sound-Off**. HC8/HR7/ST8;2–6,£2 event entry;20 Watch minutes.

**Rules:** three categories: clean sound GRF, crowd selection SAV, stage presence FRT, TN13. Each player chooses where to spend two preparation tokens, +1 each to selected checks. Score `max(0,Q+1)` per category, plus up to2 from a documented audience-style match chosen before judging. Ties share category win; overall tie uses one BTL showmanship check. Direct rhythm flourish optional, separately scored. A lowrider-style suspension timing profile uses original garage equipment, no claim that Smoke already has hydraulics.

**Integration:** vehicle must be owned/hired with permission; sound upgrades are real Items/contracts, not free permanent handling bonuses. Audio loudness never means increasing actual speaker output; normalize mix, provide mute/reduced-bass. **QA:** shared rig ownership, unavailable equipment, score independence from player volume and no automatic street crime solely for opening a leisure contest.

#### 55 — Keepie Uppity (ball control)

**Activation:** ball/court marker → **Keep It Up**. HM1/HM6/ON1 community sports events;solo or alternating team;free practice/£1 event entry;5 Watch minutes.

**Rules:** direct mode times left/right/head touches against a falling ball; normal touch1, alternating sequence bonus5 after five clean touches, first drop ends run. Difficulty slowly rises with a published cap; no camera requirement. Character Play offers five sequences: safe MOV10 adds one, flourish MOV13 adds two, trick MOV16 adds four; failure drops ball, Q≥2 adds one extra. One BTL recovery TN13 allowed per run, preserving sequence but adding no points.

**Multiplayer:** alternate touches in fixed order; disconnected member pauses at next handoff, never simulates input from them. Party score persists separately from solo. **Rewards:** limited event tickets/cosmetic ball, no endless income. **QA:** focus loss, one touch per bounce, timing-assist leaderboard and repeat event entry restrictions.

## 9. Nightlife, syndicates and persistent campaign play

### 9.1 Keep the existing faction identities

| Existing faction | Module role | Boundaries / progression |
|---|---|---|
| CH — The Chainring | Cabinet transport, repair, recovery and crew introductions | Machinery acquisition missions; no automatic change to bicycle-theft economy |
| AD — Dead Air Collective | Fictional radio, recordings, benefit events and DJs | Booked contributions and trust; no real station messaging |
| LB — The Lea Boys | Fictional Halo-market contracts, disputes and street debts | Criminal choice path with explicit consequences; existing leadership decisions remain |
| VC — The Velvet Circuit | Promoters, event bookings, sound equipment and nightlife contracts | Primary club-night progression; consented partnership terms |
| TU — Towpath Union | Event transport, gear recovery and delivery contracts | Existing vehicle/mission handling; account for fuel, capacity and hire |
| GE — Glasshouse Exchange | Rare cabinet provenance, collectibles and prize disputes | Appraisal and ownership stories, not generic drug sellers |
| BB — Backroom Bookmakers | Gambling events and fictional finance | Funded tables, explicit liabilities and dispute records |
| NM — Night Market | Second-hand cabinets, spare parts and prize stalls | Real stock and provenance; copied prize claims unsellable |
| BM — Borough Mutual | Community tournaments, support, benefit nights and food | A complete viable non-criminal leisure path |
| LD — Lantern Desk | Authored investigations and bounded source relationships | No automatic police membership or secret omniscience |
| MR — Meridian Renewal | Venue pressure, sponsorship conditions and redevelopment disputes | Offers with costs and choices, not an all-purpose enemy switch |
| RT — Red Thread | Missing recordings, ledger clues and investigations | Connects to The Quiet Ledger without rewriting its established answers |

Use the established **Renown gates3/7/12/18/25** where appropriate. At3 gain an introduction;7 a regular paid role;12 private scheduling/contract access;18 a negotiated representative voice;25 a defined stake or alternative independent arrangement. New module **local standing** measures games/venues and is stored separately. It does not silently overwrite faction Renown, Influence, global Rep, Rep level or stage.

### 9.2 Syndicate routes, all proposed

- **Lea-side route:** relationship with LB at CL7, stock contracts at fictional LY8 Larch Cold Store; choices between aggressive control, negotiated partnership or leaving the trade.
- **Velvet route:** VC bookings through DA8 and rehearsals at ON7; event income can stand alone or take optional fictional illicit contracts. Declining the latter remains a playable career.
- **Bookroom route:** BB tournaments at LY7/HX8; settle prizes, manage table liability, investigate a disputed payout and negotiate debt terms.
- **Independent route:** build enough contacts to trade only with authored willing buyers and remain outside faction ownership; fewer resources, more autonomy.
- **Community route:** BM/AD benefit events and cabinet repair, supporting ordinary play with modest sustainable earnings.

No new chemical preparation system is needed. Existing real-world named drug Items may be traded as abstract game inventory, but the campaign’s fictional **Halo** must receive its own approved Item definition if absent; never silently rename a real drug or invent its medical effects. Initial contracts can use generic fictional sealed stock units until that content decision is made.

### 9.3 Abstract operating model

Define each business with bank, fixed costs, capacity, staff contracts, stock lots, event calendar and ownership shares. A lot records template ID, quantity, owner, purchase receipt, permitted contract uses and reserved quantity. A sale consumes the reserved lot at settlement; it does not copy the lot to a buyer and leave the seller’s original intact.

Demand is generated once per venue/event/day from seeded fictional tables and persists. Refresh occurs at a Watch boundary, not when someone closes a window. No buying and reselling to the same generated buyer at a guaranteed profit loop; demand remains finite. Prices are campaign balance figures, not live market research.

**Local Suspicion0–6** is a proposed venue narrative clock, distinct from **Heat0–5**.0–1 background,2–3 staff unease,4 explicit warning/problem,5 event confrontation,6 authored intervention. A failure can increase Suspicion without changing Heat. Only an authored witnessed event invokes core policing. The current crime catalogue has no clearly dedicated dealing entry; add one through an explicit, tested system rule decision or GM adjudication. Do not disguise dealing as murder/shooting to force armed response.

**Trust0–6** concerns contracts and relationships; **Rival Pressure0–6** concerns fictional competition. Neither is an automatic price or violence multiplier. Show every change and its cause to authorised users. Hidden GM intentions stay separate from these visible clocks.

### 9.4 Club-night schedules

Initial DA8 templates: **Bangers & Cash** (broad dance night), **No Dough, Just Show** (benefit event), **Dead Air, Live Wires** (fictional radio showcase), **Till the Wheels Come Off** (crew sound-system night), **Pint of No Return** (pub-games final). Add premise-specific nights only where the authored room/capacity supports them.

Example fictional DA8 night:19:00 load-in,20:00 doors,21:00 warm-up,22:00 peak,23:00 booked headliner,00:00 final set,01:00 close. Schedule is a proposal and configurable; do not infer real venue opening hours. Ticket explicitly names event/venue, valid time and bearer. Existing credential checks should back admission; new physical floor/door enforcement must be tested separately instead of assuming a ticket UI blocks movement.

Events have cancelled/postponed/full states, waitlists, refund policy and accessible entry. A power failure pauses performance and opens technician/social options; a promoter dispute opens negotiation. Neither instantly spawns a chase without the existing system’s conditions and pacing.

### 9.5 Cooperative roles

Each participant gets a useful role: host, performer, technician, bar, finance, runner or player. A helper cannot act through another player’s character without consent. Contracts name who may reserve funds, who may withdraw, how profits split and how a partner leaves. Default shared-bank withdrawals above£20 require a second authorised partner or GM approval. This is an in-game mechanic, not an extra permission request to the user commissioning the module.

## 10. Connected missions and worked evening

### 10.1 Initial authored mission chain

These are new module missions, each with explicit prerequisite, right-click start, proofs, alternate resolution and a once-only payout. Rewards below are draft balance targets.

| ID / title | Start and route | Required proof / branches | Proposed reward |
|---|---|---|---|
| VS01 **A Bit on the Side** | Insert Inn owner, then HC8 | Accept cabinet survey; inspect machine; complete one practice run; report actual result | £10, hub introduction |
| VS02 **Cabinet Reshuffle** | NM at OF7 → TU/HX7 → Insert Inn | Purchase/borrow agreed machine, move actual cargo, repair or negotiate damage | £25 net contract fee, one cabinet unlock |
| VS03 **Double or Quits** | BB at LY7 | Enter funded darts/blackjack demonstration; reconcile disputed receipt; honest result or evidence-based challenge | £20 fixed service fee, BB milestone |
| VS04 **A Cue for Concern** | Fictional CL7 pool table | Complete match, notice authored ledger clue, choose report/keep appointment | £15, RT/LB branch lead |
| VS05 **Flyer on the Wall** | VC DA8 → WS7/OF8 → DA7 | Publish one approved event, secure performer, record promotion channel proofs | £20, booking access |
| VS06 **No Scrubs, No Refunds** | HR7 → ON7 → DA8 | Collect hired gear; rehearse; return exact serial after set | £25, deposit returned separately |
| VS07 **Small Talk, Big Invoice** | Fictional CL7 buyer → approved stock contract | Review finite offer; purchase stock; negotiate/decline; settle inventory and cash once | Margin from deal; no extra magical mission profit |
| VS08 **The House Always Whinges** | HX8 | Audit roulette/slot liabilities, find actual fault, refund specific affected receipts or substantiate no fault | £30 agreed audit fee, BB trust |
| VS09 **Dead Air, Full House** | AD DA7/LF8 → ST8 → DA8 | Fictional broadcast rehearsal, set completion and audience-event closeout | £30 fixed fee + contracted event share |
| VS10 **The Morning Aftermath** | DA8 → BF8/BM | Pay staff, return hires, resolve damage and offer community benefit alternative | Relationship milestone, no double event payout |
| VS11 **Quiet, Please—There’s a Ledger** | RT DB7 → CL7/HX8 | Collect eligible module clue records; reconcile contradictions; hand into existing mystery via explicit bridge | XP/Renown only if existing mystery integration permits |
| VS12 **A Stake in the Place** | VC/BB/independent owner | Three successful events, reconciled accounts, negotiated partner vote | Defined stake/lease agreement; no forced criminal allegiance |

Mission completion events must identify session/contract ID, actor/crew, venue, outcome, paid receipt and rules version. Completing a practice run cannot satisfy “win a funded tournament”; being on the correct scene cannot satisfy “play a set”. Travel, courier cargo and race proofs use the appropriate existing subsystem.

### 10.2 Worked evening

At19:30 two PCs arrive at fictional CL7. One right-clicks its pool table and accepts£2 hire plus£5 each escrow; the other becomes an opponent only after consent. The game records£2 expense and£10 pot. A winner receives£10 total, with£5 labelled returned stake and£5 profit. No faction Renown is granted for the casual rematch.

The bartender’s social scene gives a DA8 introduction after a successful conversation. A known fictional buyer at CL7 separately offers£15 for one owned game Item. Accepting consumes exactly that unit and pays£15; it neither applies a drug high nor buys new stock. A failed price negotiation closes that offer for the encounter instead of generating endless replacement buyers.

At DA8 the crew presents event-specific tickets. One player performs a booked DJ slot; another works the bar; others socialise or play a cabinet. All activities occupy the shared evening timeline. A bar wave receipts its sale and margin; club closeout includes that margin once, pays the agreed DJ fee and staff wages, and distributes remaining profit by contract. Staff trust and local standing update with visible reasons. A reload after closeout shows the same receipts and cannot pay the night again.

## 11. Technical architecture and data contracts

### 11.1 Components

| Component | Responsibility | Must not own |
|---|---|---|
| System adapter | Actor resolution, Smoke roll prep, cash/items, venue checks, Watch, mission and Heat calls | A second copy of core combat/driving rules |
| Action provider | Merge authorised minigame actions into safe right-click menu | Native owner HUD or broad ownership grants |
| Activity registry | Type definitions, validators, rules versions, assets and launcher | Live mutable game state |
| Session service | Seats, turn/phase state, pause/rejoin, legal commands and views | Unchecked client outcomes |
| Ledger service | Escrow, bank liability, staged operations, settlement/reversal | Infinite NPC money or unguarded balance edits |
| Game engines | Pure state transitions/scoring/seeded simulation | Foundry Documents directly |
| Renderers | ApplicationV2 windows, board/canvas, input and accessibility | Authority to settle cash |
| Event/business service | Schedules, contracts, capacity, costs and closeout | Real-world messaging/services |
| Content installer | Compendia, approved placements and migrations | Rebuilding the whole city without consent |
| Journal/tutorial pack | Rules, examples, player/GM onboarding and troubleshooting | Secret answers visible to players |

Recommended implementation tree: `module/adapter/`, `interaction/`, `sessions/`, `ledger/`, `engines/`, `apps/`, `events/`, `businesses/`, `content/`; `templates/`, `styles/`, `assets/`, `packs/`, `data/`, `tests/`. Public module API proposed at `game.modules.get('smoke-vice-and-a-slice').api`, with `open`, `inspect`, `resume`, `listAvailable`, and GM-only `installContent`/`repairPlacement`. These names are new contracts, not existing Smoke APIs.

### 11.2 Proposed integration patch

Add a supported system method such as `game.smoke.interactions.registerProvider(id, provider)` with `matches`, `actions`, `priority` and teardown. Modify the existing internal menu once to consult providers and merge/deduplicate allowed actions. Keep mission actions, venue counters, radio and graffiti working. On a multi-purpose counter, preserve **Open this counter** and add **Games & Events** rather than replace the original branch.

Expose a narrow adapter facade for core roll preparation, venue access, transaction helpers, action locks and actor resource resolution. Do not have the module import private source paths indefinitely. If a first iteration uses dynamic system-file imports, mark this as an explicitly version-pinned development bridge with a capability check and clear failure state; promote to a public facade before stable release.

Module startup checks system ID, expected capabilities and version compatibility. Unknown later versions offer read-only rules/practice and disable mutations until supported; avoid a blanket claim of compatibility because the major Foundry version matches. Never edit `game.smoke` objects opportunistically without a declared extension contract.

### 11.3 Activity placement record

Proposed data, illustrative rather than executable installer:

```json
{
  "placementId": "vs-da8-darts-01",
  "venueId": "LDV-DA8",
  "zoneId": "da8-1",
  "activityType": "darts",
  "profileId": "pub-301-double-out-v1",
  "sourceObjectUuid": null,
  "position": null,
  "status": "needs-reviewed-coordinate",
  "reachSquares": 2,
  "accessProfile": "venue-da8",
  "scheduleId": "blue-hour-games",
  "bankId": "da8-house",
  "moduleVersion": "0.1.0"
}
```

Exact pixel coordinates must come from visual placement QA, not guessed values in this plan. Each target has a canonical source ID and a world-document UUID after installation. Reinstallation finds that ID and preserves GM-adjusted positions; it does not create duplicate tables. Imported/duplicated scene instances receive new instance IDs and explicit shared/separate bank choice.

### 11.4 Session state machine

`AVAILABLE → LOBBY → COMMITTING → ACTIVE → RESOLVING → SETTLING → COMPLETE`

Alternate transitions: LOBBY→CANCELLED; ACTIVE→PAUSED→ACTIVE; unresolved technical failure→RECOVERY_REQUIRED; recovery→ACTIVE/SETTLING/VOID with a reason. Forfeit is a resolved game outcome, not a deletion. Every transition has allowed role, expected revision, operation ID and side effects. A terminal result cannot transition back to active with the same session ID.

State stores session/activity/profile/rulesVersion, placement/venue/scene IDs, owner/participants, seats, mode, phase, revision, world-time accounting, committed assets, private RNG/hidden information, public board and settlement status. Actor ownership checked on each command; permission to join a table is not permission to modify its ledger.

### 11.5 Command security and private information

Critical source finding: Smoke’s current socket request code places `userId` in client-supplied payload data. That is useful routing context but is **not cryptographic proof of the sender’s identity**. A GM authoritative handler still needs trustworthy command attribution before moving another actor’s money. Do not claim the existing socket alone prevents a hostile client from impersonating another user.

For critical owned-PC commands, prefer an actor-owned **request mailbox flag** written with Document permissions, processed from `updateActor` with the actual updating user ID supplied by Foundry. Validate actor ownership, command schema, request nonce, expected revision, visible scene/token and selected action. GM-only commands originate in GM-controlled Documents. Pure movement inputs may use sockets but cannot authorise currency/inventory settlement. Validate this attribution approach in the exact Foundry build; if it cannot supply trusted identity, require a supported authenticated transport or a GM-approved commit path.

Private card hands/dice must never be put in a public world setting or broadcast event with only UI filtering. Module sockets are not a confidential channel merely because payload has `recipientId`. Store secrets in GM-owned documents; deliver player-only views through permission-scoped owned/whispered documents after verifying recipients. Be aware owners can inspect data on their own Actor: only their hand belongs there, not the entire deck. Public sessions expose counts and legal public state, not seeds or NPC hidden cards.

### 11.6 Settlement and crash recovery

Foundry document writes are not a database transaction spanning multiple Actors. Implement a durable staged ledger, not a promise that `Promise.all(actor.update(...))` is atomic.

1. Lock canonical actor resources, session and house bank in a fixed order.
2. Validate terms and expected revisions; create a PREPARED operation with full immutable plan.
3. Reserve/debit participants using idempotent per-Actor application markers. Save before acknowledging commitment.
4. Persist random outcome/hand/shuffle before animating or publishing anything.
5. Resolve the pure engine; create a SETTLEMENT plan with every payee and amount.
6. Apply each debit/credit/item issue exactly once, marking its stage on the corresponding document.
7. Complete ledger only after all stages; emit public summary/mission proof once.
8. On restart, recover pending stages from recorded plan. If inconsistent manual edits make recovery ambiguous, flag GM review rather than reroll/guess.

An actionId replay with identical signature returns its prior result; same ID/different payload is refused. Bank reservation covers worst-case current bets. Player sheet edits in Story mode remain possible per core settings: if resources change during reservation, revalidate and report a conflict; do not assert anti-cheat guarantees against a GM or fully privileged owner.

The existing world queue lets later commands through after a45-second stall while the original may still run. Add per-resource locks and revision checks that remain correct across that situation. A slow settlement must not coexist with a duplicate paying the same pot. Do not hold the global world queue open awaiting a human card decision; each click is a short validated command.

### 11.7 Real-time multiplayer

Turn-based games ship first. Real-time games use deterministic fixed-step simulation, bounded input events, authoritative host snapshots and interpolation. Target60Hz local rendering,30Hz simulation,10–15Hz compact snapshots; tune from measured Forge bandwidth. Cap input rates, clamp speed/actions, stamp sequence numbers, reject late/impossible transitions. GM host for small matches; no wagered peer-authoritative scores.

Persist at rally/wave/ball boundaries and periodic safe snapshots, not every animation frame. On GM departure pause and elect one new authority with a monotonically increasing epoch; old epoch commands cannot settle. Pure solo arcade can simulate locally and submit input replay for host validation. Unvalidated casual runs may be shown as local practice but cannot grant campaign prizes or verified leaderboard records.

### 11.8 Storage and compendia

- Module data namespace for all new flags/settings; no shadow `system.cash` replacement.
- GM-private session/ledger Journals or another appropriate supported document store with bounded record sizes; avoid one enormous frequently rewritten world setting.
- Public session summaries in separate permission-scoped records; private hands in recipient-safe records.
- Compendia: props, original NPCs, prizes/cosmetics, rules journals, event/mission templates and optional new scenes. Do not install every optional scene at world startup.
- Generated claims, tickets and prizes have serials, source operation and owner. Copies never become fresh eligibility.
- Archive completed sessions after a configurable period; retain compact financial provenance and irreversible claim markers.
- Migration versions on every record; backups and rollback guide per release. A migration never rewrites an ongoing card hand to a new rule version.

### 11.9 Accessibility and presentation

Smoke’s existing dark, punchy Blower/mission style carries through. British wit in titles and flavour; plain labels for consequential buttons: **Pay £2**, **Fold**, **Leave**, **Accept Contract**, **Refund**. Show price and effect where decisions happen. No joke wording that hides a debit.

All menus fit narrow/short windows; keyboard focus, Escape, readable contrast, labels on colour categories, reduced motion, mute, no flashing requirement and adjustable timing are mandatory. Character Play offers a complete alternative to reaction tests. Screen-reader summaries cover board state and legal actions where feasible. Player windows never show hidden GM controls then rely on disabled CSS to protect them.

## 12. Build sequence and release scope

This is a programme of releases, not a small one-sprint module. Every activity is specified above; later scheduling does not mean pretending it ships in version0.1.

| Milestone | Work / dependencies | Deliverable and exit gate | Indicative experienced developer effort |
|---|---|---|---:|
| M0 — Baseline | Reconcile rc.3 ZIP/source, capture hashes, clone test world, check installed APIs | Reproducible baseline and approved regression inventory | 3–5 days |
| M1 — Foundation | Provider registry, adapter, session/ledger, secure commands, access, clock | One test machine and fully crash-recoverable funded two-PC contest | 10–15 days |
| M2 — Local alpha | 01,04,09–14,19–20,36–37,41; first venue props | Playable pub night with NPC/PvP, conditions and exact slot table | 12–18 days |
| M3 — Tables & bookroom | 02–03,05–08,15–18; poker side pots | Full table/casino set, funded house and complete rules fixtures | 15–25 days |
| M4 — Insert Coin | 21–35, real-time framework; start Pong before other engines | Six-cabinet beta first, then entire arcade catalogue and validated scores | 25–40 days |
| M5 — After Hours | 38–40,42–43,46; scheduling/admission/refunds | One complete DA8 night with clean accounting and shared timeline | 15–25 days |
| M6 — The Doughmain | 44–45, faction/mission bridges, all twelve story missions | Complete finite-stock contract chain with cooperative business | 12–20 days |
| M7 — Borough Leisure | 47–55 and additional physical boards/maps | Sports/downtime package with all alternate modes and routes | 15–25 days |
| M8 — Release | Content QA, Forge multiplayer, migration/recovery, guides | All55 accepted; clean install and existing-world upgrade evidence | 10–15 days |

Planning range: **117–188 developer-days**, before major original art/audio production and external playtest availability. This is a rough scope estimate, not a quote or measured delivery commitment. Direct physics-heavy pool, pinball, tennis and network play dominate uncertainty. A useful first module should ship at M2/M3 while later releases continue; reserve the title “complete catalogue” for M8.

Suggested versions:0.1 technical foundation;0.2 Local alpha;0.3 tables/bookroom beta;0.4 arcade beta;0.5 After Hours;0.6 syndicates;0.7 sports;0.9 complete-content candidate;1.0 accepted release. Every manifest, ZIP name, release tag and internal version must agree.

### 12.1 First vertical slice, mandatory before breadth

One DA8 activity prop; two player clients plus GM; right-click; lobby; £2 accepted stake each; turn-based darts round; disconnect/rejoin; saved outcome; £4 awarded once; visible receipt; one local-standing update; normal character movement and combat still work. Repeat with crash between first and second participant debit. If this fails, do not add forty more launch buttons.

### 12.2 Concrete engineering backlog

| Ticket | Concrete work | Acceptance |
|---|---|---|
| CORE01 | Reconcile asset/tag and publish adapter contract | Same baseline version, digest and API signatures documented |
| INT01 | Action-provider extension | New actions coexist with counter/radio/mission/graffiti/vehicle menus |
| AUTH01 | Owned request mailbox and validation | Forged other-user cash command refused; valid owners work |
| LED01 | Escrow and staged settlement | Retry/crash at each stage neither duplicates nor loses net funds |
| SES01 | Session/seat/rejoin state machine | Two simultaneous games independent; spectator cannot act |
| TIME01 | Shared Watch policy and schedule IDs | Parallel games do not multiply elapsed time |
| VEN01 | Venue installation and repairs |199 counters preserved; no duplicates or blocked exits |
| RULE01 | Pure Smoke adapter/Q helpers | Correct outcome bands and conditions in representative fixtures |
| PUB01 | Darts plus universal game shell | Complete normal/quick/character mode and one NPC match |
| CAS01 | Exact slot profile | All1,000 outcomes and88.7% expectation verified |
| CARD01 | Private card state | Browser/public documents contain no opponent hand/deck |
| POK01 | Side-pot engine | Multiple all-ins and odd-pound payouts conserve escrow |
| RT01 | Pong network slice | Measured response, recovery and replay validation on Forge |
| ARC01 | Remaining cabinet engines | Each has first-clear, fail, pause and validated score fixtures |
| EVT01 | Schedule/tickets/capacity/refunds | One event lifecycle survives cancel/postpone/close |
| BAR01 | Orders/stock/margin | Bar activity and club accounts count each sale once |
| SYN01 | Offers/lots/contracts | No negative stock or repeatable guaranteed buyer reset |
| BIZ01 | Shared ledger/partner rights | Complete paid night and business turn without GM arithmetic |
| MAP01 | New physical scenes and props | Coordinates visually reviewed with token-size/path checks |
| MIS01 |12 module missions | Each has success/failure/alternate path and once-only proof |
| QA01 | Baseline regression and release packaging | Evidence attached to exact installed candidate |

## 13. Verification, regression and acceptance

### 13.1 Test layers

**Pure engine tests:** scoring, shuffles, legal actions, win/loss/tie and edge cases. Property checks for deck/tile uniqueness, money conservation, inventory non-negativity and deterministic replay. Exhaustive enumeration for simple chance tables, Monte Carlo only where enumeration is impractical. A statistical sample supplements correctness; it cannot prove a hand evaluator or payout ledger is correct.

**Foundry integration:** actual Actor, Token, Item, Journal, Cards and settings permissions; linked actor resources; GM-only modifications; import/reimport; copied scenes and character tokens; synthetic NPC use; occupied rooms, walls and admission; reload at every financial stage.

**Real multiplayer:** GM+1, GM+2, GM+6 clients; non-GM owners and spectators; multiple owners of one Actor; one user controlling multiple actors; no active GM; two active GMs; handover; lag; duplicate and reordered commands; interrupted socket; client refresh. Foundry pause, active combat and a minigame concurrently must remain predictable.

**Forge:** actual hosted world and browser caching, asset paths/case, audio loading, module install/update manifest, narrow laptop/touch layouts and reconnect. A Node test or browser mock does not establish Forge compatibility.

### 13.2 Required regression matrix against the approved build

Preserve Ben’s **approved v0.5.24 behaviour baseline** while using installable rc.3 as the new integration target. Record known differences and later fixes; do not silently revert rc.3 resource linking or claim the old approval covers new features.

| Existing subsystem | Checks required after each integration-changing milestone |
|---|---|
| Right-click interactions | Non-owned NPC/vehicle menus; mission-action/resource markers;199 venue counters; radio; graffiti; Shift owner HUD; Alt+I |
| Movement/vehicles | Normal drag, board/choose seat, exit reach, multiple riders follow vehicle without lag |
| Chases/combat | Evasive rolls resolve once; prompts wait; next actor/Finish round; hit resolution; movement measurement; police/traffic pacing |
| World setup/venues | All20 street links,160 interiors and51 approaches preserved; counters stock/access/hours; no blocked travel |
| Resources/items | GM additions count on linked characters; quantity effects; buy/sell; spray cans; no unintended consumption |
| Missions | Existing completion proofs and active-state migration; graffiti canvas placement; actual bus targets |
| Watch/conditions/rest | Correct expiry, paused clock,8-hour rest, no real-display-mode expiry errors |
| Radio/Blower | Listening and fictional messages; no real sends; Banana Basket exclusions/£5 fee/60-minute delivery defaults preserved |
| Progression | Rep/level/stage, On a Roll/Off Your Game, Renown/Influence and every-three-level rewards unaffected |
| Release/install | Correct manifest URL/ZIP structure/version, latest/rc flags accurately documented, clean install and update |

### 13.3 Activity acceptance card

Every one of55 activities must have evidence for: normal right-click start; eligible/ineligible location; cost shown; no charge on cancellation before commit; solo/NPC or explicit participant minimum; full win/loss/tie; legal actions only; a persisted result; disconnect/rejoin; one-only settlement; correct time policy; relevant condition/mission hooks; complete alternative mode; keyboard/touch/reduced-motion route; a player guide; GM repair/void path.

Activity-specific critical cases are already listed under each specification. Create traceable test IDs `VS-01-*` through `VS-55-*`. Do not replace these with one screenshot of a launcher. A **playable** badge requires completion evidence; a **planned** activity remains visibly planned.

### 13.4 Release evidence

Ship a versioned regression report, installed-build hash, supported Foundry/system versions, migration notes, release checklist, unresolved defects, list of optional maps not installed and clear rollback procedure. Automatic checker should verify files/assets, action IDs, profile references, room IDs, cash paths, per-activity terminal states and mission proof mappings. Runtime tests remain necessary for behaviour static checks cannot prove.

Rollback disables the module without deleting core Actors or scene content. Module-owned props can be removed by source ID; retain or export session/financial history. Never “rollback” by restoring old cash values over legitimate subsequent play.

## 14. Production inventory and balancing

### 14.1 Content production list

- 55 activity rules pages, each with player quickstart and GM exception notes.
- One complete core guide covering right-click access, modes, receipts, pause/rejoin, fair play and recovery.
- Original prop token art for each physical family; shared template/skin system for cabinet variants.
- Original cabinet marquees, score screens, attract screens and high-score badges.
- Reviewed placements for each enabled venue; optional preset packs by district and venue type.
- New Insert Inn scene; bowling lanes; mini-golf course; sports court overlays; any new garage/sound-system floor marked NEED MAP until produced.
- 12 authored connected missions, five DA8 event templates and faction/relationship journals.
- At least ten distinct NPC opponent profiles across local/champion styles, with original names and portraits; original fictional staff/contact cast, not invented criminal biographies of real people.
- Original music loops and short effects with mute/mix controls; rights/provenance ledger for every asset.
- Cosmetic prize catalogue, printable/accessible rules, tournament standings and consistent British-comedy copy.

### 14.2 Balance targets

Initial ordinary job rewards in the inspected mission data include modest payouts such as£60 for an opening crew mission. Use that scale as a calibration reference, not a blanket average income. An arcade outing should cost a few pounds; a casual contest should not replace a mission economy. Paid work can earn modest guaranteed fees; large profit requires contract costs, participation and risk.

Measure net Dough per Watch hour and per real table minute, including losses/costs. Report results separately for casual play, skilled tournament, bar work, event ownership and fictional trade. Test d4/d6/d8 specialists using actual exploding dice and conditions. Tune proposed TNs after simulated and human play; do not promise a particular win rate without evidence.

Track abandoned games, repeated failure loops, queue time, refunds/reversals, average event profit, cash creation/destruction and UI errors in an optional local GM diagnostic view. No external telemetry by default. Balance logs should avoid exposing hidden player hands after the fact without table permission.

### 14.3 Decision defaults that keep implementation moving

Use the proposed title and package ID; whole-pound stakes; Foundry14/installable rc.3 target; original assets; six-cabinet first arcade beta; DA8 as initial fictional nightlife hub; CL7/LY7/HX8 as criminal/bookroom anchors; existing12 factions; Character Play as full campaign alternative; no required premium minigame dependencies. Review these as ordinary design choices during implementation, not blockers to writing the foundation.

## 15. Sources and evidence limitations

Research accessed23 October2026. Repository source and downloaded release content were inspected directly. Published module features are distinguished from code findings. GTA references inform design; the new rules and numbers throughout this document are original proposals and must be balanced/tested.

### Smoke evidence

- [S1 — GitHub latest release metadata](https://api.github.com/repos/pacts-and-polyhedrals/the-smoke/releases/latest).
- [S2 — v0.5.27-rc.3 release](https://github.com/pacts-and-polyhedrals/the-smoke/releases/tag/v0.5.27-rc.3).
- [S3 — inspected installable ZIP](https://github.com/pacts-and-polyhedrals/the-smoke/releases/download/v0.5.27-rc.3/the-smoke-v0.5.27-rc.3.zip). Digest in section1. Paths cited in this document refer primarily to this ZIP, because the tagged source differs.
- [S4 — tagged source tree](https://github.com/pacts-and-polyhedrals/the-smoke/tree/v0.5.27-rc.3). Useful for venue/dice/net files confirmed equal; not a substitute for the release asset.

### Foundry references

- [F1 — Foundry14 ApplicationV2 API](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html).
- [F2 — Farkle Dice repository](https://github.com/Cibola8/farkledice), especially `modules/init.js`; inspected current repository checkout.
- [F3 — PF2e Tavern Games repository](https://github.com/tatsumasagc/pf2e-tavern-games), especially `scripts/tavern-games.mjs` and `scripts/main.mjs`; inspected current checkout.
- [F4 — Slot Machine Studio official package](https://foundryvtt.com/packages/slot-machine-studio).
- [F5 — Wayfinder Gamehub publisher documentation](https://wayfindermodules.com/modules/wayfinder-gamehub/).
- [F6 — Gambit’s Games official package](https://foundryvtt.com/packages/gambitsGames).
- [F7 — Obligatory Fishing Minigame official package](https://foundryvtt.com/packages/obligatory-fishing-minigame).

### GTA references

- [G1 — Rockstar: All New Retro Arcade Games](https://www.rockstargames.com/newswire/article/ak14o88389a57a/All-New-Retro-Arcade-Games),14 December2019.
- [G2 — Original arcade cabinet catalogue](https://holdtoreset.com/gta-online-arcade-properties-arcade-games-list/). Used for names only; do not rely on its simplified gameplay/income descriptions as technical specifications.
- [G3 — GTA Base: arcade properties/cabinets](https://www.gtabase.com/grand-theft-auto-v/guides/property-types/arcade-property), including later cabinets.
- [G4 — Official GTA V game help, hosted by Xbox](https://dlassets-ssl.xboxlive.com/public/content/4f0a3089-ba2c-4f3d-9e38-102a41cbd885/GameManual/9dfeb637-1cb0-46c8-b7d7-0c58cf990494/en-GB/index.html).
- [G5 — Earlier-series minigame category](https://www.grandtheftwiki.com/Category:Minigames). Historical list, not a current complete Online catalogue.
- [G6 — Rockstar: Street Dealer rewards](https://www.rockstargames.com/newswire/article/ak29o778715171/get-2x-gta-and-rp-on-all-los-santos-drug-wars-story-missions).
- [G7 — GTA V hobbies/pastimes coverage](https://www.gtabase.com/grand-theft-auto-v/side-missions/).

**Completion definition:** all55 activities work from their intended right-click targets, have complete rule-specific outcomes, preserve shared resources/time, survive interruption, produce test evidence and coexist with the approved Smoke behaviours. A catalogue of attractive buttons is only the beginning of this build.


---

# 0.2.0 After Hours implementation addendum

The following supersedes earlier “not built” statements only for the three domains explicitly detailed here. The original 55 full game specifications remain the design target; reduced-rule status is kept in IMPLEMENTATION-STATUS.md.

# After Hours — persistent businesses, maps and network cabinets

Release: 0.2.0-alpha.1. Target: Foundry VTT 14 / The Smoke 0.5.27-rc.3. This document completes the engineering plan for the requested three expansion domains and describes their implemented first release. The original 55-game design remains in BUILD-PLAN.md; longer rule variants and remaining production gates are tracked separately rather than silently declared complete.

## 1. Play routes and ownership

| Object / entry | Normal right-click route | Required character / authority | Saved result |
|---|---|---|---|
| Games prop | Games & Events → game → Create lobby | Linked owned PC in reach, unobstructed and same elevation | Existing receipted Character Play session |
| Fictional business counter | Business ledger & tickets → business | Owner/finance/manager/staff role or customer projection | Persistent GM-held business truth and scoped views |
| Bar stock | Business → finite stock → Buy at bar | Customer beside the registered business prop | Exact cash debit, reduced lot, receipt |
| Event counter | Business → calendar → Buy ticket / join waitlist | Customer beside counter; sales still open | Bearer ticket, capacity count, protected refund amount |
| Door / event counter | Business → calendar → Admit once | Manager at business; within event times | Ticket marked admitted; duplicate entry rejected |
| Arcade cabinet | Games → select cabinet → Create network arcade lobby | Owner beside cabinet; GM connected | Saved lobby and deterministic initial seed |
| Live cabinet | Network arcade / Spectate → Open / Spectate | Any permitted viewer | Read-only public state; control restricted to seats |
| Tournament cabinet | Arcade → Paddle & Prejudice → Register | PC beside authored Pong cabinet | One persistent registration |
| Venue entrance / exit | Games & Events → Enter / Leave venue | Linked PC beside GM-registered entrance | Recoverable transfer to linked Scene |

Shift-right-click native editing remains GM-only on module props. All non-module token handlers continue through the system's existing path. Business permissions never grant ownership of the activity Token or permission to edit private Journal truth.

## 2. Persistent business records

A business is a registered GM-only Journal record, not an Actor's cash copy and not a transient game session. Its schema contains: name, kind, physical scene/prop, fictional premise marker, revision, whole-pound cash, refund reserve, partners, capacity, staff, finite lots, events, supply contracts, contacts, three narrative clocks, daily crew action count, withdrawal proposals and an append-only ledger. Supported kinds are arcade, bar, club and syndicate. Kind names describe campaign fiction; every kind uses the same transparent accounting primitives.

Only a GM can author a business and its initial owning character. The author must be beside a flagged fictional prop. The GM can select a different actual character as owner. Character IDs must refer to real Character Actors. Businesses never substitute synthetic-token cash for `Actor.system.cash`.

### Roles and shares

| Role | Operating rights |
|---|---|
| Owner | Finance, operations, change partners and shares |
| Finance | Deposit, request withdrawal, approve another partner, payroll and profit distribution |
| Manager | Schedule events, manage admission, accept and fulfil eligible contracts, maintain staff and contacts |
| Staff | Read internal records; no automatic treasury or management powers |
| Customer | Public calendar, their own ticket details, retail stock and purchases |
| GM | Author and adjudicate all operations, record evidence and approve exceptional distributions |

Shares total exactly 100 and at least one owner remains. A partner must transfer their share before leaving; the sole owner must transfer ownership first. Withdrawals over £20 become proposals. A different finance partner or GM must approve; the requester cannot approve their own proposal. Proposals do not pre-spend the bank, so approval rechecks available cash. Large profit distributions require the GM. Whole-pound profit rounding uses largest remainders with stable character-ID tie breaking; zero-share partners receive no rounding windfall.

Editing partner and staff records currently uses explicit JSON forms. These are campaign administration controls, not a claim of a finished drag-and-drop staff editor.

### Funds, receipts and interrupted operations

Available business cash is `cash − refundReserve`. A deposit debits the depositing character and credits the business. A withdrawal or distribution does the reverse. Payroll and wholesale purchases are recorded NPC expenses, removing those pounds from the PC/business economy. Tickets and retail sales transfer existing character cash. Contract rewards originate in an actual sponsoring character's debit into escrow; they do not appear when a player presses “complete”.

Processing order is: authenticate the actual Foundry updater; enter the system economy/Actor locks; recover an existing pending operation; require the current business revision; compute a pure next state and external cash effects; check recipients and balances; persist the entire pending plan; apply each Actor cash change with its once-only marker; store the new business revision and signature; clear pending; publish scoped views. If a write fails, the persisted plan is recovered before another operation proceeds. Duplicate command IDs with the same signature return the previous result. Conflicting replays and stale revisions fail.

The world-level GM-only registry identifies authoritative records. A player-created Journal carrying copied flag names is ignored. Private views use default permission NONE and Observer only for owners of the relevant character. Public customer projections omit treasury, wholesale costs, partners, contracts, contacts and other customers' bearer tickets.

### Stock and fictional syndicate work

A GM authors a finite offer with a template ID, quantity, unit wholesale cost, retail price and permitted uses. Purchasing it pays for that exact lot once. It cannot be repurchased to refresh quantity. Retail sales subtract the purchased quantity and debit the customer. Reserved stock cannot be sold through the bar. These lots are abstract business inventory; buying a bar serving does not secretly create, consume or apply an existing drug Item. The existing Small Talk, Small Bags activity separately supports actual owned drug-Item quantities and preserves its stock-before-payment transaction.

A funded supply contract names template, quantity, reward escrow and Watch deadline. Acceptance reserves matching purchased stock. A GM records witnessed delivery evidence before the manager can settle. Successful fulfilment consumes the reserved stock, releases its reservation and moves the exact escrow to business cash. It increases local contract Trust by one, capped at six. Failure releases stock and records rival pressure. The GM can return failed-contract escrow to the original sponsor once. This is fictional sealed-stock trading; it adds no drug manufacture or real-world supply process.

There are up to three crew actions per campaign Watch day. Stock purchasing, contract acceptance/fulfilment and contact meetings consume actions. A new day refreshes the budget on the next crew action. Staff payroll can be paid once per Watch day. Offline wall-clock time does not run payroll, generate sales or refresh buyers.

Contacts persist meeting count, Trust and last-seen Watch time. Local Trust, Rival Pressure and Suspicion are bounded 0–6 and changes are receipted. Suspicion is separate from core Heat. GM-authored clock changes require a visible reason. No automatic police/chase/faction consequences are inferred from a ledger entry.

## 3. Club nights and bars

Night suggestions include Bangers & Cash, No Dough, Just Show, Dead Air, Live Wires, Till the Wheels Come Off and Pint of No Return. Event authoring chooses name, doors relative to the current Watch, duration, ticket price, capacity and upfront costs. Event capacity cannot exceed the business's configured capacity. Overlapping scheduled nights at the same business are rejected.

An event moves from scheduled to closed or cancelled. It stores individual bearer tickets, a waitlist, receipts, refunds, cost and final net. Each character may hold one non-refunded ticket per event. Once capacity is reached, a new buyer joins the waitlist without being charged. After a place opens, the waiting character deliberately retries; the module does not debit them silently. This initial version does not offer remote automated waitlist notifications.

The entire ticket receipt is reserved until event closeout or refund. Refundable tickets cannot finance stock, payroll or profit withdrawal. Voluntary refunds are available before doors for unused tickets. Admission is allowed once, only between doors and end time, by a manager beside the business counter. Cancelling an event automatically refunds every outstanding ticket, including admitted bearers if the GM cancels mid-event. Cancellation cannot be repeated to pay again. Postponement is allowed before the original doors, requires a conflict-free new time and preserves ticket identity. Close books is allowed only after the end and releases remaining refund reserves once.

Event net is ticket receipts minus refunds and explicitly booked costs. Retail bar sales remain separate business ledger lines. The overall treasury includes them exactly once; the event does not invent a second “bar income” payout. Payroll is also a separate actual expense. Decide whether staff costs belong in upfront booking costs or later payroll rather than entering the same real expense twice.

Admission records are receipts, not a physical force field. Core walls, doors, guards and credential policies continue to govern movement. A ticket cannot by itself force an unrelated venue door open. DJ, dancing, karaoke and social activity sessions can run during an event; automatic performance-score-to-popularity conversion remains a later authored bridge.

## 4. Original Scene pack

The five maps are original SVG backgrounds plus Foundry Scene JSON, actual Walls/Doors where appropriate, entry coordinates, activity Token placements and GM-installed entrances/exits. They use a 100-pixel grid. The repeatable generator is `generate-maps.mjs`; source definitions are in `module/maps.mjs`. They can be edited as ordinary Scenes after installation.

| Map | Size | Intended anchor | Included spaces and play |
|---|---:|---|---|
| The Insert Inn | 3200 × 2400 | HC8 | Cabinet floor, tournament booths, café, repair area, staff room, office, accessible WC, loading area; Pong, eleven classics, darts, table games, bar/business and curios |
| Bowl Movement — Third Half Lanes | 2800 × 2000 | LY5 | Four physically separated lanes and common shoe bar/lounge; four bowling props and leisure counter |
| Par for the Curse | 3200 × 2400 | BF8 | Six labelled greens, tees, cups and collision obstacles: Deposit Required, Council Tax, Ring Road, Rent Rise, Service Charge, Final Notice |
| Court in the Act | 3000 × 2200 | HM1/HM6 | Basketball court, training area, community pavilion, keepie-uppy and triathlon start |
| Deuce Estate | 3000 × 2200 | ON2/CG6 | Two fenced tennis courts with operable open gates and accessible pavilion |

The installer creates missing Scenes and props only, identified by stable keys. It preserves existing moved props and does not redraw the user's imported city. A one-click setup links all five to the currently open Scene for review. Those are setup entrances, not a claim that all five canonically occupy that street. Move or reconfigure entrances to the recommended anchors. The API accepts `anchorSceneId`; the API caller can install without automatic entrances and author links separately. This first map pack supplies readable vector scenery rather than premium painted battle maps or finished cinematic lighting.

Interior/course scenery supports roleplay and positioning. Bowling, golf, tennis and basketball still resolve through their labelled Character Play rules. The maps do not turn those activities into a physics simulation, and visiting a painted hole does not fabricate a mission checkpoint proof.

### Safe movement between Scenes

Entrance Tokens are registered by the GM. On an owned PC's command, the GM checks range, line obstruction, elevation, linked Actor identity and destination. It chooses a free entry square within the destination bounds and avoids crossing closed wall segments from the entry point. If the entrance is crowded, transfer is refused rather than stacking characters invisibly.

A registered GM-only travel receipt records original scene/token, character, destination, target coordinate and predetermined new Token ID. The destination Token is created from the original Token's data with the same linked Actor. Only then is the original removed. Recovery checks the actual Actor identity of both Tokens before deleting anything. Reload/retry therefore does not create another linked copy or reset cash and kit. Player-editable Actor flags are not trusted transfer instructions. The requesting client views the destination after completion. Existing Smoke street travel, movement, chases and NPC context behavior are not replaced.

## 5. Network arcade protocol

All twelve direct cabinets now support GM-hosted sessions. Pong supports one PC versus the local AI or two PCs on opposing paddles. The other eleven support one player or two-player crew controls over a shared game state and shared score. This is explicitly cooperative shared control, not twelve independently authored two-avatar engines. Local practice remains available and separate.

### Trust boundary and transport

Clients submit controls, never position, points, elapsed time or a winning claim. Inputs travel through an owned Actor update, using Foundry's actual updater user ID. The GM checks Actor ownership, registered session, seat membership, running phase, authority epoch and increasing sequence. Input accepts only the named direction/action booleans and bounded pointer/click geometry. Requests faster than 40 ms are discarded. A missing input heartbeat for 750 ms becomes neutral controls. Losing focus and closing the cabinet releases control; it does not forfeit or pay out.

This release intentionally uses Foundry Document replication instead of unauthenticated module-socket snapshots. Input updates are nominally 10 Hz per active client and public snapshots 10 Hz per cabinet. Only the GM may update registered public snapshot Journals; other users have Observer permission. That produces more database/network traffic than a future authenticated socket relay, but avoids treating a forged client socket payload as an authoritative score. The module manifest does not require a custom socket channel.

The GM advances six fixed 1/60-second simulation steps per broadcast pump. Client `dt` and clock values are ignored. A slow host slows play instead of accepting unbounded catch-up time. Rendering runs in each client's animation frame loop using the last authoritative snapshot. This is a functional replication implementation, not a claim of measured competitive latency or production-grade prediction/reconciliation on Forge. Measure those before raising tick rate or allowing wagered real-time matches.

### Replay, pause and recovery

A run stores engine version, cabinet type, initial seed, deterministic RNG state, tick, game state and a change-compressed input trace. The same initialization and fixed steps replay that trace. Completion requires exact final state and RNG equality. Altering a stored score or position without a matching trace fails verification. Scores cannot modify campaign money. Runs stop at 10,800 ticks (three simulation minutes), or an engine's earlier terminal result.

Only the active GM advances sessions. A serialized arcade queue prevents command and tick mutations from interleaving on that host. Watch pause pauses network play. Periodic private checkpoints occur every 120 simulation ticks, with immediate writes for phase changes and completion. Abrupt host loss can roll back at most the uncheckpointed simulation segment; it does not roll back campaign cash because these sessions are free. On reload or GM authority change, active sessions acquire a fresh epoch and pause. The host explicitly resumes the saved checkpoint; old epoch inputs cannot control the resumed run.

The spectator window has no control seat. A registered public snapshot exposes only the game board, names, phase, tick and verification status; seed and full trace remain in GM truth. A persistent verified score list derives from completed, registered, verified sessions. It is a cabinet result history, not an economy faucet. Different games' scores should be compared within the same cabinet rules version.

### Paddle & Prejudice tournaments

Free Pong knockout tournaments persist registrations, bracket rounds, byes, match proof and winner. The GM authors a tournament at a Pong prop. Two to sixteen characters register. Host or GM closes registration; registration order deterministically defines the bracket, with first entrants receiving required byes. This is transparent seeding, not a claim of cryptographic random fairness.

Each assigned player may create their next match at that cabinet. Only the assigned opponent can join its second seat; both must join before start. Normal authoritative Pong runs the match. The bracket advances only from an exact verified replay and a non-tied result. Duplicate completion cannot advance twice. A tied time cap requires a replay. Abandoned matches may be replayed; the module does not fabricate forfeits or award prizes. The next round is created after all matches in the current round resolve. Paid entry, sponsored awards, elimination in other cabinets and tournament staff moderation remain future extensions with separate escrow requirements.

## 6. Acceptance and completion gates

The added automated checks cover: business role controls; protected refunds/capacity/waitlist; once-only admission/payroll; finite offers and reserved lots; witnessed delivery and escrow restitution; daily crew budgets; share rounding; private projections; staged interrupted cash recovery; forged Journal rejection; all twelve deterministic arcade replays and tamper rejection; second human Pong paddle; checkpoint continuation; authenticated controls; GM epoch handoff; tournament byes/advancement; valid map assets and navigable prop approaches.

Browser checks exercise the actual production UI against explicit Foundry stand-ins: create/deposit/book/ticket/cancel-refund; install five Scenes and props; create/start/control/pause a live cabinet; author a tournament; narrow viewport. These are not multi-browser live-server measurements.

Before a stable release, run a real Foundry 14 world and a Forge import with a GM, two separate player accounts and a spectator. Verify: document ownership enforcement; private hand and business visibility; movement and original context menu regression; Scene background loading and entry recovery; two-seat Pong under delay, packet loss and focus changes; all other shared cabinets; active-GM disconnect/reload; persistence across server restart; database load during several simultaneous cabinets; event sellout/refund under concurrent clicks; missing Actor recovery; and Watch pause versus wall time. Record actual latency and update bandwidth. Keep real-time gambling disabled until its economic/latency policy has a separate tested design.

The full original plan still contains work beyond these three domains: complete sporting physics and long rules variants, all twelve compendium missions, automatic mission/faction bridges, authored audio and finished illustration, public extension registry, production hosting/update URLs and live acceptance. Those remain explicit release gates. A complete engineering plan and runnable expansion are supplied; a fully playtested M8 production release is not claimed.
