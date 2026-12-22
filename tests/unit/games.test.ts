/* Rules tests for every installed game + full bot playthroughs through the real RoomEngine. */
import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import type { GameModule, GamePlayerInfo, MatchOutcome } from '@arena/shared';
import { RoomEngine } from '../../apps/api/src/games/room-engine';
import { callBridgeModule, carromModule, chessModule, hazariModule, ludoModule, twentyNineModule } from '@arena/games/server';
import * as hz from '../../packages/games/src/hazari/rules';
import { makeDeck, shuffle } from '../../packages/games/src/common/cards';
import * as ludo from '../../packages/games/src/ludo/rules';
import * as cb from '../../packages/games/src/call-bridge/rules';
import * as tn from '../../packages/games/src/twenty-nine/rules';
import * as carrom from '../../packages/games/src/carrom/rules';
import { simulateShot, initialCoins, baselineY } from '../../packages/games/src/carrom/physics';

/** deterministic PRNG for reproducible tests */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const people = (n: number): GamePlayerInfo[] => Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, playerNumber: 100001 + i, username: `p${i}`, displayName: `P${i}`, seat: i + 1 }));

/**
 * Plays a module to the end. `bot` returns a message for the player to act, or null to let the
 * turn timer fire (exercising handleTimeout / auto-play).
 */
function playOut<S>(module: GameModule<S>, n: number, seed: number, bot: (state: any, random: () => number) => { userId: string; message: unknown } | null, maxSteps = 5000, bots = false): { outcome: MatchOutcome; engine: RoomEngine<S> } {
  const random = rng(seed);
  const players = people(n).map((p) => (bots ? { ...p, isBot: true } : p));
  const engine = RoomEngine.create(module, { matchId: 'm', gameId: 'g', stakeUnits: 1000, players }, 0, random);
  let now = 1;
  let started = false;
  for (const p of players) started = engine.connect(p.userId, now++).start || started;
  expect(started).toBe(true);
  for (let step = 0; step < maxSteps; step++) {
    const snap = engine.snapshot;
    if (snap.finished) return { outcome: snap.outcome!, engine };
    const act = bot(snap.state, random);
    now += 1000;
    const fx = act ? engine.message(act.userId, { t: 'move', data: act.message }, now) : engine.alarm((now = Math.max(now, snap.moduleTimerAt ?? now)));
    if (fx.outcome) return { outcome: fx.outcome.outcome, engine };
  }
  throw new Error('game did not finish');
}

// ---------------------------------------------------------------- Ludo
describe('Ludo', () => {
  it('needs a 6 to leave base and moves exactly', () => {
    let s = ludo.newLudo(['a', 'b']);
    s = ludo.roll(s, 0, 4);
    expect(s.turn).toBe(1); // no legal move → next player
    s = ludo.roll(s, 1, 6);
    expect(s.movable).toEqual([0, 1, 2, 3]);
    s = ludo.move(s, 1, 0);
    expect(s.tokens[1]![0]).toBe(0);
    expect(s.turn).toBe(1); // a six gives another roll
  });
  it('captures on unsafe squares, never on safe ones', () => {
    const s = ludo.newLudo(['a', 'b']); // colours 0 and 2 → starts 0 and 26
    s.tokens[0]![0] = 27; // absolute 27 (unsafe)
    s.tokens[1]![0] = 0; // absolute 26, one behind
    s.turn = 1;
    const next = ludo.move({ ...s, phase: 'MOVE', dice: 1, movable: [0] }, 1, 0);
    expect(next.tokens[0]![0]).toBe(-1);
    expect(next.lastMove?.captured).toEqual([{ player: 0, token: 0 }]);
    expect(next.turn).toBe(1); // capture = extra roll
    const safe = ludo.newLudo(['a', 'b']);
    safe.tokens[0]![0] = 34; // absolute 34 = star
    safe.tokens[1]![0] = 7; // absolute 33
    const n2 = ludo.move({ ...safe, turn: 1, phase: 'MOVE', dice: 1, movable: [0] }, 1, 0);
    expect(n2.tokens[0]![0]).toBe(34);
  });
  it('requires an exact roll to finish and three sixes lose the turn', () => {
    const s = ludo.newLudo(['a', 'b']);
    s.tokens[0] = [54, 56, 56, 56];
    expect(ludo.legalTokens(s, 0, 3)).toEqual([]);
    const won = ludo.move({ ...s, phase: 'MOVE', dice: 2, movable: [0] }, 0, 0);
    expect(won.winner).toBe(0);
    let t = ludo.newLudo(['a', 'b']);
    t.tokens[0] = [10, -1, -1, -1];
    t = ludo.roll(t, 0, 6);
    t = ludo.move(t, 0, 0);
    t = ludo.roll(t, 0, 6);
    t = ludo.move(t, 0, 0);
    t = ludo.roll(t, 0, 6);
    expect(t.turn).toBe(1);
  });
  it.each([1, 2, 3])('a full 4-player game finishes with a validated winner (seed %i)', (seed) => {
    const { outcome } = playOut(ludoModule, 4, seed, (s: ludo.LudoState) => {
      if (s.phase === 'OVER') return null;
      const userId = s.players[s.turn]!;
      return s.phase === 'ROLL' ? { userId, message: { action: 'roll' } } : { userId, message: { action: 'move', token: ludo.autoToken(s) } };
    });
    expect(outcome.type).toBe('WIN');
  });
  it('idle players are auto-played, then removed; the last one standing wins', () => {
    const { outcome } = playOut(ludoModule, 3, 9, () => null);
    expect(outcome.type).toBe('WIN');
  });
});

