# Hazari (হাজারী) — Bangladeshi rules research and module spec

Researched 2026-10-10. No code changed. This covers **Hazari** ("the thousand", also called *1000 Points*) as it is played in Bangladesh, and proposes how to build it as a `GameModule` in the same style as `call-bridge/`.

## TL;DR

* 4 players, each playing alone. Standard 52 cards, 13 each. Deal and play go **counter-clockwise**.
* Each player secretly splits the 13 cards into **3 + 3 + 3 + 4** and says **"Up" (আপ)**. After that the groups are locked.
* Four "hands" (rounds) follow. In each, every player shows one group. Groups are shown **strongest first**, and the 4-card group is always last. The best group takes **all the cards shown** (12, or 16 in round 4). The winner leads the next round.
* Group ranking, high to low: **Troy (ট্রয়/ট্রায়ো) > Colour Run (কালার রান) > Run (রান) > Colour (কালার) > Pair (জোড়া/পেয়ার) > Indi (ইন্ডি)**. Runs rank **A-K-Q > A-2-3 > K-Q-J > … > 4-3-2**. Suits never break ties: **an exactly equal group shown later beats the earlier one.**
* The 4-card group counts only as its **best 3 cards**, and those 3 must not beat the player's weakest 3-card group.
* Card points: **A K Q J 10 = 10, 2–9 = 5**, so **360 per deal**. Scores add up across deals. When a deal ends with someone on **≥ 1000**, the highest total wins.
* No bonuses, no "box" for four of a kind, and no instant wins in the mainstream Bangladeshi rules.

