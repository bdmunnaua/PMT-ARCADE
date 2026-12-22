# Game table layouts on phones — what Bangladeshi players expect

Research date: 2026-10-10. Scope: portrait phones (~360–400 px wide; wireframes drawn for 375×812).
Games: Call Bridge / Call Break, Twenty-Nine (29), Carrom (Carrom Pool / Carrom King style), Ludo (Ludo King style).

## How this was researched (and its limits)

- Store listings (App Store, mwm.ai / appfollow mirrors), Miniclip/Ludo King help pages, rules blogs and
  search-engine summaries of tutorials. Google Play pages could not be fetched (pages truncate), Miniclip
  support returns 403, and video content cannot be watched — only titles/descriptions are reachable.
- Store text confirms **features** (bid range, chat/emoji, voice, card tracker, striker slider, pull-back aim,
  dice auto-roll on timeout, "can't see previous trick" complaints) but rarely describes **pixel layout**.
- Where a layout point is a well-known convention of these apps rather than something a source states, it is
  marked *(convention)*. Treat those as strong defaults, and confirm against a phone with the apps installed
  before large changes.

---

## 1. Call Bridge / Call Break

### Standard layout

- **Orientation.** Most Callbreak apps (Bhoos, Octro, Lakdi) and many Bangladeshi "Call Bridge" apps run
  in portrait; some older Call Bridge apps are landscape. Portrait is the safe default for us. *(convention)*
- **Your hand.** One row of 13 cards along the bottom edge, overlapping heavily (only the top-left index
  corner of each card shows), with a slight arc. The hand is sorted by suit with colours alternating
  (♠ ♥ ♣ ♦) and spades on one end. Playable cards stay bright; unplayable ones are greyed out. Playable
  cards often sit slightly higher. You play a card by tapping it, or in some apps by dragging it up.
  *(convention)*
- **Opponents.** Each opponent is a round avatar (photo or initial) with the name under it. The left and
  right players sit at mid-height on the screen edges, and the top player sits under the top bar. A small
  badge next to each avatar shows **tricks won / call** (e.g. `1/3`). Opponents' card backs are usually not
  drawn on phones, or only as a tiny stack. *(convention)*
- **Trick cards.** These land in a tight diamond in the centre, each card offset toward the player who
  played it (bottom card lowest, left card left, and so on). The winning card gets highlighted, and the
  four cards then slide together toward the winner's avatar. *(convention; ours already does this)*
