/** Four-seat 3D card table used by Call Bridge and Twenty-Nine. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import clsx from 'clsx';
import type { Card } from '@arena/games/cards';
import type { MatchDto } from '@arena/shared';
import { CardBack, PlayingCard, relativeSeat, SeatTag, seatPlayers, type SeatStatus } from './GameUi';
import { t } from '../../lib/i18n';
import { useSoundOnChange } from './sound';

export interface TablePlay {
  player: number;
  card: Card;
}

// by screen slot: 0 bottom, 1 left, 2 top, 3 right
// on phones the side seats sit high on the felt so they never cover the cards played in the middle
export const SEAT_POS = [
  'bottom-[2%] left-1/2 -translate-x-1/2',
  'left-[2%] top-[17%] sm:top-1/2 sm:-translate-y-1/2',
  'top-[2%] left-1/2 -translate-x-1/2',
  'right-[2%] top-[17%] sm:top-1/2 sm:-translate-y-1/2',
];
// offsets in card sizes (translate % is relative to the card itself)
const TRICK_AT: [string, string][] = [
  ['0%', '62%'],
  ['-118%', '0%'],
  ['0%', '-62%'],
  ['118%', '0%'],
];
const FLY_FROM: [string, string][] = [
  ['0px', '160px'],
  ['-170px', '0px'],
  ['0px', '-150px'],
  ['170px', '0px'],
];

/**
 * Screen slot of a seat. Bangladeshi card games pass the turn to the right (anticlockwise), so the
 * next seat (seat+1) is drawn on your right, the one after it opposite you.
 */
export const slotOf = (seat: number, you: number) => (4 - relativeSeat(seat, you)) % 4;

const HOLD_MS = 1300;
const SWEEP_MS = 450;

/**
 * After the 4th card the server already starts the next trick, so the client keeps the finished
 * trick on the felt for a moment (winner highlighted) and then sweeps it to the winner — as card
 * apps do. Nothing here affects the game: it is display only.
 */
