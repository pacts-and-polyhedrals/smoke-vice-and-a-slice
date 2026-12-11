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
