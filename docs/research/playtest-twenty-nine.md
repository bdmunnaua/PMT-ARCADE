# Twenty-Nine (29): playtest report

Date: 2026-10-10. Target: the local dev stack only (API `localhost:8787` with wrangler and local D1, web `localhost:5173` with the Vite proxy for `/api` and the WebSockets). No project source was changed, and production was never touched.

## 1. What was run

The driver scripts live outside the repo, in `C:\Users\Asus\AppData\Local\Temp\claude\playtest29\` (`lib.mjs`, `table.mjs`, `run-*.mjs`, `rules-test.mjs`). They use Node 22's built-in `fetch` and `WebSocket` and go through the Vite proxy (`ws://localhost:5173/api/realtime/connect`), the same path the browser uses.

- **4 people at one table.** Each player has their own dev identity, their own realtime ticket and their own socket. Each one decides **only from their own view**:
  - follow suit
  - win tricks that hold points, and feed points to a partner who is winning
  - lead a jack
  - ask for trump when void and the trick holds points
  - show the marriage when the view says `canShowPair`

  The think time is 60–180 ms, or 1.5 s for the "returning player".
- **A referee watches every message.** It raises an issue for any of these:
  - a card in a view that is not in that player's own hand, the current trick or the last trick
  - the hidden trump or the 7th card in any view except the bidder's
  - `hands`, `pending` or `deck` keys in a view
  - turn order that is not seat+1
  - a first bidder or first lead other than dealer+1
  - a dealer that does not rotate by +1
  - a trick winner that disagrees with an independent rank/trump calculation
  - trick points that do not sum to 28
  - a made/failed flag that does not match the target
  - a game-score change that is not ±1 × multiplier
  - a thrown-in hand that changes the score
- **Rule-level checks** (`rules-test.mjs`, the rules module bundled with esbuild) cover hands that a secure shuffle almost never deals: opponents with no trump, the marriage boundaries, and so on.

| Run | Players | What happened |
|---|---|---|
| `pt29fa`, `pt29fb`, `pt29fc` | full matches, human-like play | 12 / 11 / 12 hands. One reached −6, two were ended by the 12-hand cap. Settled. |
| `pt29sa` (scenario) | scripted | Hand 1: everyone passes. Hand 2: 7th card with double and redouble, nobody asks. Hand 3: plain trump, nobody asks. Hand 4: the asker must trump, plus an illegal-card probe. Hand 5: a player goes silent. Hand 6: a disconnect and reconnect. Then `POST /leave` during play and a `{t:'forfeit'}`. Probes for out-of-turn moves and bids of 15 and 29. |
| `pt29ma`–`pt29md` | marriage focus | Bids alternate 17 and 20, and every K+Q holder tries `pair`. Probes for the bidder's partner choosing trump and for a double from the bidding team. One match was a **draw** (−2/−2), which was refunded. |
| `pt29za` | walk-away | One player closes the app for good in hand 2. |
| `pt29ka` | AFK and return | A player misses 3 turns, then comes back and plays at a normal human speed. |
| `pt29pa` | start-up probe | What the first 3 players see while waiting for the 4th, the seating, and a forfeit right after the deal. |

Totals: **11 matches, about 120 hands, roughly 17,000 per-player state messages checked** (7,261 of them were counted in the runs that logged a total).

### Verified OK

These were checked live unless marked otherwise.

- **Secrecy.** No view or event ever held another player's card or the hidden trump. Only the bidder sees the trump, the bidder's partner does not, and nobody sees the `pending` second four. A non-participant gets `403` on the room ticket, and a player gets `403` on a ticket for a room that is not full yet.
- **Turn order.** Bidding and play go seat → seat+1 every time.
  - The client draws seat+1 on the **right** (`CardTable.tsx` `slotOf` gives relative seat 1 → slot 3 = right), so turns run anticlockwise as at a real table.
  - The dealer rotates by +1 each deal, thrown-in deals included.
  - Dealer+1 bids first and leads the first trick, and the winner of each trick leads the next.
