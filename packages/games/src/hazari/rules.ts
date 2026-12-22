/**
 * Hazari (হাজারী), Bangladesh style — 4 players, each alone. See docs/research/hazari.md.
 *  - 52 cards, 13 each. Each player secretly splits the hand into three 3-card groups and one 4-card
 *    group, then says "Up" (আপ). The server orders the 3-card groups strongest first; the 4-card
 *    group (valued by its best 3 cards) must be no stronger than the weakest 3-card group.
 *  - Four rounds: in turn, starting with the leader and going to the right (anticlockwise), each
 *    player puts their next group on the table. The strongest group takes every card shown; on equal
 *    groups the one shown later wins. The winner leads the next round. Round 1 is led by the player
 *    after the dealer.
 *  - Group types, high → low: Troy (3 of a rank) > Colour Run > Run > Colour > Pair > Indi.
 *    Runs: A-K-Q > A-2-3 > K-Q-J > … > 4-3-2 (K-A-2 is not a run). Suits never break ties.
 *  - Points: A K Q J 10 = 10 each, 2–9 = 5 each (360 per deal). First to 1000 — the highest total
 *    after that deal wins; our cap: at most HZ_MAX_DEALS deals. Equal top totals: more rounds won,
 *    then the better last deal; still equal → draw (stakes refunded).
 *  - Turns pass to the right: seat+1 is drawn on your right.
 */
import { makeDeck, nextSeat, rankOf, shuffle, suitOf, type Card } from '../common/cards';
import { HZ_TABLES } from './tables';

export const HZ_RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'] as const;
export const HZ_TARGET = 1000;
export const HZ_MAX_DEALS = 12;

