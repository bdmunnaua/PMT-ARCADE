# Hazari (হাজারী) on phones: arranging and reveal UI

Research date: 2026-10-10. Scope: a portrait phone first (wireframes are drawn for 375×812), plus how the design fits our existing card UI
(`CardTable.tsx`, `GameUi.tsx`, `CallBridgeClient.tsx`, the full-screen game page in `MatchDetail.tsx`).
No code was changed for this report.

## How this was researched (and its limits)

- **Sources used:** App Store listings for Hazari apps (Dynamite Games Studio, Foes, OEngines), mirrors of Google Play listings
  (Skich, SimilarWeb, BlueStacks), the Catsatcards rules page, YouTube titles (videos can't be watched, and their descriptions
  did not come through), and App Store listings and reviews for Chinese Poker / Pusoy apps (ZingPlay Pusoy, ZingPlay 十三水,
  13 Poker Deluxe, Chinese Poker Online). Google Play pages themselves truncate and could not be read.
- **What the sources lack:** Hazari listings describe the rules, not the screen. None of them say how cards are moved
  (drag / tap / swap), and none have screenshot captions. The Hazari apps are small (11–54 ratings each), so they have very
  few written reviews.
- **The Pusoy / Chinese Poker category gives more UI evidence.** Its features ("auto-arrange", "drag-and-drop organisation",
  "automatic hand suggestions", "hint system") are named in listings and guides, and its reviews contain the one clear UX
  complaint we found (the arranging timer is too short).
- Points marked *(convention)* are the usual pattern of 13-card arranging apps (ZingPlay Mậu Binh / Pusoy / Capsa style,
  and 3-card "Teen Patti" hand labels). No source here states them, so check them on a phone with one of these apps
  installed before building.

---

## 1. The game as the apps present it (rules that shape the UI)

From Catsatcards and the store listings, which agree on the core rules:

- 4 players, 52 cards, 13 each. Deal and play go **anticlockwise**, starting from the player on the dealer's **right**.
  This matches our table, which draws the next seat on your right.
- Each player splits the 13 cards into **4 groups: 3 + 3 + 3 + 4**. The groups go **from highest to lowest**, and the
  **4-card group must be the lowest**. Only 3 of the 4 cards in that group count for its rank (the player picks which 3).
  The 4th card only adds points to whoever wins the group.
- When done, the player says **"Up"**. After that, nothing can be changed.
- **Hand ranks, high to low:** Troy/Trial/Trio (three of a kind), Colour Run (straight flush), Run (straight),
  Colour (flush), Pair, Indi (high card). Within a run, A-K-Q is highest and A-2-3 second highest.
  **Exact ties go to the group shown later.**
- **Reveal:** the player on the dealer's right shows their 1st group, then the others show theirs anticlockwise. The best
  group **takes all the shown cards** (12 cards, or 16 in the last round). The winner of each round leads the next group.
- **Points:** A, K, Q, J and 10 are worth 10 each, and 2 to 9 are worth 5 each. **360 points per deal.** Totals carry over
  between deals, and the game ends when someone reaches **1000** (হাজার, hence the name). The highest total wins.
- One app (Dynamite) has "selectable game lengths". This suggests offering a shorter target (for example 500) for staked
  quick games.
- **Variants to confirm with Bangladeshi players** before locking the engine: whether A-2-3 is the 2nd-best run or the
  lowest; whether a Pair beats a Colour in their circle (the listings agree on Colour > Pair); and whether the 4-card
  group really has to be the lowest or only "should" be.

What this means for the UI:

1. **A "foul" is almost impossible in Hazari.** Unlike Chinese Poker, the order of the 3-card groups is just "show the
   strongest first", so the app can **sort them for the player**. The only real constraint is "the 4-card group must be
   the weakest". So there is no need for Pusoy's harsh "foul = lose the round" warnings. One soft warning on the 4-card
   row is enough (see 3.4).