- **Everyone passes.** The hand is thrown in (`ALL_PASS`), the score does not change, and the next dealer deals after 5 s.
- **7th card.** Trump is the suit of the 3rd card of the bidder's second four. If nobody asks, the bidder's last card is the face-down card, it counts as trump and the hand is scored. Live: bid 16 with redouble, made, **+4**.
- **Double / redouble.** An opponent doubles, then the bidder redoubles (×4). The bidder's partner gets `Not your decision` when trying to double or redouble.
- **Nobody asks** (plain trump): the hand is thrown in as `NOT_ASKED`.
- **Opponents without trump, or only the 7:** the hand is thrown in as `NO_OPPONENT_TRUMP` (rule-level check).
- **Marriage.**
  - Bidding team at bid 17: refused live (`No pair to show`), target unchanged.
  - Bidding team at bid 20: target 16. Bidding team at bid 22: 18 (rule-level). Bidding team at bid 19: 16, clamped (rule-level).
  - Opponents at bid 20: target 24. Opponents at bid 26: capped at 28 (rule-level).
  - The marriage is refused until a trick has finished after the reveal, then accepted.
- **Asker must trump.** After asking, `legal` holds only trumps. An illegal non-trump was refused with `That card is not allowed`.
- **Validation.**
  - A move out of turn gets `Not your turn`.
  - Bids of 15 and 29 get `Bid between 16 and 28`.
  - The bidder's partner choosing trump gets `Only the bidder chooses trump`.
  - An equal bid is refused.
- **Timers.** 20.0 s per action and a 5.0 s pause between hands (measured). An idle player is auto-played at about 20.7 s.
- **Disconnect and reconnect.** The other players' presence shows `connected:false` with a 90 s deadline. The player reconnects with a new ticket, gets the full current view at once (same hand), and presence goes back to all connected.
- **Settlement.**
  - Win: both winners get a payout of 1,980 (net +980 each), and the losers lose 1,000. Fee 40, pot 4,000. Match status `SETTLED`.
  - Forfeit: the forfeiting team loses and the other team is paid at once.
  - Draw: status `DRAW`, full refund, no fee.
  - `POST /api/matches/:id/leave` during play is refused with `409` (`You can only leave a room before it is full`).

Note on the brief: `GET /api/wallet` returns 404. The real endpoint is `GET /api/me/wallet` (as in `docs/API.md`).

## 2. Bugs

Severity: **High** = money or fairness at risk for many players. **Medium** = a wrong outcome or a fairness gap in a specific situation. **Low** = cosmetic or confusing.

### B1 — The 7th-card bidder sees the trump (and one of their second four cards) before the deal and before deciding on redouble. Medium

- **Steps:**
  1. Win the bid.
  2. Choose `{action:'trump', seventh:true}`.
  3. In phase `DOUBLE` (the second four are not dealt yet), the bidder's view has `trump:'H'` and `trumpCard:'JH'`.
  4. The UI prints "Trump: ♥ Hearts — 7th card J♥ (only you know it)".
- **Expected:** the 7th card is a *blind* choice ("without seeing it first", research §a.7). At least until the second four are dealt, nobody (the bidder included) should know which card or suit it is, and certainly not while the bidder decides whether to redouble.
- **Actual:** the bidder sees the card and the suit at once. The bidder gets a peek at one future card and redoubles with knowledge they should not have.
- **Cause:** `packages/games/src/twenty-nine/module.ts:155` (`seesTrump` includes the bidder in every phase) and `:175` (`trumpCard` is sent to the bidder in every phase). `chooseTrump` sets `s.trump` from `pending` right away (`rules.ts`, `chooseTrump`).
- **Fix idea:** while `seventh && phase in (TRUMP, DOUBLE)`, send `trump:null, trumpCard:null` to the bidder too. Whether the bidder may look at the card after the deal is a house-rule question; most BD apps let the bidder see it then.

### B2 — Walking away never forfeits; the absent player is auto-played at 0.8 s for the rest of the match. Medium

- **Steps:**
  1. A player closes the app in hand 2 (`pt29za`).
  2. Presence shows `connected:false` with a 90 s reconnect deadline.
  3. At 90 s nothing happens.
  4. After 3 missed turns, every action of that seat is auto-played after about 0.8 s (they always pass in bidding and always play their lowest card).
  5. The match ran all 12 hands, about 4 more minutes, and the team with the absent player lost: their partner's stake was gone too.
- **Expected:** `docs/GAMES.md` says "A player who leaves forfeits for the team." At a real table, if someone gets up and does not come back, the game stops.
- **Actual:**
  - `disconnectPolicy: { reconnectWindowMs: 90_000, onTimeout: 'MODULE' }` (`module.ts:78`) with `handleDisconnect: (state) => ({ state })` (`module.ts:148`). Expiry is a no-op.
  - The 29 client has **no Leave/Forfeit button**: only `ChessClient.tsx:210` sends `{t:'forfeit'}`. `/leave` is refused once the room is full.
  - So the only real way to "leave" is to close the app and become a 0.8 s autoplayer.
  - Side effect: an absent player's team can still *win* and be paid if the partner carries them.