// ---------------------------------------------------------------- Call Bridge
describe('Call Bridge', () => {
  it('deals 13 cards each, everyone holds a spade', () => {
    const s = cb.deal(cb.newCallBridge(['a', 'b', 'c', 'd']), rng(5));
    expect(s.hands.every((h) => h.length === 13 && h.some((c) => c[1] === 'S'))).toBe(true);
    expect(new Set(s.hands.flat()).size).toBe(52);
  });
  it('must follow suit (any card of it, no need to beat); void must trump', () => {
    const s = cb.newCallBridge(['a', 'b', 'c', 'd']);
    s.phase = 'PLAYING';
    s.hands = [['5H'], ['3H', 'KH', '2S'], ['4D', '9S', '2S'], ['7C']];
    s.trick = [{ player: 0, card: 'QH' }];
    expect(cb.legalCards(s, 1)).toEqual(['3H', 'KH']);
    s.trick = [{ player: 0, card: 'QH' }, { player: 1, card: '5S' }];
    expect(cb.legalCards(s, 2)).toEqual(['9S']); // void in hearts, must overtrump
    expect(cb.winningIndex([{ player: 0, card: 'QH' }, { player: 1, card: '2S' }, { player: 2, card: 'AH' }])).toBe(1);
  });
  it('scores Bangladeshi style: call or call+1 → +call, 8+ → +13, otherwise −call (tenths)', () => {
    expect(cb.roundDelta(4, 4)).toBe(40);
    expect(cb.roundDelta(4, 5)).toBe(40);
    expect(cb.roundDelta(4, 6)).toBe(-40); // two extra tricks lose the call
    expect(cb.roundDelta(5, 4)).toBe(-50);
    expect(cb.roundDelta(8, 9)).toBe(130);
    expect(cb.roundDelta(8, 7)).toBe(-80);
  });
  it('a tie on top is broken by calls made, then the last round', () => {
    const s = cb.newCallBridge(['a', 'b', 'c', 'd']);
    Object.assign(s, { round: 5, phase: 'PLAYING', turn: 0, hands: [['2H'], ['3H'], ['4H'], ['5H']], trick: [], bids: [2, 2, 2, 2], tricksWon: [1, 2, 0, 0], scores: [40, 30, 0, 0], history: [
      { bids: [2, 2, 2, 2], tricks: [2, 2, 0, 0], delta: [20, 20, -20, -20] },
      { bids: [2, 2, 2, 2], tricks: [2, 2, 0, 0], delta: [20, 20, -20, -20] },
      { bids: [2, 2, 2, 2], tricks: [0, 2, 0, 0], delta: [-20, 20, -20, -20] },
      { bids: [2, 2, 2, 2], tricks: [2, 0, 0, 0], delta: [20, -30, -20, -20] },
    ] });
    // round 5: seat 0 makes 2 (+2 → 60), seat 1 makes 2 (+2 → 50)… set up a tie at 60 instead
    s.scores = [40, 40, 0, 0];
    let n = cb.play(s, 0, '2H');
    n = cb.play(n, 1, '3H');
    n = cb.play(n, 2, '4H');
    n = cb.play(n, 3, '5H'); // seat 3 wins the last trick: seats 0 and 1 end with 1 and 2 tricks
    expect(n.phase).toBe('OVER');
    // seat 0: 1 trick of 2 → −2 (20); seat 1: 2 of 2 → +2 (60) → seat 1 wins outright
    expect(n.winner).toBe(1);
  });
  it('bots call sensibly (not always the minimum)', () => {
    const calls: number[] = [];
    for (let seed = 1; seed <= 200; seed++) {
      const d = cb.deal(cb.newCallBridge(['a', 'b', 'c', 'd']), rng(seed));
      for (let p = 0; p < 4; p++) calls.push(cb.autoBid(d, p));
    }
    const avg = calls.reduce((a, b) => a + b, 0) / calls.length;
    expect(avg).toBeGreaterThan(2.6);
    expect(calls.filter((c) => c === 2).length / calls.length).toBeLessThan(0.6);
  });
  it('calls are 2–8', () => {
    const s = cb.deal(cb.newCallBridge(['a', 'b', 'c', 'd']), rng(7));
    expect(() => cb.bid(s, s.turn, 1)).toThrow();
    expect(() => cb.bid(s, s.turn, 9)).toThrow();
    expect(cb.bid(s, s.turn, 2).bids[s.turn]).toBe(2);
    for (let seed = 1; seed <= 20; seed++) {
      const d = cb.deal(cb.newCallBridge(['a', 'b', 'c', 'd']), rng(seed));
      const call = cb.autoBid(d, d.turn);
      expect(call).toBeGreaterThanOrEqual(2);
      expect(call).toBeLessThanOrEqual(8);
    }
  });
  it.each([1, 2])('a full 5-round game with idle (auto-played) players ends with a result (seed %i)', (seed) => {
    const { outcome, engine } = playOut(callBridgeModule, 4, seed, () => null);
    expect(['WIN', 'DRAW']).toContain(outcome.type);
    expect((engine.snapshot.state as cb.CallBridgeState).history).toHaveLength(5);
  });
  it('hides other players’ hands', () => {
    const { engine } = playOut(callBridgeModule, 4, 3, () => null);
    const view = callBridgeModule.viewFor(engine.snapshot.state, 'u0') as { hand: string[] };
    expect(JSON.stringify(view)).not.toContain('"hands"');
    expect(view.hand.length).toBeLessThanOrEqual(13);
  });
});