const RANK_VALUE: Record<string, number> = { A: 14, K: 13, Q: 12, J: 11, T: 10, '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2 };
export const rankValue = (c: Card) => RANK_VALUE[rankOf(c)]!;
/** A K Q J 10 = 10 points, 2–9 = 5 points */
export const cardPoints = (c: Card) => (rankValue(c) >= 10 ? 10 : 5);

// ---------------------------------------------------------------- group strength

export type GroupType = 'TROY' | 'COLOUR_RUN' | 'RUN' | 'COLOUR' | 'PAIR' | 'INDI';
const NUM_TYPE: GroupType[] = ['INDI', 'INDI', 'PAIR', 'COLOUR', 'RUN', 'COLOUR_RUN', 'TROY'];

// base 32, so a run value of 15 or 16 (A-2-3, A-K-Q) never spills into the type digit
const pack = (type: number, a = 0, b = 0, c = 0) => ((type * 32 + a) * 32 + b) * 32 + c;

/** Strength of a 3-card group as one number: a higher number beats a lower one, equal is a tie. */
export function groupKey(cards: readonly Card[]): number {
  const r = cards.map(rankValue).sort((x, y) => y - x) as [number, number, number];
  const flush = suitOf(cards[0]!) === suitOf(cards[1]!) && suitOf(cards[1]!) === suitOf(cards[2]!);
  if (r[0] === r[2]) return pack(6, r[0]);
  // runs: A-K-Q is the best (16), A-2-3 second (15), then by the top card; K-A-2 is not a run
  let run = 0;
  if (r[0] - r[1] === 1 && r[1] - r[2] === 1) run = r[0] === 14 ? 16 : r[0];
  else if (r[0] === 14 && r[1] === 3 && r[2] === 2) run = 15;
  if (run) return pack(flush ? 5 : 4, run);
  if (flush) return pack(3, r[0], r[1], r[2]);
  if (r[0] === r[1]) return pack(2, r[0], r[2]);
  if (r[1] === r[2]) return pack(2, r[1], r[0]);
  return pack(1, r[0], r[1], r[2]);
}

/** A 4-card group counts as its best 3 cards. */
export function quadKey(cards: readonly Card[]): number {
  let best = 0;
  for (let skip = 0; skip < 4; skip++) best = Math.max(best, groupKey(cards.filter((_, i) => i !== skip)));
  return best;
}

export const keyType = (key: number): GroupType => NUM_TYPE[Math.floor(key / 32768)]!;

// ---------------------------------------------------------------- arrangement

export interface Arrangement {
  /** the three 3-card groups, strongest first */
  triples: [Card[], Card[], Card[]];
  quad: Card[];
}

/** The group shown in round r (0–3). */
export const groupOf = (a: Arrangement, round: number): Card[] => (round < 3 ? a.triples[round]! : a.quad);
export const roundKey = (a: Arrangement, round: number): number => (round < 3 ? groupKey(a.triples[round]!) : quadKey(a.quad));

/**
 * Checks a player's grouping (three groups of 3 and one of 4, in any order) against their hand and
 * the rule that the 4-card group is the weakest; returns it with the 3-card groups strongest first.
 */
export function makeArrangement(hand: readonly Card[], groups: unknown): Arrangement {
  if (!Array.isArray(groups) || groups.length !== 4 || !groups.every((g) => Array.isArray(g) && g.every((c) => typeof c === 'string'))) throw new Error('Make three groups of 3 cards and one of 4');
  const gs = groups as Card[][];
  const quads = gs.filter((g) => g.length === 4);
  const triples = gs.filter((g) => g.length === 3);
  if (quads.length !== 1 || triples.length !== 3) throw new Error('Make three groups of 3 cards and one of 4');
  const all = gs.flat();
  if (new Set(all).size !== 13 || all.some((c) => !hand.includes(c))) throw new Error('Use exactly your 13 cards');
  const sorted = [...triples].sort((a, b) => groupKey(b) - groupKey(a));
  if (quadKey(quads[0]!) > groupKey(sorted[2]!)) throw new Error('The 4-card group must be your weakest group');
  return { triples: [sorted[0]!, sorted[1]!, sorted[2]!], quad: quads[0]! };
}

// ---------------------------------------------------------------- arranging (bots, suggestions)

/** chance that one opponent's group in round r is weaker than `key` (tables built by self-play) */
function beatChance(round: number, key: number): number {
  const bucket = Math.floor(key / 1024); // type × 32 + top card (or run value)
  return HZ_TABLES[round]![bucket] ?? 0;
}
const POT = [83, 83, 83, 111];

/** the 280 ways to split 9 cards (local positions 0–8) into three groups of 3 */
const SPLITS_9: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  const bit = (xs: number[]) => xs.reduce((m, x) => m | (1 << x), 0);
  for (let i = 1; i < 9; i++)
    for (let j = i + 1; j < 9; j++) {
      const left = [1, 2, 3, 4, 5, 6, 7, 8].filter((k) => k !== i && k !== j);
      for (let x = 1; x < 6; x++)
        for (let y = x + 1; y < 6; y++) {
          const third = left.filter((_, k) => k !== 0 && k !== x && k !== y);
          out.push([bit([0, i, j]), bit([left[0]!, left[x]!, left[y]!]), bit(third)]);
        }
    }
  return out;
})();

/**
 * Best ways to arrange a hand: tries every split into 3+3+3+4 (200,200 of them) and scores each by
 * the chance of winning each round against three opponents times the cards at stake. Returns the
 * best `n` legal arrangements, best first.
 */
