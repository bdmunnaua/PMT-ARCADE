import type { GameModule, MatchOutcome, ModuleResult, RoomContext } from '@arena/shared';
import { sortHand } from '../common/cards';
import {
  bestArrangements,
  deal,
  draft,
  finish,
  forfeit,
  HZ_MAX_DEALS,
  HZ_RANKS,
  HZ_TARGET,
  isGameOver,
  newHazari,
  replay,
  showNext,
  showTurn,
  startReveal,
  up,
  type HazariState,
} from './rules';

/** time to arrange the 13 cards (a little longer for the first deal) */
export const HZ_ARRANGE_MS = 150_000;
export const HZ_FIRST_ARRANGE_MS = 150_000;
/** time each player has to put their set on the table */
export const HZ_SHOW_MS = 15_000;
/** a 🤖 bot (or a seat on auto-play) puts its set down after … ; a little longer when a new round starts */
export const HZ_BOT_SHOW_MS = 1_300;
export const HZ_ROUND_PAUSE_MS = 2_200;
/** the deal summary stays up this long (time to look at everyone's groups on the table) */
export const HZ_DEAL_PAUSE_MS = 8_000;
/** missed arranging timers in a row before a seat is arranged automatically at once */
export const HZ_MAX_TIMEOUTS = 2;

export interface HazariRoomState extends HazariState {
  deadline: number | null;
  /** end of the arranging time for this deal */
  arrangeBy?: number;
  /** seats played by a 🤖 bot */
  bots?: boolean[];
}

const autoSeat = (s: HazariRoomState, i: number) => !!s.bots?.[i] || s.forfeited[i] || s.timeouts[i]! >= HZ_MAX_TIMEOUTS;

function outcomeOf(s: HazariState): MatchOutcome | undefined {
  if (s.phase !== 'OVER') return undefined;
  if (s.winner !== null) return { type: 'WIN', winnerUserId: s.players[s.winner]!, reason: 'NORMAL' };
  return { type: 'DRAW' };
}

/** New deal; bots, players who left and players on auto-play are arranged straight away. */
function newDeal(state: HazariRoomState, ctx: RoomContext): HazariRoomState {
  const s: HazariRoomState = { ...deal(state, ctx.random), bots: state.bots, deadline: null };
  s.arrangeBy = ctx.now + (s.deal === 1 ? HZ_FIRST_ARRANGE_MS : HZ_ARRANGE_MS);
  s.arranged = [...s.arranged];
  s.upAt = [...s.upAt];
  for (let i = 0; i < 4; i++) {
    if (!autoSeat(s, i)) continue;
    const options = bestArrangements(s.hands[i]!, 3);
    // bots vary a little between the best few; they say Up after a human-like pause
    s.arranged[i] = s.bots?.[i] ? options[Math.floor(ctx.random() * options.length)]! : options[0]!;
    s.upAt[i] = ctx.now + (s.bots?.[i] ? 3_000 + Math.floor(ctx.random() * 5_000) : 1_000);
  }
  return s;
}

function schedule(s: HazariRoomState, now: number, persist: { type: string; payload: unknown }[] = []): ModuleResult<HazariRoomState> {
  let timerAt: number | null = null;
  if (s.phase === 'ARRANGING') timerAt = s.arranged.every(Boolean) ? Math.max(now, ...s.upAt.map((u) => u ?? now)) : s.arrangeBy!;
  else if (s.phase === 'REVEAL') {
    const p = showTurn(s)!;
    const newRound = s.current?.shown === 0 && s.rounds.length > 0 ? HZ_ROUND_PAUSE_MS : 0;
    timerAt = now + newRound + (autoSeat(s, p) ? HZ_BOT_SHOW_MS : HZ_SHOW_MS);
  }
  else if (s.phase === 'DEAL_END') timerAt = now + HZ_DEAL_PAUSE_MS;
  const out = [...persist];
  if (s.phase === 'DEAL_END') {
    const d = s.history[s.history.length - 1]!;
    out.push({ type: 'HAZARI_DEAL', payload: { deal: s.deal, dealer: d.dealer, winners: d.winners, points: d.points } });
  }
  if (s.phase === 'OVER') out.push({ type: 'HAZARI_FINISHED', payload: { scores: s.scores, roundsWon: s.roundsWon } });
  return { state: { ...s, deadline: s.phase === 'ARRANGING' ? (s.arrangeBy ?? null) : s.phase === 'REVEAL' ? timerAt : null }, timerAt, outcome: outcomeOf(s), persist: out };
}