2. **Reveal order matters for ties** (the later group wins), so the reveal has to show clearly who showed when.
3. Nothing is played turn by turn: **everyone arranges at the same time**, then the reveal runs on its own. On a phone,
   the arranging step is the whole game and deserves most of the screen.

---

## 2. What the apps do (findings)

| Topic | Hazari apps (BD/IN studios) | Chinese Poker / Pusoy apps |
|---|---|---|
| Orientation | Portrait or landscape. "Supports all screen sizes" (Dynamite) | Mostly landscape in casino-style apps. Portrait in ZingPlay-style apps *(convention)* |
| Arranging | Only "arrange from high to low and call Up" is described | "Drag-and-drop organisation", "automatic hand suggestions" (Pusoy Go guide). "Auto-arrange and tutorials" (GameZone Pusoy Go). "Advanced hint system" (Diamond Capsa Susun) |
| Card moving | Not described | Tap one card, then tap another, to **swap** them. Drag works as an alternative *(convention)* |
| Hand names | Troy / Colour Run / Run / Colour / Pair / Indi in all the rules text | A hand-name label next to each row, updated live as you swap *(convention)* |
| Timer | Not described (the apps are offline vs bots) | A turn timer. A ZingPlay Pusoy reviewer says the shorter timer at higher stakes ("30 seconds vs 1 min") leaves them scrambling, and that hands set in a rush lose |
| Bots | "Very challenging BOTs" (Hazari Royal) | Bots and online play |
| Complaints | "Many bugs" (Dynamite, 2023). "Add online multiplayer" (2024) | Time pressure. Reviewers believe "rigged" bot hands when their good arrangements lose. Pace over thought |
| Reveal | Groups shown one at a time. The winner takes the cards | Row by row (front, middle, back), with +/- per opponent, then a total *(convention)* |

Takeaways:

- **Online Hazari is a gap.** The visible Hazari apps are mostly offline-vs-bots, and a reviewer asked for online play.
  Our edge is a real 4-player online room with voice, plus a clean arranging screen.
- **Auto-arrange and suggestions are standard** in the category. Players expect a one-tap button.
- **The timer must be generous.** The only concrete arranging complaint we found is a timer that is too short. Use **60 s**
  by default (45 s minimum) and auto-arrange anyone who runs out.
- **Show the outcome openly.** Players suspect rigging when they lose without seeing why, so the reveal must show
  every player's cards and hand name, and who won each group.

---

## 3. Arranging phase: recommended phone layout

### 3.1 Why not inside the felt

`CardTable`'s `overlay` sits in the middle of a 5:6 felt and is capped at `max-w-sm`. Four rows of cards plus labels fit
there only at `size="sm"` (40×56 px). That is too small to read the hand at a glance and below the comfortable tap size
for fast swaps. **Recommendation:** while arranging, draw a dedicated **arrange board** (a new `HazariArrange` component)
in place of the felt. Switch to `CardTable` for the reveal. The seats stay visible as a compact strip, so the room still
feels like a table.

### 3.2 Wireframe (375×812, full-screen mode)