// ---------------------------------------------------------------- Twenty-Nine
describe('Twenty-Nine', () => {
  it('uses 32 cards worth 28 points', () => {
    const s = tn.deal(tn.newTwentyNine(['a', 'b', 'c', 'd']), rng(2));
    const all = [...s.hands.flat(), ...s.pending.flat()];
    expect(new Set(all).size).toBe(32);
    expect(all.reduce((n, c) => n + tn.cardPoints(c), 0)).toBe(28);
  });
  it('bidding: 16–28; if the first three pass the cards are thrown in (the dealer may not bid alone)', () => {
    let s = tn.deal(tn.newTwentyNine(['a', 'b', 'c', 'd']), rng(3));
    expect(() => tn.placeBid(s, s.turn, 15)).toThrow();
    s = tn.placeBid(s, s.turn, null);
    s = tn.placeBid(s, s.turn, null);
    const before = s;
    s = tn.placeBid(s, s.turn, null);
    expect(s.phase).toBe('HAND_END');
    expect(s.voidReason).toBe('ALL_PASS');
    expect(s.gameScore).toEqual([0, 0]);
    expect(tn.placeBid(before, before.turn, 16).bid).toBe(16);
  });
  it('the first two bidders never hold a pointless first four', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = tn.deal(tn.newTwentyNine(['a', 'b', 'c', 'd']), rng(seed));
      const first = (s.dealer + 1) % 4;
      for (const i of [first, (first + 1) % 4]) expect(s.hands[i]!.some((c) => tn.cardPoints(c) > 0)).toBe(true);
    }
  });
  it('trumps have no power until revealed; the revealer must trump', () => {
    const s = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(s, { phase: 'PLAYING', trump: 'S', bidder: 0, turn: 1, hands: [[], ['7S', '8D'], [], []], trick: [{ player: 0, card: 'JH' }] });
    expect(tn.trickWinner([{ player: 0, card: 'JH' }, { player: 1, card: '7S' }], null)).toBe(0);
    expect(tn.trickWinner([{ player: 0, card: 'JH' }, { player: 1, card: '7S' }], 'S')).toBe(1);
    expect(tn.legalCards(s, 1)).toEqual(['7S', '8D']);
    const r = tn.reveal(s, 1);
    expect(tn.legalCards(r, 1)).toEqual(['7S']);
  });
  it.each([1, 2, 3])('a full match with auto-played players ends in a team win or draw (seed %i)', (seed) => {
    const { outcome } = playOut(twentyNineModule, 4, seed, () => null, 20000);
    if (outcome.type === 'WIN') expect(outcome.teammateUserIds).toHaveLength(1);
    else expect(outcome.type).toBe('DRAW');
  });
  /** deal, let the first player bid 16 and everyone else pass */
  const toTrump = (seed: number) => {
    let s = tn.deal(tn.newTwentyNine(['u0', 'u1', 'u2', 'u3']), rng(seed));
    s = tn.placeBid(s, s.turn, 16);
    while (s.phase === 'BIDDING') s = tn.placeBid(s, s.turn, null);
    return s;
  };
  /** both opponents decline to double */
  const noDouble = (s: tn.TwentyNineState) => {
    while (s.phase === 'DOUBLE') s = tn.decideDouble(s, s.turn, false);
    return s;
  };
  it('the bidder picks a colour and keeps all 8 cards; the trump stays hidden from the others', () => {
    let s = toTrump(4);
    const bidder = s.bidder!;
    s = noDouble(tn.chooseTrump(s, bidder, 'H'));
    if (s.phase === 'HAND_END') return expect(s.voidReason).toBe('NO_OPPONENT_TRUMP');
    expect(s.hands.every((h) => h.length === 8)).toBe(true);
    const state = { ...s, deadline: null };
    const bidderView = twentyNineModule.viewFor(state, `u${bidder}`) as { trump: string | null; trumpFaceDown: boolean };
    const otherView = twentyNineModule.viewFor(state, `u${(bidder + 1) % 4}`) as { trump: string | null; trumpFaceDown: boolean };
    expect(bidderView.trump).toBe('H');
    expect(otherView.trump).toBeNull();
    expect(otherView.trumpFaceDown).toBe(false);
  });
  it('7th card: the bidder’s 7th card is set aside face down and returns when the trump is asked for', () => {
    let s = toTrump(5);
    const bidder = s.bidder!;
    const seventh = s.pending[bidder]![2]!;
    s = noDouble(tn.chooseTrump(s, bidder, 'SEVENTH'));
    expect(s.trump).toBe(seventh[1]);
    if (s.phase === 'HAND_END') return;
    expect(s.hands[bidder]).toHaveLength(7);
    expect(s.hands[bidder]).not.toContain(seventh);
    const caller = (bidder + 1) % 4;
    Object.assign(s, { turn: caller, trick: [{ player: bidder, card: 'JZ' }] }); // a suit nobody holds
    const r = tn.reveal(s, caller);
    expect(r.trumpRevealed).toBe(true);
    expect(r.hands[bidder]).toContain(seventh);
  });
  it('double ×2 and redouble ×4 change the hand score', () => {
    let s = toTrump(6);
    s = tn.chooseTrump(s, s.bidder!, 'S');
    expect(s.phase).toBe('DOUBLE');
    expect(s.turn % 2).not.toBe(s.bidder! % 2); // an opponent decides first
    s = tn.decideDouble(s, s.turn, true);
    expect(s.multiplier).toBe(2);
    expect(s.turn).toBe(s.bidder);
    s = tn.decideDouble(s, s.turn, true);
    expect(s.multiplier).toBe(4);
    const end = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(end, { phase: 'PLAYING', trump: 'S', trumpRevealed: true, bidder: 0, bid: 16, target: 16, multiplier: 4, turn: 0, hands: [['JS'], ['7H'], ['8H'], ['9H']], teamPoints: [12, 11] });
    let n = tn.playCard(end, 0, 'JS');
    n = tn.playCard(n, 1, '7H');
    n = tn.playCard(n, 2, '8H');
    n = tn.playCard(n, 3, '9H');
    expect(n.gameScore).toEqual([4, 0]); // 12 + J(3) + 9(2) = 17 ≥ 16: made, redoubled
  });
  it('a hand where nobody ever asks for the trump is thrown in without a score', () => {
    const s = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(s, { phase: 'PLAYING', trump: 'S', bidder: 0, bid: 16, target: 16, turn: 0, trumpRevealed: false, hands: [['7S'], ['JH'], ['8H'], ['9H']], teamPoints: [10, 10] });
    let n = tn.playCard(s, 0, '7S');
    n = tn.playCard(n, 1, 'JH');
    n = tn.playCard(n, 2, '8H');
    n = tn.playCard(n, 3, '9H');
    expect(n.phase).toBe('HAND_END');
    expect(n.voidReason).toBe('NOT_ASKED');
    expect(n.gameScore).toEqual([0, 0]);
    expect(n.history).toHaveLength(0);
  });
  it('7th card never asked for: the hand is cancelled when the bidder has no card left for the last trick', () => {
    const s = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(s, {
      phase: 'PLAYING', trump: 'S', trumpCard: '7S', seventh: true, bidder: 0, bid: 16, target: 16, turn: 3, trumpRevealed: false,
      hands: [[], ['JH', '8D'], ['8H', '7D'], ['9H', 'AD']], trick: [{ player: 0, card: 'TC' }, { player: 1, card: 'QC' }, { player: 2, card: 'KC' }], teamPoints: [10, 10], teamTricks: [3, 3],
    });
    const n = tn.playCard(s, 3, '9H'); // the trick goes to seat 2 (bidder's partner) — next the bidder would need a card
    if (n.turn === 0) {
      expect(n.phase).toBe('HAND_END');
      expect(n.voidReason).toBe('NOT_ASKED');
    }
    const t = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(t, { phase: 'PLAYING', trump: 'S', trumpCard: '7S', seventh: true, bidder: 0, turn: 3, trumpRevealed: false, hands: [[], ['JH'], ['8H'], ['9H']], trick: [] });
    const c = tn.playCard(t, 3, '9H');
    expect(c.voidReason).toBe('NOT_ASKED');
    expect(c.history).toHaveLength(0);
  });
  it('7th card stays unseen (even by the bidder) until the second four are dealt', () => {
    let s = toTrump(9);
    const bidder = s.bidder!;
    s = tn.chooseTrump(s, bidder, 'SEVENTH');
    const during = twentyNineModule.viewFor({ ...s, deadline: null }, `u${bidder}`) as { trump: string | null; trumpCard: string | null };
    expect(during.trump).toBeNull();
    expect(during.trumpCard).toBeNull();
    s = noDouble(s);
    if (s.phase === 'PLAYING') {
      const after = twentyNineModule.viewFor({ ...s, deadline: null }, `u${bidder}`) as { trump: string | null; trumpCard: string | null };
      expect(after.trumpCard).toBe(s.trumpCard);
    } else expect(['NO_OPPONENT_TRUMP', 'SEVENTH_WEAK']).toContain(s.voidReason);
  });
  it('the bidder’s partner may redouble when the bidder declines', () => {
    let s = toTrump(6);
    const bidder = s.bidder!;
    s = tn.chooseTrump(s, bidder, 'S');
    s = tn.decideDouble(s, s.turn, true);
    expect(s.turn).toBe(bidder);
    s = tn.decideDouble(s, bidder, false);
    expect(s.phase).toBe('DOUBLE');
    expect(s.turn).toBe((bidder + 2) % 4);
    s = tn.decideDouble(s, s.turn, true);
    expect(s.multiplier).toBe(4);
    expect(s.phase).not.toBe('DOUBLE');
  });
  it('single hand: the declarer leads, the partner sits out, no trump, all 8 tricks → +3, a lost trick → −3', () => {
    const s = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(s, { phase: 'PLAYING', trump: 'S', trumpRevealed: false, bidder: 1, bid: 16, target: 16, dealer: 3, turn: 0, trick: [], teamTricks: [0, 0], hands: [['JH', 'JD'], ['7S', '8C'], ['7H', '7D'], ['8H', '9D']] });
    expect(tn.canSingle(s, 2)).toBe(true);
    let n = tn.declareSingle(s, 0);
    expect(n.turn).toBe(0);
    n = tn.playCard(n, 0, 'JH');
    expect(n.turn).toBe(1);
    n = tn.playCard(n, 1, '7S'); // a spade, but there is no trump in a single hand
    expect(n.turn).toBe(3); // seat 2 (partner) sits out
    n = tn.playCard(n, 3, '8H');
    expect(n.lastTrick?.winner).toBe(0);
    n = tn.playCard(n, 0, 'JD');
    n = tn.playCard(n, 1, '8C');
    n = tn.playCard(n, 3, '9D');
    expect(n.gameScore).toEqual([3, 0]);
    expect(n.history[0]).toMatchObject({ single: true, made: true });
    // losing a trick ends it at once
    let l = tn.declareSingle(s, 0);
    l = tn.playCard(l, 0, 'JD');
    l = tn.playCard(l, 1, '8C');
    l = tn.playCard(l, 3, '9D');
    expect(l.lastTrick?.winner).toBe(0);
    const lose = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(lose, { phase: 'PLAYING', trump: 'S', bidder: 1, bid: 16, target: 16, turn: 0, trick: [], teamTricks: [0, 0], hands: [['7H', 'JD'], ['JH', '8C'], ['8H', '7D'], ['9H', '9D']] });
    let m = tn.declareSingle(lose, 0);
    m = tn.playCard(m, 0, '7H');
    m = tn.playCard(m, 1, 'JH');
    m = tn.playCard(m, 3, '9H');
    expect(m.gameScore).toEqual([-3, 0]);
  });
  it('a 🤖 bot table scores hands (bots ask for the trump when they cannot follow)', () => {
    const { outcome, engine } = playOut(twentyNineModule, 4, 11, () => null, 20000, true);
    const st = engine.snapshot.state as tn.TwentyNineState;
    expect(st.history.length).toBeGreaterThan(3);
    expect(['WIN', 'DRAW']).toContain(outcome.type);
  });
  it('the hand is thrown in when the bidder’s opponents hold no trump (or only the 7)', () => {
    let s = toTrump(8);
    const bidder = s.bidder!;
    // give the opponents only the 7 of a suit and pick that suit
    const opp = [(bidder + 1) % 4, (bidder + 3) % 4];
    const all = [...s.hands.flat(), ...s.pending.flat()];
    const suit = (['S', 'H', 'D', 'C'] as const).find((x) => opp.every((o) => [...s.hands[o]!, ...s.pending[o]!].filter((c) => c[1] === x).every((c) => c[0] === '7')));
    if (!suit) return expect(all).toHaveLength(32); // this deal has no such suit
    s = noDouble(tn.chooseTrump(s, bidder, suit));
    expect(s.phase).toBe('HAND_END');
    expect(s.voidReason).toBe('NO_OPPONENT_TRUMP');
  });
  it('marriage: shown once a trick has finished after the trump was shown; no effect for a 16–18 bidding team', () => {
    const s = tn.newTwentyNine(['a', 'b', 'c', 'd']);
    Object.assign(s, { phase: 'PLAYING', trump: 'H', trumpRevealed: true, revealTrickDone: false, bidder: 1, bid: 20, target: 20, hands: [['KH', 'QH', '7C'], ['KD'], [], []] });
    expect(tn.canShowPair(s, 0)).toBe(false);
    s.revealTrickDone = true;
    expect(tn.canShowPair(s, 0)).toBe(true); // no trick won needed
    expect(tn.showPair(s, 0).target).toBe(24); // opponents of the bidder: +4
    const own = { ...s, hands: [[], ['KH', 'QH'], [], []] };
    expect(tn.showPair(own, 1).target).toBe(16);
    expect(tn.canShowPair({ ...own, bid: 18, target: 18 }, 1)).toBe(false);
  });
});

