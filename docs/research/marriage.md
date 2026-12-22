# Marriage (21-card rummy) — research & design spec

Status: research only, no code written. Target: a new room game on pmtarcade.com (free slot `game-07`), module key proposal `marriage`.

---

## 0. What "Marriage" means in Bangladesh — read this first

* **The 21-card rummy called Marriage is a Nepali game.** Every rule source (Wikipedia, Pagat, Bhoos, Yarsa, Dashain, gambiter, gamerules) describes the same core game and places it in Nepal, India (Darjeeling/Sikkim/NE), Bhutan and the Nepali diaspora. One source (cardrulesplus) says it is also "widely played across India and Bangladesh", but none gives Bangladesh-only rules.
* **I found no separate "Bangladeshi Marriage" rummy** (no 13-card version, no Bangla-language rules page, no Bangla YouTube tutorial). Searches in Bangla (ম্যারেজ / মেরেজ তাস) only bring up the Nepali game, or the next point.
* **Watch the name clash.** For most Bangladeshi card players "ম্যারেজ / Marriage" is the **King + Queen of trump "pair"** in **Twenty-Nine (29)** (and similar trick games). We already have that pair rule in our 29 module. A Bangla tutorial that came up as "29/Marriage" was about 29.
* The card games Bangladeshis actually play most are **Call Bridge (Ghochi), Twenty-Nine, Hazari (13 cards each, 4 players, a 1000-point comparing game), Kitti/9-card, and 13-card Indian rummy**. We already have Call Bridge and 29. **Hazari** is the clearest "13-card Bangladeshi game" and is a different game. It could be a later candidate.
* **Recommendation:** build the standard Nepali 21-card Marriage, using the rules of the most popular app (Bhoos, which BD players also use), with house-rule toggles. Market it as **"Marriage (21 cards / ম্যারেজ রামি)"** so it is not confused with the 29 pair. **Before launch, check the defaults with 3–5 Bangladeshi players who actually play it**, especially the Sylhet/Chittagong groups and players near the Nepal/India border, where the game most likely spread. The toggles below cover the usual local differences.

---

## (a) Rules spec (recommended defaults)

Each rule is marked **[STD]** (all or almost all sources agree), **[DEFAULT]** (sources disagree, we picked the Bhoos/Dashain behaviour) or **[TOGGLE]** (optional house rule, a room setting).

### A. Players, cards, deal
1. [STD] 2–5 players. Quick match default: 4. 21 cards each (5 players use 105 cards; the stock keeps 51 or more).
2. [STD] Three 52-card decks = 156 cards.
3. [TOGGLE `manCards`, default ON] Add the 3 printed jokers ("Man" / "Putali"), giving 159 cards. They are wild and maal **only for a player who has seen** (see D). Bhoos and Dashain include them. Pagat and Wikipedia leave them out or make them optional.
4. [TOGGLE `superman`, default OFF] One extra "Superman" wild card that can also be used before seeing (Bhoos/Dashain). Off by default because it breaks the pure-meld idea.
5. [STD] Shuffle server-side (`ctx.random`). Deal 21 to each player, turn one card face up to start the discard pile, and the rest is the face-down stock. The dealer rotates each deal. Play goes **anticlockwise** in Nepal (Wikipedia). We use the seat after the dealer as the first player, and direction is only cosmetic in the UI.

### B. Melds
6. [STD] **Pure sequence**: 3+ consecutive cards of one suit, all natural (no card used as a wild). A maal card in its natural place (e.g. 7♠ 8♠ 9♠ where 8♠ is tiplu) still makes the run pure.
7. [STD] **Tunnela**: 3 identical cards (same rank and suit), e.g. 6♥ 6♥ 6♥. It counts as a pure meld.
8. [STD] **Trial (triplet)**: 3 cards of one rank in 3 **different** suits. [DEFAULT] A 4-card trial (all 4 suits) is also allowed (Dashain, gambiter).
9. [STD] **Dirty sequence / dirty trial**: the same shapes with wild cards filling the gaps. Wilds work **only for a player who has seen**.
10. [STD] **Dublee**: 2 identical cards (same rank and suit). It is used only on the dublee route (rules 18–20).
11. [STD] Ace: high or low but no wrap-around. Q-K-A and A-2-3 are valid. K-A-2 is not.
12. [STD] Illegal shapes: two identical cards plus another suit is **not** a trial. A wild cannot turn a dublee into a trial or tunnela. A wild cannot complete a tunnela.
13. [DEFAULT] A meld may contain any number of wilds (even all wild), as long as it can be read as a valid sequence or trial.

