# Call Bridge playtest (local dev), 2026-10-10

Tested against the local servers only (API `localhost:8787` with wrangler dev and local D1). Nothing on pmtarcade.com was touched and no project source was changed. The driver scripts are outside the repo in `C:\Users\Asus\AppData\Local\Temp\claude\playtestcb\`:

| Script | Purpose |
|---|---|
| `lib.mjs` | REST and realtime client, the "human" brain (calls from hand strength, plays to make the call or call+1 and dumps high cards once it has enough), and a separate copy of the spec's rules used for checking |
| `table.mjs` | Puts 4 seats at one table. Each seat acts only on its own `state` view. A separate referee reads every view and checks it against the spec (legal cards, trick winners, turn order, dealer rotation, first call and first lead, round scores, totals, winner or draw, 52-card deal, a spade in every hand, secrecy) |
| `s1_full.mjs` | 4 people play a full 5-round match, with rule probes and wallet checks |
| `s3.mjs timeout\|disconnect\|forfeit\|forfeit3` | An idle player, a dropped connection and reconnect, a forfeit mid-game, and three forfeits |
| `s4_bots.mjs` | 1 person plus 3 bots (`POST /api/matches/:id/bots`). Each bot's hand is rebuilt from the cards it played, after the round, to judge its calls |
| `s5_edge.mjs` | A forfeited player keeps sending moves; an idle player comes back with a fast (300 ms) reaction |
| `sim.mjs` | Offline Monte Carlo over the real `rules.ts` (bundled with esbuild, read-only): 3,000 games per setup |

## What was run

| Run | Result | Referee issues |
|---|---|---|
| 4 people, full match ×3 (`s1` a/b/c) | 2 draws (17–17 tie and 8–8 tie, everyone refunded) and 1 win (winner +2,960, losers −1,000, fee 40) | none |
| Idle player (misses all of round 1) | Auto-played. After 3 misses the turn time drops to 0.8 s **for the rest of the match** (see B1) | none |
| Disconnect 45 s mid-round, then reconnect | Fresh view on reconnect (hand 11→9, the server played 2 cards for them), the player carried on, match settled | none |
| Forfeit in round 2 (`{t:'forfeit'}`) | Auto-played at 0.8 s, could not win (scored 70, ranked out), result LOSS | none |
| 3 forfeits in round 1 | Last player won at once (scores all 0), settled WIN 3,960 | none |
| 1 person + 3 bots ×2 | The person won both. Bots made only 12 of 30 calls | none |
| Forfeited player keeps playing / fast return | Moves still accepted after the forfeit (B4). A 300 ms reaction does win the seat back | none |

Verified correct in every live game (about 330 tricks, 1,300+ views):
- **Calls:** 1, 0, −2, 9, 13 and 2.5 are refused with "Call between 2 and 8". A call out of turn gets "Not your call", and calling during play is refused.
- **Following suit:** a low card of the led suit is accepted. Playing an off-suit card while holding the led suit is refused.
- **Void in the led suit:** a spade is forced (any spade if nobody has trumped yet, otherwise one that beats the trump). If no spade can beat it, any card is allowed. The server's `legal` list matched the spec in every turn tested. Cards not in hand, garbage card codes and out-of-turn plays are refused.
- **Trick winners:** all correct, and the winner always led the next trick.
- **Scoring:** call or call+1 gives +call; anything else gives −call (8 → +13 is in the code; no live call of 8 happened). Every round's delta matched, and totals equalled the sum of the history.
- **Turn order and dealer:** turns go seat → seat+1. The dealer rotates 0,1,2,3,0, and the first call and first lead are both dealer+1.
- **Deal:** each deal is exactly 52 distinct cards and every hand has a spade.
- **Secrecy:** no view holds another player's cards (only `handCounts`), `legal` is empty when it isn't your turn, and the match REST DTO holds no game state.
- **Settlement:** pot 4,000, fee 1% = 40, winner gets 3,960 (net +2,960). A draw refunds everyone in full with no fee. Match status ends SETTLED or DRAW, with per-player result and payout.
- **Bots:** a person who beats bots gets the bot money as **BONUS** (2,960 bonus, stake back to AVAILABLE), which matches `services/bots.ts`.

## Bugs and problems

### B1: after 3 missed turns a player is auto-played for the rest of the match and in practice cannot get their seat back (High)
- **Repro:** a player misses 3 turns in a row, for example a phone call during round 1 (`s3.mjs timeout`).
- **Expected:** a real table waits for someone who comes back. The app should give them back normal turns, or at least a clear "I'm back" button.
- **Actual:** from the 4th turn every turn of theirs (calls included) has a 0.8 s deadline until the end of the game. `timeouts` only resets when they send a move inside that 0.8 s. A returning player with a 2 s reaction got **0 of 56** turns back over rounds 2–5. With a 300 ms bot-like reaction they got all of them back, so a person can't realistically do it. The view does not expose `timeouts`, so the UI can't explain what is happening. The player just sees a timer of "1s".
- **Where:** `packages/games/src/call-bridge/module.ts:30` (`timeouts >= CB_MAX_TIMEOUTS ? FORFEITED_TURN_MS`), `:67` (reset only on a move).
- **Fix idea:** keep fast auto-play while they are away, but reset `timeouts` on reconnect or on any message (a `{action:'back'}` or a ping from the client). Also send `autoPlayed[]` in the view and show "Auto-playing — tap to take back your seat".

### B2: auto-play for an idle or disconnected person plays its lowest card, not the "make your call" bot logic (Medium)
- **Expected:** someone whose network dropped should be played sensibly (at least as well as the 🤖 bots).
- **Actual:** idle and forfeited seats use `autoCard`, which always plays the lowest legal card (`module.ts:40`). Its call comes from `autoBid` but it never tries to win it. In the simulation an auto-played seat at a table of 3 people won **6%** of games (fair share 25%) and made only 48% of calls, with 29% under. One mobile-data drop costs a player the match, which feels unfair in Bangladesh, where connections switch between Wi-Fi and mobile data all the time.
- **Fix:** use `botCard` for idle seats as well (keep `autoCard` for forfeited seats if you want).

### B3: 🤖 bots under-call badly, so they lose most rounds under the new call+1 scoring (Medium–High: money and feel)
- **Live:** over 2 matches and 30 bot rounds, bots made only 12 calls. 13 failed through **overtricks (≥ call+2)** and 5 through undertricks. Examples:
  - 3 side aces with Q-T-9-6 of spades → called 3, won 5.
  - A♠ Q♠ 9♠ 8♠ 3♠ with A♣ K♣ → called 3, won 7.
  - 6 spades including K♠ Q♠ → called 3, won 5.
- **Simulation:** with `autoBid` the bots call 2 in **83%** of rounds and lose 35% of rounds to overtricks. A plain hand-strength player against 3 bots wins **47%** of games (fair 25%) and makes 66% of calls against the bots' 51–55%.
- **Cause:** `autoBid` (`rules.ts:190`) counts only aces, K♠, and spades beyond 4. It ignores side kings, Q♠, the 4th spade and short suits that can ruff. With call+1 now the only safe band, under-calling is as costly as over-calling. `botCard` (`rules.ts:227`) tries to shed, but forced ruffs still give tricks.
- **Money impact:** a decent player is about +EV against bots (paid in BONUS PMT). The `bot_daily_loss_limit_tokens` cap will be reached quickly, and bots then show "resting".
- **Fix:** give bots a real estimator. For example: aces 1; K with ≥ 2 cards 0.7–1; Q♠ with ≥ 3 spades 0.7; each spade past 3 about 0.8; a void or singleton with ≥ 3 spades 0.4–0.8. Also lead low from long suits instead of an unguarded side K.
- **Small cleanup:** `rules.ts:241` `if (!needs) return …` sits inside a branch where `needs` is always true (dead code).

### B4: a forfeited player can keep playing cards (Low)
- **Repro:** send `{t:'forfeit'}`, then `{t:'move', data:{action:'play', card}}` on your turn (`s5_edge.mjs`).
- **Expected:** the seat belongs to the server after a forfeit.
- **Actual:** the move is accepted (hand 13→12 inside the 0.8 s auto window) and `timeouts` is reset. They can't win, but someone who has lost can still decide cards and affect others ("kingmaking").
- **Where:** `module.ts:59` `handleMessage` does not check `state.forfeited[player]`.

### B5: there is no in-game "Leave / Forfeit" for Call Bridge, and REST leave refuses a running game (Medium UX)
- `POST /api/matches/:id/leave` mid-game returns `INVALID_STATE_TRANSITION` ("You can only leave a room before it is full", `apps/api/src/services/settlement.ts:196`). For the creator it returns "The match has already started."
- The only way out is the websocket `{t:'forfeit'}`, but only `ChessClient.tsx` sends it. `CallBridgeClient.tsx` has no button, so a person who wants to quit just closes the app, and their seat drags through 3 × 20 s timeouts, which slows the other three.

### B6: no sign that someone is offline, forfeited or being auto-played (Medium UX)
`useGameRoom` receives `presence` and `reconnectDeadline`, and the view has `forfeited[]`, but nothing in `apps/web/src` displays them (grep finds no use of `.presence`, `reconnectDeadline` or `forfeited` in any .tsx). The others just watch a 20 s timer and don't know why. Real tables say "Rafi is offline (reconnecting 0:52)".

### B7: the Call Bridge screen is English-only (Medium for the BD audience)
`CallBridgeClient.tsx` has no `t()` calls, unlike `MatchDetail` and Aviator. The prompts ("Your call: how many tricks…", "Round 1 of 5 · ♠ spades are trump", "Score sheet", the rules text) and the server errors ("That card is not allowed", "Call between 2 and 8", "Not your call") always show in English, even with `lang=bn`.

### B8: a tie for first refunds everybody, including the clear losers, and it happens often (Medium, design)
2 of the 3 four-person live games ended in a draw (17–17 and 8–8 at the top). The simulation gives 8% draws with people and 13% with 4 bots. In those games the players on −3 and −9 got their stake back. At a Bangladeshi table the tied leaders share the winnings and the others still lose.
- **Suggestion:** split the pot (minus fee) among the tied leaders. Or use a tie-break such as most calls made, or the last-round score.

### Minor
- A call sent as a string (`"3"`) gets "Unknown action" rather than a call error (`module.ts:63`).
- The call picker keeps last round's number (`useState(2)` is never reset per round). It could default to the hand's suggested call.
- Test-harness note, not an app bug: running `wrangler d1 execute --local` while the dev server is writing gives `SQLITE_BUSY`, and the API returned a 500 with the raw D1 message in `error.details.message`. Check that production hides `details` for INTERNAL_ERROR.

## Feel notes (Bangladeshi players)
- **Pacing:** four quick players finish a 5-round match in about 2 minutes, and a realistic 3–5 s per card gives about 15 minutes, which is right for a Call Bridge sitting.
  - 20 s per card is generous. Apps such as Callbreak use about 10–15 s, and players on a good connection may find 20 s waits for a slow seat long. A 15 s timer with a "+10 s once per round" option would feel more natural.
  - Bot games take about 5 minutes (1.2 s per bot move plus a 5 s round pause), which feels like real people. Good.
- **Round end:** the 5 s pause with the score sheet open automatically works well. A bigger "Round 3: you called 4, won 4 → +4" banner would add to it.
- **Calls are visible** as `won/called` on every seat, as at a real table. Good. The hint "Win X or X+1 tricks to score +X" is very helpful under the new scoring.
- **Timer messages:** when auto-play kicks in (B1) the clock shows "1s" with no text. Add "Auto-played for you".
- **Bot winnings:** someone who beats bots sees "won 3,960" but receives 2,960 BONUS. Say clearly in the result toast that bot winnings are bonus PMT.
- **Disconnects:** these are the most common real-world problem on BD mobile data. Reconnect itself works well (a fresh view arrives within 1 s). B1, B2 and B6 are what make it feel bad.

## Suggestions, in priority order
1. Fix B1: reset `timeouts` when the player reconnects or taps, and show the auto-play state.
2. Use `botCard` for idle seats (B2) and improve `autoBid` (B3). Re-run `sim.mjs` until bot make-rate is about 65% and a person against 3 bots wins about 30–35%, not 47%.
3. Add a Forfeit button with confirmation to `CallBridgeClient` (B5), plus offline and auto-play badges on seats (B6).
4. Translate the Call Bridge screen and the server error strings (B7).
5. Decide the tie policy (B8). Splitting among tied leaders is closest to real play.
6. Reject moves from forfeited seats (B4).
