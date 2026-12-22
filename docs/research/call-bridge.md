# Call Bridge (Bangladesh) — rules research and code comparison

Researched 2026-10-10. No code changed. Covers the Bangladeshi **Call Bridge** and how it differs from the Nepali/Indian **Call Break**, which many mobile apps now use. Ends with a gap list for our implementation.

## TL;DR

Sources split into two families, and they disagree in predictable ways:

| | **Call Bridge (Bangladesh, traditional)** | **Call Break (Nepal/India, the modern app standard)** |
|---|---|---|
| Direction | Counter-clockwise (to the right) | Counter-clockwise in most sources. Bhoos's blog and lovecardgames say clockwise |
| Min / max call | **2** / 12 (apps often cap at 8) | 1 / 13 (some apps cap at 8) |
| Making a call | Win **exactly call or call+1** | Win the call **or more** |
| Overtricks | call+2 or more = **failure, −call** | +0.1 per extra trick |
| 8+ calls | **Bonus: +13** if made (some use +16) | Plain scoring, or the app mode "Super 8 / 8-hand win" = instant game win |
| Missed call | −call | −call |
| Length | No fixed end, or first to a target score (for example 30 or 50) | **Exactly 5 rounds**, highest total wins |
| Must beat when following suit | **No** ("not obliged to head the trick") | **Yes**, must play higher if able |
| Void in led suit | Must trump, and must over-trump if able. Otherwise any card | Same |

Our code follows the **Nepali Call Break** family (1–13, +0.1 per overtrick, must-beat in suit, 5 rounds). It also plays **clockwise** on screen. On the points that make the game feel Bangladeshi (min call 2, call/call+1 window, 8+ bonus, no forced heading, counter-clockwise play), it differs from Bangladeshi Call Bridge.

---

## (a) Bangladeshi Call Bridge — clean spec

This follows Pagat's Call Bridge page, which credits two Bangladeshi informants (Kayes Islam, Farhan Hussain). Bangladeshi app descriptions (Ghochi, Dynamite Games, Virtual Beggars "Call Bridge", Shownak Chakma's "Call Bridge – Card Game") repeat its wording almost word for word. Where those apps differ, it is noted.

1. **Players:** 4, each playing alone. Standard 52-card deck. Rank in each suit is A K Q J 10 9 8 7 6 5 4 3 2.
2. **Trump:** Spades (ইস্কাপন) are always trump. Any spade beats any card of another suit.
3. **Direction:** Deal, calling and play all go **counter-clockwise**, passing to the right.
4. **First dealer:** Any player, or chosen by cutting or drawing. The deal then passes to the **right**, to the previous dealer's right-hand neighbour.
5. **Deal:** One card at a time, face down, 13 each.
6. **Calling:** Starts with the player to the dealer's right and goes counter-clockwise, ending with the dealer. Each player calls once, openly, and later players see earlier calls. **The minimum call is 2.** Pagat calls 12 "the maximum sensible call". Several BD apps limit calls to **2–8**.
7. **Opening lead:** The player to the dealer's right leads the first trick. Any card may be led, including a spade. After that, the winner of each trick leads.
8. **Following:**
   - a. You must follow suit if you can. **You do not have to beat the cards already played.**
   - b. If you are void in the led suit, you must play a spade **if that spade would beat every spade already in the trick**. If no spade has been played, any spade does this.
   - c. If you are void and have no spade that can win, you may play any card, including a losing spade or a discard.
9. **Trick winner:** The highest spade, or if no spade was played, the highest card of the led suit.
10. **Scoring per deal:**
    - **Success** means winning exactly the call or call+1 tricks. You then **gain the call**.
    - **Failure** means winning fewer than the call, *or* call+2 or more. You then **lose the call**.
    - **Bonus calls (8 or more):** success scores **+13**, whatever the call was. Some players use +16. Failure scores −call. Example: a call of 9 gets +13 for 9 or 10 tricks, and −9 for 8 or fewer, or for 11 or more.
