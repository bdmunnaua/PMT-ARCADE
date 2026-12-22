# Twenty-Nine (29): audit against Bangladeshi play

Audit date: 2026-10-10. This is a report only. No code was changed.

**Scope:** `packages/games/src/twenty-nine/rules.ts` (R), `packages/games/src/twenty-nine/module.ts` (M), `apps/web/src/games/twenty-nine/TwentyNineClient.tsx` (C), `apps/web/src/games/shared/CardTable.tsx` (T) and `docs/GAMES.md` §29. Earlier research is in `docs/research/twenty-nine.md`.

**Key sources** (re-checked today):
- [P] Pagat, Twenty-Nine (the "Bangladesh version" by Asif Al Hye, plus the main rules and variations; updated 1 Oct 2026): https://www.pagat.com/jass/29.html
- [Z1] zlevellabs (a Bangladeshi studio, app "২৯ তাসের খেলা"), basic rules: https://zlevellabs.com/basic-rules-of-card-game-29/
- [Z2] zlevellabs, full rules: https://zlevellabs.com/29-card-game-rules/
- [Z3] zlevellabs, other common rules: https://zlevellabs.com/other-common-rules-of-29-card-game/
- [Z4] zlevellabs, 7th-card rule: https://zlevellabs.com/blog/29-card-game-7th-card-rule/
- [B1] Bangla blog বিশ্বের সকল খেলার নিয়ম: https://allgamesrules.blogspot.com/2017/01/29.html
- [B2] somewhereinblog (studyete) "খেলুন টুয়েন্টি নাইন": https://m.somewhereinblog.net/mobile/blog/studyete/29176541 (largely the same text as B1)
- [B3] kholaboi.info "২৯ (Twenty-Nine) খেলা শিখুন": https://kholaboi.info/ (search the title)
- [U] Ulka Games 29, Play Store text (uses the last-trick point and a pair floor of 15): https://play.google.com/store/apps/details?id=com.ulkagames.twentynine