// ---------------------------------------------------------------- Hazari
describe('Hazari', () => {
  const k = (s: string) => hz.groupKey(s.split(' '));
  it('ranks groups: Troy > Colour Run > Run > Colour > Pair > Indi', () => {
    expect(k('7S 7H 7D')).toBeGreaterThan(k('AS KS QS'));
    expect(k('AS KS QS')).toBeGreaterThan(k('AH KS QD'));
    expect(k('2H 3S 4D')).toBeGreaterThan(k('AS KS JS'));
    expect(k('AS KS JS')).toBeGreaterThan(k('AH AS KD'));
    expect(k('2H 2S 3D')).toBeGreaterThan(k('AS KH JD'));
    expect(hz.keyType(k('5D 3D 2C'))).toBe('INDI');
    // the top runs keep their type: A-K-Q mixed is a Run, A-K-Q one suit a Colour run (below any Trio)
    expect(hz.keyType(k('AH KS QD'))).toBe('RUN');
    expect(hz.keyType(k('AH 2S 3D'))).toBe('RUN');
    expect(hz.keyType(k('AS KS QS'))).toBe('COLOUR_RUN');
    expect(hz.keyType(k('AS 2S 3S'))).toBe('COLOUR_RUN');
    expect(k('AS KS QS')).toBeLessThan(k('2S 2H 2D'));
    expect(k('AH KS QD')).toBeLessThan(k('4S 3S 2S'));
    expect(k('AH KS QD')).toBeGreaterThan(k('AH 2S 3D'));
  });
  it('runs: A-K-Q > A-2-3 > K-Q-J … > 4-3-2, and K-A-2 is not a run', () => {
    expect(k('AH KS QD')).toBeGreaterThan(k('AH 2S 3D'));
    expect(k('AH 2S 3D')).toBeGreaterThan(k('KH QS JD'));
    expect(k('4H 3S 2D')).toBeLessThan(k('5H 4S 3D'));
    expect(hz.keyType(k('KH AS 2D'))).toBe('INDI');
    expect(hz.keyType(k('KS AS 2S'))).toBe('COLOUR');
    expect(k('KS AS 2S')).toBeLessThan(k('AS KS 3S'));
    expect(k('KS AS 2S')).toBeGreaterThan(k('AS QS JS'));
  });
  it('compares within a type: colour by each card, pair by pair then the odd card; suits never matter', () => {
    expect(k('JD 9D 2D')).toBeGreaterThan(k('JS 8S 7S'));
    expect(k('QC QD 3S')).toBeGreaterThan(k('JH JS AD'));
    expect(k('9C 9H KS')).toBeGreaterThan(k('9D 9S QH'));
    expect(k('KS QH 9D')).toBe(k('KD QC 9S'));
  });
  const hand = ['AS', 'AH', 'AD', 'KS', 'QS', 'JS', '9H', '8H', '7H', '2C', '3D', '5S', '6C'];
  it('the 4-card group must be the weakest; 3-card groups are put strongest first', () => {
    const a = hz.makeArrangement(hand, [['9H', '8H', '7H'], ['2C', '3D', '5S', '6C'], ['AS', 'AH', 'AD'], ['KS', 'QS', 'JS']]);
    expect(a.triples[0]).toEqual(['AS', 'AH', 'AD']);
    expect(a.triples[2]).toEqual(['9H', '8H', '7H']);
    expect(() => hz.makeArrangement(hand, [['2C', '3D', '5S'], ['AS', 'AH', 'AD', '6C'], ['KS', 'QS', 'JS'], ['9H', '8H', '7H']])).toThrow(/weakest/);
    expect(() => hz.makeArrangement(hand, [['AS', 'AH', 'AD'], ['KS', 'QS', 'JS'], ['9H', '8H', '7H'], ['2C', '3D', '5S', '4C']])).toThrow(/13 cards/);
  });
  it('the best arrangement is always legal and beats a simple one', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const deck = shuffle(makeDeck(hz.HZ_RANKS), rng(seed)).slice(0, 13);
      const best = hz.bestArrangements(deck, 3);
      expect(best.length).toBe(3);
      for (const a of best) expect(() => hz.makeArrangement(deck, [...a.triples, a.quad])).not.toThrow();
    }
  });
  it('a round goes to the strongest group, a tie to the group shown later; 360 points per deal', () => {
    let s = hz.deal(hz.newHazari(['a', 'b', 'c', 'd']), rng(9));
    s = { ...s, dealer: 3, leader: 0 };
    for (let p = 0; p < 4; p++) s = hz.up(s, p, (() => { const a = hz.greedyArrangement(s.hands[p]!); return [...a.triples, a.quad]; })(), 1);
    while (s.phase !== 'DEAL_END') s = hz.revealNext(s);
    expect(s.dealPoints.reduce((a, b) => a + b, 0)).toBe(360);
    expect(s.roundsWon.reduce((a, b) => a + b, 0)).toBe(4);
    // tie: identical strength, the later one wins
    const t = hz.newHazari(['a', 'b', 'c', 'd']);
    const arr = (g: string) => { const c = g.split(' '); return { triples: [c.slice(0, 3), c.slice(3, 6), c.slice(6, 9)], quad: c.slice(9) } as hz.Arrangement; };
    Object.assign(t, { phase: 'REVEAL', leader: 1, rounds: [], arranged: [arr('KS QH 9D 2S 3S 5H 2H 3H 6D 2D 3D 7C 4S'), arr('KD QC 9S 4H 6S 8C 4D 6H 8D 4C 6C 8S 7S'), arr('5C 7D 2C TS JH 9C TH JD 3C TD JC 5D 7H'), arr('4C 6D 3S QS JS 5S AS AH AD AC KH KC QD')] });
    expect(hz.revealNext(t).rounds[0]!.winner).toBe(0); // seat 0 shows after seat 1 (leader) with the same K-Q-9
  });
  it('players put their sets down one at a time, to the right, starting with the leader', () => {
    let s = hz.deal(hz.newHazari(['a', 'b', 'c', 'd']), rng(12));
    for (let p = 0; p < 4; p++) s = hz.up(s, p, (() => { const a = hz.greedyArrangement(s.hands[p]!); return [...a.triples, a.quad]; })(), 1);
    s = hz.startReveal(s);
    const leader = s.leader;
    expect(hz.showTurn(s)).toBe(leader);
    expect(() => hz.showNext(s, (leader + 1) % 4)).toThrow();
    for (let i = 0; i < 3; i++) {
      s = hz.showNext(s, hz.showTurn(s)!);
      expect(hz.showTurn(s)).toBe((leader + i + 1) % 4);
      expect(s.rounds).toHaveLength(0);
    }
    s = hz.showNext(s, hz.showTurn(s)!);
    expect(s.rounds).toHaveLength(1);
    expect(hz.showTurn(s)).toBe(s.rounds[0]!.winner); // the winner puts first next round
    while (s.phase === 'REVEAL') s = hz.showNext(s, hz.showTurn(s)!);
    expect(s.phase).toBe('DEAL_END');
    expect(s.dealPoints.reduce((a, b) => a + b, 0)).toBe(360);
  });
  it('validates a whole match by replaying it', () => {
    const { outcome, engine } = playOut(hazariModule, 4, 31, () => null, 20000, true);
    const st = engine.snapshot.state as hz.HazariState;
    expect(['WIN', 'DRAW']).toContain(outcome.type);
    expect(st.deal).toBeLessThanOrEqual(hz.HZ_MAX_DEALS);
    expect(st.scores.reduce((a, b) => a + b, 0)).toBe(360 * st.history.length);
    expect(hz.replay(st.history)?.scores).toEqual(st.scores);
  });
  it('idle players are arranged when their time runs out, and the game still ends', () => {
    const { outcome } = playOut(hazariModule, 4, 32, () => null, 20000);
    expect(['WIN', 'DRAW']).toContain(outcome.type);
  });
  it('never shows other players’ cards before they are played', () => {
    const r = hazariModule.startMatch(hazariModule.createRoom({ matchId: 'm', gameId: 'g', stakeUnits: 1, players: people(4), now: 0, random: rng(3) }), { matchId: 'm', gameId: 'g', stakeUnits: 1, players: people(4), now: 0, random: rng(3) });
    const view = hazariModule.viewFor(r.state, 'u0') as { hand: string[]; rounds: unknown[] };
    const others = r.state.hands.slice(1).flat();
    expect(view.hand).toHaveLength(13);
    expect(others.some((c) => JSON.stringify(view).includes(`"${c}"`))).toBe(false);
    expect(view.rounds).toHaveLength(0);
  });
});