11. **Game end:** Traditionally open-ended, with the highest total winning whenever the table stops. Apps and many households play **to a target score** fixed before the game. Bissoy gives 50 as an example; Bhoos offers 20 or 30. When several players reach the target in the same deal, the higher total wins (GameRules.com).
12. **Ties:** No source defines this. A common-sense rule is that tied leaders share the result, or the table plays one extra deal.

## (b) Variants and how widespread they are

| Variant | Where seen | Spread |
|---|---|---|
| **Calls 1–13, +0.1 per overtrick, −call if missed** | Catsatcards, lovecardgames, Bhoos blog, theworldatplay, every big Nepali/Indian app (Callbreak.com/Teslatech 100M+, Bhoos, Zeeron) | **Dominant online.** Bangladeshi players who learned on mobile know this one. |
| **Exactly 5 rounds** | All Call Break sources and apps. Pagat lists 5 or 10 deals as a variant | Dominant in apps. Bhoos also offers 10 rounds or a race to 20/30. Call Break Plus offers 3/4/5 rounds. |
| **Must beat ("head") the trick when following suit** | Call Break sources (catsatcards, Bhoos, lovecardgames). Pagat lists compulsory overtaking only as an optional variant. theworldatplay says tables disagree | Universal in Call Break apps. **Not** part of the traditional Bangladeshi rules. |
| **Min call 2** | Pagat, GameRules, Ghochi, Dynamite (2–8), Virtual Beggars, itch.io BD app, user reviews of the Shownak Chakma app | **Strongly Bangladeshi.** Every source labelled "Call Bridge" has it. |
| **Max call 8 (1–8 or 2–8)** | Dynamite Call Bridge (2–8), Zeeron (1–8), Call Bridge Call Break offline (2–8 / 1–8). The Bangla search snippet also says 1–8 | Common app limit. |
| **8+ call = +13 bonus (some use +16)** | Pagat, GameRules, catsatcards' Call Bridge column, Bhoos (as a variant) | The traditional Bangladeshi rule. |
| **"Super 8" / 8-hand instant win**: call 8 or more and make it, and you win the whole game | Zeeron, Bhoos ("8-Hand Win"), Teslatech ("Super 8 Bid" mode) | A popular **optional app mode** (Nepali origin). |
| **Redeal if any hand has no spade** | Pagat (variant), catsatcards | Common house rule. theworldatplay's Call Break says "never redeals". |
| **Redeal if a hand has no face card (no A/K/Q/J)** | catsatcards | Less common house rule. |
| **Redeal if the four calls total ≤ 9** (Pagat). Catsatcards uses "< 8" | Pagat, catsatcards, lovecardgames | Occasional house rule against everyone calling low. |
| No spade lead on the first trick | Pagat | Rare. |
| Blind bid (call before seeing your cards, for more points) | Teslatech, Callbreak.com | App-only mode. |
| Clockwise play | Bhoos blog, lovecardgames ("clockwise is most common") | A minority. Every Bangladeshi source says counter-clockwise. |
| Turn timer | Apps advertise timers but none publishes a figure. Bhoos changelog mentions a "user timer" | No standard. 10–20 s per card is typical in practice; that range is not sourced. |

## (c) Our code vs the Bangladeshi rule (ranked by importance)

Files:
- R = `packages/games/src/call-bridge/rules.ts`
- M = `packages/games/src/call-bridge/module.ts`
- C = `apps/web/src/games/call-bridge/CallBridgeClient.tsx`
- T = `apps/web/src/games/shared/GameUi.tsx` and `CardTable.tsx`