- **Fix idea:**
  - Choose a policy: forfeit for the team when the reconnect window expires, or a "replace with 🤖" vote.
  - Add a confirmed "Leave table (your team loses)" button to the 29 client that sends `{t:'forfeit'}`.
  - Show the reconnect countdown: `reconnectDeadline` is not rendered anywhere in the web app today.

### B3 — A returning player's moves are refused, and a late move can land on a later turn. Low–Medium

- **Steps:**
  1. A player misses 3 turns (`pt29ka`).
  2. Their turn deadline drops to 0.8 s (`FAST_MS`, `module.ts:27`, `:48`).
  3. They come back and tap at a normal speed (~1.5 s).
  4. Their first two moves were refused with `That card is not allowed`: the server had already auto-played, and the stale card no longer fitted the turn the move landed on. The counter only resets on a move that arrives in time (`module.ts:122`).
- **Expected:** someone who comes back from a phone call gets their seat back on the next turn.
- **Actual:** they have to win a race against a 0.8 s timer. Moves also carry no turn or sequence number (`{t:'move', data}`), so a late tap on a card that is still legal in the *next* trick would be applied there, which is not what the player meant. This follows from the code; it was not seen live.
- **Fix idea:**
  - Any client message from the player (or the socket being connected and focused) should reset `timeouts`; or use the fast timer only while the player is disconnected.
  - Add a `turnId` or state version to moves and drop stale ones.

### B4 — Before the match starts, players see "Hand 0 · Hand finished — next deal coming". Low

- **Steps:** connect 3 of the 4 players. Their view is `phase:'HAND_END', handNumber:0, deadline:null` until the 4th player connects (`pt29pa`).
- **Expected:** "Waiting for all four players to sit down…"
- **Cause:** `rules.ts:99` (`newTwentyNine` starts in `HAND_END`) and `TwentyNineClient.tsx:37`. The client's waiting text only appears when `view` is null.
- **Fix idea:** a `WAITING` phase, or have the client treat `handNumber === 0` as waiting.

### B5 — Hand results, marriages, the asker and doubles are never announced. Low (UX), but very noticeable

- During the 5 s `HAND_END` pause the client only says "Hand finished — next deal coming" (`TwentyNineClient.tsx:37`). It never says "Bidder made 21 of 21 → +1" or "failed 17/20 → −2 (doubled)", although `history` is in every view.
- `pairShown` is never rendered. The only sign of a marriage is the target number in the header changing silently.
- The server broadcasts `{kind:'trump_revealed', by}`, but the client ignores it, so nobody learns *who* asked for trump.
- Who doubled or redoubled is not shown, only "· doubled ×2".

### B6 — The 7th-card help text contradicts itself. Low

`TwentyNineClient.tsx:138` says "You keep all your cards. The 7th card sets your next card aside face down…". With the 7th card, one card *is* set aside: the bidder plays 7 cards until the reveal.

### B7 — Rule questions to confirm with BD players (not proven bugs)

1. **A trump discarded *before* the call counts as trump once someone asks later in the same trick** (`rules.ts:331` uses `trumpRevealed` at the end of the trick).
   - Seen live in `pt29sa` hand 2: A♣ led, the bidder silently discarded 9♥ (trump), the next player asked and played K♥, and the bidder's 9♥ won.
   - Many tables say trumps have power only from the call onwards.
2. **The bidder may discard without revealing when void** (`canReveal` and `legalCards`). Pagat-BD says the bidder must reveal in that case.
3. **No 7th-card annulment.** The research's annul rule (§a.17d: the bidder holds no point-scoring trump besides the 7th card) is not implemented. In the rule test the bidder held only the 7♣ in clubs and the hand was still played.
4. **An asker whose only trumps are K+Q must play one of them in the reveal trick, so they can never show that marriage.** The marriage is only allowed after the reveal trick ends. Ask whether BD tables let you announce the marriage together with the call.
5. **No "আছি"/ditto equal bid.** A bid equal to the current bid is refused. This is fine for an app, but home players will try it.

## 3. "Feel" notes: would this feel like a real Bangladeshi 29 table?