Sources agree well on the core rules (Pagat, catsatcards, gamerules.com, and the Bangladeshi app listings, which copy Pagat's wording). They differ only on edge cases, listed in section (b).

---

## (a) Recommended Bangladeshi rules: the spec

### A1. Players, cards, seats

1. Four players, each playing alone (no partnerships).
2. One standard 52-card pack with no jokers. Card codes follow `common/cards.ts`: rank `A K Q J T 9 8 7 6 5 4 3 2` and suit `S H D C`.
3. **Rank order** for comparisons: A (14) > K (13) > Q (12) > J (11) > T (10) > 9 > … > 2. The Ace is low only inside the run **A-2-3** (see A3).
4. **No suit order.** Suits never decide a comparison.
5. **Direction:** counter-clockwise, to the right. As in Call Bridge, `nextSeat(seat)` = seat + 1 is the player on your right.

### A2. Deal

6. The first dealer is random (`ctx.random`). After each deal, the deal passes to the **right**: `dealer = nextSeat(dealer)`.
7. The whole pack is shuffled server-side and dealt 13 to each player. There is no redeal rule in any source. Every 13-card hand is playable.

### A3. Three-card group types and how they compare

A group's **type** decides first. Any group of a higher type beats any group of a lower type. Within a type, groups compare as follows:

| # | Type (BD name) | Definition | Compare within the type | Highest / lowest |
|---|---|---|---|---|
| 6 | **Troy / Trial** (ট্রয়, ট্রায়ো, ট্রাই) | 3 cards of one rank | the rank | A-A-A / 2-2-2 |
| 5 | **Colour Run** (কালার রান) | 3 consecutive ranks, one suit | run order (below) | A-K-Q / 4-3-2 |
| 4 | **Run** (রান) | 3 consecutive ranks, not all one suit | run order | A-K-Q / 4-3-2 |
| 3 | **Colour** (কালার) | 3 cards of one suit, not a run | highest card, then 2nd, then 3rd | A-K-J / 5-3-2 |
| 2 | **Pair** (জোড়া / পেয়ার) | 2 cards of one rank plus 1 other | pair rank, then the odd card | A-A-K / 2-2-3 |
| 1 | **Indi** (ইন্ডি) | anything else | highest card, then 2nd, then 3rd | A-K-J (mixed suits) / 5-3-2 |

**Run order** (the same for Colour Run and Run):
`A-K-Q` > **`A-2-3`** > `K-Q-J` > `Q-J-10` > `J-10-9` > … > `5-4-3` > `4-3-2`.

* A-2-3 is the **second-highest** run. All sources agree on this, and it is the most unusual rule for players who know poker.
* The Ace may sit next to the K **or** the 2, never both. **K-A-2 is not a run.** If one suit, it is a Colour (A, K, 2), ranking below A-K-3 Colour and above A-Q-J Colour. If mixed suits, it is an Indi.

**Implementation key** (higher tuple wins, compared left to right):

```
Troy        → [6, rank]
Colour Run  → [5, runValue]        runValue: AKQ = 16, A23 = 15, otherwise the top rank (KQJ = 13 … 432 = 4)
Run         → [4, runValue]
Colour      → [3, r1, r2, r3]      ranks high → low, Ace = 14
Pair        → [2, pairRank, odd]
Indi        → [1, r1, r2, r3]
```

Examples:

* `7♠7♥7♦` (Troy) beats `A♠K♠Q♠` (Colour Run). The type decides.
* `A♥2♣3♦` (Run, value 15) beats `K♠Q♦J♣` (Run, 13).
* `J♦9♦2♦` beats `J♠8♠7♠`. Both are Colours; J = J, then 9 > 8.
* `Q♣Q♦3♠` beats `J♥J♠A♦`. The pair rank decides before the odd card.
* `9♣9♥K♠` beats `9♦9♠Q♥`. The pairs are equal, so K > Q decides.
* `K♠Q♥9♦` vs `K♦Q♣9♠`: the keys are identical. **The one shown later wins** (A5).

### A4. Arranging (সাজানো) and "Up"

8. Each player splits the 13 cards into **three 3-card groups and one 4-card group**, at the same time as everyone else and in secret.
9. **The 4-card group** is valued as its **best 3-card subset**. The 4th card adds nothing to its strength, but it still counts for points and goes to whoever wins that round.
10. **Legality:** the best-3 value of the 4-card group must be **≤** the value of the weakest 3-card group (Pagat, gamerules, catsatcards). Equal is allowed.
11. **Order:** the three 3-card groups are played **strongest first**, and the 4-card group is played last. Traditionally the player lays them out this way. If someone shows a weaker group before a stronger one, a penalty applies (the Foes app describes giving the cards back and forfeiting the rest of the deal). **We remove this error:** the server sorts the three 3-card groups itself, so the player only chooses which cards go together.
12. When done, the player submits and says **"Up"**. The arrangement is then **final** and cannot be changed.
13. When all four players are Up, or the arranging timer runs out (A8), the reveal begins.

### A5. Reveal: the four rounds

14. **Round 1:** the **leader** is the player to the dealer's right (`nextSeat(dealer)`). Starting with the leader and going counter-clockwise, each player shows their **strongest** group.
15. The strongest group by A3 wins. **Ties: when two or more shown groups have equal keys, the one shown later wins.** So, in showing order, the winner is the last player whose group is ≥ the best so far.
16. The winner takes **all cards shown in that round** (12 cards). Those points are theirs.
17. **Rounds 2 and 3:** the previous round's winner leads. Each player shows their next group, and the same comparison applies.
18. **Round 4:** the round-3 winner leads, and everyone shows their 4-card group. It compares by best 3 cards, with the same later-wins tie rule. The winner takes all **16 cards**.
19. Because groups are fixed before the reveal, nobody makes a decision during the reveal. The lead matters only for **who wins ties** (later wins).

### A6. Scoring

20. Card points: **A, K, Q, J, 10 = 10 points each. 9 down to 2 = 5 points each.** 20 cards × 10 + 32 × 5 = **360 per deal**, every deal.
21. A player's deal score is the points in the cards they took. Deal scores always add up to 360. A player can score 0 for a deal (in simulations this happens to about 38% of player-deals). There are no negative scores.
22. Deal scores are added to running totals.

### A7. Game end and winner

23. **Target: 1000.** After each deal, if any player has **≥ 1000**, the game ends. The **highest total** wins, even if several players passed 1000 in the same deal (Pagat).
24. **Our cap for paid matches:** the game also ends after **`HZ_MAX_DEALS` deals** (recommended 12) even if nobody has reached 1000. The highest total wins. The Mobilix app's "Round Play" mode (a fixed number of rounds, highest total wins) is a precedent.
25. **Equal top totals** (no source covers this). Proposed tie-breaks, in the same style as Call Bridge: more **rounds (hands) won** over the whole match, then the larger score in the **last deal**. If still equal → `DRAW` (stakes refunded). In simulation, equal top totals happened in 0.4% of games.

### A8. Our timing rules (not traditional)

26. **Arranging timer:** 60 s per deal (suggested 75 s for deal 1). When it expires, any player not yet Up is arranged automatically. The server uses that player's last legal **draft** if they sent one (A9), and otherwise the bot arrangement (section e). This counts as a timeout for that player.
27. After `HZ_MAX_TIMEOUTS` (2) timeouts in a row, a player is on **auto**. Their hand is arranged by the bot the moment the deal starts, so the table doesn't wait. Sending any message or reconnecting clears auto.
28. Reveal pacing: one round every **2.5 s** (the client animates the four groups landing in showing order). After round 4 there is a **6 s** deal summary, then the next deal starts.
29. Bots go Up after a random 3–8 s, like a person would.

---

## (b) Variants and how common they are

| Variant | Source(s) | How common / recommendation |
|---|---|---|
| **Card points A–10 = 10, 2–9 = 5 (360)** | Pagat, catsatcards, gamerules, every BD app (Live Games, VIP/Hazari Royal, Dynamite, Mobilix, Foes, MCL) | **Universal in Bangladesh. Use this.** |
| **A = 11, K/Q/J = 10, pips = face value (380)** | Pagat "Hazarey" (Bhutan), the Microsoft Store app (says Bhutan) | Bhutanese. Don't use. |
| **4-card group scores as a 4-card combination** (a 4-card Run beats a 3-card Run, and so on) | Pagat Bhutan section, cardrulesplus | Bhutanese/uncertain. Don't use. Ours: best 3 only. |
| **Three Troys in rounds 1–3 by one player = instant game win** | Pagat Bhutan section | Bhutanese. Don't use (also bad for paid matches). |
| **No "box"**: four of a kind gets no bonus | Foes app ("there is no BOX in this game") | Matches mainstream play. Four of a kind is simply a Troy plus a spare card. |
| **Foul for showing groups out of order** (give the cards back, lose the rest of the deal) | Foes app | Traditional table rule. Not needed because our server orders the groups. |
| **Joker Hazari**: remove two 2s, add 2 jokers. A joker completes any group, max one per group | Mobilix ("Joker Play"), Foes ("Joker and Classic") | App-only mode. Possible later mode. Joker point value is undefined in the sources. |
| **Round Play**: a fixed number of deals, highest total wins | Mobilix | App mode. We use it as a **cap** (A7). |
| **+100 bonus for winning with A-A-A or A-K-Q colour run; −50 for taking no rounds; "all-Indi" declaration; Short Hazari 500 / Double 2000** | cardrulesplus.com only | The page looks machine-written and has other errors (it says the leader is on the dealer's left and play goes clockwise). **Treat it as unreliable.** Don't use. |
| **First leader on the dealer's left / clockwise** | cardrulesplus | Contradicts all other sources. Don't use. |
| **Winner of a game deals the next game** | Foes app | Only matters between full games. Not relevant here. |

Points no source settles (our decisions are in section a): ties for top total, redeals (none), and what happens after a foul.

---

## (c) Worked example: one full deal

Seats 0–3. **Dealer = seat 0**, so the round-1 **leader = seat 1** (dealer's right). Order is counter-clockwise: 1 → 2 → 3 → 0.

Hands, already arranged. Each group's key is in brackets. All four arrangements are legal: each 4-card group's best 3 is ≤ that player's weakest 3-card group.

| Seat | Group 1 (strongest) | Group 2 | Group 3 | 4-card group (best 3 in bold) |
|---|---|---|---|---|
| 0 | J♦ J♥ J♠ — Troy J [6,11] | A♣ K♦ Q♣ — Run AKQ [4,16] | 8♥ 7♠ 6♣ — Run 8 [4,8] | **A♦ K♠ 5♦** 4♠ — Indi [1,14,13,5] |
| 1 | A♥ K♣ Q♥ — Run AKQ [4,16] | A♠ 2♣ 3♣ — Run A23 [4,15] | T♣ 9♣ 8♦ — Run 10 [4,10] | **T♥ 9♥ 4♥** 2♦ — Colour [3,10,9,4] |
| 2 | 3♦ 3♥ 3♠ — Troy 3 [6,3] | T♦ 9♦ 8♣ — Run 10 [4,10] | 7♣ 6♥ 5♣ — Run 7 [4,7] | **Q♠ 5♠ 2♠** 7♥ — Colour [3,12,5,2] |
| 3 | T♠ 9♠ 8♠ — Colour Run 10 [5,10] | K♥ Q♦ J♣ — Run K [4,13] | 7♦ 6♦ 5♥ — Run 7 [4,7] | **4♣ 4♦ 6♠** 2♥ — Pair 4 [2,4,6] |

**Round 1** (lead seat 1; order 1, 2, 3, 0):
Run AKQ < Troy 3 < … The Colour Run 10-9-8 loses to Troy 3, and Troy J beats Troy 3. **Seat 0 wins.**
Cards taken: A♥K♣Q♥ (30) + 3♦3♥3♠ (15) + T♠9♠8♠ (20) + J♦J♥J♠ (30) = **95**.

**Round 2** (lead seat 0; order 0, 1, 2, 3):
Run AKQ [16] vs A23 [15] vs 10 [10] vs K [13]. **Seat 0 wins** with A-K-Q.
Points: 30 + 20 + 20 + 30 = **100**.

**Round 3** (lead seat 0; order 0, 1, 2, 3):
Run 8 [8], Run 10 [10], Run 7 [7], Run 7 [7]. Seats 2 and 3 tie at 7-6-5, so seat 3 (later) would beat seat 2, but seat 1's 10-9-8 is higher. **Seat 1 wins.**
Points: 15 + 20 + 15 + 15 = **65**.

**Round 4** (lead seat 1; order 1, 2, 3, 0; 16 cards):
Colour T-9-4 [3,10,9,4] vs Colour Q-5-2 [3,12,5,2] vs Pair 4s vs Indi A-K-5. Q > T decides between the Colours. **Seat 2 wins.**
Points: (2♦ T♥ 9♥ 4♥ = 25) + (7♥ Q♠ 5♠ 2♠ = 25) + (4♣ 4♦ 2♥ 6♠ = 20) + (A♦ 5♦ K♠ 4♠ = 30) = **100**.

**Deal result:** seat 0 = 195, seat 1 = 65, seat 2 = 100, seat 3 = 0. Total **360** ✓. The deal passes right, so **seat 1 deals next** and **seat 2 leads** round 1 of deal 2.

(Seat 0's 4-card group gave away A♦ and K♠, worth 20 points, because the 4-card group must be the weakest. Seat 3's Colour Run lost round 1 to the two Troys, and seat 3 took nothing in the whole deal.)

---

## (d) GameModule design (`packages/games/src/hazari/`)

Module key `hazari`, version `1.0.0`, `minPlayers = maxPlayers = 4`, `disconnectPolicy: { reconnectWindowMs: 90_000, onTimeout: 'MODULE' }`, the same as Call Bridge. A disconnected seat is arranged by the bot and keeps scoring. Leaving with `forfeit` means bot arrangement and no chance to win.

### Constants

```ts
HZ_TARGET = 1000          // classic
HZ_MAX_DEALS = 12         // cap for paid matches (see "Length" below)
HZ_ARRANGE_MS = 60_000    // 75_000 for deal 1
HZ_REVEAL_STEP_MS = 2_500
HZ_DEAL_PAUSE_MS = 6_000
HZ_MAX_TIMEOUTS = 2
HZ_BOT_MIN_MS = 3_000, HZ_BOT_MAX_MS = 8_000
```

**Length:** simulating 2,000 games of four simple bots gave a mean of **8.3 deals to reach 1000** (median 8, 90th percentile 10, max 11). At about 60 s arranging + 10 s reveal + 6 s summary per deal, a typical game is **9–11 minutes**, and the 12-deal cap limits the worst case to about 16 minutes (less when players go Up early). A **quick table** (target 500, cap 6 deals, about 5 minutes) is an easy option because both numbers are config constants. Whether to offer it is a decision.

### `rules.ts` (pure)

```ts
type Group3 = [Card, Card, Card];
interface Arrangement { triples: [Group3, Group3, Group3]; quad: [Card, Card, Card, Card] } // triples sorted strongest-first by server

interface HazariState {
  players: string[];                 // user ids by seat
  deal: number;                      // 1-based
  dealer: number;
  phase: 'ARRANGING' | 'REVEAL' | 'DEAL_END' | 'OVER';
  hands: Card[][];                   // 13 each (secret)
  drafts: (Arrangement | null)[];    // last legal draft, used on timeout (secret)
  arranged: (Arrangement | null)[];  // locked after "Up" (secret until shown)
  round: number;                     // 0..4 rounds revealed so far in this deal
  leader: number;                    // leads the next round
  rounds: { order: number[]; groups: Card[][]; winner: number; points: number }[]; // this deal, revealed so far
  dealPoints: number[];              // this deal
  scores: number[];                  // running totals
  roundsWon: number[];               // across the match (tie-break)
  history: { dealer: number; arrangements: Arrangement[]; winners: number[]; points: number[] }[];
  forfeited: boolean[];
  timeouts: number[];
  winner: number | null;
  draw: boolean;
}
```

Pure functions: `groupKey(cards3)`, `quadKey(cards4)` (max over its 4 subsets), `compareKeys`, `validateArrangement(hand, groups) → Arrangement | error` (13 exact cards, sizes 3/3/3/4, quadKey ≤ min tripleKey; sorts the triples), `deal(state, random)`, `submit(state, seat, arr)`, `revealNext(state)`, `finishDeal`, `finish` (A7 tie-breaks), `forfeit`, `botArrange(hand)`, `groupLabel(key)` (for the UI: "Troy J", "Colour Run 10", and so on).

### Phases and timers

```
startMatch → deal() → ARRANGING (deadline = now + HZ_ARRANGE_MS; bots and auto seats get a short timer)
ARRANGING ─ all four Up ───────────────► REVEAL (round 0 shown at once, timer HZ_REVEAL_STEP_MS)
          └ timeout: auto-arrange seats not yet Up (draft or bot), timeouts[i]++ ─► REVEAL
REVEAL ─ each timer: reveal next round ─ after round 4 ─► DEAL_END (HZ_DEAL_PAUSE_MS)
DEAL_END ─ timer: someone ≥ target or deal == HZ_MAX_DEALS ? OVER : deal() → ARRANGING
```

With one global `timerAt`, bots should not each need their own timer. Use the earliest pending bot time or the arranging deadline, and on `handleTimeout` arrange every bot whose time has come. Simpler: arrange bots at deal time but **show** them as Up after a fake delay stored in state (`upAt[i]`). The view reports `up[i] = upAt[i] <= now`. Since bot arrangements never depend on other players, this is safe.

### Messages (client → server)

| Message | When | Effect |
|---|---|---|
| `{ action: 'draft', groups: Card[][] }` | ARRANGING, not Up | Optional. Stores a legal arrangement to use if time runs out. Illegal drafts are ignored silently. |
| `{ action: 'up', groups: Card[][] }` | ARRANGING, not Up | Validates and locks (A4). Error text: "4-card group must be your weakest", "use exactly your 13 cards". Resets `timeouts[seat]`. |
| `{ action: 'forfeit' }` | any | Platform forfeit (as in other games). |

The **Suggest / auto-arrange** button should be client-side, calling the same `botArrange` (exported from `rules.ts`, pure, about 10–30 ms in V8) and filling the slots. The player can then adjust and press Up. Mobilix, Live Games and Hazari Royal all advertise "auto sort / sort option that gives hints", so players expect this.

### `viewFor(state, userId)`: what each player may see

| Field | ARRANGING | REVEAL | DEAL_END / OVER |
|---|---|---|---|
| `hand` (own 13, sorted) | ✓ | ✓ | ✓ |
| own `arranged` / draft | ✓ | ✓ | ✓ |
| `up[4]` (booleans only) | ✓ | — | — |
| other players' cards | ✗ | **only the groups in `rounds` so far** | all four arrangements (everything has been shown) |
| `rounds[]` with order, groups, labels, winner, points | — | ✓ revealed only | ✓ |
| `dealer`, `leader`, `deal`, `maxDeals`, `target`, `deadline`, `scores`, `dealPoints`, `roundsWon`, `history` (past deals only), `forfeited`, `autoPlay`, `winner`, `draw` | ✓ | ✓ | ✓ |

Never send `hands`, `arranged` or `drafts` of other seats before they have been shown. During REVEAL, unrevealed groups of others are hidden, but showing them early would not change anything since everything is locked.

### Outcomes, persistence, validation

* `outcome`: `{ type: 'WIN', winnerUserId }` or `{ type: 'DRAW' }` (refund), the same as Call Bridge.
* `persist`: one `HAZARI_DEAL` per deal (`{ deal, dealer, arrangements, winners, points }`, about 1 KB, useful for disputes) and `HAZARI_FINISHED` with the totals.
* `validateResult`: **replay** `history`. For each deal, rerun the four rounds from the stored arrangements and leader (`nextSeat(dealer)`), recompute points and totals, apply A7, and compare with the outcome. Also check that each deal's 52 cards are distinct and each arrangement is legal. The proof is a hash of `history`.

### Client notes

* Arranging UI: the hand on top, four drop slots (3 / 3 / 3 / 4). Each slot shows its live label ("Run A-2-3", "Pair 9") and a ✓/✗ for the quad rule. Buttons: **Suggest**, **Clear**, **Up (আপ)**. A countdown ring. The other seats show a "Up ✓" badge.
* Reveal: groups land in showing order from the leader. The winning group glows and the cards slide to the winner's pile, with the points. A deal summary table at the end.
* Use the Bangla labels: ট্রয়, কালার রান, রান, কালার, জোড়া, ইন্ডি. Many BD players also say "ট্রায়ো" or "টাই" for Troy.

---

## (e) Bot strategy: arranging 13 cards

**The search space is small enough to search exhaustively.** The number of ways to split 13 cards into one 4-set plus three unordered 3-sets is C(13,4) · C(9,3) · C(6,3) / 3! = **200,200**.

1. **Precompute** an integer strength for each of the C(13,3) = 286 triples of the hand. Pack the key as one number, e.g. `type·16⁴ + a·16³ + b·16² + c·16`. Each 4-subset's `quadKey` is the max of its 4 triples.
2. **Win-probability tables** (constants shipped in `rules.ts`, built offline by self-play): `P_r(key)` = probability that **one** opponent's round-*r* group is below `key`, for r = 1..4. Round distributions are very different. In simulation, round-1 groups were Troy 49%, Colour Run 23%, Run 27%. Round 2 was mostly Runs (69%). Round 3 was Colour 46% / Run 42%. The 4-card round was Indi 48% / Pair 35%. So a plain Run is excellent in round 3 and weak in round 1.
3. **Score each legal split** (quadKey ≤ min triple):
   `EV = Σ_r  P_r(key_r)³ · pot_r`, with `pot_1..3 ≈ 83` and `pot_4 ≈ 111` (average points of 12 and 16 cards). Optionally add the card points of its own cards to `pot_r`, so that keeping high cards out of losing groups is rewarded slightly.
4. Take the arg-max. Enumerating 200k splits with table lookups takes about 10–30 ms in V8. Prune by skipping a quad whose key is above the 3rd-best triple key available.
5. **Difficulty / variety:** pick among the top 3 splits with softmax noise, so bots don't look identical.
6. **Better tables:** run self-play with the EV bot, rebuild the `P_r` tables, and repeat 2–3 times until stable.

A simpler fallback (also good for the "Suggest" button on slow phones) is **greedy**: take the best triple, then the best of what remains, three times; the leftover 4 cards are the quad (always legal). It is much weaker. In a 60-deal Python test, **one EV bot averaged 150 points per deal against 70 for three greedy bots**. So use the EV bot for 🤖 seats and timeouts, and also for Suggest if it is fast enough on the client.

Tests to add (`tests/unit/games.test.ts`): ranking table (A-K-Q > A-2-3 > K-Q-J; K-A-2 is not a run; pair odd card; colour 2nd-card compare), later-wins ties, quad legality, 360 per deal, target/cap/tie-break end, forfeit, hidden info in `viewFor`, `validateResult` replay, and a 4-bot `playOut`.

---

## (f) Sources

1. Pagat — Hazari (John McLeod; informants Hasan Imtiaz Labib, Pwee Keng Ho, Dilip Sangpang; includes the Bhutan "Hazarey" variant): https://www.pagat.com/partition/hazari.html
2. catsatcards — Hazari (with Kitti and Crash): https://catsatcards.com/Games/Hazari.htm
3. GameRules.com — Hazari: https://gamerules.com/rules/hazari/
4. Card Rules Plus — Hazari (**unreliable**, source of the bonus/clockwise outliers): https://cardrulesplus.com/games/hazari/
5. Google Play — "হাজারী - ১০০০ পয়েন্টের খেলা" (Live Games; Pagat text, "sort option that gives hints"): https://play.google.com/store/apps/details?id=com.livegames.hazari
6. Google Play — Hazari Royal Gold (VIP Games / Evonix): https://play.google.com/store/apps/details?id=com.vipgames.Hazariroyal
7. Google Play — Hazari 1000 Points (Dynamite Games; "calls up", later-equal-wins example, colour/pair examples): https://play.google.com/store/apps/details?id=com.dynamitegamesltd.hazarionline
8. Google Play — Hazari (Mobilix / eastudios; auto sort, Round Play, Joker variants): https://play.google.com/store/apps/details?id=com.eastudios.hazari
9. App Store — Hazari 1000 Points (Mobilix; Joker Play details): https://apps.apple.com/ph/app/id1296548487
10. Google Play — Hazari Gold (Pixellab; "popular Bangladesh card game", auto sorting): https://play.google.com/store/apps/details?id=com.pixellab.hazari.card.game
11. App Store — Hazari : 1000 Points (Foes; "no BOX", foul rule, later-wins): https://apps.apple.com/us/app/id1449412328
12. App Store — Hazari Offline (Dynamite / MCL; BD, India, Nepal, Sri Lanka): https://apps.apple.com/app/id6443794413
13. BlueStacks — Hazari [হাজারী] (Foes app text): https://www.bluestacks.com/campaign/com.cuzw.foes.hazari/ar/
14. Microsoft Store — Hazari Card Game : হাজারী তাস খেলা (A = 11 / 380, Bhutan): https://apps.microsoft.com/detail/9pdbzsg96lgn
15. Skich — Hazari Royal listing (Evonix; video titles only): https://skich.app/games/hazari-royal-1000-points-game

No Wikipedia article, Bangla blog, or Reddit thread with Hazari rules turned up. YouTube pages could not be read as text. Simulation numbers come from a throwaway Python model of these rules: 2,000 four-bot games for length, and a 60-deal EV-vs-greedy test, which is a small sample and only roughly indicative.