```
┌───────────────────────────────────────┐ 0
│ Hazari · #1207     open  🔊  ⎋  ⤡      │ sticky header from MatchDetail (~48px)
├───────────────────────────────────────┤
│ Deal 3 · to 1000     [স্কোর] [নিয়ম] ⏱42s│ status row (TurnClock), ~28px
│ ┌───────────────────────────────────┐ │
│ │ Arrange your 13 cards — tap two    │ │ GameMessage, ~36px
│ │ cards to swap                      │ │
│ └───────────────────────────────────┘ │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐   │ opponent strip (~48px), in table order:
│ │◐ Rafi   │ │◐ Mitu   │ │◐ Bot_A  │   │ left · opposite · right
│ │ 540  ✓ আপ│ │ 610 …   │ │ 480 …   │   │ total + "arranging…" / "Up ✓"
│ └─────────┘ └─────────┘ └─────────┘   │
│                                       │
│ ① ┌──┐┌──┐┌──┐         ┌───────────┐  │ group 1 (3 cards, 56×80) + hand-name chip
│   │A♠││A♥││A♦│         │ ট্রায়  ★★★★★│  │
│   └──┘└──┘└──┘         └───────────┘  │
│ ② ┌──┐┌──┐┌──┐         ┌───────────┐  │
│   │9♣││10♣│J♣│         │ কালার রান  │  │
│   └──┘└──┘└──┘         └───────────┘  │
│ ③ ┌──┐┌──┐┌──┐         ┌───────────┐  │
│   │K♦││K♣││4♥│         │ পেয়ার      │  │
│   └──┘└──┘└──┘         └───────────┘  │
│ ④ ┌──┐┌──┐┌──┐┌──┐     ┌───────────┐  │ the 4-card group. The card that does not count
│   │Q♥││7♠││5♦││2♣│     │ ইন্ডি  +2♣ │  │ is dimmed, and its chip says so
│   └──┘└──┘└──┘└──┘     └───────────┘  │
│   Points in your groups: 45·40·25·25  │ optional small line (card points)
│                                       │
│ ┌──────────┐ ┌──────┐ ┌─────────────┐ │ action bar, fixed above the safe area (~52px)
│ │✨ অটো (১/৩)│ │↺ রিসেট│ │  আপ ✓ (রেডি) │ │ Auto cycles suggestions. Up is the big primary
│ └──────────┘ └──────┘ └─────────────┘ │
└───────────────────────────────────────┘ ~720px used of 812 (safe areas included)
```

Sizes: a row of 4 `md` cards is 4×56 + 3×6 = 242 px. With the 20 px row number and a 76 px chip, that is 338 px, which
fits the 343 px content width (375 minus a 16 px gutter on each side). If needed, the chip can drop **under** the row on
screens narrower than 360 px. Four rows at 80 + 12 px take ~370 px.

### 3.3 Start state

- **Deal straight into the four rows**, not into a loose pile. The 13 cards fill the rows in **plain sorted order**
  (by rank, then suit; *not* a suggested arrangement), so every card always has a place. Then every edit is a **swap**,
  and there is never a "13 cards left to place" state. This is how 13-card arranging apps avoid an empty board.
  *(convention)*
- A short deal animation: cards fly from the dealer's seat into the slots, about 40 ms apart (0.6 s in total).

### 3.4 Interactions (exact)

