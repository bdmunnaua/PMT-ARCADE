# Phone UI playtest: Twenty-Nine, Call Bridge, Carrom, Ludo

Date: 2026-10-10. Tester: UX playtest agent. Local dev only (http://localhost:5173, API :8787), test player `uxtester1`, 1,000-unit private rooms with bots.
Viewport: built-in browser, "mobile" preset 375x812 (DPR 2). All games opened straight into the in-app full-screen mode.

Games played:
- Twenty-Nine (#1021): 3 full hands plus the start of hand 4. Bid, doubled, won the bid and chose trump, used "Show colour", and played every trick by tapping.
- Call Bridge (#1032): rounds 1 and 2 played by tapping, round 3 started.
- Carrom (#1041): about 6 of my shots (slide, pull-back, and tap-to-aim + Shoot) against bot_asha.
- Ludo (#1046): about 6 of my turns (short check).

Caveats about the test tool:
- The pane's screenshots often lagged 1 to 5 seconds behind the DOM. Sometimes they were cropped to the top-left of the page. Where a screenshot and the DOM disagreed, I checked the DOM with `getBoundingClientRect` and `innerText`, and the findings below are based on that.
- Twice the pane went hidden and the viewport emulation dropped. While that happened, a few of my turns were auto-played by the turn timer. I have not reported those turns as bugs.

---

## Overall verdict

The card games are close to the "real table" feel:
- Seats are placed around a wooden felt table.
- Turn order visibly goes to the right (anticlockwise).
- Played cards land in front of each seat, and the trick winner's card glows.
- Illegal cards are dimmed, and tapping a card plays it at once.
- The bid, double and trump panels are large and thumb-friendly.

The main things that break the illusion:
1. Nothing explains a hand's result in Twenty-Nine. Two of my three hands ended "cancelled", and only a 5-second status line said so.
2. You cannot look back at the last trick's cards.
3. The full-screen view can scroll, so prompts can end up off screen.
4. Carrom's full-screen layout is too tall for a phone. The Shoot button sits at the edge and the score is below the fold.
5. The Carrom bot never visibly places or aims its striker.
6. Game text is English-only even when the app is set to Bangla.

---

## Twenty-Nine (TwentyNineClient.tsx, CardTable.tsx)

### What works
- **The layout fits 375x812 in full screen without scrolling.** Visible at once:
  - header: hand number, bid, bidder, target, doubled ×2, trump state, turn timer
  - two team score boxes
  - turn banner
  - table with 4 seats
  - 4-card or 8-card hand
- **Seats and turn order feel right.**
  - Me at the bottom, partner bot_rafi at the top, opponents left and right.
  - Bidding went asha (right) → rafi (top) → mitu (left) → me, which is anticlockwise as in a real game.
  - Trick play followed the same order.
  - The active seat chip gets a yellow ring.
- **The bid panel is large and clear.**
  - The 16–28 chips are about 48×46 px and the current minimum is highlighted.
  - "Bid N" and "Pass" are big buttons.
  - The panel title shows the current high bid, e.g. "Your bid (now 17)".
- **The trump picker is excellent.**
  - It shows four suit tiles with how many of each suit I hold ("Diamonds · 2").
  - It has a "7th card (সপ্তম তাস)" option with a one-line explanation.
  - After choosing, the header says "Trump: ♦ Diamonds (only you know it)".
- **"Show colour (কালার দেখান)"** appears only when I am void. It uses the Bangla term players know.
- **The double prompt** ("Double? (×2) — Think bot_asha will miss 18? Double makes this hand worth ±2") is clear and easy to tap.
- **Legal-card handling works.** Illegal cards are greyed and disabled, so a mis-tap can't play them. One tap plays a card, with no confirm step, which matches 29 apps.
- **Trick cards are clear.** Each one lands in front of its player. The winning card gets a gold glow, and "bot_asha wins the trick" shows briefly. Cards are 56–66 px wide, so ranks and suits are easy to read.

### Issues

| # | Issue | Evidence | Severity | Likely file |
|---|---|---|---|---|
| 29-1 | **There is no hand-result summary.** After the 8th trick the game says "Hand finished — next deal coming" and about 4 s later hand N+1 starts. Nothing tells you whether the bid was made or failed, what the card points were, or how the game score changed. The doubled hand 2 (bid 20 by asha) ended with the score box unchanged and no explanation. | Hand 2 → hand 3: the status went straight from "bot_asha wins the trick" to "Hand 3 · bid –" | High | TwentyNineClient.tsx |
| 29-2 | **The "hand cancelled" outcome is hard to spot and feels unfair.** I bid 21, chose ♦ and was ahead 17–11. Then the hand ended as "Nobody asked for the trump — hand cancelled, next deal coming", shown only in the status line for about 5 s. Two of three hands seemed to end with no score change. If this house rule stays, it needs a clear result card, and probably a rules hint during bidding. Many Bangladeshi players play that the bidder's team still scores. | Status text captured at 1.4–5.7 s after the last trick | High (trust/confusion) | TwentyNineClient.tsx (NOT_ASKED message, result UI) |
| 29-3 | **You can't view the last trick.** The centre pill "Last trick → You (+1)" sits inside a `pointer-events-none` layer, so you can't tap it to see the 4 cards. Every 29/Call Bridge app lets you peek at the last trick. | CardTable.tsx:138 `preserve-3d pointer-events-none absolute inset-0 z-20` | Medium | CardTable.tsx, TwentyNineClient.tsx:97 |
| 29-4 | **Nothing marks who led the trick.** With 3–4 cards on the felt you can't tell which suit was led without remembering. A small "lead" marker or a slight z-order or offset would help. | Screenshot of trick with 10♥ / Q♠ / 9♦ | Low-Med | CardTable.tsx |
| 29-5 | **The score text "Game +1/6" is cryptic.** The plus sign and "/6" read like a fraction. Bangladeshi players think in terms of "6 points to win, red/black 6 cards". Consider "Game 1 of 6" or pips/counters. | Opponents box: "Game +1/6 · hand 24 pts" | Low | TwentyNineClient.tsx:68 |
| 29-6 | **Trump state isn't shown on the table.** It appears only in tiny header text ("Trump: chosen, hidden"). Nothing on the felt shows a face-down trump card in front of the bidder, which is what you would see at a real table. | Header row only | Low-Med | TwentyNineClient.tsx / CardTable.tsx |
| 29-7 | **My own bid isn't shown on my seat chip.** Bots' chips show "bid 17" or "pass", but after I bid 17 my chip showed nothing. When the panel reopened I couldn't see what I had bid. | Screenshot "Your bid (now 18)" | Low | CardTable.tsx / TwentyNineClient.tsx |
| 29-8 | **"Show colour" pushes the hand down by about 60 px when it appears**, so a thumb aimed at a card can hit the wrong spot or nothing. This happened twice. Reserve its space, or float it above the hand. | Hand y moved from 848 to 909 in frame coordinates | Medium | TwentyNineClient.tsx |
| 29-9 | **Disabled cards are drawn semi-transparent.** In the overlapped fan, the pips of the card underneath show through (ghosting), which makes the hand look messy. Darken or desaturate them instead of lowering opacity. | 8-card fan screenshot with Q/7/J ghosting | Low-Med | CardTable.tsx |
| 29-10 | **Cards fly in from off-screen, not from the player's seat.** The left player's card starts at x≈-59 px, and the top player's card is briefly drawn above the table rail, behind the turn banner. A real table animation would start at the seat chip. | DOM rect during animation; screenshot with a card clipped at the top | Low | CardTable.tsx |
| 29-11 | **The "X wins the trick" toast overlaps my own seat chip** at the bottom. | Screenshot at hand end | Low | CardTable.tsx |
| 29-12 | **The turn timer is short for a human.** About 15–20 s per bid or card, and a page reload eats into it (sign-in takes 1–2 s). Twice my turn auto-played: an auto-pass in bidding and an auto-play of 7♦. A short warning sound or vibration at 5 s would help. | Timer read 4 s when the page appeared after a reload | Medium | GameUi.tsx (timer) / server timer config |
| 29-13 | **English-only game text.** The app UI was in Bangla (সাইন আউট, ম্যাচ), but all 29 text ("Your bid", "Pass", "Double the bid?", "Your turn") is English. Only "Show colour" and "7th card" have Bangla glosses. | innerText dump | Medium | TwentyNineClient.tsx, CardTable.tsx (i18n) |

---

## Call Bridge (CallBridgeClient.tsx, CardTable.tsx)

### What works
- The header shows "Round 1 of 5 · ♠ spades are trump". The call panel ("Your call: how many tricks will you win?", chips 2–8, a big "Call 2" button and the hint "Win 2 or 3 tricks to score +2") is clear.
- The 13-card hand is a nice arc, sorted by suit with alternating red and black suits.
- Legal cards are raised and bright. The status says "Your turn — play a highlighted card".
- Turn order is anticlockwise (the left player led, then me, then the right player, then the top player).
- Seat chips show tricks won / call and the running score ("3/2 · 2").
- At the end of a round a **Score sheet** appears below the hand: one row per round, with "3/2 (+2)" in green and "5/2 (-2)" in red, plus totals. This is exactly what Call Bridge players expect.
- Bots play about 1.2–2 s apart, which feels natural.

### Issues

| # | Issue | Evidence | Severity | Likely file |
|---|---|---|---|---|
| CB-1 | **Opening the Score sheet scrolls the full-screen view, and the table then stays scrolled.** At the next round the call panel, round header and top seat were all off screen. I only saw the hand and the bottom of the table, and my call timed out (auto-called 2). | Screenshot: Round 3, only table bottom + hand visible; scrollTop of `fixed inset-0 … overflow-y-auto` container > 0 | High | pages/player/MatchDetail.tsx (full-screen container), CallBridgeClient.tsx |
| CB-2 | **13-card tap targets are narrow.** Each card exposes only about 22–28 px of width, below the ~44 px thumb guideline. Hit-testing is correct, but thumbs will mis-tap. A raise-on-press and confirm-on-second-tap, or a two-row hand when there are more than 10 cards, would help. | DOM: card lefts 46, 75, 103, 131… (frame px) | Medium | CardTable.tsx |
| CB-3 | **When all cards are playable (on a lead), the fan spreads past the screen edges.** The first card starts at x = -7 and the last ends at x = 383 on a 375-px screen, so corners are cut. | DOM rects of the 10-card lead | Low-Med | CardTable.tsx |
| CB-4 | **There is no last-trick viewer** (same issue as 29-3). The "Last trick → You" pill can't be tapped. | CallBridgeClient.tsx:50 | Medium | CardTable.tsx |
| CB-5 | **Seat chip "0/2 · 0" is cryptic.** A first-time player won't know it means tricks won / call · score. Use "ডাক 2 · পেয়েছে 0" or icons. | Screenshots | Low-Med | CallBridgeClient.tsx |
| CB-6 | **The Score sheet sits below the hand**, so in full screen you have to scroll (see CB-1). It would work better as a button in the header that opens an overlay, auto-shown for about 3 s at round end. | — | Medium | CallBridgeClient.tsx |
| CB-7 | **Calls are limited to 2–8.** Bangladeshi Call Bridge players often allow up to 13, and some apps allow 1. The rules text says 2–8, so it is consistent, but expect complaints. | Call panel | Low (rules choice) | CallBridgeClient.tsx / engine |
| CB-8 | **There is no dealer or first-lead marker**, and no "who leads" hint at the start of a round. | — | Low | CardTable.tsx |
| CB-9 | **English-only text** (same as 29-13). Bangla "ডাক" for calls is expected. | — | Medium | CallBridgeClient.tsx |

---

## Carrom (CarromClient.tsx)

### What works
- The board is clear and attractive: a wooden frame, black pockets, red-dotted baselines, crisp white and black coins and a red queen. The 3D tilt is mild, so the board stays readable on a phone.
- **Sliding the striker sideways works.** Dragging the striker moved it along my baseline, and the "Move striker ◀ ▶" slider followed.
- **The pull-back slingshot works.** Pulling down and back from the striker and releasing fired a shot. After the shot the power label read "Power 91%" (one shot) and "Power 78%" (another), so the pull length sets the power.
- **Tap-to-aim plus Shoot works.** A white dashed line shows the path to the first coin, a ghost circle shows the contact point, and a yellow line shows where that coin will go. This is excellent aiming help, similar to Carrom Pool.
- The help text explains all three controls.

### Issues

| # | Issue | Evidence | Severity | Likely file |
|---|---|---|---|---|
| CR-1 | **The full-screen layout doesn't fit a phone.** The overlay's content is 1058 px tall but only 788 px are visible. The Shoot button is at 760–808 px, so it is half under the bottom edge. The **score (0/9 vs 5/9) is at y≈854–894, off screen**, so during play I never saw that the bot had 5 coins and I had 0. The 4-line help paragraph and a separate power card take a lot of space. | DOM measurements; screenshots | High | CarromClient.tsx (layout), pages/player/MatchDetail.tsx |
| CR-2 | **The opponent's striker never visibly moves or aims.** During the bot's turn the striker stays at the centre of its line (500,135) for 1–8 s with no aim line, then a shot comes from wherever the bot really placed it. The client code supports showing the opponent's aim (`theirAim`), but bots don't send `aim` events. Against a bot, this is the opposite of "watching your opponent line up a shot". | DOM poll during "is aiming…": cx,cy constant 500,135, no `<line>` | Medium-High | Bot logic (server) + CarromClient.tsx:157-160 |
| CR-3 | **The status and timer are far from the board.** "Your shot — you play White" and the timer are below the board and slider, about 530 px down. Whose turn it is should be on or just above the board, e.g. a glow on the active baseline plus the player name and avatar at each end. | Screenshot | Medium | CarromClient.tsx |
| CR-4 | **You can't pull back for flat-angle shots.** A pull that is mostly sideways is read as "move striker" (`Math.abs(dy) <= STRIKER_R*1.3 && |dx|>|dy|`). Shots along the baseline toward side coins need tap-to-aim plus Shoot. Also, one of my diagonal pulls was not registered as a shot and the turn timed out. | CarromClient.tsx:137; 21 s wait before the bot's turn | Medium | CarromClient.tsx |
| CR-5 | **Power feedback while dragging could not be confirmed.** Synthetic drags don't show intermediate frames. After release the slider showed the new power, but there seems to be no power ring or stretch line around the striker while pulling. Carrom Pool users expect a visible "elastic" line. | — | Medium (verify on device) | CarromClient.tsx |
| CR-6 | **The page behind the overlay shows through at the bottom.** In "full-screen" mode the underlying page's "শুরু হয়েছে" / "শেষ হয়েছে" (match started / finished) label from the details list is visible under the overlay (overlay bottom at 788 px, viewport 812 px). It may be an emulator scrollbar artefact, but the overlay should use `100dvh` and be opaque. | DOM: overlay `fixed inset-0` rect bottom 788; DT text at y 798 | Low-Med | pages/player/MatchDetail.tsx |
| CR-7 | **Turn hand-off is too fast to follow.** The bot sometimes shot within a second of its turn starting, and the coins moved before I could see the striker. | — | Low | Bot pacing (server) |

---

## Ludo (LudoClient.tsx), short check

### What works
- The board is bright and Ludo King-like, with 3D pawns and ★ safe squares.
- "Your turn — roll the die" is shown. The die card shows "UXTESTER1 ROLLED 6", and there is a full-width "Roll the die" button that is very easy to hit.
- Rolling a 6 automatically brought a token out when that was the only legal move, then gave an extra roll.

### Issues

| # | Issue | Severity | Likely file |
|---|---|---|---|
| L-1 | **My colour (Red) is at the top-left.** In Ludo King your own yard is always at the bottom-left, nearest your thumb. The board should rotate so the viewer's colour is bottom-left. | Medium | LudoClient.tsx |
| L-2 | **The die is in a panel below the board, not next to my yard.** The player list (4 rows) starts below the fold, so the other players' progress isn't visible without scrolling. | Low-Med | LudoClient.tsx |
| L-3 | **Bots take about 1 s per turn and my own roll result is replaced within about 0.7 s.** It's hard to see what anyone rolled. Hold the die face for about 1 s and animate pawn hops. | Low-Med | LudoClient.tsx / bot pacing |
| L-4 | **The turn timer seems to keep running across the extra roll after a 6.** I had only 6 s left on the bonus roll. | Low (verify) | LudoClient.tsx / engine |

---

## Shared or full-screen issues (GameUi.tsx, MatchDetail.tsx)

- **The full-screen container (`fixed inset-0 overflow-y-auto`) can scroll.** In Call Bridge and Carrom, important controls can scroll off screen and stay there (CB-1, CR-1). A game view should lock the table area to the viewport (`100dvh` grid: header / table / hand or controls). Secondary panels (score sheet, rules, voice) should go into sheets or overlays.
- **Full screen isn't always the entry state.** Twenty-Nine and Call Bridge opened in full screen. When I tapped "Exit full screen", the hand was entirely below the fold and the app header and bottom tab bar took about 330 px.
- **Inconsistent language.** The app shell is Bangla, but game text is English. Bangla players expect ডাক / পাস / ট্রাম্প / রং দেখাও / ডাবল / রিডাবল, and in Carrom স্ট্রাইকার / কুইন / ফাউল.
- **The page shows a "সাইন ইন হচ্ছে…" spinner on every load** (about 1–2 s). That time comes out of the turn timer when a player reconnects mid-game.

---

## Ranked improvements

1. **Lock the full-screen game layout to the viewport and stop it scrolling** (MatchDetail.tsx, CarromClient.tsx, CallBridgeClient.tsx). Carrom especially: the board, then a compact row with striker slider, power and Shoot, then a scores strip with avatars, all in 812 px. Collapse the help text behind an ⓘ icon.
2. **Add a hand-end or round-end result card in Twenty-Nine** (TwentyNineClient.tsx). Show the bid, who bid, points taken vs target, made or failed, the ×2/×4 effect, the game-score change, and the "cancelled — nobody asked for trump" reason in big type. Keep it up for 3–4 s or until tapped.
3. **Make "Last trick" tappable to show the 4 cards with names** (CardTable.tsx). This is used in both 29 and Call Bridge.
4. **Make the Carrom opponent striker look alive** (bot + CarromClient.tsx). Bots should send `aim` updates: slide to the chosen x, swing the aim line, pause, then shoot. Also highlight the active player's baseline and show both players' names and scores at the board ends.
5. **Bangla localisation of in-game text** (all clients + GameUi.tsx).
6. **Prevent layout shift and mis-taps in the hand** (TwentyNineClient.tsx / CardTable.tsx). Reserve space for "Show colour". Use a darkened style instead of transparency for illegal cards. Widen tap targets for 13-card hands, e.g. press-to-raise and release-to-play, or a two-row hand.
7. **Rotate the Ludo board** so the viewer's yard is bottom-left, and put the die near it (LudoClient.tsx).
8. **Show the bid and trump state on the table in 29.** Show my own last bid on my chip and a face-down trump card in front of the bidder. Clearer score wording ("Game 1 / 6" or pips instead of "+1/6").
9. **Make the turn timer friendlier.** Give a warning pulse or sound at 5 s, and add time back after a reconnect (GameUi.tsx).
10. **Polish.**
    - Cards should fly from the seat chip, not from off-screen.
    - Add a lead-card marker.
    - Keep the "wins the trick" toast off my chip.
    - Keep the Call Bridge fan inside 375 px.
    - Explain the "0/2 · 0" chip format.