### C. Turn
14. [STD] On your turn: **draw** the top stock card **or** the top discard, then **discard** one card face up. (Optionally you **show** or **finish** between the draw and the discard.)
15. [STD] You cannot discard the card you just took from the discard pile.
16. [STD] After you have seen, you **cannot pick a maal/wild card from the discard pile**. The only exception: on the dublee route you may take a discard that completes your 8th dublee and ends the game (Pagat). Unseen players may take any discard, because they do not know which cards are maal.
17. [DEFAULT] When the stock runs out, shuffle the discard pile (all but the top card) into a new stock (Dashain, Wikipedia, cardrulesplus). [TOGGLE `stockOutVoid`] Instead, the deal is void with no points (Wikipedia mentions this as well).

### D. Seeing the maal
18. [STD] To **see** you must lay down (show) **3 pure melds**: pure sequences and/or tunnelas, each exactly 3 cards for the first show. **or** (dublee route) **7 dublees**. You do this after drawing and before discarding.
19. [STD] **Tunnela bonus**: a tunnela dealt to you can be shown **before your first draw**. It then scores tunnela points and counts as one of your 3 pure melds. Shown later, it is just a pure meld with no bonus (Wikipedia, gambiter).
20. [STD] **Choosing the maal**: the first player to see triggers the server to take a **random card from the stock**. That card is the **tiplu**. It leaves play and sits face up beside the stock, and **only seen players can see it**. Pagat says "pick from the middle", Wikipedia says "put at the bottom", Dashain says "top of stock". All of these are the same thing for a fair random server. Later players who see use the same tiplu.
21. [STD] The maal family, for tiplu = 8♠:
    * **Tiplu** 8♠ (the 2 remaining copies). Wild, worth points.
    * **Poplu** 9♠ (one rank up, same suit) and **Jhiplu** 7♠ (one rank down). Wild, worth points. With tiplu K, poplu is A. With tiplu A, poplu is 2 and jhiplu is K.
    * **Alter** 8♣ (same rank, the other suit of the same colour). Wild, worth points. [TOGGLE `alter`, default ON]
    * **Ordinary jokers** 8♥ 8♦ (same rank, other colour). Wild, **0 points**.
    * **Man** cards (printed jokers), if enabled. Wild, worth points.
    * **Marriage**: jhiplu + tiplu + poplu together as a natural run (7♠ 8♠ 9♠). This is the best combination.
22. [TOGGLE `open`, default OFF] "Open" variant: everyone may see the tiplu without showing, but may still use wilds only after showing 3 pure melds.

### E. Finishing ("game")
23. [STD] **Normal finish**: a seen player draws, then lays **all** cards except one in valid melds (the 3 already shown plus the rest, normally 4 more 3-card melds). They discard the last card and the deal ends. You may see and finish **on the same turn** (show 3 pure melds plus the rest).
24. [STD] **Dublee finish**: a player who saw with 7 dublees makes an **8th dublee** (16 cards), discards, and the deal ends. Their other 5 cards do not need to be melded. Wilds can never make a dublee.
25. [STD] Server validation: the server **checks every show and finish** (exact partition of the claimed cards into legal melds). An invalid claim is rejected with an error and no penalty, so there is no need for a "dhoos" penalty, because a player can never declare wrongly.
26. [DEFAULT] If no one finishes and the stock-out rule voids the deal, nobody scores.