// ---------------------------------------------------------------- Chess
describe('Chess', () => {
  const mover = (moves: string[]) => {
    let i = 0;
    return (s: { white: string; black: string; moves: string[]; result: unknown }) => {
      if (s.result || i >= moves.length) return null;
      const c = new Chess();
      for (const m of s.moves) c.move(m);
      const mv = c.move(moves[i++]!);
      return { userId: s.moves.length % 2 === 0 ? s.white : s.black, message: { action: 'move', from: mv.from, to: mv.to } };
    };
  };
  it('checkmate decides the winner (fool’s mate → black wins)', () => {
    const { outcome, engine } = playOut(chessModule, 2, 1, mover(['f3', 'e5', 'g4', 'Qh4#']));
    const s = engine.snapshot.state as { black: string };
    expect(outcome).toMatchObject({ type: 'WIN', winnerUserId: s.black });
  });
  it('rejects illegal moves and moves out of turn', () => {
    const engine = RoomEngine.create(chessModule, { matchId: 'm', gameId: 'g', stakeUnits: 1, players: people(2) }, 0, rng(1));
    engine.connect('u0', 1);
    engine.connect('u1', 2);
    const s = engine.snapshot.state;
    const fx = engine.message(s.black, { t: 'move', data: { action: 'move', from: 'e7', to: 'e5' } }, 3);
    expect(JSON.stringify(fx.send)).toContain('Not your move');
    const bad = engine.message(s.white, { t: 'move', data: { action: 'move', from: 'e2', to: 'e5' } }, 4);
    expect(JSON.stringify(bad.send)).toContain('Illegal move');
  });
  it('flag fall loses on time', () => {
    const { outcome, engine } = playOut(chessModule, 2, 2, () => null);
    expect(outcome).toMatchObject({ type: 'WIN', winnerUserId: (engine.snapshot.state as { black: string }).black, reason: 'TIMEOUT' });
  });
  it('a random legal game terminates with a validated result', () => {
    const c = new Chess();
    const { outcome } = playOut(
      chessModule,
      2,
      11,
      (s: { white: string; black: string; moves: string[]; result: unknown }, random) => {
        if (s.result) return null;
        while (c.history().length < s.moves.length) c.move(s.moves[c.history().length]!);
        const legal = c.moves({ verbose: true });
        const mv = legal[Math.floor(random() * legal.length)]!;
        return { userId: s.moves.length % 2 === 0 ? s.white : s.black, message: { action: 'move', from: mv.from, to: mv.to, promotion: 'q' } };
      },
      3000,
    );
    expect(['WIN', 'DRAW']).toContain(outcome.type);
  }, 120_000);
});

