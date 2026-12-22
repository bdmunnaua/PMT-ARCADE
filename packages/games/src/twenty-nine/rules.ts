/**
 * Twenty-Nine (29), Bangladesh style — 4 players in 2 teams (seats 0 & 2 vs 1 & 3).
 * See docs/research/twenty-nine.md for sources.
 *  - 32 cards (7–A). Rank high→low: J 9 A 10 K Q 8 7. Points: J=3, 9=2, A=1, 10=1 (28 per hand).
 *  - Turns pass to the right (anticlockwise): the table draws seat+1 on your right.
 *  - 4 cards each (reshuffled if the first or second bidder's four hold no points), then bidding
 *    16–28 (raise or pass). If the first three pass, the cards are thrown in (the dealer may not
 *    bid alone) and the next dealer deals.
 *  - The highest bidder chooses the trump colour secretly and keeps all their cards — or picks the
 *    "7th card": their 7th card (3rd of the second four) is set aside face down and its suit is trump.
 *  - Double / redouble: before the second four cards, an opponent may double (±2) and then the
 *    bidder or their partner may redouble (±4). The 7th card stays unseen until then.
 *  - 4 more cards each. If the bidder's opponents hold no trump, or only the 7 of trump, the hand
 *    is thrown in; with the 7th card it is also thrown in when the bidder holds no point card of
 *    trump besides it.
 *  - Single hand: before the first card, any player may play alone without trump (partner sits
 *    out) and must win all 8 tricks: +3, otherwise −3 for their team.
 *  - Must follow suit. A player who cannot follow may ask for the trump ("show colour"); they must
 *    then play a trump if they hold one. Before that, trumps have no power. If nobody ever asks,
 *    the hand is thrown in.
 *  - Marriage (ম্যারেজ, K+Q of trump in one hand): may be shown once a trick has finished after the
 *    trump was shown: target −4 for the bidding team (no effect when they bid 16–18), +4 for the
 *    other team (max 28).
 *  - The bidding team needs ≥ target points: made → +1 game point, failed → −1 (×2 doubled, ×4 redoubled).
 *  - First team to +6 wins (a team at −6 loses). After 12 played hands (or 24 deals including thrown-in
 *    hands) the higher game score wins; equal → draw.
 */
import { makeDeck, nextSeat, rankOf, shuffle, SUITS, suitOf, type Card, type Suit } from '../common/cards';

export const TN_RANKS = ['J', '9', 'A', 'T', 'K', 'Q', '8', '7'] as const;
export const TN_POINTS: Record<string, number> = { J: 3, '9': 2, A: 1, T: 1 };
export const TN_MIN_BID = 16;
export const TN_MAX_BID = 28;
export const TN_WIN_SCORE = 6;
export const TN_MAX_HANDS = 12;
/** bids up to this get no target reduction from the bidding team's own marriage */
export const TN_NO_PAIR_BELOW = 18;

/** why a hand was thrown in without a score */
export type VoidReason = 'ALL_PASS' | 'NOT_ASKED' | 'NO_OPPONENT_TRUMP' | 'SEVENTH_WEAK';
export const TN_SINGLE_SCORE = 3;

const power = (c: Card) => TN_RANKS.length - TN_RANKS.indexOf(rankOf(c) as (typeof TN_RANKS)[number]);
export const cardPoints = (c: Card) => TN_POINTS[rankOf(c)] ?? 0;
export const teamOf = (seat: number) => seat % 2;

export interface TrickPlay {
  player: number;
  card: Card;
}

export interface TwentyNineState {
  players: string[];
  dealer: number;
  hand: number;
  hands: Card[][];
  pending: Card[][];
  phase: 'BIDDING' | 'TRUMP' | 'DOUBLE' | 'PLAYING' | 'HAND_END' | 'OVER';
  turn: number;
  bid: number | null;
  bidder: number | null;
  passed: boolean[];
  bidLog: { player: number; bid: number | null }[];
  trump: Suit | null;
  /** "7th card" trump: the bidder's set-aside card while it is face down (null once back in the hand) */
  trumpCard: Card | null;
  /** the trump was chosen as the 7th card */
  seventh?: boolean;
  trumpRevealed: boolean;
  /** a trick has finished since the trump was shown (a marriage may be shown from then on) */
  revealTrickDone?: boolean;
  /** 1 normal, 2 doubled, 4 redoubled */
  multiplier?: number;
  /** during DOUBLE: the opponents may double, then the bidder may redouble */
  doubleStage?: 'DOUBLE' | 'REDOUBLE' | null;
  /** opponents already asked in this DOUBLE phase */
  doubleAsked?: number[];
  /** set when the last hand was thrown in */
  voidReason?: VoidReason | null;
  /** the player playing a single hand this deal */
  single?: number | null;
  revealedBy: number | null;
  /** player who revealed during the current trick and therefore must play trump */
  mustTrump: number | null;
  target: number;
  pairShown: { player: number; team: number } | null;
  trick: TrickPlay[];
  lastTrick: { plays: TrickPlay[]; winner: number; points: number } | null;
  teamPoints: [number, number];
  teamTricks: [number, number];
  gameScore: [number, number];
  history: { bidder: number; bid: number; target: number; trump: Suit; points: [number, number]; made: boolean; multiplier?: number; single?: boolean }[];
  timeouts: number[];
  winnerTeam: number | null;
  draw: boolean;
}