- **Bidding ("call").** A modal in the middle of the table with a **grid of number buttons** (Bhoos: 1–8 or
  1–13; Bangladeshi Call Bridge: minimum 2, see the Knight's Cave review). One tap on a number commits
  the call; nobody uses a −/+ stepper. Other players' calls appear as badges next to their avatars as they
  come in. Bhoos also has a "Secret Call" mode, where you call without seeing the others' calls.
- **Score / round info.** A top bar shows the round (`Round 2/5`), a **scoreboard icon** and a menu. The
  scoreboard is a modal table with one row per round and one column per player (bid, tricks and points),
  plus a total row. It also opens automatically at the end of each round. *(Bhoos screenshot "Scoring in
  CallBreak")*
- **Turn indicator and timer.** A **ring around the active player's avatar** that drains clockwise and
  turns red near the end. There is no separate countdown pill. *(convention)*
- **Chat, emoji and voice.** Bhoos lists "Chats & Emojis". These are small round buttons in a bottom
  corner just above the hand, or in the top bar. Emojis and preset phrases pop out as speech bubbles from
  the sender's avatar.
- **Last trick and card tracker.** Bhoos has a "Cards Tracker" (all played cards, grouped by suit). Most
  apps also let you tap the centre or an icon to see the **last trick**.

### Wireframe (375×812)

```
+-------------------------------------+
| =  Round 2/5   ♠ trump    [sheet] ⚙ |  top bar 44px
|            (o) Rahim                |
|             1/3                     |
|                                     |
| (o)                           (o)   |  side avatars at ~35-40% height
| Karim                        Sumon  |
| 0/2          [K♥]            2/4    |
|         [7♥]      [A♥]              |  trick diamond in the centre
|              [Q♥]                   |
|                                     |
|      (( your avatar, timer ring ))  |
| [emoji][chat]           [mic][last] |
|  ┌┬┬┬┬┬┬┬┬┬┬┬───┐                    |
|  ││││││││││││ 7♦│  13 cards, arc     |  hand ~100px, bottom
|  └┴┴┴┴┴┴┴┴┴┴┴───┘                    |
+-------------------------------------+
   bid popup (centre, over the felt):
   ┌───────────────────────────┐
   │   How many tricks?        │
   │ [1][2][3][4][5][6][7]     │
   │ [8][9][10][11][12][13]    │
   └───────────────────────────┘
```

---

## 2. Twenty-Nine (29)

### Standard layout

The table is the same as Call Bridge (four seats, partners facing each other, trick diamond, 8-card hand),
with these additions:

- **Team scores.** Two compact pills in the top bar. Bangladeshi apps often show game points as a +6/−6
  "card" tally or chips, with the hand points against the target underneath (e.g. `Us 12 / 19`).
  *(convention)*
- **Bidding.** A grid of numbers from 16 to 28 plus a big **Pass** button (in Play 29 Live, "Pass" and the
  number values sit together in one popup). Only numbers above the current bid are enabled. The current
  high bid and bidder show next to the bidder's avatar.
- **Trump selection.** The bid winner sees **four large suit buttons** (♠ ♥ ♦ ♣). Some apps also offer
  "7th card trump" and "Joker / no trump" options. The chosen trump shows as a **face-down card icon** next
  to the bidder's avatar or in a top corner. The bidder can tap it to peek.
- **Calling for trump.** A **"Reveal Trump"** button appears above the hand only when you can't follow
  suit (Play 29 Live lists "Reveal Trump"). After the reveal, the trump suit shows in the corner.
- **Pair (marriage), Double and Redouble.** Buttons above the hand or in the bid popup (29 Card Game
  Online lists Double, and Play 29 Live lists Redouble).
- **Score sheet.** A list of hands (bidder, bid, made or failed, game point ±1, ±2 when doubled).
- **Turn timer.** A ring around the avatar. A real review complains that the turn timer is "too fast" and
  that you are "unable to view previous" tricks. The lesson is to keep the timer visible and generous and
  to offer a last-trick view.

### Wireframe (375×812)

```
+-------------------------------------+
| =  Hand 3  [Us +2] [Them -1]  [≡]   |  team pills in the top bar
|   bid 19 by Rahim · Us 8/19 pts     |  one thin line
|          (o) Partner                |
| [🂠 trump]   (blue ring)             |  face-down trump chip, top-left
| (o) Opp                  (o) Opp    |
|  pass        [J♠]        bid 19     |
|        [9♠]      [A♠]               |
|              [T♠]                   |
|                                     |
|   [ Reveal trump ]  [ Show pair ]   |  only when allowed
| [emoji][chat]           [mic][last] |
|     ┌┬┬┬┬┬┬───┐                     |
|     ││││││││J♥│   8 cards           |
|     └┴┴┴┴┴┴───┘                     |
+-------------------------------------+
   bid popup:  [16][17][18][19][20][21][22]
               [23][24][25][26][27][28]  [ PASS ]
   trump popup:   [ ♠ ] [ ♥ ] [ ♦ ] [ ♣ ]
```

---

## 3. Carrom (Carrom Pool / Carrom King style)

### Standard layout

- **Orientation.** Portrait. The square board fills the screen width. The board is drawn **top-down
  (flat)**, so lines and angles look true. Your baseline is always at the bottom. *(convention)*
- **Players.** Opponent avatar, name and pocketed-coin tally go **above** the board. Yours go **below**.
  A **timer ring** around the active player's avatar drains. Striker stats in Carrom Pool include a "Time"
  stat that sets that limit (Miniclip help).
- **Striker placement.** A **horizontal slider under the board**, with a thumb shaped like the striker,
  moves the striker along your baseline ("Below the Carrom Board, there is a slider from where you can
  change your initial position"). Dragging the striker itself sideways also works in many apps.
- **Aim and power.** You **touch the striker and drag backwards (slingshot)**: "The striker will go in the
  opposite direction from where you drag. The more you drag the more the power". A guide line appears
  when you pull. Its length depends on the striker's **Aim** stat. It shows the first coin hit and that
  coin's path, and on better strikers the **cushion rebound**. Releasing shoots. There is **no Shoot
  button** and **no separate power slider**. Power shows as a ring or arc growing around the striker.
- **Opponent's turn.** You see the opponent's striker slide along their baseline, and their aim line
  rotate, live.
- **HUD.** Small icons in the top bar: emoji/chat, settings and the pot. Pocketed coins appear as small
  coins stacked beside each avatar. The queen's status shows as a small red coin icon by whoever covered
  it.

### Wireframe (375×812)

```
+-------------------------------------+
| <  Carrom · pot 200        [😀] ⚙   |
|  ((o)) Opponent  ●●●○○○○○○  (black) |  avatar + timer ring + tally
| +---------------------------------+ |
| |o                               o| |
| |  ===== opp baseline (S) =====   | |  their striker + live aim line
| |                                 | |
| |            ●○●○●                | |
| |           ○●(Q)●○               | |  board: 343x343, flat
| |            ●○●○●                | |
| |              \                  | |
| |  ===== your baseline (S) =====  | |  pull back from S -> guide line
| |o                               o| |
| +---------------------------------+ |
|  ◀━━━━━━━━━━━(S)━━━━━━━━━━━▶        |  striker slider, 48px tall
|  ((o)) You  ○○○○○○○○○  (white)      |
|  [mic] [emoji]                       |
+-------------------------------------+
```

---

## 4. Ludo (Ludo King style)

### Standard layout

- **Board.** A square board, full width, **flat top-down**, centred vertically. The board is **rotated so
  your colour's yard is at the bottom-left** (your home stretch points up and right). *(convention)*
- **Player panels.** These go **outside the board at the four corners**: two above the board (top-left,
  top-right) and two below (bottom-left, bottom-right). Each panel sits next to the yard of the same colour
  and holds the avatar, name and a **dice box**. Only the active player's dice box is lit. A **timer ring**
  drains around the active avatar. If time runs out, "the dice roll automatically at the end of the timer"
  (Ludo King FAQ).
- **Dice.** You roll by tapping the **die in your own panel** (bottom-left). The die animates there.
  There is no separate "Roll" button.
- **Token selection.** Movable tokens bounce or show a pulsing ring (and in some versions an arrow), and
  you tap one to move it. When there is only one sensible move, the game makes it for you. Stacked tokens
  are drawn slightly offset. Tapping a stack selects one token from it.
- **Social.** Emoji and chat icons sit at the top or bottom edge. Voice chat is built in, with a mic icon
  on each avatar. Ludo King lets you mute chat from the "Chat" icon.

### Wireframe (375×812)

```
+-------------------------------------+
| <  Ludo · pot 400        [💬][😀] ⚙ |
| ((o)) Green [⚀]      [⚀] Yellow ((o))|  top corner panels
| +---------------------------------+ |
| | GREEN  |  ↓  |  YELLOW          | |
| |  yard  |     |   yard           | |
| |--------+  🏠 +--------          | |  board 359x359, flat
| |  RED   |     |   BLUE           | |  your colour bottom-left
| |  yard  |  ↑  |   yard           | |
| +---------------------------------+ |
| ((o)) You  [⚄]        [⚀] Blue ((o))|  bottom panels; tap your die
|                                     |
+-------------------------------------+
```

---

## 5. Comparison with our clients and ranked changes

What we already match: suit-sorted hand with alternating colours (`packages/games/src/common/cards.ts:36`,
order ♠♥♣♦), the 13-card fan that fits 375 px (56 px cards at −38 px overlap ≈ 272 px wide), the
trick diamond, the "hold, then sweep to the winner" animation, the bid and trump panel over the table,
the carrom striker slider, sideways drag, pull-back shooting, live opponent aim, Ludo hop animation,
auto-move when only one token can move, and the full-screen layer.

### Quick wins (≤ ½ day each)

1. **Bid as a number grid, one tap to commit.**
   - Where: `CallBridgeClient.tsx:50-63` (−/+ stepper and "Call N"), `TwentyNineClient.tsx:72-92`.
   - Change: Call Bridge gets a 7-column grid of buttons 1–13. 29 gets a grid of 16–28 with numbers at or
     below the current bid disabled, plus a full-width **Pass** button.
   - Why: every reference app uses a tap grid. The stepper takes three or more taps, and players misread
     the number under time pressure.
2. **Timer ring on the active avatar instead of a header pill.**
   - Where: `GameUi.tsx:83-106` (`SeatTag`), `GameUi.tsx:66-80` (`TurnClock`). Callers:
     `CallBridgeClient.tsx:30`, `TwentyNineClient.tsx:44`, `CarromClient.tsx:290`, `LudoClient.tsx:274`.
   - Change: give `SeatTag` a `deadline` and `serverOffset`, and draw a conic-gradient or SVG ring around
     the avatar coin that drains, turning red at ≤ 5 s. `CardTable` passes the deadline to the seat whose
     turn it is.
   - Why: it is the universal turn signal, and the eye is already on the avatar, not on the top-right pill.
3. **Shorter seat badges.**
   - Where: `CallBridgeClient.tsx:43` renders `call 3 · won 1 · 12.3` at 10 px inside a 9.5 rem tag.
   - Change: show `1/3` (won/call) as a bold badge, and move the running score to the scoreboard.
   - Why: this matches the reference apps, stays readable at 360 px, and stops tags covering the felt.
4. **Score sheet as a modal, not a table under the felt.**
   - Where: `CallBridgeClient.tsx:68-102`, rules text at `:103`, and 29 rules at
     `TwentyNineClient.tsx:133`.
   - Change: add a "📋" icon in the game HUD that opens the round-by-round table in a modal, and
     auto-open it at `ROUND_END` / `HAND_END`. Move the rules text into a "?" modal.
   - Why: in full screen these blocks force scrolling under the table and are never seen during play.
5. **Collapse everything above the table into one HUD row.**
   - Where: `CallBridgeClient.tsx:26-32`, `TwentyNineClient.tsx:36-57` (header line, two team boxes and
     a GameMessage, about 130–160 px above the felt on a phone).
   - Change: use one 32 px row (round or hand · trump · team pills). Turn the GameMessage into a small
     toast on the felt (above your hand) that shows only for your turn or an event.
   - Why: about 150 px goes back to the table and hand, so seat tags no longer need to sit high on the felt.
6. **Raise legal cards on touch devices.**
   - Where: `GameUi.tsx:35` only lifts on `hover:` (no effect on phones).
   - Change: when `playable && onClick`, apply `-translate-y-2` permanently, and keep `dim` for the rest.
   - Why: this is the standard "these are your playable cards" cue, and hover never fires on touch.
7. **29 trump indicator as a card chip, not a sentence.**
   - Where: `TwentyNineClient.tsx:41-43` (long text in the header).
   - Change: put a small face-down card chip at the top-left of the felt (`CardTable` `centre`/new
     `corner` slot). The bidder can tap it to peek (shows `v.trumpCard`). After the reveal it flips to the
     suit symbol.
   - Why: this matches the 29 apps, and the current sentence wraps to two or three lines at 375 px.
8. **Carrom: drop the power slider and Shoot button on phones, and show the panel below the board.**
   - Where: `CarromClient.tsx:292-303` (power range + help + Shoot) and `:286-316`, which on phones
     stacks the status, queen, power, Shoot, scores and rules **below** the board.
   - Change: on phones, put the status and the opponent tag above the board and the slider plus your tag
     below it. Hide the power slider and Shoot button behind a small "assist" toggle (keep them for desktop
     and accessibility). Put the help text in a "?" popover.
   - Why: Carrom Pool has no shoot button, because pull-back and release is the control. Right now the
     Shoot button sits about 600 px down, under the fold.
9. **Carrom: flatten the board on phones.**
   - Where: `CarromClient.tsx:172` (`--tilt: 22deg`).
   - Change: use `--tilt: 0–8deg` below 640 px, the same approach as `.slab.card-table-tilt` in
     `game3d.css:38-45`.
   - Why: reference apps are top-down, and tilt foreshortens the far half and makes the aim line
     misleading. Carrom Pool reviews already blame missed aims on the game.
10. **Carrom slider thumb looks like the striker.**
    - Where: `CarromClient.tsx:278-283`.
    - Change: style the range thumb as a striker disc, at least 44 px, and make the track about 48 px tall.
      The label "Move striker ◀ ▶" can go after the first game.
    - Why: this matches Carrom Pool's under-board slider, which players recognise instantly.
11. **Ludo: remove the duplicate Roll button and tap the die.**
    - Where: `LudoClient.tsx:267-279` (the die in a panel plus a separate "Roll the die" button).
    - Change: keep the die only, with a pulsing ring when `canRoll`.
    - Why: Ludo King has no Roll button. Two controls are confusing, and they push the player list
      down.
12. **Full-screen top bar.**
    - Where: `MatchDetail.tsx:211-220`.
    - Change: replace the text badge `{room.status}` ("open") with a green or amber dot, and add a "⋯"
      menu (rules, score sheet, report a problem).
    - Why: it frees width for the round and pot info. The reference apps keep the top bar to icons only.

### Bigger work (1–3 days each)

13. **Ludo corner player panels with the die in your own panel.**
    - Where: `LudoClient.tsx:230-296`.
    - Change: replace the side column with four panels around the board (two above, two below), each next
      to its yard's colour, with avatar, timer ring, home count and a dice slot. The die renders only in
      the active player's panel.
    - Why: this is the defining Ludo King layout. Today, on phones, the die and the player list sit below
      the board, out of view.
14. **Ludo: rotate the board so your yard is bottom-left.**
    - Where: `LudoClient.tsx:46-122` (`Board`) and the token mapping at `:182-211`.
    - Change: the board is fixed with red at the top-left (`ludo/board.ts:1,50-55`). Rotate the SVG and
      token coordinates by 90° × k so that `v.colors[v.you]` lands at the bottom-left, keeping pawns
      upright.
    - Why: every Ludo King player expects "my corner is bottom-left". Right now a Blue player is
      bottom-left but Red and Green are at the top.
15. **Ludo: flatter board and bigger token hit areas.**
    - Where: `LudoClient.tsx:232` (`--tilt: 28deg`) and `:241` (pawn box `h-[6.6%]`, about 24 px on a
      360 px board).
    - Change: use a tilt of 0–10° on phones. Give movable pawns an invisible hit target of at least 40 px.
      For a stack, tap once to cycle or expand.
    - Why: a 24 px target on a tilted board causes mis-taps, and Ludo King is top-down.
16. **Emoji and quick-chat reactions in every match (not only private voice).**
    - Where: new `ReactionBar` in `games/shared`, rendered by `CardTable` and the Carrom and Ludo
      clients. Server side, reuse the quiet `broadcast` pattern already used for carrom aim
      (`packages/games/src/carrom/module.ts:50-55`) or add a room-level message.
    - Change: add a bottom-corner 😀 button that opens about 8 emojis and 6 Bangla/English preset
      phrases ("ভালো খেলা!", "তাড়াতাড়ি!"). Show each as a bubble from the sender's seat for 2 s, with
      rate limiting and a mute.
    - Why: every reference app lists chat and emojis as a core feature, and it is a big part of the
      social feel.
17. **Voice controls on the table.**
    - Where: `MatchDetail.tsx:94-98` renders `RoomVoice` **below** the table in full screen.
    - Change: show a floating mic button (mute or unmute) in the table HUD, with a speaking indicator on
      each `SeatTag`. Keep the full panel in a sheet.
    - Why: in Ludo King and the 29 voice apps, voice lives on the avatars. Today players must scroll past
      the table to reach it.
18. **Last-trick viewer and simple card tracker.**
    - Where: `CardTable.tsx:157` (centre chip "Last trick → name").
    - Change: make the chip a button that opens the four cards of `lastTrick` with names. Optionally add a
      "played cards" grid (13 × 4, greyed out once played), built on the client from the trick history.
    - Why: Bhoos ships a Cards Tracker, and a 29 app review complains about being unable to view previous
      tricks.
19. **Avatar-style seats.**
    - Where: `GameUi.tsx:83-106`.
    - Change: on phones, render seats as a 40–44 px round avatar with the name below and a badge, rather
      than a pill. This pairs with item 2 (ring) and item 16 (bubbles).
    - Why: every reference app uses round avatars, and pills are wide enough that the side seats overlap
      the trick area at 360 px. That is why `CardTable.tsx:16-21` had to push them up to `top-[13%]`.
20. **29 rules parity in the UI: Double/Redouble.**
    - Where: the bid overlay in `TwentyNineClient.tsx`, with server rules in `packages/games`.
    - Change: Bangladeshi 29 apps (29 Card Game Online, Play 29 Live) offer Double and Redouble after the
      trump is set. If the rules ever add them, put them as buttons in the same centre panel.
    - Why: these are expected by experienced players. This is a rules change, so it needs a product
      decision first.
21. **Carrom: cushion-rebound guide and avatar tally.**
    - Where: `CarromClient.tsx:17-44` (`guide()` stops at the first cushion) and `:305-316` (score cards).
    - Change: extend the guide by one reflection off the cushion. Show pocketed coins as small coin icons
      next to each avatar above and below the board, and drop the 2-column score cards.
    - Why: this matches Carrom Pool's guide (which shows rebounds) and its HUD.

### Suggested order

Items 1, 2, 5, 6, 3, 8, 9, 11, 4, 7, then 13 + 14, 16, 17, 18, 19, 15, 10, 12, 21, 20.

---

## 6. Sources

- Callbreak Legend by Bhoos, App Store (features: Cards Tracker, Secret Call, Chats & Emojis, bid 8 instant win): https://apps.apple.com/us/app/-/id1492146299
- Bhoos, "Call Break Rules" (screenshots "Winning a hand", "Scoring in CallBreak"): https://bhoos.games/blog/call-break-rules-how-to-play-callbreak/
- Call Bridge – Card Game (Knight's Cave), App Store (minimum bid 2, reviews): https://apps.apple.com/us/app/id1199952289
- Call Bridge – Ghochi, App Store: https://apps.apple.com/us/app/id1466749346
- Call Bridge Online Multiplayer, App Store: https://apps.apple.com/us/app/-/id1667837657
- Call Bridge apps on Google Play (listing titles only; pages not fetchable): https://play.google.com/store/apps/details?id=com.knightscave.callbridge , https://play.google.com/store/apps/details?id=com.dynamitegamesltd.callbridge29andcallbreak , https://play.google.com/store/apps/details?id=com.dynamitegamesltd.callbridgeonline
- 29 Card Game – Twenty Nine, App Store (bid 16–28, pair, double): https://apps.apple.com/us/app/-/id6443468231
- 29 Card Game Online, App Store (Double mode, scoreboard, predefined chat, emojis; review complaints: timer too fast, can't view previous): https://apps.apple.com/app/id1660013431
- Play 29 Live / 29 card game LIVE Voice (Pass + numeric bid, Reveal Trump, Redouble, chat, emojis, stickers): https://mwm.ai/es/apps/play-29-live/1550659960 , https://apps.appfollow.io/ios/play-29-live-29-card-game/1550659960?country=us
- 29 card game rules (7th-card trump, joker trump): https://zlevellabs.com/29-card-game-rules/
- Carrom Pool: Disc Game (Miniclip), App Store (reviews on aim precision): https://apps.apple.com/us/app/carrom-pool-disc-game/id1420551478
- Miniclip support, "How to start playing Carrom Pool" (striker control at bottom, Force/Aim/Time stats; 403 to direct fetch, quoted via search summary): https://support.miniclip.com/hc/en-us/articles/4404675218577-How-to-start-playing-Carrom-Pool-
- Carrom tutorial summaries (slider under the board, drag back to shoot, more drag = more power): https://vpn.ijoomla.com/blog/play-carrom-online-with-friends-a-complete-guide-1764815877 , https://skich.app/games/carrom-pool-game-2022
- Carrom King feature summary (striker power & aim options, Freestyle / Black & White): https://www.baijing.cn/product/37679
- Ludo King, mwm.ai listing (voice chat, emojis, themed dice, ad complaints): https://mwm.ai/apps/ludo-king/993090598
- Ludo King FAQ (dice auto-roll at timer end, chat mute): https://ludoking.com/faq
- Ludo how-to summaries (tap die to roll, tap token to move): https://www.republicworld.com/technology-news/gaming/how-to-play-ludo-king , https://rarepike.com/ludo/ludo-king-tips/