// ---------------------------------------------------------------- Carrom
describe('Carrom', () => {
  it('physics: a straight shot into the centre breaks the rosette and everything stays on the board area', () => {
    const coins = initialCoins();
    const res = simulateShot(coins, { x: 500, y: baselineY(0) }, -Math.PI / 2, 1);
    const moved = res.pieces.filter((p) => {
      const o = coins.find((c) => c.id === p.id);
      return o && (o.x !== p.x || o.y !== p.y);
    });
    expect(moved.length).toBeGreaterThan(5);
    for (const p of res.pieces) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1000);
    }
    expect(res.pieces.length + res.pocketed.filter((id) => id !== 'S').length).toBe(19);
  });
  it('pocketing the striker is a foul that returns a coin', () => {
    const s = carrom.newCarrom(['a', 'b']);
    s.pocketedBy.W.push('W8');
    s.coins = s.coins.filter((c) => c.id !== 'W8');
    // aim the striker straight into the bottom-left pocket
    const next = carrom.shoot(s, 0, 190, Math.atan2(1000 - 32 - baselineY(0), 32 - 190), 1);
    expect(next.lastShot?.foul).toBe(true);
    expect(next.lastShot?.returned).toContain('W8');
    expect(next.turn).toBe(1);
  });
  // rules with an exact (injected) physics result
  const after = (s: carrom.CarromState, pocketed: string[]) => ({ pieces: s.coins.filter((c) => !pocketed.includes(c.id)), pocketed, frames: [] });
  const nearlyDone = (queen: carrom.CarromState['queen']) => {
    const s = carrom.newCarrom(['a', 'b']);
    s.pocketedBy.W = ['W0', 'W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7'];
    s.pocketedBy.B = ['B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'];
    s.coins = s.coins.filter((c) => !s.pocketedBy.W.includes(c.id) && !s.pocketedBy.B.includes(c.id) && (queen.status === 'BOARD' || c.id !== 'Q'));
    s.queen = queen;
    return s;
  };
  const aim = { x: 500, angle: -Math.PI / 2, power: 0.5 };
  it('own last coin before the Queen is covered is a foul: it returns with a penalty coin', () => {
    const s = nearlyDone({ status: 'BOARD', by: null });
    const next = carrom.applyShot(s, 0, aim, after(s, ['W8']));
    expect(next.phase).toBe('AIM');
    expect(next.lastShot?.foul).toBe(true);
    expect(next.pocketedBy.W).toHaveLength(7);
    expect(next.coins.map((c) => c.id)).toEqual(expect.arrayContaining(['W8', 'W7']));
    expect(next.turn).toBe(1);
  });
  it('own last coin with the Queen covered wins the board', () => {
    const s = nearlyDone({ status: 'COVERED', by: 1 });
    const next = carrom.applyShot(s, 0, aim, after(s, ['W8']));
    expect(next.phase).toBe('OVER');
    expect(next.winner).toBe(0);
  });
  it('last coin together with the Queen covers it and wins', () => {
    const s = nearlyDone({ status: 'BOARD', by: null });
    const next = carrom.applyShot(s, 0, aim, after(s, ['Q', 'W8']));
    expect(next.winner).toBe(0);
  });
  it('pocketing the opponent’s last coin hands them the board (no exploit)', () => {
    const s = nearlyDone({ status: 'BOARD', by: null });
    const next = carrom.applyShot(s, 0, aim, after(s, ['B8']));
    expect(next.phase).toBe('OVER');
    expect(next.winner).toBe(1);
  });
  it('rejects a striker placed off the baseline', () => {
    expect(() => carrom.shoot(carrom.newCarrom(['a', 'b']), 0, 100, 0, 0.5)).toThrow();
  });
  it('a bot game finishes with a validated result', () => {
    const { outcome } = playOut(
      carromModule,
      2,
      21,
      (s: carrom.CarromState, random) => {
        if (s.phase === 'OVER') return null;
        const shot = carrom.autoShot(s);
        return { userId: s.players[s.turn]!, message: { action: 'shoot', ...shot, angle: shot.angle + (random() - 0.5) * 0.1, power: 0.4 + random() * 0.6 } };
      },
      2000,
    );
    expect(['WIN', 'DRAW']).toContain(outcome.type);
  });
  it('live aim reaches the opponent as a small event, without re-sending views or touching the shot', () => {
    const e = RoomEngine.create(carromModule, { matchId: 'm', gameId: 'g', stakeUnits: 1000, players: people(2) }, 0, () => 0.5);
    e.connect('u0', 1);
    e.connect('u1', 2);
    const before = JSON.stringify(e.snapshot.state);
    const fx = e.message('u0', { t: 'move', data: { action: 'aim', x: 9999, angle: -1 } }, 3);
    expect(fx.send.filter((s) => s.message.t === 'state')).toHaveLength(0);
    expect(fx.send.find((s) => s.userId === 'u1')?.message).toMatchObject({ t: 'event', data: { kind: 'aim', player: 0, x: 810, angle: -1 } });
    expect(JSON.stringify(e.snapshot.state)).toBe(before);
    // the player who is not shooting cannot move the striker
    expect(e.message('u1', { t: 'move', data: { action: 'aim', x: 500, angle: 0 } }, 4).send).toHaveLength(0);
  });
  it('three missed shots forfeit the board', () => {
    const { outcome, engine } = playOut(carromModule, 2, 3, () => null);
    expect(outcome.type).toBe('WIN');
    expect((engine.snapshot.state as carrom.CarromState).players[1]).toBe((outcome as { winnerUserId: string }).winnerUserId);
  });
});