export function newTwentyNine(players: string[]): TwentyNineState {
  if (players.length !== 4) throw new Error('Twenty-Nine needs exactly 4 players');
  return {
    players,
    dealer: 3,
    hand: 0,
    hands: [[], [], [], []],
    pending: [[], [], [], []],
    phase: 'HAND_END',
    turn: 0,
    bid: null,
    bidder: null,
    passed: [false, false, false, false],
    bidLog: [],
    trump: null,
    trumpCard: null,
    trumpRevealed: false,
    revealTrickDone: false,
    multiplier: 1,
    doubleStage: null,
    doubleAsked: [],
    voidReason: null,
    single: null,
    revealedBy: null,
    mustTrump: null,
    target: TN_MIN_BID,
    pairShown: null,
    trick: [],
    lastTrick: null,
    teamPoints: [0, 0],
    teamTricks: [0, 0],
    gameScore: [0, 0],
    history: [],
    timeouts: [0, 0, 0, 0],
    winnerTeam: null,
    draw: false,
  };
}

export function deal(state: TwentyNineState, random: () => number): TwentyNineState {
  const s = clone(state);
  s.dealer = nextSeat(s.dealer, 4);
  const first = nextSeat(s.dealer, 4);
  const second = nextSeat(first, 4);
  let deck = shuffle(makeDeck(TN_RANKS), random);
  // Bangladeshi rule: a pointless first four for either of the first two bidders annuls the deal
  for (let n = 0; n < 50 && [first, second].some((i) => deck.slice(i * 4, i * 4 + 4).every((c) => cardPoints(c) === 0)); n++) deck = shuffle(makeDeck(TN_RANKS), random);
  s.hand += 1;
  s.hands = [0, 1, 2, 3].map((i) => deck.slice(i * 4, i * 4 + 4));
  s.pending = [0, 1, 2, 3].map((i) => deck.slice(16 + i * 4, 16 + i * 4 + 4));
  s.phase = 'BIDDING';
  s.turn = nextSeat(s.dealer, 4);
  s.bid = null;
  s.bidder = null;
  s.passed = [false, false, false, false];
  s.bidLog = [];
  s.trump = null;
  s.trumpCard = null;
  s.seventh = false;
  s.trumpRevealed = false;
  s.revealTrickDone = false;
  s.single = null;
  s.multiplier = 1;
  s.doubleStage = null;
  s.doubleAsked = [];
  s.revealedBy = null;
  s.mustTrump = null;
  s.pairShown = null;
  s.trick = [];
  s.lastTrick = null;
  s.teamPoints = [0, 0];
  s.teamTricks = [0, 0];
  return s;
}

/** Throws the hand in without a score; the next dealer deals after the usual pause. */
function throwIn(s: TwentyNineState, reason: VoidReason): void {
  s.voidReason = reason;
  s.trumpRevealed = true; // everyone sees what the trump was
  s.phase = 'HAND_END';
  // a table where nobody ever bids or asks must still end: decide on the game score
  if (s.hand >= TN_MAX_HANDS * 2) endByScore(s);
}

function endByScore(s: TwentyNineState): void {
  if (s.gameScore[0] === s.gameScore[1]) {
    s.phase = 'OVER';
    s.draw = true;
  } else finish(s, s.gameScore[0] > s.gameScore[1] ? 0 : 1);
}