- **Seating and direction feel right.** The next player is on your right, the dealer rotates to the right, and the player on the dealer's right speaks and leads first. Card ranks and points are right.
- **The 12-hand cap decides most matches, and nobody is told about it.**
  - Of 8 matches that were not forfeited, only 2 reached ±6.
  - Five were decided by "higher score after 12 played hands", including "you won at −2 vs −4" (`pt29mb`), and one was a draw.
  - A real table plays until someone reaches 6 (the red and black 6 cards).
  - The UI never shows "hand 7 of 12" or that a cap exists. The header's "Hand N" counts thrown-in deals (`handNumber`), while the cap counts played hands (`history.length`, `rules.ts:374`), so even the visible number misleads.
  - Suggestion: show "Played 7/12" and explain the cap; or raise it, or allow it only as a time-limit option.
- **The double prompt slows every hand.** Each hand both opponents get a modal "Double? (×2)" with a 20 s timer. Unless they tap "No", that is up to 40 s of dead time per hand before the second four are dealt. At a real table nobody says anything and the deal continues. Suggestion: a 5–8 s timer that defaults to "No", or one shared prompt for both opponents at the same time.
- **20 s for everything.** That is fine for card play, but long for trump choice and bidding on phones, and with 4 humans a hand can drag. A shorter timer for bids and double prompts (8–10 s) with 20 s for card play would match the apps BD players know.
- **The 0.8 s "idle" mode after 3 misses is harsh** (see B3). One phone call and you lose your seat in practice.
- **The hand result needs a moment.** Players expect the "made / failed" moment: bidder's points vs target, the 6-card score moving, and a voice line or chime. The 5 s pause exists, but there is nothing in it (B5).
- **Announcements are what make 29 social.** At a real table people call out "কালার দেখান!", "ম্যারেজ!", "ডাবল!" and everyone sees who said it. Right now the trump simply appears in the header and the target changes silently. Suggestion: a toast with the player's name and an animation of the trump indicator turning face up.
- **Language.** Only the buttons have Bangla ("কালার দেখান", "ম্যারেজ", "সপ্তম তাস"). The status lines are English only ("Your bid", "Double the bid?"). BD players say পাস, ডাবল, রিডাবল, রং: offer a Bangla UI.
- **Leaving.** There is no way to say "I have to go". Leaving means closing the app, after which your partner plays alongside a robot that always passes (B2). This will cause disputes, because the partner loses money for someone else's exit.
- **Pacing at human speed.** Our human-speed estimate (each person 2–4 s per card, 5–10 s per bid) is roughly 1.5–2.5 min per hand, so 12 hands take 20–30 min. That is normal for 29, but only if the double prompt and the idle timers are tightened as above.

## 4. Suggestions, in priority order

1. Make the 7th card blind until the deal, at the very least during the double/redouble window (B1).
2. Choose and implement what leaving means: a forfeit button in the 29 client, and forfeit or a bot vote when the reconnect window expires (B2). Show the reconnect countdown.
3. Let a returning player take their seat back (reset the idle counter on any message), and add a turn id to moves (B3).
4. Show the hand result, the marriage, the asker and the double in the UI, using `history`, `pairShown` and the existing `trump_revealed` broadcast (B5). Show "played N/12".
5. Shorten the double/bid timers and default "No" for double.
6. Fix the waiting screen (B4) and the 7th-card text (B6).
7. Ask a few BD players about the B7 items, especially early trumps in the reveal trick and whether the bidder must reveal.

## 5. Reproducing

```
cd C:\Users\Asus\AppData\Local\Temp\claude\playtest29
node run-full.mjs   pt29xx   # full match, human-like play, referee checks; writes out-pt29xx.json
node run-scen.mjs   pt29yy   # all-pass, 7th+double+redouble+no-ask, not-asked, asker-must-trump, timeout, reconnect, leave/forfeit
node run-marriage.mjs pt29zz # marriage ≤18 vs >18, partner trump/double probes
node run-zombie.mjs pt29ww   # player walks away
node run-afk.mjs    pt29vv   # player misses 3 turns then returns
node rules-test.mjs          # rule-level: no-opponent-trump, marriage limits, asker must trump, 7th card, redouble
```

Each run needs a new prefix (the scripts create users `<prefix>a`–`<prefix>d` and fund them through `wrangler d1 execute --local`).

Referee false alarms already accounted for: the "HAND_END without history" line at the start of each run is B4. The one "trick winner" mismatch in a `NOT_ASKED` hand comes from the throw-in setting `trumpRevealed` after the last trick. The server scored that trick correctly with no trump.