### F. House-rule toggles (room settings, shown in the lobby)
| key | default | effect |
|---|---|---|
| `manCards` | ON | 3 printed jokers in the pack (wild, 5 pts) |
| `superman` | OFF | 1 extra wild usable before seeing |
| `alter` | ON | Alter counts as wild and maal |
| `murder` | **ON** (Dashain default) | maal of an **unseen** player counts 0 |
| `kidnap` | OFF | unseen players' maal is added to the **winner's** maal (Wikipedia/Dashain). Cannot be on together with `murder`, so choose either `murder` or `kidnap` |
| `tunnelaNeedsSeen` ("Tunnel pachaunu") | ON | tunnela bonus counts only if that player later sees |
| `dubleeRoute` | ON | allow the 7/8-dublee route |
| `open` | OFF | everyone sees the tiplu without showing |
| `stockOutVoid` | OFF | stock exhausted means void deal instead of reshuffle |
| `deals` | = number of players | deals per match (see platform mapping) |

---

## (b) Scoring

### Maal points (counted for every **seen** player over **all** their cards at the end: melded, shown or loose)

Sources disagree on the bigger combos (Pagat/gambiter vs Wikipedia vs Dashain). The defaults below are the most common values. Keep the table **configurable** (`MAAL_TABLE` constant).

| card | 1 copy | 2 copies | 3 copies |
|---|---|---|---|
| Tiplu | 3 | 8 (Pagat/gambiter: 7) | — (only 2 left in play) |
| Poplu | 2 | 5 | 10 |
| Jhiplu | 2 | 5 | 10 |
| Alter | 5 | 15 | 25 |
| Man card | 5 | 15 | 25 |
| Superman | 5 | — | — |
| **Marriage** (jhiplu+tiplu+poplu in one run) | 10 per marriage, **replacing** the separate values of those 3 cards; 2 marriages = 30 | | |
| Tunnela shown before first draw | ordinary card 5 · ordinary-joker tunnela 10 · poplu/jhiplu tunnela 20 · alter/man tunnela 25 (it replaces the 3-copy value) | | |

Dashain lists Marriage as 15/50 and Wikipedia lists higher values for melded poplu/jhiplu (15/35) and alter (35). Treat these as possible `scoreTable` presets if local players ask.

### Win points (paid to the finisher by each other player)
* `w = 3` from each **seen** player and `w = 10` from each **unseen** player.
* Dublee finish: +5, so `w = 8` seen and `w = 15` unseen (Pagat, Dashain).

### Settlement formula (Pagat)
`n` = players, `S_i` = player i's maal points (0 for an unseen player under Murder), `T = Σ S_i`.

* Every pair of players settles the difference of their maal. The net for each player is `n·S_i − T`.
* Then each non-winner also pays the winner `w_i`.
* **Net result for loser i** = `n·S_i − T − w_i`.
* **Net result for the winner** = `n·S_win − T + Σ w_i`.
* The nets always add up to 0.
* **Kidnap**: the unseen players' maal (computed as if they had seen) is added to `S_win` before the sums. Their own `S` is 0.

### Worked example (4 players, Murder ON, tiplu 8♠)
* **A** finishes (seen). A holds 8♠ (3) + 9♠ (2) + 8♣ alter (5) + a pre-draw tunnela of 4♦ (5), so `S_A = 15`.
* **B** is seen and holds two 7♠ (jhiplu ×2 = 5), so `S_B = 5`.
* **C** is seen with no maal, so `S_C = 0`.
* **D** is unseen and holds a 9♠, but Murder makes it count 0, so `S_D = 0`.
* `T = 20`, `n = 4`.

| player | n·S − T | win points | net |
|---|---|---|---|
| A (winner) | 60 − 20 = +40 | +3 +3 +10 | **+56** |
| B | 20 − 20 = 0 | −3 | **−3** |
| C | 0 − 20 = −20 | −3 | **−23** |
| D | −20 | −10 | **−30** |