export function placeBid(state: TwentyNineState, player: number, value: number | null): TwentyNineState {
  if (state.phase !== 'BIDDING' || state.turn !== player) throw new Error('Not your bid');
  const s = clone(state);
  s.voidReason = null;
  if (value === null) s.passed[player] = true;
  else {
    const min = s.bid === null ? TN_MIN_BID : s.bid + 1;
    if (!Number.isInteger(value) || value < min || value > TN_MAX_BID) throw new Error(`Bid between ${min} and ${TN_MAX_BID}`);
    s.bid = value;
    s.bidder = player;
  }
  s.bidLog.push({ player, bid: value });
  if (s.bid === null && s.passed.filter(Boolean).length >= 3) {
    throwIn(s, 'ALL_PASS');
    return s;
  }
  const active = [0, 1, 2, 3].filter((i) => !s.passed[i]);
  if (s.bid !== null && (active.length === 1 || s.bid === TN_MAX_BID)) {
    s.phase = 'TRUMP';
    s.turn = s.bidder!;
    s.target = s.bid;
    return s;
  }
  let next = player;
  do next = nextSeat(next, 4);
  while (s.passed[next]);
  s.turn = next;
  return s;
}

/** The bidder chooses the trump colour (keeping all cards), or the 7th card (set aside face down). */
export function chooseTrump(state: TwentyNineState, player: number, choice: Suit | 'SEVENTH'): TwentyNineState {
  if (state.phase !== 'TRUMP' || state.bidder !== player) throw new Error('Only the bidder chooses trump');
  const s = clone(state);
  if (choice === 'SEVENTH') {
    const card = s.pending[player]![2]!;
    s.trump = suitOf(card) as Suit;
    s.trumpCard = card;
    s.seventh = true;
    s.pending[player] = s.pending[player]!.filter((c) => c !== card);
  } else {
    if (!(SUITS as readonly string[]).includes(choice)) throw new Error('Choose a trump colour');
    s.trump = choice;
  }
  // double / redouble window before the second four cards
  s.phase = 'DOUBLE';
  s.doubleStage = 'DOUBLE';
  s.doubleAsked = [];
  s.multiplier = 1;
  s.turn = nextSeat(player, 4);
  return s;
}

/** Double (an opponent) or redouble (the bidder); `yes: false` declines. */
export function decideDouble(state: TwentyNineState, player: number, yes: boolean): TwentyNineState {
  if (state.phase !== 'DOUBLE' || state.turn !== player) throw new Error('Not your decision');
  const s = clone(state);
  if (s.doubleStage === 'DOUBLE') {
    s.doubleAsked = [...(s.doubleAsked ?? []), player];
    if (yes) {
      s.multiplier = 2;
      s.doubleStage = 'REDOUBLE';
      s.doubleAsked = [];
      s.turn = s.bidder!;
      return s;
    }
  } else {
    s.doubleAsked = [...(s.doubleAsked ?? []), player];
    if (yes) s.multiplier = 4;
  }
  // otherwise the partner of whoever declined may still decide
  const partner = (player + 2) % 4;
  if (!yes && !s.doubleAsked!.includes(partner)) {
    s.turn = partner;
    return s;
  }
  startPlay(s);
  return s;
}

/** Second four cards, the "no trump with the opponents" check, then the first lead. */
function startPlay(s: TwentyNineState): void {
  s.doubleStage = null;
  s.hands = s.hands.map((h, i) => [...h, ...s.pending[i]!]);
  s.pending = [[], [], [], []];
  const bidTeam = teamOf(s.bidder!);
  const theirTrumps = s.hands.filter((_, i) => teamOf(i) !== bidTeam).flat().filter((c) => suitOf(c) === s.trump);
  if (theirTrumps.length === 0 || (theirTrumps.length === 1 && rankOf(theirTrumps[0]!) === '7')) {
    throwIn(s, 'NO_OPPONENT_TRUMP');
    return;
  }
  // 7th card: thrown in when the bidder holds no point card of trump besides it
  if (s.seventh && !s.hands[s.bidder!]!.some((c) => suitOf(c) === s.trump && cardPoints(c) > 0)) {
    throwIn(s, 'SEVENTH_WEAK');
    return;
  }
  s.phase = 'PLAYING';
  s.turn = nextSeat(s.dealer, 4);
}

/** Reveal: the trump suit is shown to everyone and the face-down card goes back to the bidder. */
function openTrump(s: TwentyNineState): void {
  s.trumpRevealed = true;
  if (s.trumpCard && s.bidder !== null) {
    s.hands[s.bidder] = [...s.hands[s.bidder]!, s.trumpCard];
    s.trumpCard = null;
  }
}

export function canReveal(state: TwentyNineState, player: number): boolean {
  if (state.phase !== 'PLAYING' || state.turn !== player || state.trumpRevealed || state.trick.length === 0 || isSingle(state)) return false;
  const led = suitOf(state.trick[0]!.card);
  return !state.hands[player]!.some((c) => suitOf(c) === led);
}

