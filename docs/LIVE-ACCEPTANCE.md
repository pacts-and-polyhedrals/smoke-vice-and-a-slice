# Live acceptance before promoting this alpha

Use a copy of the campaign world for these integration checks.

1. Import ZIP, enable the module and reload GM plus two player clients on The Smoke 0.5.27-rc.14 (or newer) / Foundry 14. Confirm no startup error. On an older Smoke, confirm the module shows the "needs 0.5.27-rc.14 or newer" warning and stays off.
2. Install one venue preset. Check prop position, exit clearance, NPC/vehicle/counter menus and Shift editing. Existing core menus should behave as before.
3. As a non-GM, approach a prop, right-click, enter free darts, play, close and resume. Check an owned linked Actor is charged rather than a synthetic token copy.
4. Create a two-PC £5 pot. Both Ready, then start. Verify each debit, one-only payout, tie/concede handling and a refresh during the final result.
5. Give another player Observer access to a PC’s sheet. Confirm that player still cannot read that PC’s private card/dice Journal or submit its commands.
6. Fund £100. Verify slot paytable and a complete blackjack/roulette game; then run low on available bank funds and confirm new liability cannot be committed.
7. Disconnect/reconnect a player during a hand and the GM during a staged operation. Keep authority changes controlled; inspect recovery receipts. A window close is not a refund.
8. Test a fictional stock sale with one unit left. Check quantity/payment exactly once and no drug consumption/high. Try a stale/missing Item and inspect the review state.
9. Play the 12 local cabinets. Check sound-free, narrow-screen, keyboard, pause and focus-loss behaviour.
10. Check Watch pause, recorded/shared time and isolated auto mode. Games must not advance parallel activities twice or silently heal/clear conditions.
11. Run an existing mission, graffiti target, vehicle boarding/movement, police chase and combat turn. Confirm the existing movement/measurement, roll resolution and console flow remain intact.
12. Re-run preset installation. It should not duplicate props or move GM-adjusted tokens. Disable/reload the module and confirm core world behaviour continues.

Record exact Foundry build, other enabled modules, outcome and console error for each failed case. Do not label the package stable until these live results and remaining scope are resolved.

## 0.3.0 additions

- Right-click a prop as a player and as the GM. You should get The Smoke's action menu with the Vice & A Slice entries. Shift + right-click as the GM opens Foundry's HUD. Right-click on vehicles, stations, counters and Londoners is unchanged.
- Run a two-player network Pong for a minute while watching the server log or the Forge's activity. There should be no Actor updates per tick, and journal updates only on start, pause, finish and every 5 seconds. A spectator sees the game move smoothly.
- Disconnect the authority GM mid-cabinet. The cabinet pauses, a second GM takes over, and nothing rolls back.
- After a few finished games, confirm every module journal is in **Vice & A Slice — records**. Set Finished records kept to 5, run **Tidy finished records now**, and check that only older finished games and their views went. An unfinished lobby must stay.
- Type a stake in the hub while another player changes their Dough. The field should not be wiped.