| Gesture | Result |
|---|---|
| **Tap a card** | Selects it: the card lifts 8 px with an amber ring (the `playable` look). Every other card shows a faint "swap here" outline. |
| **Tap a second card** (any row) | The two cards **swap** with a 150 ms slide. Both rows' hand-name chips update. Selection clears. |
| Tap the selected card again, or empty felt | Cancels the selection. |
| **Drag a card onto another card** | Same as a swap. Drag is a second path for players who expect it (Pusoy Go: "drag-and-drop"). Use pointer events with a 6 px move threshold so a tap is never read as a drag. |
| **Long-press a row number (①–④)** | Selects the whole row. Tapping another row of the same size swaps the whole groups. Only for rows 1–3, and optional: the app orders rows 1–3 by itself. |
| **✨ Auto (অটো)** | Fills the rows with the engine's best arrangement. Each further tap cycles through the **top 3 suggestions** ("অটো ১/৩ → ২/৩ → ৩/৩"), for example "strongest first group" vs "balanced". The previous arrangement can be undone with ↺. |
| **↺ Reset (রিসেট)** | Goes back to the plain sorted deal. One level of undo for the last Auto. |
| **Up ✓ (আপ)** | Locks your groups (it can't be undone, as in the real game). The button turns into "✓ Up — waiting for 2 players". Your seat chip shows "আপ ✓" to everyone. |
| Timer reaches 0 | The server takes your arrangement as it is if it is valid. Otherwise it applies Auto. A toast says "Time's up — your cards were arranged automatically". |

Rules the board applies by itself:

- **Groups 1–3 are ordered automatically when you press Up.** The engine sorts them strongest first. To stop rows jumping
  under your thumb, they do **not** move while you are swapping. Instead, each row number shows the show order it will
  get ("shown 1st/2nd/3rd").
- **4-card row:** the engine picks the 3 cards that count. It takes the strongest 3 that are still **not stronger than
  your weakest 3-card group**. The 4th card is dimmed, and its chip says "+2♣ (points only)".
  If every choice of 3 is stronger than one of your 3-card groups (for example four of a kind), the row gets an amber
  outline and the hint **"Group 4 must be your weakest — swap a card"**. **Up is disabled** until it is fixed, and Auto
  fixes it. This is the only validity warning, and it is soft (not a "foul").
- Hand-name chips use colour *and* text: Trio is gold, Colour Run purple, Run blue, Colour teal, Pair green, Indi grey.
  Each chip includes the top card for quick comparing (e.g. "পেয়ার K").

### 3.5 Opponents and timer during arranging

- **Opponent strip:** three compact `SeatTag`s in a row, ordered **left · opposite · right**, to match the table seen from
  your seat (`slotOf`: right = next seat). Each tag shows the name, total score (`extra`), status ("সাজাচ্ছে…" while
  arranging, "আপ ✓" when ready), and the existing offline/auto/left badge (`seatStatuses`).
- **Timer:** use the existing `TurnClock` in the status row (it turns red at 5 s or less). Add a thin progress bar under the
  action bar that drains over 60 s, so the time left can be seen without reading it. *(convention)*
- When all four players are Up, the reveal starts at once. Nobody waits for the clock.

---

## 4. Reveal phase: recommended layout

Switch to `CardTable` (felt, seats anticlockwise). Each player's group lands **in front of their seat**, where trick cards
land in Call Bridge.

```
┌───────────────────────────────────────┐
│ Hazari · #1207     open  🔊  ⎋  ⤡      │
│ Deal 3 · Group 2 of 4      [স্কোর][নিয়ম]│
│ ┌───────────────────────────────────┐ │
│ │ Mitu wins group 2 with কালার রান    │ │ GameMessage follows the reveal
│ └───────────────────────────────────┘ │
│ ╔═══════════════════════════════════╗ │
│ ║[দান ২/৪]       ◐ Mitu 610 +35      ║ │ corner: group counter. Seat extra: total + this deal
│ ║               ┌─┬─┬─┐ কালার রান    ║ │
│ ║               │8│9│T│ ★ glow       ║ │ winner's group glows (amber ring)
│ ║◐ Rafi 540     └─┴─┴─┘   ◐ Bot_A 480║ │
│ ║ +0  ┌─┬─┬─┐            ┌─┬─┬─┐ +10 ║ │ side seats sit high (SEAT_POS on phones)
│ ║     │5│5│2│  pair      │Q│J│4│ indi║ │
│ ║     └─┴─┴─┘   ┌─┬─┬─┐  └─┴─┴─┘     ║ │
│ ║               │9│T│J│ কালার রান     ║ │ your group (lost the tie: shown earlier)
│ ║               └─┴─┴─┘               ║ │
│ ║          ◐ You 590 +45             ║ │
│ ╚═══════════════════════════════════╝ │
│  Your next: ③ [K♦K♣4♥]  ④ [Q♥7♠5♦2♣]  │ handActions slot: your remaining groups (sm cards)
│                                       │ (no fanned hand in this phase)
└───────────────────────────────────────┘
```

### 4.1 Sequence for each group (about 3.5 s per group, 14 s per deal)

1. **The leader shows first.** That is the player on the dealer's right for group 1, then the previous group's winner.
   Their 3 (or 4) cards fly in face-down and flip (rotateY, 250 ms). Each next player follows **anticlockwise**,
   400 ms apart. A small order badge ①②③④ sits on each group so the "later wins a tie" rule is visible.
2. As each group lands, its **hand-name chip** appears under it ("ট্রায় A", "কালার রান J").
3. **Hold 1.2 s.** The winning group gets the gold ring (the `won` style from `CardTable`), and a centre pill says
   "Mitu জিতল — কালার রান". On a tie: "সমান — পরে দেখানো জিতল" (tie, the later one wins).
4. **Sweep 450 ms.** All 12 (or 16) cards slide to the winner's seat, the same motion as `useFinishedTrick`.
   A floating "+35" rises from the winner's badge, and the badge's "this deal" number counts up.
5. The next group starts. The "Your next" strip loses its left group.

Players can tap **"⏩ Skip"** (একসাথে দেখাও) to show all four rounds at once in a 4×4 grid. This is useful in a replay or
for impatient players. It is display only: the server has already decided everything.

### 4.2 Last-group viewer

Reuse the **"Last trick"** button idea as **"আগের দান" (previous group)**: a panel with all four players' groups from the
previous round, with hand names and the winner. `CardTable`'s `lastTrick` holds one card per player
(`TablePlay { player, card }`), so it needs a small generalisation (`cards: Card[]` plus `label`). Another option is a
Hazari-specific overlay passed through `overlay`.

### 4.3 End of deal: summary, then score sheet

After group 4, the `overlay` panel opens over the felt:

```
┌ Deal 3 result ─────────────────────┐
│  You     +45   ████████░░  590/1000 │  progress bar to 1000 for each player
│  Bot_A   +110  ███████░░░  590      │
│  Mitu    +150  ████████▌░  760  ▲   │  leader marked
│  Rafi    +55   ██████░░░░  595      │
│  Total this deal: 360 ✓             │  shows that nothing is hidden (anti-"rigged")
│        [ স্কোর শিট ]  next deal in 5s │
└─────────────────────────────────────┘
```

**Score sheet** (the existing `Modal` table in `CallBridgeClient`; it opens once per deal by itself):

| Deal | You | Rafi | Mitu | Bot_A |
|---|---|---|---|---|
| 1 | 95 | 80 | 120 | 65 |
| 2 | 70 | 105 | 85 | 100 |
| 3 | 45 | 55 | 150 | 110 |
| **Total** | **210** | **240** | **355** | **275** |

- Each cell shows the points that deal. A second, smaller line can say how many groups were won ("২/৪").
- Every row adds up to 360. Show this in the footer as a quiet integrity check.
- The Total row is bold. Highlight the leader's column, and show "to 1000: 645 left" under each total.
- At game end (someone at 1000 or more), the existing win/lose message and fanfare play. If two players pass 1000 in the
  same deal, the higher total wins. The tie-break must be confirmed; suggestion: then most points in the last deal.

### 4.4 Seat badges during reveal (`seatExtra`)

`"{total} · +{thisDeal}"`, for example "610 · +35". During arranging, the strip shows the total and the status instead.

---

## 5. Bangla text (suggested strings for `i18n-bn.ts`)

Bangladeshi players mostly use English loanwords for the hand names, written in Bangla script. Keep the familiar words
rather than translating them into formal Bangla. Confirm the exact spellings with 3–5 players.

| English key | Bangla | Note |
|---|---|---|
| Hazari | হাজারী | game name |
| Trio (Troy / Trial) | ট্রায় | most-used spoken form. "ট্রায়াল" is also heard. Also "তিনটা এক" as a tooltip |
| Colour run | কালার রান | |
| Run | রান | |
| Colour | কালার | |
| Pair | পেয়ার | the tooltip can say "জোড়া" |
| Indi (high card) | ইন্ডি | tooltip: "কোনো মিল নেই — বড় কার্ড" |
| Group 1 / 2 / 3 / 4 | ১ম দান / ২য় দান / ৩য় দান / ৪র্থ দান | "দান" = a round of showing. Alternative: "গ্রুপ ১" |
| Group {n} of 4 | দান {n}/৪ | the corner badge |
| Arrange your 13 cards — tap two cards to swap | ১৩টা তাস সাজান — দুইটা তাসে ট্যাপ করে অদলবদল করুন | |
| Auto arrange | অটো সাজাও | button: "অটো" + "{n}/৩" |
| Reset | রিসেট | |
| Up (ready) | আপ | the traditional call. Label "আপ ✓" with an aria-label of "রেডি — সাজানো শেষ" |
| Arranging… | সাজাচ্ছে… | opponent status |
| Up ✓ / Waiting for {n} players | আপ ✓ / আরও {n} জনের অপেক্ষা | |
| Group 4 must be your weakest — swap a card | ৪র্থ দান সবচেয়ে ছোট হতে হবে — একটা তাস বদলান | |
| (points only) | (শুধু পয়েন্ট) | for the 4th card that does not count |
| Shown 1st | ১ম দেখাবে | the order hint on a row |
| {name} wins with {hand} | {name} জিতল — {hand} | |
| Tie — the later one wins | সমান — পরে দেখানো জিতল | |
| Previous group | আগের দান | |
| Show all | একসাথে দেখাও | skip the reveal |
| Points | পয়েন্ট | |
| Deal {n} | {n} নম্বর খেলা | or "ডিল {n}" |
| First to 1000 wins | ১০০০ পয়েন্টে জয় | |
| {n} to go | আর {n} পয়েন্ট বাকি | |
| Time's up — your cards were arranged automatically | সময় শেষ — আপনার তাস অটো সাজানো হয়েছে | |
| Score sheet / Total / Scores | স্কোর শিট / মোট / স্কোর | **already in i18n-bn.ts** |

---

## 6. Animations (summary)

| Moment | Animation | Duration |
|---|---|---|
| Deal | Cards fly from the dealer's seat into the rows, staggered | 40 ms each, about 0.6 s |
| Select | Lift 8 px, amber ring (the existing `playable` style) | 150 ms |
| Swap | Both cards slide to each other's slot (FLIP: measure, then transform) | 150–200 ms |
| Hand name changes | The chip cross-fades. A brief sparkle on reaching Trio or Colour Run | 200 ms |
| Up | The button turns into a check. Your rows dim slightly (locked) | 200 ms |
| Reveal group | Fly in face-down, flip | 250 ms + 400 ms between players |
| Winner | Gold ring + centre pill, hold | 1.2 s (as `HOLD_MS`) |
| Collect | The cards sweep to the winner, and "+points" floats up | 450 ms (as `SWEEP_MS`) |
| Deal summary | Progress bars grow to the new totals | 600 ms |

Under `prefers-reduced-motion`, swaps and flips become instant, the sweep becomes a fade, and the hold stays (it is
information, not decoration). Sound: reuse `card` for swaps and reveals, plus `turn` when arranging starts.
Optionally use `navigator.vibrate(10)` on a swap.

---

## 7. Accessibility

- **Keyboard and screen reader:** each row is a `role="group"` with an `aria-label` such as
  "১ম দান: ট্রায়, A♠ A♥ A♦". The cards are buttons (they already have `aria-label` via `cardLabel`). The first activation
  sets `aria-pressed="true"`, and activating a second card swaps. Arrow keys move focus within and between rows.
  Escape cancels the selection.
- **Live region** (`aria-live="polite"`): "Swapped 4♥ and K♣ — group 3 is now Pair K". During the reveal it announces
  each group's winner and points.
- **Not by colour alone:** hand names are always text. Red suits keep their symbols. The timer shows seconds as well as
  colour. The amber warning on row 4 also has a text hint.
- **Tap targets:** `md` cards are 56×80 px, above the 44 px minimum. Never use `sm` cards (40×56) for cards you can move.
- **Time:** 60 s by default, and auto-arrange on timeout, so a slow or new player is never punished with a bad hand.
  Players who use the screen reader path could get +15 s (optional server setting).
- **Bangla text length:** the Bangla labels are longer than the English ones. The chip width (76 px) must allow 2 lines,
  and buttons must wrap rather than truncate.

---

## 8. Fit with the existing code (notes for the implementer)

- **Full screen:** `MatchDetail` already gives a `fixed inset-0` scroll layer with a sticky header and safe-area padding.
  The arrange board should fit in one screen (about 720 px) so that nothing scrolls while the timer runs. The
  playtest found scrolling prompts were a problem in the other games.
- **Arranging:** a new `HazariArrange` component instead of `CardTable`. It reuses `PlayingCard` (`playable` for the
  selected card, `dim` for the 4th card that does not count), `SeatTag` for the opponent strip, `TurnClock`, and
  `GameMessage`.
- **Reveal:** `CardTable` with `hand=[]`, `trick=[]`, and the groups drawn through a Hazari-specific layer.
  `TablePlay` is one card per player, so either extend `CardTable` to accept `Card[]` per seat or pass the groups in
  `overlay`/`centre`. Use `handActions` for the "Your next" strip, `corner` for "দান ২/৪", and `seatExtra` for
  "total · +deal".
- **Server view (suggested):** `phase: 'ARRANGING' | 'REVEAL' | 'DEAL_END' | 'OVER'`, `myGroups` (your current rows),
  `ready: boolean[]`, `deadline`, `reveal: { leader, order: number[], groups: Card[][], names: string[], winner,
  points }[]` (filled only after everyone is Up), `scores`, `history`, `target`. During arranging the server must **never
  send opponents' cards**. It sends only the ready flags.
- **Bots:** give them the same Auto engine (top suggestion, sometimes the 2nd for variety). Have them press Up after a
  random 5–20 s so the "সাজাচ্ছে… / আপ ✓" strip looks alive.

---

## Sources

- Catsatcards, *Hazari* rules: https://catsatcards.com/Games/Hazari.htm
- Hazari – Offline Card Game (Dynamite Games Studio), App Store: https://apps.apple.com/app/id6443794413
- Hazari: 1000 Points Card Game (Foes Media), App Store: https://apps.apple.com/us/app/id1449412328
- Hazari Card Game (OEngines), App Store: https://apps.apple.com/app/id1580540098 · AppGoblin: https://appgoblin.info/apps/1580540098
- Hazari Royal 1000 Points Game (Evonix Ventures), Skich: https://skich.app/games/hazari-royal-1000-points-game · SimilarWeb: https://similarweb.com/tr/app/google/com.vipgames.Hazariroyal
- Hazari [হাজারী] a 1000 Point Card Game, BlueStacks: https://www.bluestacks.com/campaign/com.cuzw.foes.hazari/ar/
- Hazari Card Game হাজারী তাস খেলা, Microsoft Store: https://apps.microsoft.com/detail/9pdbzsg96lgn?hl=en-US
- Tash game collection with Hazari, Skich: https://skich.app/games/call-break-ludo-gin-offline
- YouTube (titles only): https://www.youtube.com/watch?v=7vUHXKRyIjg · https://www.youtube.com/watch?v=_snA_7NZRag · https://www.youtube.com/watch?v=FGxo8UBWQ7I · https://www.youtube.com/watch?v=5EOQDAdLsvs · https://www.youtube.com/watch?v=S20uloI3pG8
- Pusoy ZingPlay – Chinese Poker, App Store (timer complaint): https://apps.apple.com/app/id1636802011
- Chinese Poker 十三水 ZingPlay, App Store: https://apps.apple.com/app/id6572288609
- 13 Poker (Deluxe), App Store: https://apps.apple.com/app/id1583194400
- Chinese Poker Online, App Store: https://apps.apple.com/app/id1090691522
- Pusoy Go guide (drag-and-drop, automatic hand suggestions): https://collegeinsider.com/pusoy-go-download-a-comprehensive-guide-to-the-competitive-13-cards-game
- Pusoy Go (GameZone) beginner guide (auto-arrange): https://www.tribality.com/?p=35545
- Pusoy online guide (3 hands, foul rule): https://bestforandroid.com/igaming/pusoy-online-guide.md
- Pusoy Go store summary, Grand Screen: https://grand-screen.com/games/pusoy-go-competitive-13-cards/
- Diamond Capsa Susun (hint system), App Store: https://apps.apple.com/app/id952725623
- Our own earlier research: `docs/research/table-layouts.md`, `docs/research/playtest-phone-ui.md`, `docs/research/marriage.md`