export function reveal(state: TwentyNineState, player: number): TwentyNineState {
  if (!canReveal(state, player)) throw new Error('You can only call the trump when you cannot follow suit');
  const s = clone(state);
  openTrump(s);
  s.revealedBy = player;
  s.mustTrump = player;
  return s;
}

export function legalCards(state: TwentyNineState, player: number): Card[] {
  const hand = state.hands[player]!;
  if (state.trick.length === 0) return [...hand];
  const led = suitOf(state.trick[0]!.card);
  const follow = hand.filter((c) => suitOf(c) === led);
  if (follow.length) return follow;
  if (state.mustTrump === player) {
    const trumps = hand.filter((c) => suitOf(c) === state.trump);
    if (trumps.length) return trumps;
  }
  return [...hand];
}

export function trickWinner(trick: TrickPlay[], trump: Suit | null): number {
  const led = suitOf(trick[0]!.card);
  let best = 0;
  trick.forEach((p, i) => {
    const b = trick[best]!.card;
    const cT = trump !== null && suitOf(p.card) === trump;
    const bT = trump !== null && suitOf(b) === trump;
    if (cT && !bT) best = i;
    else if (cT && bT && power(p.card) > power(b)) best = i;
    else if (!cT && !bT && suitOf(p.card) === led && (suitOf(b) !== led || power(p.card) > power(b))) best = i;
  });
  return trick[best]!.player;
}

export function playCard(state: TwentyNineState, player: number, card: Card): TwentyNineState {
  if (state.phase !== 'PLAYING' || state.turn !== player) throw new Error('Not your turn');
  if (!legalCards(state, player).includes(card)) throw new Error('That card is not allowed');
  const s = clone(state);
  if (card === s.trumpCard) openTrump(s); // played in the last trick: revealed as it is played
  s.hands[player] = s.hands[player]!.filter((c) => c !== card);
  s.trick.push({ player, card });
  s.mustTrump = null;
  const single = isSingle(s);
  if (s.trick.length < (single ? 3 : 4)) {
    s.turn = nextTurn(s, player);
    checkSeventhUnasked(s);
    return s;
  }
  const winner = trickWinner(s.trick, s.trumpRevealed && !single ? s.trump : null);
  const points = s.trick.reduce((n, p) => n + cardPoints(p.card), 0);
  const team = teamOf(winner);
  s.teamPoints[team] += points;
  s.teamTricks[team] += 1;
  if (s.trumpRevealed) s.revealTrickDone = true;
  s.lastTrick = { plays: s.trick, winner, points };
  s.trick = [];
  s.turn = winner;
  if (single) {
    const declarer = s.single!;
    if (winner !== declarer) endSingle(s, false);
    else if (s.hands[declarer]!.length === 0) endSingle(s, true);
    return s;
  }
  if (s.hands.every((h) => h.length === 0)) {
    if (!s.trumpRevealed) throwIn(s, 'NOT_ASKED');
    else endHand(s);
  } else checkSeventhUnasked(s);
  return s;
}

const isSingle = (s: TwentyNineState) => s.single !== null && s.single !== undefined;

/** Next player to the right; in a single hand the declarer's partner sits out. */
function nextTurn(s: TwentyNineState, player: number): number {
  let next = nextSeat(player, 4);
  if (isSingle(s) && next === (s.single! + 2) % 4) next = nextSeat(next, 4);
  return next;
}

/** 7th card that nobody asked for: the bidder has no card left for the last trick → hand cancelled. */
function checkSeventhUnasked(s: TwentyNineState): void {
  if (s.phase === 'PLAYING' && s.trumpCard && !s.trumpRevealed && s.turn === s.bidder && s.hands[s.bidder]!.length === 0) throwIn(s, 'NOT_ASKED');
}

/** Single hand may be declared by anyone before the first card of the hand is played. */
export function canSingle(state: TwentyNineState, player: number): boolean {
  return player >= 0 && state.phase === 'PLAYING' && !isSingle(state) && state.trick.length === 0 && state.teamTricks[0] + state.teamTricks[1] === 0;
}

export function declareSingle(state: TwentyNineState, player: number): TwentyNineState {
  if (!canSingle(state, player)) throw new Error('Single hand can only be called before the first card');
  const s = clone(state);
  s.single = player;
  s.turn = player; // the declarer leads
  s.mustTrump = null;
  return s;
}

function endSingle(s: TwentyNineState, made: boolean): void {
  const team = teamOf(s.single!);
  s.gameScore[team] += (made ? 1 : -1) * TN_SINGLE_SCORE;
  s.history.push({ bidder: s.single!, bid: s.bid ?? 0, target: 8, trump: s.trump!, points: [...s.teamPoints] as [number, number], made, single: true });
  s.trumpRevealed = true;
  afterScore(s);
}