| # | Topic | Our code | Bangladeshi rule | Suggested change |
|---|---|---|---|---|
| 1 | **Overtricks / success window** | R:150-152 `roundDelta`: made means `tricks >= call` and scores `+call` plus 0.1 per extra trick. It never fails on overtricks | Success only for call or call+1. call+2 or more = −call | Add a `bdScoring` ruleset: `ok = tricks === call \|\| tricks === call + 1` → `ok ? (call >= 8 ? 130 : call*10) : -call*10` (scores are in tenths). Update the help text C:103. |
| 2 | **8+ bonus** | None (R:151) | Success on a call of 8 or more = +13 | Part of #1. Optionally add a "Super 8 instant win" toggle: in `endRound` (R:154-161), if any bid ≥ 8 is made, call `finish` with that player as winner. |
| 3 | **Minimum call** | R:86 allows 1–13. The client stepper clamps at 1 (C:54). The bot's floor is 1 (R:193). The missing-bid fallback is `?? 1` (R:155) | Minimum 2 | Make the bounds `CB_MIN_CALL = 2` and `CB_MAX_CALL = 12` (or 8 for the app feel). Use them in R:86, R:193 (`Math.max(2, …)`), R:155 (`?? 2`), C:54/C:58. C:12 already defaults to 2. |
| 4 | **Must-beat when following suit** | R:120-122: if you can follow and the trick isn't trumped, you **must** play higher than the winning card | Not obliged to head the trick. Any card of the led suit is legal | For BD mode, return `follow` unconditionally when you have the led suit (drop R:121-122). Keep the void rules in R:124-128, which already match Pagat. Update the help text C:103 ("beat the winning card when you can"). |
| 5 | **Direction of play on screen** | `nextSeat` = seat+1 (cards.ts:41). `relativeSeat` puts seat+1 at **left** (T: GameUi.tsx:125, CardTable.tsx:14-20). So turns go bottom→left→top→right, which is **clockwise** | Counter-clockwise: the next player sits on your **right** | Display-only fix: map relative position 1 to the right slot. For example in CardTable use `SEAT_POS[(4 - pos) % 4]` (and the same for `TRICK_AT`/`FLY_FROM`), or change `relativeSeat` to `(you - seat + n) % n`. The engine needs no change. Check Twenty-Nine too, since it shares CardTable and BD 29 is also anticlockwise. |
| 6 | **Game length / win condition** | R:15 `CB_ROUNDS = 5`, finished at R:159. M:102 hard-codes `rounds: 5` | Traditional Bangladeshi play is open-ended or first to a target. The app standard (Call Break) is 5 rounds | Keep 5 rounds as the default, since it suits short paid sessions and matches the apps. Optionally add a "target 30" mode. Have M:102 use `CB_ROUNDS` instead of the literal. |
| 7 | **Redeal when a hand has no spade** | R:67-71 silently re-shuffles up to 50 times | House variant only. Call Break apps don't redeal | Acceptable, and invisible to players. Optionally also redeal a hand with no face card. If you do neither, drop it for simplicity. Low priority. |
| 8 | **Low total calls redeal** | Not implemented | Variant: if total calls ≤ 9, the same dealer redeals | Optional. With min call 2 the floor is already 8, so it rarely matters. Skip. |
| 9 | **First dealer** | Fixed. `dealer: 3` (R:47), so seat 0 deals first | Any player, or by cutting | Pick the first dealer at random in `startMatch` with `ctx.random`. Cosmetic fairness. |
| 10 | **Ties** | R:167-169: tied top scores → draw, stakes refunded | No standard | Fine. Alternatively break ties by the last round's score. Document whichever is chosen. |
| 11 | **Bot bidding** | R:184-194 can return 1 | It should respect the min call (2) and the BD success window | Clamp to `[2, 12]`. With the call/call+1 window the bot must also avoid overtricks, so `botCard`'s "once it has enough, play low" (R:220-233) becomes more important. Add: once it has call+1 tricks, actively shed winners. |
| 12 | **Turn timer** | M:5: 20 s per bid and per card | No standard | 20 s is reasonable. Apps usually feel like 10–15 s per card. Could use 15 s per card and 20 s per call. Low priority. |
| 13 | **Copy / labels** | C:28 "spades are trump" (fine). C:103 describes the Call Break rules | | Update once the ruleset is decided. Use the Bangla terms in the UI: কল (call), পিঠ (trick), ইস্কাপন (spades). |

What already matches: 4 players, 52 cards, 13 each; spades always trump; A-high ranking; calling one at a time from the dealer's next seat; the dealer's next seat leads first; trick winner leads; void → must trump and must over-trump if able, otherwise any card (R:124-128 matches Pagat exactly); −call on failure; individual scores.

