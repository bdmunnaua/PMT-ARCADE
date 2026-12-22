/**
 * Call Bridge, Bangladesh style (Pagat's Bangladeshi rules, as in the Bangladeshi apps) — 4 players,
 * individual scores. See docs/research/call-bridge.md.
 *  - 52 cards, 13 each. Spades are always trump. Redeal if any hand has no spade.
 *  - Each player calls 2–8 tricks (CB_MIN_CALL–CB_MAX_CALL).
 *  - Play: follow the led suit if you can (any card of it — you need not beat the trick).
 *    If you cannot follow, you must play a spade that beats every spade already in the trick
 *    (any spade if none was played); if you have no such spade, you may play any card.
 *  - Round score (stored in tenths): exactly the call or one more trick → +call (a call of 8 or
 *    more → +13); fewer, or two or more extra tricks → −call.
 *  - 5 rounds; highest total wins. Equal top scores: more calls made wins, then the better last
 *    round; still equal → draw (stakes refunded).
 *  - Turns pass to the right (anticlockwise): the table draws seat+1 on your right.
 */
import { makeDeck, nextSeat, rankOf, shuffle, suitOf, type Card } from '../common/cards';

export const CB_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'] as const;
export const CB_ROUNDS = 5;
export const CB_MIN_CALL = 2;
export const CB_MAX_CALL = 8;
/** a made call of this size or more scores the bonus instead of the call */
export const CB_BONUS_CALL = 8;
export const CB_BONUS = 13;
const power = (c: Card) => CB_RANKS.length - CB_RANKS.indexOf(rankOf(c) as (typeof CB_RANKS)[number]);

export interface TrickPlay {
  player: number;
  card: Card;
}

export interface CallBridgeState {
  players: string[];
  round: number;
  dealer: number;
  hands: Card[][];
  bids: (number | null)[];
  tricksWon: number[];
  phase: 'BIDDING' | 'PLAYING' | 'ROUND_END' | 'OVER';
  turn: number;
  trick: TrickPlay[];
  lastTrick: { plays: TrickPlay[]; winner: number } | null;
  scores: number[];
  history: { bids: number[]; tricks: number[]; delta: number[] }[];
  forfeited: boolean[];
  timeouts: number[];
  winner: number | null;
  draw: boolean;
}

export function newCallBridge(players: string[]): CallBridgeState {
  if (players.length !== 4) throw new Error('Call Bridge needs exactly 4 players');
  return {
    players,
    round: 0,
    dealer: 3,
    hands: [[], [], [], []],
    bids: [null, null, null, null],
    tricksWon: [0, 0, 0, 0],
    phase: 'ROUND_END',
    turn: 0,
    trick: [],
    lastTrick: null,
    scores: [0, 0, 0, 0],
    history: [],
    forfeited: [false, false, false, false],
    timeouts: [0, 0, 0, 0],
    winner: null,
    draw: false,
  };
}

export function deal(state: CallBridgeState, random: () => number): CallBridgeState {
  const s = clone(state);
  let hands: Card[][] = [];
  for (let attempt = 0; attempt < 50; attempt++) {
    const deck = shuffle(makeDeck(CB_RANKS), random);
    hands = [0, 1, 2, 3].map((i) => deck.slice(i * 13, i * 13 + 13));
    if (hands.every((h) => h.some((c) => suitOf(c) === 'S'))) break;
  }
  s.round += 1;
  s.dealer = nextSeat(s.dealer, 4);
  s.hands = hands;
  s.bids = [null, null, null, null];
  s.tricksWon = [0, 0, 0, 0];
  s.trick = [];
  s.lastTrick = null;
  s.phase = 'BIDDING';
  s.turn = nextSeat(s.dealer, 4);
  return s;
}

export function bid(state: CallBridgeState, player: number, call: number): CallBridgeState {
  if (state.phase !== 'BIDDING' || state.turn !== player) throw new Error('Not your call');
  if (!Number.isInteger(call) || call < CB_MIN_CALL || call > CB_MAX_CALL) throw new Error(`Call between ${CB_MIN_CALL} and ${CB_MAX_CALL}`);
  const s = clone(state);
  s.bids[player] = call;
  if (s.bids.every((b) => b !== null)) {
    s.phase = 'PLAYING';
    s.turn = nextSeat(s.dealer, 4);
  } else s.turn = nextSeat(player, 4);
  return s;
}