Check: 56 − 3 − 23 − 30 = 0 ✓. With Kidnap instead, D's 9♠ (2) moves to A: `S_A = 17`, `T = 22`, so A gets +46 + 16 = +62, B −5, C −25, D −32 (sum 0).

### Mapping to our money model (important)
Our `MatchOutcome` is **winner-take-all**: the pot minus 1% goes to `winnerUserId` (+ `teammateUserIds`, split equally). Marriage is natively a **point-transfer** game. Two options:

1. **v1, no platform change (recommended):** a match is `deals` deals (default: one per player, so everyone deals once, as the Wikipedia/gamerules "one round per participant" says). Keep a **running net score** per player using the formula above. After the last deal the **highest total wins the pot**. Equal top scores: the tied leaders share the pot (one as `winnerUserId`, the rest as `teammateUserIds`), or `DRAW` (refund) if everyone is tied, the same as Call Bridge. `validateResult` replays the stored per-deal hands and settlements.
2. **v2, needs a settlement change:** a new outcome `{ type: 'POINTS', nets: Record<userId, number> }`. The stake works as an escrow and the cap on loss, with `pointValue = stake / maxLossPoints`. Each net is clamped to ±stake, and the fee is taken from positive nets. This copies real money-per-point play, but touches `SettlementService`, so it needs a separate design and review.

---

## (c) GameModule design

### Card identity
Three decks mean duplicate codes, so give each physical card an **id** = `rank + suit + copy` (`'8S0'`, `'8S1'`, `'8S2'`). Our `rankOf`/`suitOf` in `common/cards.ts` read `c[0]`/`c[1]`, so they keep working. Printed jokers: `'XJ0'..'XJ2'`, Superman `'XS0'`. Add `isJoker(c)` and make `suitOf` callers handle `X`. React keys use the id. The **tunnela/dublee "identical" test compares `c.slice(0,2)`**.

### State (authoritative, server only)
```ts
interface MarriageState {
  players: string[];                 // userIds by seat
  bots?: boolean[];
  options: MarriageOptions;          // toggles from section F
  deal: number; deals: number; dealer: number;
  phase: 'PLAYING' | 'DEAL_OVER' | 'OVER';
  turn: number;
  step: 'DRAW' | 'DISCARD';          // inside a turn
  stock: CardId[];                   // top = last
  discard: CardId[];                 // top = last
  takenFromDiscard: CardId | null;   // cannot be discarded this turn
  hands: CardId[][];
  shown: Meld[][];                   // public melds per player
  seen: boolean[]; route: ('SEQ' | 'DUBLEE' | null)[];
  tunnelaBonus: CardId[][][];        // tunnelas shown before first draw
  hasDrawn: boolean[];               // for the pre-draw tunnela window
  tiplu: CardId | null;              // chosen when the first player sees
  arrangement: CardId[][];           // per player hand order/groups (cosmetic, for reconnect)
  totals: number[]; history: DealResult[];   // per-deal S, w, nets, final hands (for proof)
  deadline: number | null; timeouts: number[]; forfeited: boolean[];
  winner: number | null; draw: boolean;
}
type Meld = { kind: 'PURE_SEQ' | 'TUNNELA' | 'SEQ' | 'TRIAL' | 'DUBLEE'; cards: CardId[] };
```

### Messages (`room.send({ t:'move', data })`)
| action | when | payload | server checks |
|---|---|---|---|
| `showTunnela` | your turn or not, **before your first draw** | `cards[3]` | identical, in hand |
| `draw` | `step=DRAW` | `from: 'stock' \| 'discard'` | rule 16 (seen + maal discard → reject) |
| `show` | `step=DISCARD`, not seen | `melds: CardId[][]` (3 pure or 7 dublees) | exact legality, no wilds; then pick tiplu if null, set `seen` |
| `finish` | `step=DISCARD`, seen (or seeing now: `show`+`finish` in one message allowed via `melds` including the 3 pure) | `melds`, `discard` | partition of whole hand minus discard; dublee route = 8 dublees |
| `discard` | `step=DISCARD` | `card` | in hand, ≠ `takenFromDiscard` |
| `arrange` | any time | `groups: CardId[][]` | same multiset as hand; returns `quiet: true` |