export function bestArrangements(hand: readonly Card[], n = 3): Arrangement[] {
  const cards = [...hand];
  const len = cards.length; // 13
  const size = 1 << len;
  // key and expected value per round of every 3-card subset, by bit mask
  const key = new Int32Array(size);
  const ev = [new Float64Array(size), new Float64Array(size), new Float64Array(size)];
  for (let a = 0; a < len; a++)
    for (let b = a + 1; b < len; b++)
      for (let c = b + 1; c < len; c++) {
        const m = (1 << a) | (1 << b) | (1 << c);
        const k = groupKey([cards[a]!, cards[b]!, cards[c]!]);
        key[m] = k;
        for (let r = 0; r < 3; r++) ev[r]![m] = beatChance(r, k) ** 3 * POT[r]!;
      }
  const [ev0, ev1, ev2] = ev as [Float64Array, Float64Array, Float64Array];
  const top: { v: number; quad: number; t: [number, number, number] }[] = [];
  let floor = -1;
  const rest = new Int32Array(9);
  for (let a = 0; a < len; a++)
    for (let b = a + 1; b < len; b++)
      for (let c = b + 1; c < len; c++)
        for (let d = c + 1; d < len; d++) {
          const qm = (1 << a) | (1 << b) | (1 << c) | (1 << d);
          const qk = Math.max(key[qm & ~(1 << a)]!, key[qm & ~(1 << b)]!, key[qm & ~(1 << c)]!, key[qm & ~(1 << d)]!);
          const qev = beatChance(3, qk) ** 3 * POT[3]!;
          for (let i = 0, k = 0; i < len; i++) if (!(qm & (1 << i))) rest[k++] = i;
          for (const [l1, l2, l3] of SPLITS_9) {
            let m1 = 0;
            let m2 = 0;
            let m3 = 0;
            for (let i = 0; i < 9; i++) {
              const bit = 1 << rest[i]!;
              if (l1 & (1 << i)) m1 |= bit;
              else if (l2 & (1 << i)) m2 |= bit;
              else if (l3 & (1 << i)) m3 |= bit;
            }
            // order the three groups strongest first
            let [x, y, z] = [m1, m2, m3];
            if (key[y]! > key[x]!) [x, y] = [y, x];
            if (key[z]! > key[y]!) [y, z] = [z, y];
            if (key[y]! > key[x]!) [x, y] = [y, x];
            if (qk > key[z]!) continue; // the 4-card group must be the weakest
            const v = ev0[x]! + ev1[y]! + ev2[z]! + qev;
            if (v <= floor) continue;
            top.push({ v, quad: qm, t: [x, y, z] });
            top.sort((p, q) => q.v - p.v);
            if (top.length > n) top.pop();
            if (top.length === n) floor = top[n - 1]!.v;
          }
        }
  const pick = (mask: number) => cards.filter((_, i) => mask & (1 << i));
  return top.map(({ quad, t }) => ({ triples: [pick(t[0]), pick(t[1]), pick(t[2])], quad: pick(quad) }));
}

/** Quick arrangement: strongest triple, then the strongest of the rest, twice more; the last 4 form the 4-card group. */
export function greedyArrangement(hand: readonly Card[]): Arrangement {
  let rest = [...hand];
  const triples: Card[][] = [];
  for (let g = 0; g < 3; g++) {
    let best: Card[] = [];
    let bk = -1;
    for (let a = 0; a < rest.length; a++)
      for (let b = a + 1; b < rest.length; b++)
        for (let c = b + 1; c < rest.length; c++) {
          const k = groupKey([rest[a]!, rest[b]!, rest[c]!]);
          if (k > bk) [bk, best] = [k, [rest[a]!, rest[b]!, rest[c]!]];
        }
    triples.push(best);
    rest = rest.filter((c) => !best.includes(c));
  }
  return { triples: [triples[0]!, triples[1]!, triples[2]!], quad: rest };
}

// ---------------------------------------------------------------- game state

export interface RoundResult {
  /** players in showing order (leader first) */
  order: number[];
  /** the group each player showed, by seat */
  groups: Card[][];
  winner: number;
  points: number;
}

export interface HazariState {
  players: string[];
  deal: number;
  dealer: number;
  phase: 'ARRANGING' | 'REVEAL' | 'DEAL_END' | 'OVER';
  hands: Card[][];
  /** last legal grouping a player sent while arranging (used if their time runs out) */
  drafts: (Arrangement | null)[];
  arranged: (Arrangement | null)[];
  /** when each player said Up (bots: when they are shown as Up) */
  upAt: (number | null)[];
  leader: number;
  /** the round being played: who puts their group down in which order, and how many have */
  current?: { order: number[]; shown: number } | null;
  rounds: RoundResult[];
  dealPoints: number[];
  scores: number[];
  roundsWon: number[];
  history: { dealer: number; arrangements: Arrangement[]; winners: number[]; points: number[] }[];
  forfeited: boolean[];
  timeouts: number[];
  winner: number | null;
  draw: boolean;
}

