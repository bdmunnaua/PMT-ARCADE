# Installed games

| Slot | Game | Players | Type | Server rules | Browser client |
|---|---|---|---|---|---|
| game-01 | Ludo | 2–4 | room (PvP) | `packages/games/src/ludo/` | `apps/web/src/games/ludo/` |
| game-02 | Call Bridge | 4 | room (PvP, individual) | `packages/games/src/call-bridge/` | `apps/web/src/games/call-bridge/` |
| game-03 | Twenty-Nine (29) | 4 (2 v 2) | room (PvP, teams) | `packages/games/src/twenty-nine/` | `apps/web/src/games/twenty-nine/` |
| game-04 | Aviator | any | crash (house-banked) | `packages/games/src/aviator/` + `apps/api/src/durable/crash-game.ts` | `apps/web/src/games/aviator/` |
| game-05 | Carrom | 2 | room (PvP) | `packages/games/src/carrom/` | `apps/web/src/games/carrom/` |
| game-06 | Chess | 2 | room (PvP) | `packages/games/src/chess/` | `apps/web/src/games/chess/` |
| game-07 … 10 | free slots | | | | |
| game-07 | Hazari (হাজারী) | 4 | room (PvP, individual) | `packages/games/src/hazari/` | `apps/web/src/games/hazari/` |

Every room game is **server-authoritative**: dice, shuffles and physics run in the GameRoom Durable Object with a cryptographic random source; the browser only sends intentions (roll, play this card, shoot at this angle) and every move is validated. Outcomes go through `validateResult` and then the single settlement service (1% fee, exactly once).