**Gaps:** YouTube has Bangladeshi tutorials (for example "২৯ কার্ড কিভাবে খেলে – বিস্তারিত নিয়ম", Protidin Protiniyoto, https://youtu.be/AtXB7Lngb8c), but their descriptions contain no rules and the transcripts could not be retrieved. I found no Bangladeshi forum or Reddit thread with rule detail. B1 and B2 are low-quality, partly copied texts; I counted them as one voice.

---

## 1. Verdict table

Confidence is how sure I am about Bangladeshi practice, not about our code.

| # | Rule | Our behaviour | Bangladeshi practice | Conf. | Evidence | Keep / change |
|---|---|---|---|---|---|---|
| 1 | Direction | Anticlockwise; seat+1 drawn on your right (T:40, R:137) | Anticlockwise | High | P (BD), Z1, Z2 | Keep |
| 2 | Min/max bid | 16–28 | 16–28. Blogs B1/B2 say "up to 29", but only where the last trick scores | High | P, Z1, Z2 | Keep |
| 3 | Bidding style | Round-robin: raise by 1 or pass (R:176-204) | Home: the first two players duel. The earlier speaker may equal with "ditto / আছি". A partner takes over after a pass. Apps: round-robin raise or pass | Med-high (home ditto) | P (BD), B1/B2 ("আছি"), Z1 (round-robin) | Keep round-robin (app norm). Optionally add আছি |
| 4 | First three pass | The dealer may still bid (round-robin) | **Deal annulled; the dealer may not bid** | Medium (one informant) | P (BD) | Change (small): if the first three pass, throw in |
| 5 | All four pass | Thrown in; the next dealer deals (R:188-191, 133) | Thrown in. P says the next player deals; Z1 says "the dealer reshuffles" | High (throw-in), Med (who deals) | P, Z1, Z3 | Keep |
| 6 | No points in the first four cards (dealer's right or dealer's partner) | Not implemented | **Annulled, next player deals.** The earlier research called this "not BD"; that was wrong | Medium (one informant) | P (BD) | Consider adding (optional) |
| 7 | Trump choice | Secret suit; the bidder keeps all 8 cards | Same (2–5 indicator pile) | High | P, B1, Z2 | Keep |
| 8 | Bidder's partner sees trump? | No (M:155) | No. Only the bidder knows | High | P, Z1, Z2 | Keep |
| 9 | 7th card: which card | 3rd card of the second four (R:211) | The bidder's 7th dealt card ("penultimate") | High | P, Z4 | Keep |
| 10 | 7th card: when the bidder sees it | The bidder sees the card and the suit right after choosing, **during the double/redouble phase, before the second four** (M:155, M:175, C:44) | The bidder chooses "without seeing it" and may peek only after the deal is completed | High | Z2, Z4, P | **Change**: hide it until startPlay |
| 11 | 7th card: lead/follow before the reveal | It is not in the hand, so it cannot be led. If its suit is led and the bidder is void in hand, the bidder may reveal and play it | Same | High | P, Z4 | Keep |
| 12 | 7th card: never asked | The bidder plays it in the last trick; it reveals trump, counts as trump, and **the hand is scored** (R:293, R:323) | **The hand is cancelled when the bidder's last turn arrives with trump still hidden** | High | Z4; P (trumps never declared → annulled) | **Change**: throw in as NOT_ASKED |
| 13 | 7th card annulment | Not implemented | Annul if the bidder has no point-scoring trump apart from the 7th card (P-BD), or if the 7th card is the only card of its suit (Z2/Z4) | Med-high (exact test differs) | P (BD), Z2, Z4 | Change: add a check in startPlay |
| 14 | Double | Either opponent, before the second four (R:220-245) | Same | High | P, Z3 | Keep |
| 15 | Redouble | **Bidder only** (R:238, 246) | "The bidding team": the bidder **or the partner** | Med-high | P (BD: "the bidding team can redouble"; main: "bidder or bidder's partner"), Z3 ("bid-winning team"), B2 | Change: offer it to the partner too |
| 16 | "Set" after redouble (×6) | No | Mentioned by one informant (Palash Paul), not clearly BD | Low | P | Skip |
| 17 | Opponents hold no trump, or only the 7 | Thrown in (R:256-261) | Same (Z2: "no trump cards") | High | P (BD), Z2 | Keep |
| 18 | First lead | Dealer's right (R:263) | Dealer's right in P-BD, Z1, Z2 and B3. B1/B2 say the declarer leads (`যিনি কালার করেছেন… সর্বপ্রথম কার্ড দিবেন`) | Med-high | P, Z1, B3 vs B1 | Keep |
| 19 | Asking for trump | Optional (R:275-288) | Optional in Z2, Z1 and P's "asking for trumps" variation. B1 says compulsory. P main (Indian) says compulsory | Medium | Z2, P; B1 against | Keep |
| 20 | Asker must trump | Yes, if they hold one (R:298-301) | Yes in Z1, Z2, B3 and P's optional-ask variation. B1 says no. P main (Indian) says no | Medium | Z1, Z2, P; B1 against | Keep |
| 21 | Bidder unable to follow | May discard, or reveal and then must trump | P variation: "the bidder may choose to expose his own trump… and must then play a trump". Same in Z | Med-high | P, Z4 | Keep |
| 22 | Trumps played earlier in the reveal trick | Count as trumps (R:331) | Same. P: a later ask "turns the card you played into a trump" | Med-high | P | Keep |
| 23 | Never asked (normal trump) | Hand cancelled (R:341) | Cancelled (`খেলাটি বাতিল হবে`) | High | P, Z2, B1 | Keep |
| 24 | Marriage timing | After any trick completed since the reveal; no trick win needed (R:336, 347-353) | P-BD: "any time after the end of the trick in which trump is revealed… does not need to win a trick". Z3 and B3 require having won a trick | Medium | P (BD) vs Z3/B3 | Keep |
| 25 | Marriage at bids 16–18 | No effect for the bidding team (R:352). Opponents still +4 | Same; 19/20 → 16, 21 → 17 | Med-high | P (BD). Apps just floor at 16 | Keep |
| 26 | Marriage cap/floor | −4 floored at 16; +4 capped at 28 (R:360) | Same | High | P | Keep |
| 27 | Single hand | **Not implemented** | Common: declared after the full deal, before the first lead; no trumps; the declarer leads; the partner sits out. Score ±3 in P and Z3; ±6 in the Bangla blogs ("সেট … ছয় পয়েন্ট", B1) | High (exists); Med (value) | P, Z3, B1, B2 | Add as an option (see the recommendations) |
| 28 | Last-trick point | Not used | Most do not use it; it is an option in Z; the Ulka app uses it | Medium | P, Z2, U | Keep |
| 29 | Scoring | ±1 ×2 ×4 for the bidding team; the other team's score does not change; +6 wins, −6 loses | Same | High | P, Z1 | Keep |
| 30 | Annulment / redeal deals | The next dealer deals (R:133) | The next player deals | Medium | P (BD) | Keep |
| 31 | 12-hand / 24-deal cap and draw | Platform choice | Not a folk rule | — | — | Keep |

---

## 2. Bugs and edge cases

1. **The 7th-card bidder cannot play the last card in the browser (medium; high if #12 is kept).**
   - When the trump was never revealed, `legalCards` returns `[state.trumpCard]` (R:293).
   - But `viewFor` sends `hand: state.hands[you]`, which is empty and has no trumpCard (M:160).
   - `CardTable` renders only `hand` (T:175-182), so there is nothing to click.
   - The bidder waits out the 20 s timer. `handleTimeout` then counts it as a missed turn (M:133), and three of those switch the player to 800 ms auto-play (M:48).
   - This goes away if #12 is changed to cancel the hand. Otherwise, show the face-down card in the hand when it is legal.

2. **7th-card information leak in DOUBLE (medium).**
   - `chooseTrump('SEVENTH')` stores `trumpCard` at once (R:210-215).
   - `viewFor` shows `trump` and `trumpCard` to the bidder in every phase (M:155, M:172, M:175). The client prints it (C:44).
   - So the bidder knows the 7th card and the trump before deciding whether to redouble, which real play does not allow.
   - Fix: when `seventh` is set and the phase is `TRUMP` or `DOUBLE`, hide both from the bidder.

3. **7th card never asked is scored, not cancelled (rule #12).**
   - R:293 + R:323 reveal the trump as the card is played, so the hand is scored instead of cancelled.
   - R:341 then never fires for 7th-card hands.
   - The GAMES.md line 40 and the R:16 comment document the current (non-BD) behaviour.
   - Fix: in `playCard` (or `legalCards`), when it is the bidder's turn, the hand is empty, `trumpCard` is still set and the trump is unrevealed, call `throwIn(s, 'NOT_ASKED')`.

4. **Bots and idle players never ask for trump (high for bot tables).**
   - `autoCard` (R:413-415) and `auto` (M:64-67) never call `reveal`.
   - So a bot can never trump, not even a bot bidder that knows the trump.
   - At a table where no human asks, every hand is cancelled as NOT_ASKED. Bots never choose the 7th card, so there is no exception.
   - The match then runs to 24 deals and ends **0–0, a draw** (R:166, R:169-174). An all-bot or AFK table never produces a winner, and with one human and three bots almost everything depends on the human asking.
   - Fix: a bot that cannot follow should ask when the trick holds points or an opponent is winning it. A bot bidder should reveal and trump in the same situations.

5. **Redouble is offered only to the bidder (R:238, 246).** See rule #15.

6. **Missing BD annulments.**
   - 7th card with no point trump (or only the 7th card of its suit): `startPlay` (R:252-264).
   - First three pass, so the dealer may not bid: `placeBid` (R:188).
   - Pointless first four for one of the first two bidders: `deal` (R:129). This rule is optional.

7. **The 24-deal cap is soft (low).**
   - `throwIn` checks `s.hand >= 24` (R:166), but `endHand` checks only `history.length >= 12` (R:374).
   - A game can go past 24 deals as long as hands keep being played, and it then ends at the next throw-in.
   - It is bounded (at most about 35 deals), but GAMES.md's "after 12 played hands (or 24 deals)" is not exact.
   - Fix: also check `s.hand >= TN_MAX_HANDS * 2` in `endHand`.

8. **Old in-progress rooms (low).**
   - Rooms from before the change can hold a `trumpCard` taken from the bidder's own first four (the old mechanism), with `seventh` undefined.
   - The new code copes: `legalCards` R:293 lets the card be played last, and `multiplier`, `doubleAsked` and `revealTrickDone` all have `??` defaults.
   - However:
     - such hands are scored even if nobody asked;
     - the seat tag says "· 7th card" (C:94, using `trumpFaceDown`);
     - bug 1 applies;
     - a stale cached client has no DOUBLE UI, so those players time out (20 s each, counted as missed turns).
   - The module version is still `1.0.0` (M:75), so nothing distinguishes the state shapes. This clears up once those rooms finish.

9. **legalCards for a bidder who cannot follow (checked).**
   - Before the reveal, a non-7th bidder may discard any card, including powerless trumps. That matches the optional-ask practice.
   - After `reveal`, `mustTrump` forces a trump (R:298-301).
   - With the 7th card, if its suit is led and the bidder is void in hand, `reveal` returns the card to the hand, and it must then be followed with (R:296-297). Correct.
   - One edge case: the 7th-card bidder on the last trick gets `[trumpCard]` (R:293) even when following suit does not apply. That is fine, apart from bugs 1 and 3.

10. **Client wording (low).**
    - C:138 says the 7th card "sets your next card aside"; it is actually the 3rd card of the next four.
    - GAMES.md line 40 describes the scored 7th-card last trick.
    - Both need updating with the other changes.

The marriage logic, double flow, opponent-trump check, trick winner, all-pass throw-in and dealer rotation all behave as intended.

---

## 3. Ranked recommendations

1. **Make bots (and optionally timed-out humans) ask for trump** when they cannot follow and the trick matters. Let a bot bidder reveal and trump too. Without this, bot tables cannot produce a winner (bug 4).
2. **Cancel 7th-card hands that are never asked** (rule #12, bug 3). This also removes bug 1. Update the R header comment, GAMES.md and the help text.
3. **Hide the 7th card from the bidder until the second four are dealt** (bug 2).
4. **Add the 7th-card annulment** in `startPlay`: no point-scoring trump in the bidder's hand other than the 7th card. Pagat's Bangladesh version is the stricter test, and it includes zlevellabs' "only card of its suit" case.
5. **Let the bidder's partner redouble.** If the bidder declines, ask the partner.
6. **First three pass → throw in** (the dealer may not bid). This is a one-line change in `placeBid`. Medium confidence, so it could be a table option.
7. **Single hand as a room option.** Use ±3 (Pagat and the BD apps); allow ±6 as a toggle (Bangla blogs).
8. **Optional "আছি / ditto" bidding** for a home-style feel.
9. **Optional annulment when either of the first two bidders has a pointless first four** (Pagat, Bangladesh section). This also corrects item 9 of the earlier research.
10. **Make the 24-deal cap strict** in `endHand`, and fix the wording (bugs 7 and 10).

Leave as they are: the first lead from the dealer's right, optional asking, the asker having to trump, marriage timing and the 16–18 rule, no last-trick point, the throw-ins, and scoring.