/** Index of the play currently winning the trick. */
export function winningIndex(trick: TrickPlay[]): number {
  const led = suitOf(trick[0]!.card);
  let best = 0;
  trick.forEach((p, i) => {
    const b = trick[best]!.card;
    const c = p.card;
    const cTrump = suitOf(c) === 'S';
    const bTrump = suitOf(b) === 'S';
    if (cTrump && !bTrump) best = i;
    else if (cTrump === bTrump && suitOf(c) === suitOf(b) && power(c) > power(b)) best = i;
    else if (!cTrump && !bTrump && suitOf(c) === led && suitOf(b) !== led) best = i;
  });
  return best;
}

export function legalCards(state: CallBridgeState, player: number): Card[] {
  const hand = state.hands[player]!;
  if (state.trick.length === 0) return [...hand];
  const led = suitOf(state.trick[0]!.card);
  const winning = state.trick[winningIndex(state.trick)]!.card;
  const trumped = suitOf(winning) === 'S' && led !== 'S';
  const follow = hand.filter((c) => suitOf(c) === led);
  if (follow.length) return follow;
  const spades = hand.filter((c) => suitOf(c) === 'S');
  if (!spades.length) return [...hand];
  if (!trumped) return spades;
  const over = spades.filter((c) => power(c) > power(winning));
  return over.length ? over : [...hand];
}

export function play(state: CallBridgeState, player: number, card: Card): CallBridgeState {
  if (state.phase !== 'PLAYING' || state.turn !== player) throw new Error('Not your turn');
  if (!legalCards(state, player).includes(card)) throw new Error('That card is not allowed');
  const s = clone(state);
  s.hands[player] = s.hands[player]!.filter((c) => c !== card);
  s.trick.push({ player, card });
  if (s.trick.length < 4) {
    s.turn = nextSeat(player, 4);
    return s;
  }
  const winner = s.trick[winningIndex(s.trick)]!.player;
  s.tricksWon[winner]! += 1;
  s.lastTrick = { plays: s.trick, winner };
  s.trick = [];
  s.turn = winner;
  if (s.hands.every((h) => h.length === 0)) endRound(s);
  return s;
}

/** Round score in tenths: made (call or call+1 tricks) → +call, or +13 for a call of 8+; otherwise −call. */
export function roundDelta(call: number, tricks: number): number {
  const made = tricks === call || tricks === call + 1;
  if (!made) return -call * 10;
  return (call >= CB_BONUS_CALL ? CB_BONUS : call) * 10;
}

function endRound(s: CallBridgeState): void {
  const bids = s.bids.map((b) => b ?? CB_MIN_CALL);
  const delta = bids.map((b, i) => roundDelta(b, s.tricksWon[i]!));
  s.scores = s.scores.map((v, i) => v + delta[i]!);
  s.history.push({ bids, tricks: [...s.tricksWon], delta });
  if (s.round >= CB_ROUNDS) finish(s);
  else s.phase = 'ROUND_END';
}

function finish(s: CallBridgeState): void {
  s.phase = 'OVER';
  const eligible = [0, 1, 2, 3].filter((i) => !s.forfeited[i]);
  const top = Math.max(...eligible.map((i) => s.scores[i]!));
  let leaders = eligible.filter((i) => s.scores[i] === top);
  // tie-break: more calls made, then the better last round
  const made = (i: number) => s.history.filter((h) => h.delta[i]! > 0).length;
  const last = (i: number) => s.history[s.history.length - 1]?.delta[i] ?? 0;
  for (const key of [made, last]) {
    if (leaders.length < 2) break;
    const best = Math.max(...leaders.map(key));
    leaders = leaders.filter((i) => key(i) === best);
  }
  if (leaders.length === 1) s.winner = leaders[0]!;
  else s.draw = true;
}

