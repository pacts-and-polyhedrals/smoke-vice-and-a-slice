# Optional browser QA

Run from the module folder. Install Playwright as a development dependency and its Chromium browser, then run:

```bash
node tests/browser/browser.cjs
```

`VICE_BROWSER_PATH` can point at an existing Chromium executable. `CODEX_PRIMARY_RUNTIME_NODE_MODULES` can locate an environment-owned Playwright dependency.

The script serves this module over a temporary local HTTP server inside its own process. It checks the actual UI modules against explicit lightweight Foundry stand-ins. It is not a live Foundry/Forge test and does not verify Foundry Document permissions on a real server.

Checks: 55 menu items, right-click action menu, GM bank funding, paid fruit spin, separate new session after completing a game, darts controls/scoring, all 55 game projections, narrow-screen overflow and all 12 direct cabinet renderers. Diagnostic screenshots/results go to the temporary directory for local inspection. They are not shipped as deliverables.

Expansion checks: `node tests/browser/expansion.cjs` exercises persistent businesses, refundable tickets, five-Scene installation, entrance/return transfers, network Pong inputs/pause, tournament creation and narrow business layout. The final optional map image is internal visual QA.
