# Call Bridge audit: does our game match Bangladeshi play?

Audited 2026-10-10. No code was changed. This audit re-checks the rules change described in `docs/research/call-bridge.md` against fresh sources, and looks for bugs and edge cases in the new code.

Files reviewed:
- R = `packages/games/src/call-bridge/rules.ts`
- M = `packages/games/src/call-bridge/module.ts`
- C = `apps/web/src/games/call-bridge/CallBridgeClient.tsx`
- T = `apps/web/src/games/shared/CardTable.tsx` and `GameUi.tsx:144` (`relativeSeat`)
- `docs/GAMES.md` §Call Bridge, `tests/unit/games.test.ts:104-153`, `migrations/0002_reference_data.sql:94`

## Verdict

**Overall:** The core rules now match the traditional Bangladeshi game as Bangladeshi informants and Bangladeshi apps describe it. The one clear difference is **game length**. Bangladeshi Call Bridge is played to a target score or left open-ended; "exactly 5 rounds" comes from Nepali Call Break. Two points carry medium confidence because Bangladeshi sources disagree among themselves:
- **The call+1 window.** One Bangladeshi studio, Dynamite Games, says a call is made with "the number of tricks called or more".
- **The 2–8 cap.** Pagat and the traditional sources allow calls up to 12.

## Verdict table