export function canShowPair(state: TwentyNineState, player: number): boolean {
  if (state.phase !== 'PLAYING' || !state.trumpRevealed || state.pairShown || !state.trump || isSingle(state)) return false;
  const hand = state.hands[player]!;
  if (!hand.includes(`K${state.trump}`) || !hand.includes(`Q${state.trump}`) || !state.revealTrickDone) return false;
  // a bidding team that bid 16–18 gains nothing from its own marriage
  return !(teamOf(player) === teamOf(state.bidder!) && state.bid! <= TN_NO_PAIR_BELOW);
}

export function showPair(state: TwentyNineState, player: number): TwentyNineState {
  if (!canShowPair(state, player)) throw new Error('No pair to show');
  const s = clone(state);
  const team = teamOf(player);
  s.pairShown = { player, team };
  s.target = team === teamOf(s.bidder!) ? Math.max(TN_MIN_BID, s.target - 4) : Math.min(TN_MAX_BID, s.target + 4);
  return s;
}

function endHand(s: TwentyNineState): void {
  const bidTeam = teamOf(s.bidder!);
  const made = s.teamPoints[bidTeam] >= s.target;
  s.gameScore[bidTeam] += (made ? 1 : -1) * (s.multiplier ?? 1);
  s.history.push({ bidder: s.bidder!, bid: s.bid!, target: s.target, trump: s.trump!, points: [...s.teamPoints] as [number, number], made, multiplier: s.multiplier ?? 1 });
  s.trumpRevealed = true; // everyone sees the trump at the end of the hand
  afterScore(s);
}

/** Game end checks after a scored hand. */
function afterScore(s: TwentyNineState): void {
  for (const t of [0, 1]) {
    if (s.gameScore[t]! >= TN_WIN_SCORE) return finish(s, t);
    if (s.gameScore[t]! <= -TN_WIN_SCORE) return finish(s, 1 - t);
  }
  if (s.history.length >= TN_MAX_HANDS) return endByScore(s);
  s.phase = 'HAND_END';
}

function finish(s: TwentyNineState, team: number): void {
  s.phase = 'OVER';
  s.winnerTeam = team;
}

/** A player leaving forfeits for the whole team. */
export function forfeitTeam(state: TwentyNineState, player: number): TwentyNineState {
  const s = clone(state);
  if (s.phase !== 'OVER') finish(s, 1 - teamOf(player));
  return s;
}

// ---- auto-play for idle players and 🤖 bots
/** Idle players pass; a 🤖 bot bids the minimum when its first four cards look strong enough. */
export function autoBid(state: TwentyNineState, player: number, bot = false): number | null {
  if (!bot) return null;
  const min = state.bid === null ? TN_MIN_BID : state.bid + 1;
  if (state.bidder !== null && teamOf(state.bidder) === teamOf(player) && min > 18) return null; // leave it to the partner
  const hand = state.hands[player]!;
  const points = hand.reduce((n, c) => n + cardPoints(c), 0);
  const longest = Math.max(...SUITS.map((x) => hand.filter((c) => suitOf(c) === x).length));
  const est = 14 + points + (longest >= 3 ? 3 : longest === 2 ? 1 : 0);
  return min <= Math.min(est, TN_MAX_BID) ? min : null;
}

/** Auto trump: the longest/strongest suit of the first four cards. */
export function autoTrump(state: TwentyNineState, player: number): Suit {
  const hand = state.hands[player]!;
  return [...SUITS].sort((a, b) => {
    const ca = hand.filter((c) => suitOf(c) === a);
    const cb = hand.filter((c) => suitOf(c) === b);
    return cb.length - ca.length || cb.reduce((n, c) => n + cardPoints(c), 0) - ca.reduce((n, c) => n + cardPoints(c), 0);
  })[0]!;
}

export function autoCard(state: TwentyNineState, player: number): Card {
  return [...legalCards(state, player)].sort((a, b) => cardPoints(a) - cardPoints(b) || power(a) - power(b))[0]!;
}

function clone(s: TwentyNineState): TwentyNineState {
  return {
    ...s,
    hands: s.hands.map((h) => [...h]),
    pending: s.pending.map((h) => [...h]),
    passed: [...s.passed],
    bidLog: [...s.bidLog],
    trick: [...s.trick],
    teamPoints: [...s.teamPoints] as [number, number],
    teamTricks: [...s.teamTricks] as [number, number],
    doubleAsked: [...(s.doubleAsked ?? [])],
    gameScore: [...s.gameScore] as [number, number],
    history: [...s.history],
    timeouts: [...s.timeouts],
  };
}
