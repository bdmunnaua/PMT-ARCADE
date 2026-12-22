import type { GameModule, MatchOutcome, ModuleResult } from '@arena/shared';
import { baselineY, BASELINE } from './physics';
import { carromBotShot } from './bot';
import { forfeit, newCarrom, passTurn, shoot, type CarromState } from './rules';

export const CARROM_SHOT_MS = 30_000;
export const CARROM_MAX_TIMEOUTS = 3;
/** a 🤖 bot waits this long (after the previous shot has finished rolling) before showing its aim */
export const CARROM_BOT_MS = 1_200;

export interface CarromRoomState extends CarromState {
  deadline: number | null;
  /** seats played by a 🤖 bot (absent in rooms created before bots existed) */
  bots?: boolean[];
  /** the 🤖 bot's chosen shot while it is shown lining up (shot on the next timer) */
  botAim?: { x: number; angle: number; power: number } | null;
}

/** how long the 🤖 bot shows its striker and aim before it shoots */
export const CARROM_BOT_AIM_MS = 1_500;

function outcomeOf(s: CarromState): MatchOutcome | undefined {
  if (s.phase !== 'OVER') return undefined;
  if (s.draw || s.winner === null) return { type: 'DRAW' };
  return { type: 'WIN', winnerUserId: s.players[s.winner]!, reason: 'NORMAL' };
}

function schedule(s: CarromState & { bots?: boolean[] }, now: number, persist: { type: string; payload: unknown }[] = []): ModuleResult<CarromRoomState> {
  // a bot waits for the last shot's animation (≈ frames at 20 fps) before it shoots
  const replay = s.lastShot ? Math.min(6_000, s.lastShot.frames.length * 50) : 0;
  const deadline = s.phase === 'OVER' ? null : now + (s.bots?.[s.turn] ? replay + CARROM_BOT_MS : CARROM_SHOT_MS);
  const out = [...persist];
  if (s.phase === 'OVER') out.push({ type: 'CARROM_FINISHED', payload: { pocketedBy: s.pocketedBy, queen: s.queen, shots: s.shots } });
  return { state: { ...s, botAim: null, deadline }, timerAt: deadline, outcome: outcomeOf(s), persist: out };
}

export const carromModule: GameModule<CarromRoomState> = {
  moduleKey: 'carrom',
  version: '1.0.0',
  minPlayers: 2,
  maxPlayers: 2,
  disconnectPolicy: { reconnectWindowMs: 60_000, onTimeout: 'FORFEIT' },

  createRoom: (ctx) => {
    const seated = [...ctx.players].sort((a, b) => a.seat - b.seat);
    const bots = seated.map((p) => p.isBot === true);
    return { ...newCarrom(seated.map((p) => p.userId)), deadline: null, ...(bots.some(Boolean) ? { bots } : {}) };
  },
  joinRoom: (state) => ({ state }),
  startMatch: (state, ctx) => schedule(state, ctx.now),

  handleMessage(state, userId, message, ctx) {
    const player = state.players.indexOf(userId);
    const m = message as { action?: string; x?: number; angle?: number; power?: number } | null;
    if (m?.action === 'aim') {
      // live striker position for the opponent's screen; never changes the turn, timer or the shot itself
      const x = Number(m.x);
      const angle = Number(m.angle);
      if (state.phase !== 'AIM' || state.turn !== player || !Number.isFinite(x) || !Number.isFinite(angle)) return { state, quiet: true };
      return { state, quiet: true, broadcast: [{ kind: 'aim', player, shots: state.shots, x: Math.min(BASELINE.max, Math.max(BASELINE.min, x)), angle }] };
    }
    if (m?.action !== 'shoot') return { state, send: [{ userId, message: { error: 'Unknown action' } }] };
    try {
      const next = shoot(state, player, Number(m.x), Number(m.angle), Number(m.power));
      next.timeouts[player] = 0;
      const shot = next.lastShot!;
      const persist = shot.pocketed.length || shot.foul ? [{ type: 'SHOT', payload: { player, pocketed: shot.pocketed, foul: shot.foul, returned: shot.returned } }] : [];
      return schedule(next, ctx.now, persist);
    } catch (e) {
      return { state, send: [{ userId, message: { error: (e as Error).message } }] };
    }
  },

  handleTimeout(state, ctx) {
    if (state.phase === 'OVER') return { state, timerAt: null };
    const player = state.turn;
    if (state.bots?.[player]) {
      // first the bot places its striker and aims where the opponent can see it, then it shoots
      if (!state.botAim) {
        const aim = carromBotShot(state, ctx.random);
        const at = ctx.now + CARROM_BOT_AIM_MS;
        return { state: { ...state, botAim: aim, deadline: at }, timerAt: at, broadcast: [{ kind: 'aim', player, shots: state.shots, x: aim.x, angle: aim.angle }] };
      }
      const aim = state.botAim;
      const next = shoot(state, player, aim.x, aim.angle, aim.power);
      const shot = next.lastShot!;
      const persist = shot.pocketed.length || shot.foul ? [{ type: 'SHOT', payload: { player, pocketed: shot.pocketed, foul: shot.foul, returned: shot.returned, bot: true } }] : [];
      return schedule(next, ctx.now, persist);
    }
    const timeouts = state.timeouts.map((t, i) => (i === player ? t + 1 : t));
    const next = timeouts[player]! >= CARROM_MAX_TIMEOUTS ? forfeit({ ...state, timeouts }, player) : passTurn({ ...state, timeouts });
    return schedule(next, ctx.now);
  },

  validateResult(state, outcome) {
    const expected = outcomeOf(state);
    if (!expected || expected.type !== outcome.type) return { valid: false, reason: 'Outcome mismatch' };
    if (expected.type === 'WIN' && outcome.type === 'WIN' && expected.winnerUserId !== outcome.winnerUserId) return { valid: false, reason: 'Winner mismatch' };
    return { valid: true, proof: JSON.stringify({ pocketedBy: state.pocketedBy, queen: state.queen, shots: state.shots }) };
  },

  handleDisconnect: (state) => ({ state }),
  handleReconnect: (state) => ({ state }),
  handleDraw: (state) => ({ state }),
  handleForfeit: (state, userId, ctx) => schedule(forfeit(state, state.players.indexOf(userId)), ctx.now, [{ type: 'CARROM_FORFEIT', payload: { player: state.players.indexOf(userId) } }]),

  viewFor: (state, userId) => ({
    you: state.players.indexOf(userId),
    colors: state.colors,
    coins: state.coins,
    pocketedBy: state.pocketedBy,
    queen: state.queen,
    turn: state.turn,
    phase: state.phase,
    deadline: state.deadline,
    lastShot: state.lastShot,
    shots: state.shots,
    winner: state.winner,
    draw: state.draw,
    baseline: { min: BASELINE.min, max: BASELINE.max, y: [baselineY(0), baselineY(1)] },
  }),
};