function useFinishedTrick(lastTrick: { plays: TablePlay[]; winner: number } | null | undefined) {
  const key = lastTrick ? lastTrick.plays.map((p) => p.card).join() : '';
  const [initialKey] = useState(key); // never replay a trick that was already over when the page opened
  const [phase, setPhase] = useState<'hold' | 'sweep' | null>(null);
  useEffect(() => {
    if (!key || key === initialKey) return;
    setPhase('hold');
    const a = setTimeout(() => setPhase('sweep'), HOLD_MS);
    const b = setTimeout(() => setPhase(null), HOLD_MS + SWEEP_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [key, initialKey]);
  return phase;
}

/**
 * Spacing for the fanned hand: as wide as the space allows, so each card in a 13-card hand still
 * shows a thumb-sized strip on a phone.
 */
function useHandSpacing(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const cardW = width >= 1000 ? 64 : 56;
  const step = count > 1 && width ? Math.max(14, Math.min(cardW * 0.8, (Math.min(width, 640) - cardW - 30) / (count - 1))) : cardW;
  return { ref, gap: step - cardW };
}

/** small fixed tilt per card so a trick looks tossed onto the felt, not laid on a grid */
const toss = (card: string) => ([...card].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 17) - 8;

export function CardTable({
  match,
  you,
  turn,
  handCounts,
  trick,
  seatExtra,
  centre,
  hand,
  legal,
  onPlay,
  teamTone,
  lastTrick,
  overlay,
  handActions,
  seatStatus,
  corner,
}: {
  match: MatchDto;
  you: number;
  turn: number | null;
  handCounts: number[];
  trick: TablePlay[];
  seatExtra: (seat: number) => ReactNode;
  centre?: ReactNode;
  hand: Card[];
  legal: Card[];
  onPlay?: (card: Card) => void;
  teamTone?: (seat: number) => string | undefined;
  lastTrick?: { plays: TablePlay[]; winner: number } | null;
  /** a panel shown flat over the middle of the table (bidding, choosing trump) — always in view */
  overlay?: ReactNode;
  /** buttons right above your hand (call trump, show pair) */
  handActions?: ReactNode;
  /** offline / on auto-play / left, shown on the seat badge */
  seatStatus?: (seat: number) => SeatStatus;
  /** something small kept in the table's top-left corner (29: the trump card) */
  corner?: ReactNode;
}) {
  const [showLast, setShowLast] = useState(false);
  const spacing = useHandSpacing(hand.length);
  const players = seatPlayers(match);
  const finished = useFinishedTrick(lastTrick);
  const showFinished = trick.length === 0 && finished !== null && !!lastTrick;
  const shownPlays = showFinished ? lastTrick.plays : trick;
  const sweepTo = showFinished && finished === 'sweep' ? FLY_FROM[slotOf(lastTrick.winner, you)]! : null;
  const canPlay = onPlay && !showFinished ? onPlay : undefined;
  useSoundOnChange(trick.map((t) => t.card).join() + '|' + (lastTrick?.plays.map((p) => p.card).join() ?? ''), () => 'card');
  const mid = (hand.length - 1) / 2;
  // a gentler fan for big hands, so the end cards stay on a phone screen
  const fan = hand.length > 10 ? 1.1 : 2.2;
  return (
    <div className="space-y-2">
      <div className="stage-3d relative mx-auto w-full max-w-2xl px-1 pb-4 sm:-mt-6 sm:pb-6">
        <div className="slab wood-frame rounded-[2rem] p-[2.4%] card-table-tilt sm:rounded-[2.4rem]" style={{ '--edge-top': '#5b3310', '--edge-bottom': '#200f04' } as CSSProperties}>
          <div className="felt preserve-3d relative aspect-[5/6] rounded-[1.6rem] sm:aspect-[4/3] sm:rounded-[2rem]">
            <div className="pointer-events-none absolute inset-[18%] rounded-[50%] border-2 border-white/10" />
            {/* lies on the felt in the top-left corner, clear of the seats */}
            {corner && <div className="absolute top-[3%] left-[3%] z-30">{corner}</div>}
            {[0, 1, 2, 3].map((seat) => {
              const pos = slotOf(seat, you);
              const p = players[seat];
              const backs = Math.min(handCounts[seat] ?? 0, 8);
              return (
                <div key={seat} className={clsx('preserve-3d absolute z-10', SEAT_POS[pos])}>
                  <div className="upright flex flex-col items-center gap-1">
                    {pos !== 0 && backs > 0 && (
                      <div className="hidden h-11 items-end sm:flex">
                        {Array.from({ length: backs }, (_, i) => (
                          <CardBack key={i} style={{ marginLeft: i ? -18 : 0, rotate: `${(i - (backs - 1) / 2) * 7}deg`, transformOrigin: '50% 120%' }} />
                        ))}
                      </div>
                    )}
                    {p && <SeatTag name={p.username} number={p.playerNumber} active={turn === seat} you={seat === you} extra={seatExtra(seat)} tone={teamTone?.(seat)} cards={pos !== 0 ? (handCounts[seat] ?? 0) : undefined} status={seatStatus?.(seat)} />}
                  </div>
                </div>
              );
            })}
            <div className="preserve-3d pointer-events-none absolute inset-0 z-20">
              {shownPlays.map((t, i) => {
                const rel = slotOf(t.player, you);
                const [x, y] = TRICK_AT[rel]!;
                const [fx, fy] = FLY_FROM[rel]!;
                const won = showFinished && t.player === lastTrick.winner;
                // a finished trick: only its last card still needs to fly in
                const animateIn = !showFinished || i === shownPlays.length - 1;
                return (
                  <div
                    key={`${t.player}-${t.card}`}
                    className="absolute top-1/2 left-1/2 transition-[translate,opacity] duration-[450ms] ease-in"
                    style={{ translate: sweepTo ? `calc(-50% + ${sweepTo[0]}) calc(-50% + ${sweepTo[1]})` : `calc(-50% + ${x}) calc(-50% + ${y})`, opacity: sweepTo ? 0 : 1 }}
                  >
                    <div className={clsx(animateIn && 'card-in', won && 'rounded-[10px] shadow-[0_0_0_3px_#fcd34d,0_0_22px_6px_rgb(252_211_77/0.7)]')} style={{ '--from-x': fx, '--from-y': fy, rotate: `${toss(t.card)}deg` } as CSSProperties}>
                      <PlayingCard card={t.card} size="md" />
                    </div>
                  </div>
                );
              })}
              {showFinished && finished === 'hold' && (
                <div className="absolute bottom-[8%] left-1/2 -translate-x-1/2 rounded-full bg-black/45 px-3 py-1 text-xs font-bold whitespace-nowrap text-amber-200">
                  {players[lastTrick.winner]?.username ?? 'Player'} wins the trick
                </div>
              )}
              {shownPlays.length === 0 && centre && <div className="absolute top-1/2 left-1/2 -translate-1/2 whitespace-nowrap">{centre}</div>}
            </div>
          </div>
        </div>
        {lastTrick && !overlay && (
          <button
            type="button"
            onClick={() => setShowLast((v) => !v)}
            className="absolute top-2 right-3 z-30 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold text-white ring-1 ring-white/20 hover:bg-black/60"
            aria-expanded={showLast}
          >
            {showLast ? t('Close') : t('Last trick')}
          </button>
        )}
        {overlay ? (
          <div className="absolute inset-x-3 top-1/2 z-30 mx-auto max-w-sm -translate-y-1/2 rounded-2xl bg-ink-950/85 p-3 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-sm">{overlay}</div>
        ) : (
          showLast &&
          lastTrick && (
            <button
              type="button"
              onClick={() => setShowLast(false)}
              className="absolute inset-x-3 top-1/2 z-30 mx-auto block max-w-sm -translate-y-1/2 rounded-2xl bg-ink-950/90 p-3 text-white shadow-2xl ring-1 ring-white/15"
            >
              <p className="mb-2 text-center text-sm font-bold">{t('Last trick → {name}', { name: lastTrick.winner === you ? t('You') : (players[lastTrick.winner]?.username ?? '') })}</p>
              <div className="flex justify-center gap-2">
                {lastTrick.plays.map((p) => (
                  <div key={p.card} className="flex flex-col items-center gap-1">
                    <PlayingCard card={p.card} size="sm" className={p.player === lastTrick.winner ? 'shadow-[0_0_0_3px_#fcd34d]' : undefined} />
                    <span className="max-w-14 truncate text-[10px]">{p.player === you ? t('You') : players[p.player]?.username}</span>
                  </div>
                ))}
              </div>
            </button>
          )
        )}
      </div>
      {/* a fixed place for these buttons, so your hand never jumps under your thumb */}
      <div className="flex min-h-9 flex-wrap items-center justify-center gap-2">{handActions}</div>
      {/* your hand, fanned like cards held in the hand */}
      <div ref={spacing.ref} className="flex justify-center px-1 pt-3 pb-1">
        <div className="flex items-start">
          {hand.map((c, i) => {
            const off = i - mid;
            return (
              <div key={c} style={{ marginLeft: i > 0 ? spacing.gap : 0, rotate: `${off * fan}deg`, marginTop: `${Math.round(off * off * fan * 0.27)}px`, transformOrigin: '50% 160%' }}>
                <PlayingCard card={c} size="md" className="lg:h-24 lg:w-16" playable={legal.includes(c)} dim={legal.length > 0 && !legal.includes(c)} onClick={canPlay ? () => canPlay(c) : undefined} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