export function forfeit(state: CallBridgeState, player: number): CallBridgeState {
  const s = clone(state);
  s.forfeited[player] = true;
  const left = [0, 1, 2, 3].filter((i) => !s.forfeited[i]);
  if (left.length === 1 && s.phase !== 'OVER') {
    s.phase = 'OVER';
    s.winner = left[0]!;
  }
  return s;
}

/**
 * Call estimate for 🤖 bots and idle players, from the hand only: aces and guarded kings/queens in
 * side suits, high spades, extra spades, and short side suits that can be trumped.
 */
export function autoBid(state: CallBridgeState, player: number): number {
  const hand = state.hands[player]!;
  const len = (suit: string) => hand.filter((c) => suitOf(c) === suit).length;
  const has = (rank: string, suit: string) => hand.includes(`${rank}${suit}`);
  const spades = len('S');
  let est = 0;
  for (const suit of ['H', 'D', 'C']) {
    const n = len(suit);
    if (has('A', suit)) est += n >= 6 ? 0.7 : 1;
    if (has('K', suit) && n >= 2) est += n >= 6 ? 0.3 : 0.7;
    if (has('Q', suit) && n >= 3 && n <= 5) est += 0.3;
    // a short side suit lets spades win tricks
    if (spades >= 3) est += n === 0 ? 0.9 : n === 1 ? 0.5 : 0;
  }
  if (has('A', 'S')) est += 1;
  if (has('K', 'S')) est += spades >= 2 ? 1 : 0.4;
  if (has('Q', 'S')) est += spades >= 3 ? 0.8 : 0.3;
  if (has('J', 'S') && spades >= 4) est += 0.5;
  est += Math.max(0, spades - 3) * 0.7;
  return Math.max(CB_MIN_CALL, Math.min(CB_MAX_CALL, Math.round(est)));
}

/** Lowest legal card (kept for callers that want a plain fallback). */
export function autoCard(state: CallBridgeState, player: number): Card {
  const legal = legalCards(state, player);
  return [...legal].sort((a, b) => power(a) - power(b) || (suitOf(a) === 'S' ? 1 : 0) - (suitOf(b) === 'S' ? 1 : 0))[0]!;
}

function clone(s: CallBridgeState): CallBridgeState {
  return {
    ...s,
    hands: s.hands.map((h) => [...h]),
    bids: [...s.bids],
    tricksWon: [...s.tricksWon],
    trick: [...s.trick],
    scores: [...s.scores],
    history: [...s.history],
    forfeited: [...s.forfeited],
    timeouts: [...s.timeouts],
  };
}

/**
 * The 🤖 bot's card (also used for idle and disconnected players): it tries to make its call
 * (call or call+1 tricks). While it still needs tricks it wins with the cheapest card that takes the
 * trick and leads its strongest side-suit card; once it has enough it ducks with its highest losing
 * card, and when it is forced to win it wins with its highest card (getting rid of a future winner),
 * since two extra tricks lose the call. Only its own hand and the cards on the table are used.
 */
export function botCard(state: CallBridgeState, player: number): Card {
  const legal = legalCards(state, player);
  const needs = state.tricksWon[player]! < (state.bids[player] ?? 0);
  const low = (cards: Card[]) => [...cards].sort((a, b) => power(a) - power(b) || (suitOf(a) === 'S' ? 1 : 0) - (suitOf(b) === 'S' ? 1 : 0));
  const high = (cards: Card[]) => low(cards).reverse();
  if (state.trick.length === 0) {
    if (!needs) return low(legal)[0]!;
    const sideAces = legal.filter((c) => suitOf(c) !== 'S' && (rankOf(c) === 'A' || rankOf(c) === 'K'));
    return sideAces.length ? high(sideAces)[0]! : low(legal)[0]!;
  }
  const wins = (c: Card) => winningIndex([...state.trick, { player, card: c }]) === state.trick.length;
  const winners = legal.filter(wins);
  const losers = legal.filter((c) => !wins(c));
  if (needs) return winners.length ? low(winners)[0]! : low(losers)[0]!;
  return losers.length ? high(losers)[0]! : high(winners)[0]!;
}