**Recommendation:** Ship a "Bangladeshi Call Bridge" ruleset as the default. That means changes 1–5: min 2, call/call+1 window, +13 for 8+, no forced heading, and counter-clockwise display, keeping 5 rounds. Optionally keep the current logic as a "Call Break (Nepal)" table option, since many players know it from the apps.

## (d) Sources

1. Pagat — Call Bridge (Bangladeshi informants; last updated 18 Mar 2023): https://www.pagat.com/auctionwhist/call_bridge.html (also https://pagat.com/boston/call_bridge.html)
2. GameRules.com — Call Bridge: https://gamerules.com/rules/call-bridge/
3. Catsatcards — Call Break, with a Call Bridge comparison table: https://catsatcards.com/Games/Call-Break.html
4. The World at Play — Call Break vs Call Bridge differences: https://theworldatplay.com/en/games/call-break
5. Lovecardgames — Callbreak: https://lovecardgames.com/callbreak
6. Bhoos blog — Call Break rules: https://bhoos.games/blog/call-break-rules-how-to-play-callbreak/
7. Call Bridge – Ghochi (App Store, "classical game of Bangladesh"): https://apps.apple.com/us/app/id1466749346
8. Call Bridge Online Multiplayer, Dynamite Games (App Store; calls 2–8, target score): https://apps.apple.com/us/app/-/id1667837657 and Google Play https://play.google.com/store/apps/details?id=com.dynamitegamesltd.callbridgeonline
9. Dynamite 3-in-1 (Call Bridge / Call Break / 29): https://play.google.com/store/apps/details?id=com.dynamitegamesltd.callbridge29andcallbreak
10. Call Bridge – Card Game (Shownak Chakma): https://apps.apple.com/us/app/id1199952289
11. Call Bridge Call Break offline (2–8 vs 1–8; 5 rounds for Call Break): https://apps.apple.com/us/app/call-bridge-call-break-offline/id1669512958
12. Call Bridge (Virtual Beggars), APKPure: https://apkpure.com/jp/call-bridge/com.virtualbeggars.callbridgeplus
13. Call Bridge Card Game Offline (itch.io): https://free-card-games-offline.itch.io/call-bridge-card-game-offline
14. Callbreak Legend by Bhoos (8-hand win, 5/10 rounds, race to 20/30): https://apps.apple.com/us/app/-/id1492146299
15. Callbreak.com / Teslatech (100M+, Super 8 mode, blind bid): https://play.google.com/store/apps/details?id=io.teslatech.callbreak and https://apps.apple.com/us/app/callbreak-com-card-game/id1046460939
16. Callbreak Offline, Zeeron (bids 1–8, "super bid 8 = instant win"): https://play.google.com/store/apps/details?id=com.zeeron.callbreak
17. Call Break Plus (BlueStacks; 3/4/5 rounds): https://www.bluestacks.com/campaign/com.unrealgame.callbreakplus/en
18. Bissoy Q&A (Bangla) "কল ব্রিজ খেলার নিয়ম কি?" (target score, e.g. 50): https://www.bissoy.com/qa/684358
19. YouTube, Protidin Protiniyoto, "কল ব্রিজ কিভাবে খেলে – বিস্তারিত নিয়ম" (~1.28M views, 2020; the description has no rules and the transcript was unavailable): https://www.youtube.com/watch?v=JBvZKF3kErw
20. YouTube, "কল ব্রিজ খেলার নিয়ম Rules of call bridge" (2019): https://www.youtube.com/watch?v=m1lvobVeGDQ ; "call bridge game bangla tutorial" (~92k views): https://www.youtube.com/watch?v=JI3uYSOLqhc

Could not be read (blocked or down): bracketpost.com and sonelablog.com Bangla rule pages, mdharunur.com, Wikipedia (it has no Call Break article; "Call Bridge" redirects to Spades). The YouTube videos had to be judged from their titles and descriptions, so spoken house rules in Bangla videos are not checked. Before shipping, it's worth a quick check by someone who plays in Bangladesh, especially on #4 (forced heading) and the target-score question.