export function newHazari(players: string[]): HazariState {
  if (players.length !== 4) throw new Error('Hazari needs exactly 4 players');
  return {
    players,
    deal: 0,
    dealer: 3,
    phase: 'DEAL_END',
    hands: [[], [], [], []],
    drafts: [null, null, null, null],
    arranged: [null, null, null, null],
    upAt: [null, null, null, null],
    leader: 0,
    rounds: [],
    dealPoints: [0, 0, 0, 0],
    scores: [0, 0, 0, 0],
    roundsWon: [0, 0, 0, 0],
    history: [],
    forfeited: [false, false, false, false],
    timeouts: [0, 0, 0, 0],
    winner: null,
    draw: false,
  };
}

export function deal(state: HazariState, random: () => number): HazariState {
  const s = clone(state);
  const deck = shuffle(makeDeck(HZ_RANKS), random);
  s.deal += 1;
  s.dealer = nextSeat(s.dealer, 4);
  s.hands = [0, 1, 2, 3].map((i) => deck.slice(i * 13, i * 13 + 13));
  s.drafts = [null, null, null, null];
  s.arranged = [null, null, null, null];
  s.upAt = [null, null, null, null];
  s.leader = nextSeat(s.dealer, 4);
  s.rounds = [];
  s.current = null;
  s.dealPoints = [0, 0, 0, 0];
  s.phase = 'ARRANGING';
  return s;
}

/** A player says Up with their grouping (final for this deal). */
export function up(state: HazariState, player: number, groups: unknown, now: number): HazariState {
  if (state.phase !== 'ARRANGING') throw new Error('Not the time to arrange');
  if (player < 0 || state.arranged[player]) throw new Error('You already said Up');
  const a = makeArrangement(state.hands[player]!, groups);
  const s = clone(state);
  s.arranged[player] = a;
  s.upAt[player] = now;
  return s;
}

/** Saves a legal draft to use if the player's time runs out; anything else is ignored. */
export function draft(state: HazariState, player: number, groups: unknown): HazariState {
  if (state.phase !== 'ARRANGING' || player < 0 || state.arranged[player]) return state;
  try {
    const a = makeArrangement(state.hands[player]!, groups);
    const s = clone(state);
    s.drafts[player] = a;
    return s;
  } catch {
    return state;
  }
}

export const allUp = (s: HazariState) => s.arranged.every(Boolean);

/** Shows the next round: everyone's next group from the leader to the right; the best (later on a tie) takes all. */
/** Everyone is Up: the leader puts their first group down first. */
export function startReveal(state: HazariState): HazariState {
  const s = clone(state);
  s.phase = 'REVEAL';
  s.current = { order: [0, 1, 2, 3].map((i) => (s.leader + i) % 4), shown: 0 };
  return s;
}

/** Whose turn it is to put a group on the table (null outside the reveal). */
export const showTurn = (s: HazariState): number | null => (s.phase === 'REVEAL' && s.current && s.current.shown < 4 ? s.current.order[s.current.shown]! : null);

/** The player whose turn it is puts their next group on the table; after the fourth, the round is decided. */
export function showNext(state: HazariState, player: number): HazariState {
  if (showTurn(state) !== player) throw new Error('Not your turn to put a set down');
  const s = clone(state);
  s.current = { ...s.current!, shown: s.current!.shown + 1 };
  if (s.current.shown < 4) return s;
  const done = revealNext(s);
  if (done.phase === 'REVEAL') done.current = { order: [0, 1, 2, 3].map((i) => (done.leader + i) % 4), shown: 0 };
  else done.current = null;
  return done;
}