**Look:** the tables are drawn in 3D with CSS 3D transforms (no WebGL, so they stay smooth on budget phones): tilted wooden boards with a visible edge, standing Ludo pawns and chess pieces, a tumbling dice cube, cards on a felt table that fly in from the player who played them, shaded carrom coins, and a perspective night-sky scene for Aviator. Shared styles live in `apps/web/src/games/shared/game3d.css` (`stage-3d`, `slab`, `upright`, `Dice3D`). Tapping and aiming stay exact on the tilted boards (carrom uses the board's own coordinates).

**Feel (compared with Ludo King, Callbreak/29 apps, Carrom Pool, chess.com and Spribe Aviator):** pawns hop square by square and auto-move when there is only one choice; finished tricks stay on the table for a moment with the winner highlighted and then sweep to the winner; chess shows the last move, captured pieces with the material lead, and a promotion chooser; carrom has pull-back shooting with an aim guide; Aviator has two bet panels with auto bet. Sound effects are synthesised in the browser (no audio files) with a mute button in every game (`games/shared/sound.ts`), plus a ping when it becomes your turn.

Idle players never freeze a table: each module sets a **turn timer**; when it fires the server plays for the idle player (Ludo, Call Bridge, 29) or passes / flags (Carrom, Chess).

## Ludo
- Roll a 6 to bring a token out; move by the die; exact roll to reach home.
- Landing on an opponent (not on ★/start squares) sends it home. Extra roll for a 6, a capture or reaching home; three 6s in a row lose the turn.
- 2 players sit on opposite colours. First player with all four tokens home wins the whole pot (minus 1%).
- Timer: 12 s to roll, 15 s to move (auto-played if missed). Three missed turns in a row → removed from the game; the last player left wins.

## Call Bridge (Bangladesh style)
Rules follow the Bangladeshi game (Pagat's Bangladeshi informants and the Bangladeshi apps), not Nepali Call Break. Sources and the comparison: [research/call-bridge.md](research/call-bridge.md).
- 52 cards, 13 each, ♠ always trump; redeal if any hand has no spade. Turns pass to the **right** (anticlockwise): the table draws the next seat on your right.
- Each player calls **2–8** tricks. Follow suit if you can, with any card of that suit (no need to beat the trick). If you can't follow you must play a spade that beats the spades already played (any spade if none); if no spade can win you may play any card.
- Round score: exactly the call or one more trick → **+call** (a call of 8 → **+13**); fewer, or two or more extra tricks → **−call**. 5 rounds (app style; at home Bangladeshi players often play to a target score); highest total wins the pot. Equal top scores → more calls made wins, then the better last round; still equal → draw (refund).
- The first dealer is random. Bots (and idle or disconnected seats) estimate calls from aces, guarded kings, spades and short suits, and shed winners once they have their call.
- Timer: 20 s per call/card (auto-played). After 3 missed turns a seat is on **auto-play** (6 s per turn, badge on the seat); playing a card or reconnecting takes it back. **Leave game** forfeits: the seat is auto-played and cannot win.

## Hazari (হাজারী) (Bangladesh style)
Sources and design: [research/hazari.md](research/hazari.md), screen: [research/hazari-ui.md](research/hazari-ui.md).
- 52 cards, 13 each, 4 players alone; turns pass to the **right** (anticlockwise). Random first dealer, then the deal passes to the right.
- **Arranging (2.5 minutes):** split the 13 cards into three groups of 3 and one group of 4 and say **Up (আপ)**. Tap two cards to swap them; **Auto** suggests the best three arrangements. The server shows your 3-card groups strongest first; the 4-card group counts as its best 3 cards and must be your weakest (the screen warns and Up stays off until it is).
- **Hands, high → low:** Trio (ট্রায়) > Colour run > Run > Colour > Pair > Indi. Runs: A-K-Q > A-2-3 > K-Q-J > … > 4-3-2; K-A-2 is not a run. Suits never break ties.
- **Four rounds, turn by turn:** starting with the leader (round 1: the player after the dealer) and going to the right, each player **taps to put their next set on the table** (15 s turn; bots and auto-play seats after ~1.3 s). Everyone sees each set as it goes down; when the round is decided the winner's set glows with the points and the cards slide to the winner, whose seat shows a pile with the points won this deal (tap a pile to see that player's sets). **Leave game** forfeits and takes you back to the games. The strongest set takes all cards shown, an **equal set shown later wins**, and the winner puts first in the next round.
- **Points:** A K Q J 10 = 10, 2–9 = 5 (360 per deal). After a deal in which someone reaches **1000**, the highest total wins; at most **12 deals**. Equal top totals: more rounds won, then the better last deal; still equal → draw (refund).
- Time running out uses your last legal arrangement (sent as a draft while you arrange) or the best one; after 2 missed timers in a row you are on auto-play until you press Up again or reconnect. **Leave game** forfeits (your seat is arranged automatically and cannot win).
- **Bots** try all 200,200 ways to split their hand and pick by the chance of beating three opponents in each round (tables from self-play: `scripts/hazari-bot-tables.ts`), choosing among the best three so they don't look identical, and say Up after 3–8 s.
- The result is validated by replaying every deal (cards, legal groups, round winners, points).

## Twenty-Nine (29) (Bangladesh style)
Sources and the comparison: [research/twenty-nine.md](research/twenty-nine.md).
- 32 cards (7–A); rank J 9 A 10 K Q 8 7; points J3 9:2 A1 10:1 = 28 per hand. Partners sit opposite (seats 1 & 3 vs 2 & 4). Turns pass to the **right** (anticlockwise).
- 4 cards each (reshuffled if the first or second bidder's four hold no points) → bidding 16–28 (raise or pass). **If the first three pass, the cards are thrown in** (the dealer may not bid alone) and the next dealer deals. The first dealer is random.
- The bidder secretly picks the **trump colour and keeps all their cards** — or the **7th card**: their 7th card (3rd of the second four) is set aside face down, unseen even by the bidder until the second four are dealt, and its suit is trump. With the 7th card the hand is thrown in if the bidder holds no point card of trump besides it, and if nobody asks for the trump before the bidder runs out of cards.
- **Double / redouble:** an opponent may double (hand worth ±2), then the bidder or their partner may redouble (±4); 10 s each. Then 4 more cards each. If the bidder's opponents hold **no trump, or only the 7**, the hand is thrown in.
- Follow suit. If you can't, you may **ask to see the trump** ("show colour"); you must then play a trump if you hold one. Before that trumps have no power. **If nobody ever asks, the hand is cancelled** (with the 7th card, the bidder plays it in the last trick and it counts as trump).
- **Marriage** (ম্যারেজ, K+Q of trump), shown once a trick has finished after the trump was shown: target −4 for the bidding team (no effect for bids of 16–18), +4 against it (max 28).
- Bidding team reaches the target → +1 game point (×2 / ×4), otherwise −1. First team to +6 wins (−6 loses); after 12 played hands (or 24 deals including thrown-in ones) the higher score wins, tie = draw.
- **Single hand:** before the first card anyone may play alone without trump (partner sits out, declarer leads): all 8 tricks → +3, the first lost trick ends it with −3.
- The table announces each hand's result (made / missed with points, or why it was thrown in), who asked for the trump and who showed a marriage; **Last trick** can be opened at any time.
- Bots bid on the strength of their first four cards, pick their longest suit as trump, ask for the trump when they cannot follow, show a marriage, and never double. Missed turns → auto-play as in Call Bridge; **Leave game** forfeits for the team.
- Settlement: both partners win; pot minus 1% split equally (4 × 1,000 → each winner 1,980). A player who leaves forfeits for the team.

## Carrom
- Server physics on a 1000 × 1000 board with real proportions (coin, striker, pocket sizes), friction, elastic collisions and cushions; the browser replays the server's keyframes.
- Player 1 White, player 2 Black. Place the striker on your baseline, then pull back from it and let go (or tap to aim and press Shoot). A guide shows the first coin you will hit and where it goes. Pocketing your coin (or the Queen) = shoot again.
- Queen: only after your first coin; must be covered by pocketing your coin in the same or next shot, else it returns.
- Foul (striker pocketed): coins pocketed in that shot, the Queen and one earlier coin return to the centre; turn passes.
- Your last coin before the Queen is covered: foul — it returns with one earlier coin and the turn passes (ICF).
- Pocketing the opponent’s last coin gives them the board.
- All 9 of a colour pocketed with the Queen covered (by either player): that colour wins.
- Timer: 30 s per shot; a missed shot passes the turn; three misses forfeit.

## Chess
- Full rules via chess.js (castling, en passant, promotion, check/mate, stalemate, threefold repetition, 50-move rule, insufficient material). Colours assigned randomly.
- Blitz 5 min + 3 s per move, enforced by the server clock. Flag fall loses (draw if the opponent cannot mate). Resign or agree a draw any time.

## Aviator (crash game)
- Rounds run continuously while someone is watching: 7 s betting → the plane takes off, multiplier = e^(0.00006·t) (2× ≈ 11.6 s) → it flies away at the crash point → 4 s pause.
- Up to **two bets per round** (bet panels 1 and 2, as in Spribe's Aviator), each with an optional auto cash-out ≥ 1.01× and an auto-bet switch that re-places it every round. Press **Cash out** before the crash: payout = stake × multiplier (floored), profit capped per bet (setting `crash_max_profit_tokens`); maximum multiplier `crash_max_multiplier_x100` (default 100×).
- **Provably fair**: SHA-256 of a random server seed is shown before betting; crash = f(HMAC-SHA256(seed, round number)), with ≈1% of rounds ending instantly at 1.00× (house edge ≈ 1%, RTP ≈ 99%). The seed is revealed after the round; the page has a **Verify** button that recomputes it in your browser.
- Money: bets lock stake (BONUS first, then AVAILABLE) like matches; wins are paid from **HOUSE_BANKROLL** (stake back + profit), lost stakes go to HOUSE_BANKROLL. No 1% match fee — the house edge is the platform's margin.
- Bankroll safety: every bet stores its maximum possible profit; bets are refused (`BANKROLL_LIMIT`) unless the bankroll covers the sum for all open bets, so a round can never owe more than the bankroll holds. Fund it in **Admin → Finance → House bankroll** (treasury → bankroll transfer, audited). Withdrawals cannot go below open exposure.
- Cash-out timing is decided by the server clock only. If a round is interrupted (engine evicted), the cron refunds open bets after 10 minutes.

## Ideas for the free slots (07–10)
Snakes & Ladders, Dots & Boxes, Callbreak-style **Spades for 2 teams**, **Rummy (Marriage)**, Teen Patti-style 3-card comparison, Tic-tac-toe ultimate, Connect Four, 8-ball pool (reuse the Carrom physics engine), Kabaddi/football penalty shoot-out (timing skill game). Each is a new folder in `packages/games/src/` and `apps/web/src/games/` — see [ADDING_A_GAME.md](ADDING_A_GAME.md).