Errors go back by `send` to that user only, as in Call Bridge.

**Timer:** 30 s per turn, plus 10 s once the player has seen, because finishing takes thought. On timeout we auto-play: draw from the stock and discard the bot's choice (never auto-show). Three missed turns put the player on auto-play, as in Call Bridge. `DEAL_OVER`: an 8 s pause showing all hands and the settlement, then deal again or `OVER`. **Forfeit:** the player is auto-played for the rest of the match and cannot win.

**disconnectPolicy:** `{ reconnectWindowMs: 90_000, onTimeout: 'MODULE' }`, the same as Call Bridge.

### `viewFor` — who sees what
| field | you | others |
|---|---|---|
| your hand + `arrangement` | ✓ | count only |
| `shown` melds of every player | ✓ public | ✓ |
| `seen[]`, route, `hasDrawn`, `turn`, `step`, `deadline` | ✓ | ✓ |
| discard pile | top card + last ~6 (public). [TOGGLE `fullDiscard`] the whole pile | |
| stock count | ✓ | |
| **tiplu** | **only if `you` have seen** (or `open`), otherwise `null` + `maalChosen: true` | |
| `wild: CardId[]` / maal highlights in your hand | only if seen | |
| `legalDraw` (is the discard takeable?) | for seen players only; unseen players always get `true` | |
| totals, history | ✓ | ✓ |
| `DEAL_OVER` reveal | all hands, tiplu, each S, w, net | |

**Leak checklist:** an unseen player's view must not depend on the tiplu in any way. That includes no "can't take that card" error for them (rule 16 only binds seen players), no auto-sort that groups maal, and no bot hint. Rule 16's error text must not be sent to unseen players, which it cannot be, because it only applies to seen players.