export function revealNext(state: HazariState): HazariState {
  const s = clone(state);
  const r = s.rounds.length;
  const order = [0, 1, 2, 3].map((i) => (s.leader + i) % 4);
  let winner = order[0]!;
  let best = -1;
  for (const p of order) {
    const k = roundKey(s.arranged[p]!, r);
    if (k >= best) [best, winner] = [k, p]; // equal: the later group wins
  }
  const groups = [0, 1, 2, 3].map((p) => groupOf(s.arranged[p]!, r));
  const points = groups.flat().reduce((n, c) => n + cardPoints(c), 0);
  s.rounds = [...s.rounds, { order, groups, winner, points }];
  s.dealPoints[winner]! += points;
  s.roundsWon[winner]! += 1;
  s.leader = winner;
  s.phase = 'REVEAL';
  if (s.rounds.length === 4) endDeal(s);
  return s;
}

function endDeal(s: HazariState): void {
  s.scores = s.scores.map((v, i) => v + s.dealPoints[i]!);
  s.history = [...s.history, { dealer: s.dealer, arrangements: s.arranged.map((a) => a!), winners: s.rounds.map((r) => r.winner), points: [...s.dealPoints] }];
  s.phase = 'DEAL_END';
}

/** After a deal: the game ends when someone has 1000 or the deal cap is reached. */
export function isGameOver(s: HazariState): boolean {
  return s.scores.some((v) => v >= HZ_TARGET) || s.deal >= HZ_MAX_DEALS;
}

/** Highest total wins among players who did not leave; ties: more rounds won, then the better last deal; still equal → draw. */
export function finish(state: HazariState): HazariState {
  const s = clone(state);
  s.phase = 'OVER';
  let leaders = [0, 1, 2, 3].filter((i) => !s.forfeited[i]);
  const last = (i: number) => s.history[s.history.length - 1]?.points[i] ?? 0;
  for (const key of [(i: number) => s.scores[i]!, (i: number) => s.roundsWon[i]!, last]) {
    if (leaders.length < 2) break;
    const best = Math.max(...leaders.map(key));
    leaders = leaders.filter((i) => key(i) === best);
  }
  if (leaders.length === 1) s.winner = leaders[0]!;
  else s.draw = true;
  return s;
}

export function forfeit(state: HazariState, player: number): HazariState {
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
 * Replays the whole match from its history (used to validate a result): every deal's 52 cards are
 * distinct, every grouping is legal, and the rounds, points and totals add up.
 */
export function replay(history: HazariState['history']): { scores: number[]; roundsWon: number[] } | null {
  const scores = [0, 0, 0, 0];
  const roundsWon = [0, 0, 0, 0];
  for (const d of history) {
    const all = d.arrangements.flatMap((a) => [...a.triples.flat(), ...a.quad]);
    if (all.length !== 52 || new Set(all).size !== 52) return null;
    for (const a of d.arrangements) if (a.quad.length !== 4 || quadKey(a.quad) > Math.min(...a.triples.map(groupKey))) return null;
    let leader = nextSeat(d.dealer, 4);
    const pts = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) {
      let winner = leader;
      let best = -1;
      for (let i = 0; i < 4; i++) {
        const p = (leader + i) % 4;
        const k = roundKey(d.arrangements[p]!, r);
        if (k >= best) [best, winner] = [k, p];
      }
      if (winner !== d.winners[r]) return null;
      pts[winner]! += d.arrangements.reduce((n, a) => n + groupOf(a, r).reduce((m, c) => m + cardPoints(c), 0), 0);
      roundsWon[winner]! += 1;
      leader = winner;
    }
    if (pts.some((p, i) => p !== d.points[i])) return null;
    pts.forEach((p, i) => (scores[i]! += p));
  }
  return { scores, roundsWon };
}

function clone(s: HazariState): HazariState {
  return {
    ...s,
    hands: s.hands.map((h) => [...h]),
    drafts: [...s.drafts],
    arranged: [...s.arranged],
    upAt: [...s.upAt],
    rounds: [...s.rounds],
    dealPoints: [...s.dealPoints],
    scores: [...s.scores],
    roundsWon: [...s.roundsWon],
    history: [...s.history],
    forfeited: [...s.forfeited],
    timeouts: [...s.timeouts],
  };
}