| Rule | Our behaviour | Bangladeshi practice | Confidence | Evidence | Keep / change |
|---|---|---|---|---|---|
| Players, deck, ranks | 4 players, each alone; 52 cards, 13 each; A high | Same | High | [Pagat](https://www.pagat.com/auctionwhist/call_bridge.html), [Bissoy (Bangla)](https://www.bissoy.com/qa/684358) | Keep |
| Trump | ♠ always trump | Same (ইস্কাপন / ইষ্কা is the fixed trump) | High | Pagat, Bissoy, [GameRules](https://gamerules.com/rules/call-bridge/) | Keep |
| Direction | Engine uses seat+1. `slotOf` (T:40) draws seat+1 on your **right**, so turns pass anticlockwise | Counter-clockwise; the deal passes to the right | High | Pagat, [Dynamite Call Bridge](https://apps.apple.com/us/app/-/id1667837657) ("counter-clockwise"), [Virtual Beggars](https://apkpure.com/call-bridge/com.virtualbeggars.callbridgeplus), [Ghochi](https://apps.apple.com/us/app/id1466749346) | Keep |
| Dealer rotation | `deal` moves the dealer to seat+1, which is on the right (R:80) | Deal passes to the right | High | Pagat, GameRules | Keep |
| First call and first lead | The player at dealer+1 (dealer's right) calls first and leads first (R:87, R:98) | The player to the dealer's right calls first and leads | High | Pagat, GameRules | Keep |
| First dealer | Always seat 0: `dealer: 3` (R:54), then +1 | Any player, or chosen by a cut | Medium | Pagat | Change (cosmetic): pick at random |
| Minimum call | 2 | 2 | High | Pagat, GameRules, Ghochi, Virtual Beggars, Dynamite, [itch.io BD app](https://free-card-games-offline.itch.io/call-bridge-card-game-offline), [theworldatplay](https://theworldatplay.com/en/games/call-break) ("calls start at 2") | Keep |
| Maximum call | 8 | Traditional: no hard cap; 12 is "the maximum sensible call". Bangladeshi apps commonly cap at 8 | Medium | Pagat, GameRules (2–12), [catsatcards](https://catsatcards.com/Games/Call-Break.html) (max 12) vs Dynamite (2–8: [app 1](https://apps.apple.com/us/app/-/id1667837657), [app 2](https://apps.apple.com/us/app/-/id1669512958)) | Keep. 8 matches the BD apps, and calls of 9–12 are almost never made |
| Following suit | Any card of the led suit; no need to beat (R:125-126) | Not obliged to head the trick. Dynamite lists "must play higher card" only under its **Call Break** rules, not under Call Bridge | Medium-high | Pagat, Ghochi, Virtual Beggars, itch.io, [Dynamite (Call Break section)](https://apps.apple.com/us/app/-/id1669512958) | Keep |
| Void in led suit | Must play a spade that beats the spades in the trick (any spade if none); if you have no such spade, any card (R:127-131) | Same | High | Pagat, GameRules ("must try to beat the highest trump played if able"), Virtual Beggars | Keep |
| Trick winner | Highest spade, else the highest card of the led suit (R:104-117) | Same | High | Pagat, Bissoy | Keep |
| Made call | Exactly call or call+1 tricks → +call | Pagat, catsatcards, theworldatplay, Ghochi and itch.io say call or call+1. Dynamite and GameRules (for calls under 8) say "called or more" | Medium | Pagat, catsatcards, theworldatplay vs [Dynamite](https://apps.apple.com/us/app/-/id1669512958), GameRules | Keep. This is the rule most often written down as *Bangladeshi* |
| Overtricks (call+2 or more) | −call | −call in the traditional sources; no penalty in some apps | Medium | As above | Keep. Spell it out in the UI, because people who learned on apps will be surprised |
| Call of 8 made | +13 | +13 for any made call of 8 or more. Pagat notes some players use +16 | High (13) | Pagat, Virtual Beggars, GameRules, catsatcards, Ghochi ("bonus") | Keep |
| Failed call | −call | −call | High | All sources | Keep |
| Game length | Exactly 5 rounds; highest total wins (R:17, R:165) | **Target score agreed in advance** (Bissoy gives 50 as an example; Dynamite and GameRules play to a target), or open-ended. "5 rounds" is the Call Break or app convention; Pagat lists 5 or 10 deals as a variant | Medium-high that it differs | Bissoy, GameRules, Dynamite, catsatcards ("usually no specific required score"), Pagat (5/10 deals as a variant) | Keep 5 rounds for paid, time-boxed tables, but label it honestly, or add a "first to 30" mode (see change 1) |
| Ties | Equal top scores → draw and refund | No standard | n/a | n/a | Keep |
| Redeal when a hand has no spade | Silent reshuffle (R:74-78) | House variant | Medium | Pagat (variant) | Keep (invisible to players) |
| Redeal when calls total ≤ 9 | Not implemented | House variant | Low | Pagat (variant), catsatcards | Optional |
| "8 call wins the game" | Not implemented | Nepali or app mode ("Super 8", "8-hand win"). The Bangla search result came from a Callbreak.com (Teslatech) listing, not a Bangladeshi source | Medium that it is *not* Bangladeshi | Search snippet via [Callbreak.com Play listing](https://play.google.com/store/apps/details?id=io.teslatech.callbreak&hl=en_US); Pagat does not mention it | Keep it out. At most offer it as an option |

Bangla-language sources were thin. Bissoy only confirms the basics: follow suit, trump with spades (the highest spade wins), "পিট" for a trick, and play to a target such as 50. Two pages, bracketpost.com (TLS error) and mdharunur.com (DNS failure), could not be fetched. YouTube result pages returned no content, so spoken house rules in Bangla videos are still unchecked. Someone who plays in Bangladesh should quickly confirm the **call+1** and **game-length** points.

## Bugs and edge cases (file:line)

1. **Bot sheds the wrong card when it is forced to win a trick it does not need.** R:237. When the bot already has its call and every legal card wins, it plays the *lowest* winner. Taking the trick with the highest card would throw away a future winner and lower the risk of reaching call+2, which now costs −call. The comment on R:231 says the bot sheds high cards, but this path does the opposite. Also, when the bot leads with its call already made, it leads its lowest card (R:237) and makes no effort to lose the lead. That is acceptable.
2. **Dead or redundant code in `botCard`.** R:241 `if (!needs)` can never be true here, because the `!needs` case already returned at R:230-238. The `needs &&` on R:248 is also redundant.
3. **Idle-player auto-play ignores the call window.** R:202-205. `autoCard` always plays the lowest legal card, whatever the player has called. Under the new scoring a timed-out human can easily end up with call+2 or more, or with too few tricks. This is acceptable as a penalty for being idle, but it is harsher than before because overtricks now cost the whole call. Consider using `botCard` for idle humans too (M:40).
4. **Games already in progress switch rules mid-game.** `endRound` (R:160-167) applies the new `roundDelta` to every round still being played, including bids made under the old rules: a bid of 1, or of 9–13, is still scored. The new formula handles those values (a made call of 1 → +1; a made call of 9–13 → +13). However:
   - a game can mix old rounds (scored +call +0.1 per overtrick) and new rounds;
   - totals can keep decimals (C:9 handles the display);
   - the module version is still `'1.0.0'` (M:46, `migrations/0002_reference_data.sql:94`), so a mixed-rules game cannot be told apart afterwards.

   Recommendation: deploy when no Call Bridge rooms are active, or bump the version, and if needed store a `rules: 'bd'` flag in the state.
5. **The first dealer is always seat 0** (R:54 → R:80). Seat 1 therefore always calls and leads first in round 1, and seat 0 always calls last. Seat 0 is usually the room creator, which gives a small information edge. Pick the first dealer from `ctx.random` in `startMatch` (M:57).
6. **The no-spade redeal stops after 50 attempts** (R:74-78) and then uses the last deal. The chance of reaching that point is negligible, so this is only noted.
7. **Copy is out of date.** `migrations/0002_reference_data.sql:94` describes the game as "Bangladesh-style Call Bridge (Call Break)…". Drop "(Call Break)", since the game no longer follows Call Break rules. `docs/GAMES.md:29-32` and the help text at C:107 are correct.
8. **Test coverage gaps** (`tests/unit/games.test.ts:111-119`):
   - no test covers a void player who holds only spades lower than the trump already played, who should be free to play any card;
   - no test covers a spade lead;
   - nothing tests `slotOf` (the direction of play on screen).

Checked and correct:
- `legalCards` for a spade lead when you are void in spades.
- Spectators: `relativeSeat` clamps `you = -1` to 0 (GameUi.tsx:144), and `bid`/`play` throw for player −1.
- `TRICK_AT` and `FLY_FROM` are indexed by the same slot, so cards fly in from the right seat.
- The client clamps the call to `minCall`–`maxCall` and the "+13" hint at C:61 is correct.
- `finish` ignores forfeited players.

## Recommended changes (ranked)

1. **Game length (product decision).** If "Bangladeshi" is the selling point, offer a **"first to 30"** mode, with a hard cap such as 10 deals (highest total wins at the cap) so paid tables stay time-boxed. Otherwise keep 5 rounds and label it "5 deals (app style)" in the rules text (C:107, GAMES.md:31). Pagat lists a fixed 5 or 10 deals as an accepted variant, so 5 rounds is defensible.
2. **Fix the bot overtrick logic** (R:237). When forced to win while it already has enough tricks, the bot should win with its highest card. Optionally, once it reaches call+1, lead the suit where it is most likely to lose the trick. Remove the dead code at R:241 and R:248.
3. **Protect games in progress during the rule switch** (bug 4): bump the module version, or deploy when no rooms are active.
4. **Pick the first dealer at random** (bug 5).
5. **Use `botCard` for idle and forfeited humans** instead of `autoCard` (bug 3). This is gentler under the call+1 window.
6. **Make the call+2 penalty more visible in the UI.** For example, show "Safe: 4–5 tricks" on the seat tag. Players coming from Call Break apps expect overtricks to be harmless (some Bangladeshi apps, such as Dynamite, also allow "or more").
7. **Fix the migration description** (bug 7) and add the missing tests (bug 8).
8. **Optional house-rule toggles**, all low priority: redeal when calls total ≤ 9; "Super 8" instant win (Nepali app mode, not Bangladeshi); allow calls up to 12 (traditional).

## Sources (fetched 2026-10-10)

- Pagat, Call Bridge (Bangladeshi informants): https://www.pagat.com/auctionwhist/call_bridge.html
- GameRules.com, Call Bridge: https://gamerules.com/rules/call-bridge/
- catsatcards, Call Break vs Call Bridge: https://catsatcards.com/Games/Call-Break.html
- The World at Play, Call Break vs Call Bridge: https://theworldatplay.com/en/games/call-break
- Bissoy (Bangla Q&A), "কল ব্রিজ খেলার নিয়ম কি?": https://www.bissoy.com/qa/684358
- Call Bridge Online Multiplayer (Dynamite): https://apps.apple.com/us/app/-/id1667837657
- Call Bridge Call Break offline (Dynamite; separate Call Bridge and Call Break rules): https://apps.apple.com/us/app/-/id1669512958
- Call Bridge – Ghochi: https://apps.apple.com/us/app/id1466749346
- Call Bridge (Virtual Beggars): https://apkpure.com/call-bridge/com.virtualbeggars.callbridgeplus
- Call Bridge Card Game Offline (itch.io): https://free-card-games-offline.itch.io/call-bridge-card-game-offline
- Callbreak.com Play listing (source of the Bangla "8 wins the game" snippet; Nepali app): https://play.google.com/store/apps/details?id=io.teslatech.callbreak&hl=en_US
- Not readable: bracketpost.com (TLS error), mdharunur.com (DNS failure), YouTube search pages (no content returned)
