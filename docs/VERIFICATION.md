# Verification — 0.2.0-alpha.1

Build date: 23 October 2026. Target: installable The Smoke 0.5.27-rc.3 / Foundry 14.

## Automated module checks

**137 tests passed, 0 failed.** Node 24.19.0.

Coverage includes full finite game playthrough fixtures; exact slot enumeration (1,000 combinations, 88.7% expected total return); roulette payout/zero checks; blackjack reserve/refund arithmetic; poker hand evaluation and side-pot conservation; darts bust/double-out; bowling bonus scoring; hidden-information projection; valid puzzle generation; direct cabinet state/physics bounds; and guarded action/stat mapping.

Runtime tests use explicit Foundry stand-ins with the actual production session/ledger code. They cover actual updater identity, two-PC consent and funded darts settlement, duplicate commands, stale revisions, wrong seats, an injected failure between participant debits, recovery without double debit, compensating refunds, campaign-versus-practice isolation, private owner-only Journal projections, physical reach/walls/elevation/linked tokens, and stock consumption before a once-only sale payment with no drug high.

## Browser checks

The actual UI and canvas modules were loaded in Chromium with explicitly mocked Foundry APIs, not a screenshot-only replacement. Checks passed for:

- 55 catalogue buttons and all 55 activity state renderers.
- Right-click action menu and the Games & Events route.
- GM bank funding and a paid fruit-machine run through its receipt.
- A separate new session after completing a prior game.
- Darts controls and 60-point scoring feedback.
- A 420-pixel viewport without horizontal page overflow.
- Pong rendering/keyboard controls and all eleven additional direct cabinet renderers.
- No uncaught browser JavaScript errors during this route.

Screens were inspected at wide and narrow sizes. Browser screenshots are internal QA material and are not included in this package.

## Smoke baseline

All **76 bundled Smoke rc.3 test suites passed** on the unchanged installed-release source. The module does not replace or modify those source files. This confirms the isolated baseline and is not a claim that all 76 suites exercised the module together with a running system.

The source baseline is the release ZIP whose SHA-256 is:

`4d625437fd5815b92512fff50148ae6c44f797793f0a202df41938c08607353a`

The tagged Git tree differs from that asset. The adapter intentionally targets the installable ZIP’s APIs, not the stale tagged files.

## Package checks

Manifest version and ID, entry files, local imports, JavaScript syntax, original SVG assets and all 55 catalogue references are checked by `scripts-check.mjs`. The archive is verified for a single correctly named module folder, one module.json, no nested ZIP/node_modules, no unsafe paths and valid CRCs. Per-file hashes are included in FILE-HASHES.sha256.

## Not established by these checks

No licensed live Foundry or hosted Forge world was available. Actual Foundry server permission enforcement, Document update timing, concurrent connected browsers, active-GM handover, Forge package import/caching, real scene wall/furniture alignment and interactions with other third-party modules remain live acceptance tasks. The UI’s mocked browser pass does not establish those properties.

The original full design is not implemented. See IMPLEMENTATION-STATUS.md for reduced game rules and remaining mission/production gates. Persistent businesses, five maps and network arcade play have now been added; their exact capabilities and limits are in AFTER-HOURS-EXPANSION.md.


## 0.2.0 expansion evidence

New suites cover business permissions, finance approval, ticket capacity and reserved refunds, admission, event closeout, finite stock and delivery escrow, private customer projections, Watch-day payroll/crew budgets, zero-share rounding, all twelve deterministic replay engines and tamper rejection, two-human Pong input, serialized RNG continuation, map Scene data and reachable approaches, GM authority handoff, fake Journal rejection and persistent knockout brackets. A staged business cash-write failure was recovered without duplicate debit.

The expansion browser flow passed business creation/deposit/event booking/ticket/cancellation refund, installation of all five Scenes and their physical props/links, linked-PC entry and return, live Pong authority ticks and keyboard input, pause, persistent tournament authoring and a 420-pixel business layout. Screens were inspected. All browser APIs for Foundry are stand-ins; these checks do not establish live server permission enforcement, real network latency or Forge database load.

The latest GitHub release was rechecked during this expansion build: v0.5.27-rc.3, published 2026-10-23T09:26:35Z. The unchanged core baseline's 76-suite result above is retained from the prior build, not represented as rerun during this expansion.
