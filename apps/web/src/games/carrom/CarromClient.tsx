import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { BOARD, COIN_R, POCKETS, POCKET_R, STRIKER_R } from '@arena/games/carrom';
import type { CarromView } from '@arena/games/views';
import { Button } from '../../components/ui';
import { GameMessage, seatPlayers, TurnClock } from '../shared/GameUi';
import { playSound } from '../shared/sound';
import type { GameClientProps } from '../types';
import { t } from '../../lib/i18n';

type Frame = [string, number, number][];
const FRAME_MS = 50;
const PULL_FULL = 320; // board units of pull-back for 100% power

/**
 * Aim guide (Carrom Pool style): where the striker first touches a coin, and the direction that
 * coin will travel. Straight-line approximation for display only — the server runs the physics.
 */
function guide(coins: { id: string; x: number; y: number }[], sx: number, sy: number, angle: number) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best: { t: number; coin: { x: number; y: number } } | null = null;
  for (const c of coins) {
    const fx = sx - c.x;
    const fy = sy - c.y;
    const rr = COIN_R + STRIKER_R;
    const b = fx * dx + fy * dy;
    const disc = b * b - (fx * fx + fy * fy - rr * rr);
    if (disc < 0) continue;
    const t = -b - Math.sqrt(disc);
    if (t > 0 && (!best || t < best.t)) best = { t, coin: c };
  }
  if (!best) {
    // to the cushion, and the first bounce off it
    const tx = dx > 0 ? (BOARD - STRIKER_R - sx) / dx : dx < 0 ? (STRIKER_R - sx) / dx : Infinity;
    const ty = dy > 0 ? (BOARD - STRIKER_R - sy) / dy : dy < 0 ? (STRIKER_R - sy) / dy : Infinity;
    const t = Math.min(tx, ty);
    const end = [sx + dx * t, sy + dy * t] as const;
    const [bx, bY] = tx < ty ? [-dx, dy] : [dx, -dy];
    return { hit: null, end, bounce: [end[0] + bx * 220, end[1] + bY * 220] as const };
  }
  const hx = sx + dx * best.t;
  const hy = sy + dy * best.t;
  const nx = best.coin.x - hx;
  const ny = best.coin.y - hy;
  const n = Math.hypot(nx, ny) || 1;
  return { hit: { x: hx, y: hy, coin: best.coin, dir: [nx / n, ny / n] as const }, end: [hx, hy] as const, bounce: null };
}

/** Pull length → colour of the power ring: green (soft) → yellow → red (full). */
const powerColor = (p: number) => `hsl(${Math.round(120 - p * 120)} 90% 55%)`;

/**
 * Striker-position slider (Carrom Pool style): a wooden track with a striker-shaped thumb you drag
 * left and right. Big enough for a thumb; keyboard arrows work too.
 */
function StrikerSlider({ min, max, value, onChange, disabled, invalid }: { min: number; max: number; value: number; onChange: (x: number) => void; disabled?: boolean; invalid?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const set = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    onChange(Math.round(min + f * (max - min)));
  };
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label="Striker position"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'ArrowLeft') onChange(Math.max(min, value - 5));
        if (e.key === 'ArrowRight') onChange(Math.min(max, value + 5));
      }}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!disabled && e.buttons) set(e.clientX);
      }}
      className={`relative mx-4 h-11 touch-none select-none ${disabled ? 'opacity-50' : 'cursor-grab active:cursor-grabbing'}`}
    >
      <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-gradient-to-b from-[#8a5427] to-[#4a2a10] shadow-[inset_0_2px_3px_rgb(0_0_0/0.5)]" />
      <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-amber-300/40" style={{ left: 0, width: `${pct}%` }} />
      <div
        className={`absolute top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_3px_6px_rgb(0_0_0/0.5)] ring-4 ${invalid ? 'ring-rose-500' : 'ring-violet-600'}`}
        style={{ left: `${pct}%`, background: 'radial-gradient(circle at 35% 30%, #fffbea, #fde68a 55%, #b7791f)' }}
      >
        <span className="absolute inset-[22%] rounded-full border-2 border-amber-700/50" />
      </div>
    </div>
  );
}
const fill = (id: string) => (id === 'S' ? 'url(#cr-striker)' : id === 'Q' ? 'url(#cr-queen)' : id[0] === 'W' ? 'url(#cr-white)' : 'url(#cr-black)');
/** coin edge colour, drawn just below each disc so coins have visible thickness */
const rim = (id: string) => (id === 'S' ? '#92400e' : id === 'Q' ? '#7f1d1d' : id[0] === 'W' ? '#a89d80' : '#000');
const ring = (id: string) => (id === 'S' ? '#b45309' : id === 'Q' ? '#fecaca' : id[0] === 'W' ? '#c9bc9c' : '#4b5563');