export const hazariModule: GameModule<HazariRoomState> = {
  moduleKey: 'hazari',
  version: '1.0.0',
  minPlayers: 4,
  maxPlayers: 4,
  disconnectPolicy: { reconnectWindowMs: 90_000, onTimeout: 'MODULE' },

  createRoom: (ctx) => {
    const seated = [...ctx.players].sort((a, b) => a.seat - b.seat);
    const bots = seated.map((p) => p.isBot === true);
    return { ...newHazari(seated.map((p) => p.userId)), deadline: null, ...(bots.some(Boolean) ? { bots } : {}) };
  },
  joinRoom: (state) => ({ state }),
  // a random first dealer (the deal then passes to the right each time)
  startMatch: (state, ctx) => schedule(newDeal({ ...state, dealer: Math.floor(ctx.random() * 4) }, ctx), ctx.now),

  handleMessage(state, userId, message, ctx) {
    const player = state.players.indexOf(userId);
    const m = message as { action?: string; groups?: unknown } | null;
    try {
      if (player < 0) throw new Error('You are not at this table');
      if (state.forfeited[player]) throw new Error('You left this game');
      if (m?.action === 'draft') {
        // kept in case your time runs out; nobody else's view changes
        const next = draft(state, player, m.groups) as HazariRoomState;
        return { state: { ...next, timeouts: next.timeouts.map((t, i) => (i === player ? 0 : t)) }, quiet: true };
      }
      if (m?.action === 'show') {
        const next = showNext(state, player) as HazariRoomState;
        next.timeouts = next.timeouts.map((t, i) => (i === player ? 0 : t));
        return schedule(next, ctx.now);
      }
      if (m?.action !== 'up') return { state, send: [{ userId, message: { error: 'Unknown action' } }] };
      const next = up(state, player, m.groups, ctx.now) as HazariRoomState;
      next.timeouts = next.timeouts.map((t, i) => (i === player ? 0 : t));
      return schedule(next, ctx.now);
    } catch (e) {
      return { state, send: [{ userId, message: { error: (e as Error).message } }] };
    }
  },

  handleTimeout(state, ctx) {
    let s: HazariRoomState = { ...state };
    if (s.phase === 'OVER') return { state, timerAt: null };
    if (s.phase === 'DEAL_END') {
      if (s.deal > 0 && isGameOver(s)) return schedule({ ...finish(s), bots: s.bots, deadline: null }, ctx.now);
      return schedule(newDeal(s, ctx), ctx.now);
    }
    if (s.phase === 'REVEAL') {
      // the player's time ran out: their set goes down for them (a missed turn for a person)
      const p = showTurn(s)!;
      const timeouts = s.timeouts.map((t, i) => (i === p && !autoSeat(s, i) ? t + 1 : t));
      return schedule({ ...(showNext({ ...s, timeouts }, p) as HazariRoomState) }, ctx.now);
    }
    // ARRANGING
    if (!s.arranged.every(Boolean)) {
      if (ctx.now < (s.arrangeBy ?? 0)) return schedule(s, ctx.now);
      // time is up: use the player's last draft, otherwise the best arrangement; counts as a missed turn
      s = { ...s, arranged: [...s.arranged], upAt: [...s.upAt], timeouts: [...s.timeouts] };
      for (let i = 0; i < 4; i++) {
        if (s.arranged[i]) continue;
        s.arranged[i] = s.drafts[i] ?? bestArrangements(s.hands[i]!, 1)[0]!;
        s.upAt[i] = ctx.now;
        s.timeouts[i]! += 1;
      }
    } else if (ctx.now < Math.max(...s.upAt.map((u) => u ?? 0))) return schedule(s, ctx.now);
    return schedule(startReveal(s) as HazariRoomState, ctx.now);
  },

  validateResult(state, outcome) {
    const expected = outcomeOf(state);
    if (!expected || expected.type !== outcome.type || (expected.type === 'WIN' && outcome.type === 'WIN' && expected.winnerUserId !== outcome.winnerUserId)) return { valid: false, reason: 'Outcome mismatch' };
    // a match that ended by everyone else leaving has no full deals to check
    if (state.forfeited.filter(Boolean).length < 3) {
      const r = replay(state.history);
      if (!r || r.scores.some((v, i) => v !== state.scores[i]) || r.roundsWon.some((v, i) => v !== state.roundsWon[i])) return { valid: false, reason: 'Replay mismatch' };
    }
    return { valid: true, proof: JSON.stringify({ scores: state.scores, roundsWon: state.roundsWon, deals: state.history.map((d) => ({ dealer: d.dealer, winners: d.winners, points: d.points })) }) };
  },

  handleDisconnect: (state) => ({ state }),
  // coming back takes the seat off auto-play
  handleReconnect(state, userId) {
    const player = state.players.indexOf(userId);
    if (player < 0 || !state.timeouts[player]) return { state };
    return { state: { ...state, timeouts: state.timeouts.map((t, i) => (i === player ? 0 : t)) } };
  },
  handleDraw: (state) => ({ state }),
  handleForfeit(state, userId, ctx) {
    const player = state.players.indexOf(userId);
    let s: HazariRoomState = { ...forfeit(state, player), bots: state.bots, arrangeBy: state.arrangeBy, deadline: state.deadline };
    // a player who leaves while arranging is arranged at once, so the table does not wait
    if (s.phase === 'ARRANGING' && !s.arranged[player]) {
      s = { ...s, arranged: [...s.arranged], upAt: [...s.upAt] };
      s.arranged[player] = s.drafts[player] ?? bestArrangements(s.hands[player]!, 1)[0]!;
      s.upAt[player] = ctx.now;
    }
    return schedule(s, ctx.now, [{ type: 'HAZARI_FORFEIT', payload: { player } }]);
  },

  viewFor(state, userId) {
    const you = state.players.indexOf(userId);
    const mine = you >= 0 ? state.arranged[you] : null;
    return {
      you,
      deal: state.deal,
      maxDeals: HZ_MAX_DEALS,
      target: HZ_TARGET,
      dealer: state.dealer,
      leader: state.leader,
      phase: state.phase,
      /** whose turn it is to put a set down, and the sets already down this round */
      turn: showTurn(state),
      current: state.phase === 'REVEAL' && state.current ? { order: state.current.order, groups: state.current.order.map((p, i) => (i < state.current!.shown ? { player: p, cards: state.rounds.length < 3 ? state.arranged[p]!.triples[state.rounds.length]! : state.arranged[p]!.quad } : null)).filter(Boolean) } : null,
      deadline: state.deadline,
      hand: you >= 0 ? sortHand(state.hands[you]!, HZ_RANKS) : [],
      /** your own locked groups (strongest first, 4-card group last) */
      arranged: mine ? [...mine.triples, mine.quad] : null,
      /** when each player said Up (null = still arranging); bots show up after their pause */
      upAt: state.upAt,
      /** only the rounds already shown */
      rounds: state.rounds,
      dealPoints: state.dealPoints,
      scores: state.scores,
      roundsWon: state.roundsWon,
      history: state.history.map((d) => ({ dealer: d.dealer, winners: d.winners, points: d.points })),
      forfeited: state.forfeited,
      autoPlay: state.timeouts.map((t, i) => !state.bots?.[i] && t >= HZ_MAX_TIMEOUTS),
      winner: state.winner,
      draw: state.draw,
    };
  },
};