**validateResult:** replay `history` (deal seeds are not needed; store each deal's final hands, shown melds, tiplu and finisher in `persist: DEAL_RESULT`), recompute S/w/nets and totals, then compare the winner. **persist** only `MARRIAGE_DEAL_RESULT` per deal and `MARRIAGE_FINISHED`.

**Rules module:** `packages/games/src/marriage/rules.ts` would hold pure functions: `isPureSequence`, `isTunnela`, `classifyMeld(cards, wilds)`, `partition(hand, wilds)` (backtracking, used by bots and auto-arrange), `maalPoints(cards, tiplu, opts)`, `settle(S[], w[])`. Unit-test them heavily: aces, a wild at the end of a run, 4-card trials, 2 identical + 1 other suit (illegal), and marriage detection.

---

## (d) Mobile UI layout (portrait phone, ~360×740)

The 4-seat `CardTable` (trick in the middle) does **not** fit. Build a new `RummyTable` and reuse `PlayingCard`, `CardBack`, `SeatTag`, `TurnClock` and sounds from `GameUi.tsx`.

```
┌──────────────────────────────────┐
│ opp strip (scroll-x): [P2 ●seen 21🂠 ▸melds] [P3 21🂠] [P4 …] │  ~64px
├──────────────────────────────────┤
│  STOCK(48)   DISCARD(top +fan)   MAAL slot │  felt, ~150px
│  [🂠]        [7♥][2♣][Q♦]         [?🔒] / [8♠ TIPLU]│
│                       J♠ P:9♠ Jh:7♠ Alt:8♣ │  (chips only when seen)
├──────────────────────────────────┤
│ Your shown melds (small cards, wrap) │  ~60px, collapsible
├──────────────────────────────────┤
│ hint line: "Draw a card" / "Pick 3 pure melds to see" │
│ [Sort ▾] [Group] [Show] [Finish] [Discard]           │  action bar
├──────────────────────────────────┤
│ HAND: 21–22 cards in 2 rows of 11, grouped with gaps │  ~2×64px
│ row1: [7♠8♠9♠]  [Q♥Q♥Q♥]  [3♦4♦] …                   │
│ row2: …                                              │
└──────────────────────────────────┘
```

* **Hand:** 2 rows, `sm` size (40×56) with ~45% overlap, so 11 cards fit in 340px with the rank/suit corner visible. Groups are separated by an 8px gap and a thin bracket under the group. A valid meld group gets a green bracket and label (Pure / Tunnela / Trial / Seq). An invalid one gets grey. Wild cards get a gold corner star **only when seen**. Landscape mode uses 1 row.
* **Interactions:** tap to select (the card lifts), with several selections allowed. **Group** makes a new group from the selection. **Drag** a card to move it between groups (pointer events plus a long-press start, so it works on budget phones). **Sort ▾**: by suit, by rank, or **Auto** (server-side `partition` hint, using maal only if seen). **Discard** needs exactly 1 selected card. Double-tap a card while `step=DISCARD` also discards it. The arrangement is sent with `arrange` (quiet), so it survives a reconnect.
* **Draw:** tap the stock or the discard top. The newly drawn card flies in and stays highlighted in the "new" slot at the right end until you move it.
* **Show / Finish:** the button is enabled when the server-side check (the client mirrors `rules.ts`) finds the selected groups make 3 pure melds / 7 dublees / a full finish. Tapping sends the groups as melds. A confirm sheet lists the melds.
* **Maal slot:** face-down with a lock for unseen players ("Show 3 pure melds to see the maal"). After seeing it flips with an animation, and a legend shows Tiplu/Poplu/Jhiplu/Alter/Joker, plus a live "your maal: 12" counter.
* **Opponents:** compact chips with name, card count, a "Seen" badge, a turn ring and the clock. Tap a chip to open their shown melds.
* **Deal over:** a bottom sheet with every hand in groups, each player's maal points, win points and net, plus running totals and a "Next deal in 8 s" countdown.
* **Tablet/desktop:** opponents spread on an oval felt across the top, a bigger hand in 1 row with `md` cards.
* Voice chat (`useVoiceRoom`), the sound toggle and Bangla/English labels follow the existing clients.

---

## (e) Bot strategy notes (`botMove` in rules.ts; 1.2 s delay like Call Bridge)

1. **Hand evaluation:** run the backtracking `partition` that maximises "completed melds × 3 + partial melds (2-card runs/pairs) × 1". Before seeing, it uses natural cards only. After seeing, maal cards are wild.
2. **Draw:** take the discard only if it completes a meld, or improves a 2-card partial to a pure meld (before seeing). After seeing, it may take a discard that completes a meld, but never a maal (rule 16). Otherwise draw from the stock.
3. **Show:** show as soon as 3 pure melds exist. Prefer tunnelas, which are worth points and hard to break. Show a dealt tunnela **before the first draw** for the bonus.
4. **Dublee route:** choose it only if the dealt hand has 5 or more dublees and at most 1 pure meld. Then keep pairs and discard singletons.
5. **Discard (keep value):** never discard a maal (it is worth points and wild). Discard the card with the lowest "usefulness": isolated cards, then high cards far from your groups. Avoid discarding a card the **next** player just picked up a neighbour of (simple tracking of their discard pickups). After seeing, prefer discarding cards that are dead (2+ copies already visible in discards or shown melds).
6. **Finish:** finish whenever possible. Late in a deal with a high maal count, finishing early is still right, because the win points come from everyone.
7. **Difficulty:** an easy bot ignores opponent tracking and sometimes draws blind. All bots play only from information their own `viewFor` would give them. Never use the tiplu before the bot has seen, and never look at others' hands. Add `'marriage'` to `BOT_MODULE_KEYS` when ready.

---

## (f) Sources (and where they disagree)

1. Pagat, *Marriage*: https://www.pagat.com/rummy/marriage.html. Core rules, ace rule, discard restrictions, dublees (8 dublees + 5 unused), the scoring table (tiplu double 7, marriage 10/30) and the settlement formula `T + w − n·S`.
2. Wikipedia, *Marriage (card game)*: https://en.wikipedia.org/wiki/Marriage_(card_game). Stages, tiplu put at the bottom, maal values (alter 5, putali 5, tiplu double 8), in-hand vs in-set values (higher), variants Open / Tunnel pachaunu / Maal pachaunu / Murder / Kidnap / Master card, and dublee finish +5.
3. Wikipedia, *Indian Marriage*: https://en.wikipedia.org/wiki/Indian_Marriage_(card_game). An Indian variant: 2–7 players, no printed jokers, runs of 4+, and pip-value scoring. This differs, so we do not use it.
4. Bhoos blog, *Learn to play Marriage*: https://bhoos.games/blog/learn-to-play-the-best-marriage-card-game/. Tiplu/Alter/Man/Jhiplu/Poplu/ordinary jokers, Superman, the dublee mode, and Kidnap/Murder.
5. Bhoos, game page: https://bhoos.games/marriage/. 2–5 players, 3 decks + 3 jokers, 21 cards, regions Nepal/India/Bhutan.
6. Bhoos blog, *Are Marriage and Rummy the same?*: https://bhoos.games/blog/are-marriage-and-rummy-the-same/
7. Dashain app, *Marriage rules*: https://www.dashain.app/marriage/rules. A clear modern rule set: tiplu from the stock top, the maal table (marriage 15/50, tiplu double 8), seen/unseen 3/10 and dublee 8/15, Murder as default, and the "your maal × players − total" formula.
8. gambiter, *Marriage*: https://gambiter.com/cards/Marriage_card_game.html. Variants Open/Tunnel pachaunu/Maal pachaunu/Alter/Murder/Kidnap/Better/Dhoos, illegal trial shapes, and alter scoring only in the "Alter" variant.
9. gamerules.com, *Nepali Marriage*: https://gamerules.com/rules/nepali-marriage/. "One round per participant" and tunnela 5/15/25.
10. bargames101: https://bargames101.com/marriage-cards-game/. Tiplu drawn from the stock bottom, tunnel 5, and a visible discard pile.
11. cardrulesplus: https://cardrulesplus.com/games/marriage/. Says it is played "across India and Bangladesh", but its scoring is a simplified pip-penalty version that is **not** standard Marriage, so we ignore its scoring.
12. App listings: Yarsa *Marriage – 21 Card Rummy* https://play.google.com/store/apps/details?id=io.yarsa.games.marriage, Bhoos https://play.google.com/store/apps/details?id=com.bhoos.marriage and https://apps.apple.com/us/app/marriage-card-game-by-bhoos/id1161818616, Dynamite Games https://apps.apple.com/us/app/marriage-card-game/id6469690904. The listings say "3 sets or 7 dublees" and that maal is shown only after the first sets. The store pages' full text could not be fetched.
13. YouTube: *How to play marriage card (in Nepali, 6+ players)* https://www.youtube.com/watch?v=YHFHMQc70cU (Nepali, not Bangla). The Bangla "২৯ কার্ড কিভাবে খেলে" https://www.youtube.com/watch?v=AtXB7Lngb8c is about **29**, which confirms the name clash. The video content itself could not be watched.
14. Bangladesh card-game context: Pagat *Call Bridge* https://pagat.com/boston/call_bridge.html, Catsatcards *Hazari* https://catsatcards.com/Games/Hazari.htm, and Bangla Wikipedia *তাস* https://bn.wikipedia.org/wiki/তাস (where "ম্যারেজ" = the trump K-Q pair).

**Main disagreements:** values of double tiplu (7 vs 8), marriage (10/30 vs 15/50), and melded vs in-hand maal (Wikipedia gives higher values for melded cards). Also where the tiplu is drawn from (middle/top/bottom), whether printed jokers are included, whether alter scores by default, and what happens when the stock runs out (reshuffle vs void). We picked one default for each and made the rest toggles or presets.