export function CarromClient({ match, room }: GameClientProps) {
  const v = room.view as CarromView | null;
  const players = seatPlayers(match);
  const [x, setX] = useState(500);
  const [angle, setAngle] = useState(-Math.PI / 2);
  const [power, setPower] = useState(0.6);
  const [frame, setFrame] = useState<Frame | null>(null);
  /** what the current press does: 'pull' back from the striker to shoot, 'move' it along your line, or 'aim' at a point */
  const mode = useRef<'move' | 'pull' | 'aim' | null>(null);
  /** where the finger is while pulling back (board units), for the elastic line */
  const [pullAt, setPullAt] = useState<readonly [number, number] | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  // replay the server's keyframes for each new shot. Keyed on the shot counter only: other state
  // messages (timers, presence) arrive mid-replay and must not cancel it.
  // default aim: straight toward the opponent's side (board "up" for player 1, "down" for player 2)
  useEffect(() => {
    if (v) setAngle(v.you === 1 ? Math.PI / 2 : -Math.PI / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v?.you]);

  const lastShot = useRef(v?.lastShot ?? null);
  lastShot.current = v?.lastShot ?? null;
  useEffect(() => {
    const shot = lastShot.current;
    if (!shot) return;
    const frames = shot.frames;
    let i = 0;
    setFrame(frames[0] ?? null);
    playSound('clack');
    const t = setInterval(() => {
      i += 1;
      if (i >= frames.length) {
        clearInterval(t);
        setFrame(null);
        if (shot.pocketed.some((id) => id !== 'S')) playSound('pocket');
      } else setFrame(frames[i]!);
    }, FRAME_MS);
    return () => {
      clearInterval(t);
      setFrame(null);
    };
  }, [v?.shots]);

  // let the opponent watch where you place and aim the striker (a few updates a second, display only)
  const myAim = !!v && v.turn === v.you && v.phase === 'AIM';
  const sent = useRef(0);
  useEffect(() => {
    if (!myAim) return;
    const wait = Math.max(0, 250 - (Date.now() - sent.current));
    const t = setTimeout(() => {
      sent.current = Date.now();
      room.send({ t: 'move', data: { action: 'aim', x, angle } });
    }, wait);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myAim, x, angle]);

  if (!v) return <GameMessage>Waiting for both players…</GameMessage>;
  const flip = v.you === 1; // you always shoot from the bottom of your screen
  const down = flip ? -1 : 1; // screen-down in board coordinates, for coin edges and shadows
  const myTurn = v.turn === v.you && v.phase === 'AIM';
  const by = v.baseline.y[Math.max(v.you, 0)]!;
  // offsetX/Y are in the board's own (untransformed) pixels, so aiming stays exact on the tilted 3D board
  const toBoard = (e: PointerEvent<SVGSVGElement>) => {
    const el = svg.current!;
    let px = (e.nativeEvent.offsetX / el.clientWidth) * BOARD;
    let py = (e.nativeEvent.offsetY / el.clientHeight) * BOARD;
    if (flip) [px, py] = [BOARD - px, BOARD - py];
    return [px, py] as const;
  };
  // the striker may not sit on a coin (same check as the server)
  const free = (sx: number) => v.coins.every((c) => c.id === 'S' || Math.hypot(c.x - sx, c.y - by) >= COIN_R + STRIKER_R);
  const valid = free(x);
  const clampX = (px: number) => Math.round(Math.min(v.baseline.max, Math.max(v.baseline.min, px)));
  const shoot = () => {
    if (!valid) return;
    navigator.vibrate?.(15);
    room.send({ t: 'move', data: { action: 'shoot', x, angle, power } });
  };
  // Carrom Pool controls: touch the striker and pull back (slingshot) — the direction and length set
  // aim and power, letting go shoots, letting go back on the striker cancels. Touch anywhere else on
  // your baseline to slide the striker there. Touching the board elsewhere aims at that point.
  const aim = (e: PointerEvent<SVGSVGElement>) => {
    if (!myTurn || frame) return;
    const [px, py] = toBoard(e);
    if (e.type === 'pointerdown') {
      if (Math.hypot(px - x, py - by) <= STRIKER_R * 2.4) mode.current = 'pull';
      else if (Math.abs(py - by) <= 70) mode.current = 'move';
      else mode.current = 'aim';
      try {
        e.currentTarget.setPointerCapture(e.pointerId); // keep receiving moves outside the board
      } catch {
        /* pointer already released — aiming still works without capture */
      }
    } else if (e.buttons === 0 || !mode.current) return;
    if (mode.current === 'move') setX(clampX(px));
    else if (mode.current === 'pull') {
      const d = Math.hypot(px - x, py - by);
      setPullAt([px, py]);
      if (d < 12) return;
      setAngle(Math.atan2(by - py, x - px));
      setPower(Math.max(0.05, Math.min(1, d / PULL_FULL)));
    } else setAngle(Math.atan2(py - by, px - x));
  };
  const release = (e: PointerEvent<SVGSVGElement>) => {
    const was = mode.current;
    mode.current = null;
    setPullAt(null);
    if (was !== 'pull' || !myTurn || frame) return;
    const [px, py] = toBoard(e);
    if (Math.hypot(px - x, py - by) >= 30) shoot();
  };
  const pieces: Frame = frame ?? v.coins.map((c) => [c.id, c.x, c.y]);
  const showStriker = !frame && myTurn;
  // the opponent's striker on their line, where they are placing it right now (centre until they move it)
  const theirAim = [...room.events].reverse().find((ev): ev is { kind: 'aim'; player: number; shots: number; x: number; angle: number } => (ev as { kind?: string } | null)?.kind === 'aim' && (ev as { player: number }).player === v.turn && (ev as { shots: number }).shots === v.shots);
  const showTheirs = !frame && !myTurn && v.phase === 'AIM';
  const theirX = theirAim?.x ?? (v.baseline.min + v.baseline.max) / 2;
  const theirY = v.baseline.y[v.turn]!;
  const g = showStriker ? guide(pieces.filter((c) => c[0] !== 'S').map(([id, cx, cy]) => ({ id, x: cx, y: cy })), x, by, angle) : null;
  const color = v.colors[Math.max(v.you, 0)]!;
  const mine = (c: 'W' | 'B') => t(c === 'W' ? 'White' : 'Black');

  let status = myTurn ? t('Your shot — you play {color}', { color: mine(color) }) : t('{name} is aiming…', { name: players[v.turn]?.username ?? t('Opponent') });
  if (v.phase === 'OVER') status = v.draw ? t('Draw — stakes refunded') : v.winner === v.you ? t('You won the board! 🎉') : t('You lost this board');
  else if (v.lastShot?.foul && !frame) status = `${t('Foul by {name} — striker pocketed.', { name: v.lastShot.player === v.you ? t('you') : (players[v.lastShot.player]?.username ?? '') })} ${status}`;
  const queenText = v.queen.status === 'COVERED' ? t(v.queen.by === v.you ? 'covered by you' : 'covered by opponent') : v.queen.status === 'PENDING' ? t('pocketed — cover it!') : t('on the board');

  return (
    <div className="grid gap-3 sm:gap-5 lg:grid-cols-[minmax(0,560px)_1fr]">
      {/* phones: score and status above the board so everything fits on one screen */}
      <div className="space-y-1.5 lg:hidden">
        <div className="grid grid-cols-2 gap-2 text-center text-xs">
          {players.map((p, i) => (
            <div key={p.playerNumber} className={`rounded-lg border px-2 py-1 ${v.turn === i && v.phase !== 'OVER' ? 'border-brand-500 ring-2 ring-brand-500/30' : 'border-ink-200 dark:border-ink-700'}`}>
              <span className="font-semibold">
                {i === v.you ? t('You') : p.username}
              </span>{' '}
              · {mine(v.colors[i]!)} · <span className="font-black">{v.pocketedBy[v.colors[i]!].length}/9</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="min-w-0 flex-1 truncate font-semibold">{status}</span>
          <TurnClock deadline={v.deadline} serverOffset={room.serverOffset} />
        </div>
      </div>
      <div className="stage-3d mx-auto w-full max-w-[560px] px-1 pb-2 sm:pb-6">
        <div className="slab carrom-tilt wood-frame rounded-[26px] p-[4.5%]" style={{ '--edge-top': '#6b3a14', '--edge-bottom': '#2a1405' } as CSSProperties}>
          <svg
            ref={svg}
            viewBox={`0 0 ${BOARD} ${BOARD}`}
            className="block aspect-square w-full touch-none rounded-md shadow-[0_0_0_3px_#3b1d08]"
            onPointerDown={aim}
            onPointerMove={aim}
            onPointerUp={release}
            role="img"
            aria-label="Carrom board"
          >
            <defs>
              <radialGradient id="cr-surface" cx="0.42" cy="0.38" r="0.8">
                <stop offset="0" stopColor="#fbe7bd" />
                <stop offset="0.65" stopColor="#efd19a" />
                <stop offset="1" stopColor="#d9b06f" />
              </radialGradient>
              <radialGradient id="cr-pocket" cx="0.5" cy="0.45" r="0.55">
                <stop offset="0" stopColor="#000" />
                <stop offset="0.75" stopColor="#111" />
                <stop offset="1" stopColor="#3a2410" />
              </radialGradient>
              <radialGradient id="cr-white" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.6" stopColor="#f1ead9" />
                <stop offset="1" stopColor="#c9bc9c" />
              </radialGradient>
              <radialGradient id="cr-black" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#6b6b6b" />
                <stop offset="0.5" stopColor="#262626" />
                <stop offset="1" stopColor="#050505" />
              </radialGradient>
              <radialGradient id="cr-queen" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#ff8a8a" />
                <stop offset="0.5" stopColor="#dc2626" />
                <stop offset="1" stopColor="#7f1d1d" />
              </radialGradient>
              <radialGradient id="cr-striker" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#fffbea" />
                <stop offset="0.55" stopColor="#fde68a" />
                <stop offset="1" stopColor="#b7791f" />
              </radialGradient>
            </defs>
            <g transform={flip ? `rotate(180 ${BOARD / 2} ${BOARD / 2})` : undefined} style={{ pointerEvents: 'none' }}>
              <rect width={BOARD} height={BOARD} fill="url(#cr-surface)" />
              <rect x={60} y={60} width={BOARD - 120} height={BOARD - 120} fill="none" stroke="#7c2d12" strokeOpacity={0.35} strokeWidth={2} />
              <circle cx={500} cy={500} r={95} fill="none" stroke="#7c2d12" strokeWidth={3} />
              <circle cx={500} cy={500} r={COIN_R + 4} fill="#b91c1c" fillOpacity={0.18} stroke="#7c2d12" strokeWidth={2} />
              {[0, 1].map((s) => (
                <g key={s}>
                  <line x1={v.baseline.min} x2={v.baseline.max} y1={v.baseline.y[s]! - 18} y2={v.baseline.y[s]! - 18} stroke="#7c2d12" strokeWidth={2} />
                  <line x1={v.baseline.min} x2={v.baseline.max} y1={v.baseline.y[s]! + 18} y2={v.baseline.y[s]! + 18} stroke="#7c2d12" strokeWidth={2} />
                  {[v.baseline.min, v.baseline.max].map((cx) => (
                    <circle key={cx} cx={cx} cy={v.baseline.y[s]} r={18} fill="#b91c1c" fillOpacity={0.55} stroke="#7c2d12" strokeWidth={2} />
                  ))}
                </g>
              ))}
              {POCKETS.map(([px, py], i) => (
                <g key={i}>
                  <circle cx={px} cy={py} r={POCKET_R + 6} fill="#7c4a1e" fillOpacity={0.35} />
                  <circle cx={px} cy={py} r={POCKET_R} fill="url(#cr-pocket)" />
                </g>
              ))}
              {pieces.map(([id, px, py]) => {
                const r = id === 'S' ? STRIKER_R : COIN_R;
                return (
                  <g key={id}>
                    <ellipse cx={px + 3 * down} cy={py + 7 * down} rx={r} ry={r * 0.92} fill="#000" fillOpacity={0.35} />
                    <circle cx={px} cy={py + 4 * down} r={r} fill={rim(id)} />
                    <circle cx={px} cy={py} r={r} fill={fill(id)} />
                    <circle cx={px} cy={py} r={r * 0.62} fill="none" stroke={ring(id)} strokeWidth={2.5} />
                  </g>
                );
              })}
              {v.phase === 'AIM' && !frame && <rect x={v.baseline.min - 30} y={v.baseline.y[v.turn]! - 30} width={v.baseline.max - v.baseline.min + 60} height={60} rx={30} fill={v.turn === v.you ? '#a78bfa' : '#94a3b8'} fillOpacity={0.18} />}
              {showTheirs && (
                // slides smoothly to where the opponent places it
                <g opacity={0.95} style={{ transform: `translate(${theirX}px, ${theirY}px)`, transition: 'transform 450ms ease-out' }}>
                  {theirAim && <line x1={0} y1={0} x2={Math.cos(theirAim.angle) * 260} y2={Math.sin(theirAim.angle) * 260} stroke="#fff" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" strokeDasharray="10 10" />}
                  <ellipse cx={3 * down} cy={8 * down} rx={STRIKER_R} ry={STRIKER_R * 0.92} fill="#000" fillOpacity={0.35} />
                  <circle cx={0} cy={5 * down} r={STRIKER_R} fill="#92400e" />
                  <circle cx={0} cy={0} r={STRIKER_R} fill="url(#cr-striker)" stroke="#64748b" strokeWidth={4} />
                </g>
              )}
              {showStriker && (
                <g>
                  {g && (
                    <>
                      <line x1={x} y1={by} x2={g.end[0]} y2={g.end[1]} stroke="#fff" strokeOpacity={0.85} strokeWidth={4} strokeLinecap="round" strokeDasharray="10 10" />
                      {g.bounce && <line x1={g.end[0]} y1={g.end[1]} x2={g.bounce[0]} y2={g.bounce[1]} stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" strokeDasharray="6 10" />}
                      {g.hit && (
                        <>
                          <circle cx={g.hit.x} cy={g.hit.y} r={STRIKER_R} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={3} />
                          <line x1={g.hit.coin.x} y1={g.hit.coin.y} x2={g.hit.coin.x + g.hit.dir[0] * 160} y2={g.hit.coin.y + g.hit.dir[1] * 160} stroke="#fde047" strokeWidth={4} strokeLinecap="round" />
                        </>
                      )}
                    </>
                  )}
                  {/* while pulling: an elastic band back to your finger, and a power ring that fills and turns red */}
                  {pullAt && <line x1={x} y1={by} x2={pullAt[0]} y2={pullAt[1]} stroke={powerColor(power)} strokeOpacity={0.9} strokeWidth={6} strokeLinecap="round" />}
                  <circle cx={x} cy={by} r={STRIKER_R + 14} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={7} />
                  <circle
                    cx={x}
                    cy={by}
                    r={STRIKER_R + 14}
                    fill="none"
                    stroke={powerColor(power)}
                    strokeWidth={7}
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * (STRIKER_R + 14) * power} ${2 * Math.PI * (STRIKER_R + 14)}`}
                    transform={`rotate(-90 ${x} ${by})`}
                  />
                  <ellipse cx={x + 3 * down} cy={by + 8 * down} rx={STRIKER_R} ry={STRIKER_R * 0.92} fill="#000" fillOpacity={0.35} />
                  <circle cx={x} cy={by + 5 * down} r={STRIKER_R} fill="#92400e" />
                  <circle cx={x} cy={by} r={STRIKER_R} fill="url(#cr-striker)" stroke={valid ? '#7c3aed' : '#e11d48'} strokeWidth={valid ? 4 : 7} />
                  {pullAt && (
                    <text x={x} y={by - (STRIKER_R + 30) * down} textAnchor="middle" fontSize={34} fontWeight={900} fill={powerColor(power)} stroke="#000" strokeWidth={1.5} transform={flip ? `rotate(180 ${x} ${by - (STRIKER_R + 30) * down})` : undefined}>
                      {Math.round(power * 100)}%
                    </text>
                  )}
                </g>
              )}
            </g>
          </svg>
          <div className="sheen pointer-events-none rounded-[26px]" />
        </div>
        {myTurn && (
          <div className="mt-3 space-y-1">
            <StrikerSlider min={v.baseline.min} max={v.baseline.max} value={x} onChange={setX} disabled={!!frame} invalid={!valid} />
            <p className={`text-center text-xs font-semibold ${valid ? 'text-ink-500' : 'text-rose-600'}`}>
              {valid ? t('Slide to place the striker · pull back from it and let go to shoot') : t('The striker is on a coin — slide it to a free spot')}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="hidden lg:block">
          <GameMessage tone={v.phase === 'OVER' ? (v.winner === v.you ? 'success' : v.draw ? 'info' : 'danger') : 'info'}>{status}</GameMessage>
        </div>
        {v.phase === 'OVER' && (
          <div className="lg:hidden">
            <GameMessage tone={v.draw ? 'info' : v.winner === v.you ? 'success' : 'danger'}>{status}</GameMessage>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-sm">
            {t('Queen')}: {queenText}
          </span>
          <span className="hidden lg:inline">
            <TurnClock deadline={v.deadline} serverOffset={room.serverOffset} />
          </span>
        </div>
        {myTurn && (
          <div className="hidden space-y-3 rounded-xl border border-ink-200 p-4 lg:block dark:border-ink-700">
            <label className="block text-sm font-medium">
              {t('Power')} {Math.round(power * 100)}%
              <input type="range" min={5} max={100} value={Math.round(power * 100)} onChange={(e) => setPower(Number(e.target.value) / 100)} className="w-full accent-brand-600" />
            </label>
            <Button className="w-full" size="lg" disabled={!!frame || !valid} onClick={shoot}>
              {t('Shoot')}
            </Button>
          </div>
        )}
        {room.lastError && <p className="text-sm text-rose-600">{room.lastError}</p>}
        <div className="hidden grid-cols-2 gap-2 text-center text-sm lg:grid">
          {players.map((p, i) => (
            <div key={p.playerNumber} className="rounded-xl border border-ink-200 p-3 dark:border-ink-700">
              <p className="font-semibold">
                {p.username}
                {i === v.you ? ` (${t('you')})` : ''}
              </p>
              <p className="text-ink-500">{mine(v.colors[i]!)}</p>
              <p className="text-lg font-bold">{v.pocketedBy[v.colors[i]!].length}/9</p>
            </div>
          ))}
        </div>
        <details className="text-xs text-ink-500">
          <summary className="cursor-pointer font-semibold">{t('How to play')}</summary>
          <p className="mt-1">{t('Place the striker with the slider under the board, or touch your baseline to move it there. Touch the striker and pull back like a slingshot: the farther you pull, the harder the shot (the ring fills from green to red); let go to shoot, or let go on the striker to cancel. The white line shows the first coin you will hit and the yellow line where it goes.')}</p>
          <p className="mt-1">{t('Pocket all 9 of your coins. Pocketing your own coin gives another shot. The red Queen must be covered by pocketing one of your coins right after. Pocketing the striker is a foul. Pocketing your last coin before the Queen is covered is a foul (it comes back with a penalty coin). Pocketing your opponent’s last coin gives them the board.')}</p>
        </details>
      </div>
    </div>
  );
}
