import { useEffect, useRef, useState, type CSSProperties } from 'react';
import clsx from 'clsx';
import type { Card } from '@arena/games/cards';
import { bestArrangements, cardPoints, groupKey, keyType, quadKey, type GroupType } from '@arena/games/hazari';
import type { HazariView } from '@arena/games/views';
import { Button, Modal } from '../../components/ui';
import { t } from '../../lib/i18n';
import { SEAT_POS, slotOf } from '../shared/CardTable';
import { CardBack, GameMessage, PlayingCard, SeatTag, seatPlayers, seatStatuses, TurnClock } from '../shared/GameUi';
import type { GameClientProps } from '../types';

const TYPE_NAME: Record<GroupType, string> = { TROY: 'Trio', COLOUR_RUN: 'Colour run', RUN: 'Run', COLOUR: 'Colour', PAIR: 'Pair', INDI: 'Indi' };
const ORDINAL = ['1st', '2nd', '3rd', '4th'];
/** the hand name of a group (a 4-card group counts as its best 3 cards) */
const handName = (cards: Card[]) => t(TYPE_NAME[keyType(cards.length === 4 ? quadKey(cards) : groupKey(cards))]);
const points = (cards: Card[]) => cards.reduce((n, c) => n + cardPoints(c), 0);

/** server time, ticking, for the "Up" badges of bots (they say Up after a pause) */
function useServerNow(offset: number, active: boolean) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now() + offset), 500);
    return () => clearInterval(id);
  }, [offset, active]);
  return now;
}

/** sizes of the four places: three groups of 3, then the 4-card group */
const SLOT_SIZE = [3, 3, 3, 4];

/** where a player's set lies on the felt, by screen slot (0 you, 1 left, 2 top, 3 right), in % */
const SET_AT = [
  { x: 50, y: 72 },
  { x: 23, y: 52 },
  { x: 50, y: 34 },
  { x: 77, y: 52 },
];
/** where the cards slide to when that player wins the round: their seat */
const PILE_AT = [
  { x: 50, y: 96 },
  { x: 8, y: 22 },
  { x: 50, y: 4 },
  { x: 92, y: 22 },
];
const HOLD_MS = 1_400;
const SWEEP_MS = 550;

/** After a round is decided: the sets stay a moment with the winner glowing, then slide to the winner. */
function useDecidedRound(rounds: number) {
  const [initial] = useState(rounds); // never replay a round that was already over when the page opened
  const [phase, setPhase] = useState<'hold' | 'sweep' | null>(null);
  useEffect(() => {
    if (rounds === 0 || rounds === initial) return;
    setPhase('hold');
    const a = setTimeout(() => setPhase('sweep'), HOLD_MS);
    const b = setTimeout(() => setPhase(null), HOLD_MS + SWEEP_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [rounds, initial]);
  return phase;
}

export function HazariClient({ match, room }: GameClientProps) {
  const v = room.view as HazariView | null;
  const players = seatPlayers(match);
  const [sheet, setSheet] = useState(false);
  const [rules, setRules] = useState(false);
  const now = useServerNow(room.serverOffset, v?.phase === 'ARRANGING');
  if (!v) return <GameMessage>{t('Waiting for all four players to sit down…')}</GameMessage>;
  const name = (i: number) => (i === v.you ? t('You') : (players[i]?.username ?? `Seat ${i + 1}`));
  const statuses = seatStatuses(match, room.presence, { autoPlay: v.autoPlay, left: v.forfeited });
  const isUp = (i: number) => v.upAt[i] !== null && v.upAt[i]! <= now;
  const waiting = [0, 1, 2, 3].filter((i) => !isUp(i)).length;
  const meUp = v.arranged !== null;

  let message: string;
  if (v.phase === 'OVER') message = v.draw ? t('Game over — draw, stakes refunded') : v.winner === v.you ? t('You won the game! 🎉') : t('{name} won the game', { name: name(v.winner!) });
  else if (v.phase === 'ARRANGING') message = meUp ? (waiting ? t('Up ✓ — waiting for {n} players', { n: waiting }) : t('Everyone is Up — showing the cards')) : t('Tap your cards to set them into the 4 groups, then say Up');
  else if (v.phase === 'DEAL_END') message = t('Deal {n} finished — next deal coming', { n: v.deal });
  else {
    // the round just decided (until the next set goes down), then whose turn it is
    const r = v.rounds[v.rounds.length - 1];
    const justWon = r && (v.current?.groups.length ?? 0) === 0;
    const round = v.rounds.length + 1;
    const turnText = v.turn === v.you ? t('Your turn — put your set on the table ({r}/4)', { r: round }) : t('{name} is putting a set down… ({r}/4)', { name: name(v.turn ?? 0), r: round });
    if (justWon) {
      const hand = handName(r.groups[r.winner]!);
      message = `${r.winner === v.you ? t('You win with {hand} · +{p}', { hand, p: r.points }) : t('{name} wins with {hand} · +{p}', { name: name(r.winner), hand, p: r.points })} — ${turnText}`;
    } else message = turnText;
  }
  if (v.autoPlay?.[v.you] && v.phase !== 'OVER') message = t('You are on auto-play — arrange and press Up to take back control');
  if (v.forfeited?.[v.you] && v.phase !== 'OVER') message = t('You left this game — your seat is played automatically');

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold sm:text-sm">{t('Deal {n} of max {max} · first to {target} wins', { n: Math.max(v.deal, 1), max: v.maxDeals, target: v.target })}</span>
        <span className="flex items-center gap-1.5">
          <button type="button" onClick={() => setSheet(true)} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-800">
            {t('Scores')}
          </button>
          <button type="button" onClick={() => setRules(true)} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-800">
            {t('Rules')}
          </button>
          {((v.phase === 'ARRANGING' && !meUp) || (v.phase === 'REVEAL' && v.turn === v.you)) && <TurnClock deadline={v.deadline} serverOffset={room.serverOffset} />}
        </span>
      </div>

      <GameMessage tone={v.phase === 'OVER' ? (v.winner === v.you ? 'success' : v.draw ? 'info' : 'danger') : 'info'}>{message}</GameMessage>

      {/* the table stays in view the whole time, as in the other card games */}
      <HazariTable v={v} statuses={statuses} match={match} isUp={isUp} waiting={waiting} />
      {v.phase === 'ARRANGING' && !meUp && !v.forfeited?.[v.you] ? (
        <Arrange key={`deal-${v.deal}`} hand={v.hand} onDraft={(groups) => room.send({ t: 'move', data: { action: 'draft', groups } })} onUp={(groups) => room.send({ t: 'move', data: { action: 'up', groups } })} />
      ) : (
        <MyGroups v={v} name={name} onShow={() => room.send({ t: 'move', data: { action: 'show' } })} />
      )}
      {room.lastError && <p className="text-center text-sm text-rose-600">{room.lastError}</p>}

      <Modal open={sheet} onClose={() => setSheet(false)} title={t('Score sheet')}>
        {v.history.length === 0 ? (
          <p className="text-sm text-ink-500">{t('No deals finished yet.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-center text-sm">
              <thead>
                <tr className="text-xs text-ink-500">
                  <th className="px-2 py-1 text-left">{t('Deal')}</th>
                  {[0, 1, 2, 3].map((i) => (
                    <th key={i} className="px-2 py-1">
                      {name(i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {v.history.map((h, d) => (
                  <tr key={d} className="border-t border-ink-100 dark:border-ink-800">
                    <td className="px-2 py-1 text-left">{d + 1}</td>
                    {h.points.map((p, i) => (
                      <td key={i} className={p > 0 ? 'text-emerald-600' : 'text-ink-400'}>
                        {p}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t-2 border-ink-200 font-bold dark:border-ink-700">
                  <td className="px-2 py-1 text-left">{t('Total')}</td>
                  {v.scores.map((x, i) => (
                    <td key={i}>{x}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>
      <Modal open={rules} onClose={() => setRules(false)} title={t('Rules (Bangladeshi Hazari)')}>
        <p className="text-sm">
          {t(
            'Arrange your 13 cards into three groups of 3 and one group of 4, then say Up. Your strongest 3-card group is shown first and the 4-card group last; the 4-card group counts as its best 3 cards and must be your weakest. Hands, high to low: Trio, Colour run, Run, Colour, Pair, Indi. Runs: A-K-Q is highest, then A-2-3, then K-Q-J down to 4-3-2. In each of the 4 rounds the strongest group takes every card shown; on equal groups the one shown later wins, and the winner shows first next round. A K Q J 10 = 10 points, 2–9 = 5 points (360 per deal). The first to {target} — highest total after that deal — wins; at most {max} deals.',
            { target: v.target, max: v.maxDeals },
          )}
        </p>
      </Modal>
    </div>
  );
}

/**
 * Arranging: your 13 cards in a horizontal hand; tap a card to set it into the selected group
 * (3 / 3 / 3 / 4), tap a card in a group to take it back. Auto fills the groups, Reset empties them.
 */
function Arrange({ hand, onDraft, onUp }: { hand: Card[]; onDraft: (groups: Card[][]) => void; onUp: (groups: Card[][]) => void }) {
  const [slots, setSlots] = useState<Card[][]>([[], [], [], []]);
  const [active, setActive] = useState(0);
  const [suggestions, setSuggestions] = useState<Card[][][] | null>(null);
  const [nextSuggestion, setNextSuggestion] = useState(0);
  const placed = new Set(slots.flat());
  const inHand = hand.filter((c) => !placed.has(c));
  const full = slots.every((g, i) => g.length === SLOT_SIZE[i]);
  const tripleKeys = slots.slice(0, 3).map((g) => (g.length === 3 ? groupKey(g) : -1));
  const valid = full && quadKey(slots[3]!) <= Math.min(...tripleKeys);
  // the order each 3-card group will be shown in (strongest first)
  const shownAs = tripleKeys.map((k, i) => tripleKeys.filter((o, j) => o > k || (o === k && j < i)).length);

  // keep the server up to date, in case the time runs out
  const sent = useRef('');
  useEffect(() => {
    if (!valid) return;
    const key = JSON.stringify(slots);
    if (key === sent.current) return;
    const id = setTimeout(() => {
      sent.current = key;
      onDraft(slots);
    }, 600);
    return () => clearTimeout(id);
  }, [slots, valid, onDraft]);

  const nextOpen = (gs: Card[][], from: number) => {
    for (let k = 0; k < 4; k++) {
      const i = (from + k) % 4;
      if (gs[i]!.length < SLOT_SIZE[i]!) return i;
    }
    return from;
  };
  const place = (c: Card) => {
    const target = slots[active]!.length < SLOT_SIZE[active]! ? active : nextOpen(slots, active);
    if (slots[target]!.length >= SLOT_SIZE[target]!) return;
    const next = slots.map((g, i) => (i === target ? [...g, c] : g));
    setSlots(next);
    if (next[target]!.length === SLOT_SIZE[target]) setActive(nextOpen(next, target));
  };
  const takeBack = (slot: number, c: Card) => {
    setSlots((gs) => gs.map((g, i) => (i === slot ? g.filter((x) => x !== c) : g)));
    setActive(slot);
  };
  const auto = () => {
    // the full search takes a moment on slower phones; it is done once per deal
    const list = suggestions ?? bestArrangements(hand, 3).map((x) => [...x.triples, x.quad]);
    if (!suggestions) setSuggestions(list);
    setSlots(list[nextSuggestion % list.length]!);
    setNextSuggestion((n) => n + 1);
  };
  const gap = inHand.length > 1 ? Math.min(-8, Math.max(-40, (290 - 56) / (inHand.length - 1) - 56)) : 0;

  return (
    <div className="space-y-2">
      {/* the four groups */}
      <div className="grid grid-cols-2 gap-1.5">
        {slots.map((g, i) => {
          const isQuad = i === 3;
          const done = g.length === SLOT_SIZE[i];
          const bad = isQuad && done && full && !valid;
          return (
            <div
              key={i}
              role="group"
              aria-label={`${t('Group {n}', { n: i + 1 })}${done ? `: ${handName(g)}` : ''}`}
              onClick={() => setActive(i)}
              className={clsx('cursor-pointer rounded-xl border-2 px-1 pt-0.5 pb-1 transition', bad ? 'border-rose-500 bg-rose-500/10' : i === active && !done ? 'border-amber-400 bg-amber-400/10' : 'border-ink-200 dark:border-ink-700')}
            >
              <p className="mb-2 truncate text-center text-[11px] leading-tight">
                {done ? (
                  <>
                    <span className="font-black">{handName(g)}</span> · <span className="text-ink-500">{t(isQuad ? 'shown 4th' : `shown ${ORDINAL[shownAs[i]!]}`)}</span> · <span className="text-ink-400">{points(g)}</span>
                  </>
                ) : (
                  <span className="text-ink-500">
                    {t(isQuad ? '4-card group' : '3-card group')} · {g.length}/{SLOT_SIZE[i]}
                  </span>
                )}
              </p>
              <div className="flex h-14 justify-center">
                {Array.from({ length: SLOT_SIZE[i]! }, (_, k) => {
                  const c = g[k];
                  return c ? (
                    <PlayingCard
                      key={c}
                      card={c}
                      size="sm"
                      playable
                      onClick={() => takeBack(i, c)}
                      className={clsx(k > 0 && '-ml-3')}
                    />
                  ) : (
                    <span key={`e${k}`} className={clsx('h-14 w-10 shrink-0 rounded-md border-2 border-dashed border-ink-300 dark:border-ink-600', k > 0 && '-ml-3')} />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {bad(slots, full, valid) && <p className="text-center text-sm font-semibold text-rose-600">{t('The 4-card group must be your weakest — swap a card')}</p>}

      {/* your hand, all cards in a row: tap one to set it into the highlighted group */}
      <div className="flex min-h-[5.5rem] items-end justify-center px-1 pt-1">
        {inHand.length === 0 ? (
          <p className="self-center text-sm font-semibold text-emerald-600">{valid ? t('All cards set — say Up!') : ''}</p>
        ) : (
          inHand.map((c, i) => {
            const off = i - (inHand.length - 1) / 2;
            return (
              <div key={c} style={{ marginLeft: i ? gap : 0, rotate: `${off * 1.6}deg`, marginTop: `${Math.round(off * off * 0.4)}px`, transformOrigin: '50% 160%' }}>
                <PlayingCard card={c} size="md" playable onClick={() => place(c)} />
              </div>
            );
          })
        )}
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={auto}>
          ✨ {t('Auto')} {suggestions ? `${((nextSuggestion - 1 + suggestions.length) % suggestions.length) + 1}/${suggestions.length}` : ''}
        </Button>
        <Button variant="secondary" onClick={() => (setSlots([[], [], [], []]), setActive(0))}>
          ↺ {t('Reset')}
        </Button>
        <Button className="flex-1" disabled={!valid} onClick={() => onUp(slots)}>
          {t('Up (আপ) ✓')}
        </Button>
      </div>
    </div>
  );
}

const bad = (slots: Card[][], full: boolean, valid: boolean) => full && !valid && slots[3]!.length === 4;

/**
 * The 3D card table (same look and seating as Call Bridge and 29): every seat with its badge,
 * face-down cards while players arrange, then each round the set every player puts down, in front
 * of them. When the round is decided the winner's set glows with the points and the cards slide to
 * the winner, whose pile shows the points won this deal (tap a pile to see that player's sets).
 */
function HazariTable({ v, statuses, match, isUp, waiting }: { v: HazariView; statuses: ReturnType<typeof seatStatuses>; match: GameClientProps['match']; isUp: (i: number) => boolean; waiting: number }) {
  const players = seatPlayers(match);
  const [zoom, setZoom] = useState<number | null>(null);
  const decided = useDecidedRound(v.rounds.length);
  const last = v.rounds[v.rounds.length - 1];
  const playing = v.current && v.current.groups.length > 0;
  // the sets on the table right now: the round being played, or the round just decided (until it slides away)
  const onTable: { player: number; cards: Card[] }[] = playing ? v.current!.groups : decided && last ? last.order.map((p) => ({ player: p, cards: last.groups[p]! })) : [];
  const winnerSlot = !playing && decided && last ? slotOf(last.winner, v.you) : null;
  /** this player's sets this deal: the rounds decided, then the one being played */
  const setsOf = (seat: number) => [
    ...v.rounds.map((r, i) => ({ cards: r.groups[seat]!, won: r.winner === seat, round: i })),
    ...(v.current?.groups.filter((g) => g.player === seat).map((g) => ({ cards: g.cards, won: false, round: v.rounds.length })) ?? []),
  ];
  return (
    <div className="stage-3d relative mx-auto w-full max-w-2xl px-1 pb-2 sm:-mt-4 sm:pb-6">
      <div className="slab wood-frame card-table-tilt rounded-[2rem] p-[2.4%] sm:rounded-[2.4rem]" style={{ '--edge-top': '#5b3310', '--edge-bottom': '#200f04' } as CSSProperties}>
        <div className="felt preserve-3d relative aspect-[5/4] rounded-[1.6rem] sm:aspect-[4/3] sm:rounded-[2rem]">
          <div className="pointer-events-none absolute inset-[18%] rounded-[50%] border-2 border-white/10" />
          {[0, 1, 2, 3].map((seat) => {
            const pos = slotOf(seat, v.you);
            const p = players[seat];
            const won = v.rounds.filter((r) => r.winner === seat).length;
            const showPile = v.phase !== 'ARRANGING' && won > 0;
            return (
              <div key={seat} className={clsx('preserve-3d absolute z-10', SEAT_POS[pos])}>
                <div className="upright flex flex-col items-center gap-1">
                  {/* opponents' 13 cards lie face down while they arrange */}
                  {pos !== 0 && v.phase === 'ARRANGING' && (
                    <div className="flex h-8 items-end">
                      {[0, 1, 2, 3].map((i) => (
                        <CardBack key={i} style={{ marginLeft: i ? -16 : 0, rotate: `${(i - 1.5) * 8}deg`, transformOrigin: '50% 120%', opacity: isUp(seat) ? 0.55 : 1 }} />
                      ))}
                    </div>
                  )}
                  {p && (
                    <SeatTag
                      name={p.username}
                      number={p.playerNumber}
                      active={v.phase === 'REVEAL' ? v.turn === seat : v.phase === 'ARRANGING' ? !isUp(seat) : false}
                      you={seat === v.you}
                      extra={v.phase === 'ARRANGING' ? `${v.scores[seat]} · ${isUp(seat) ? t('Up ✓') : t('Arranging…')}` : String(v.scores[seat])}
                      status={statuses[seat]}
                    />
                  )}
                </div>
                {/* the cards this player has won this deal, with the points */}
                {showPile && (
                  <button
                    type="button"
                    onClick={() => setZoom(seat)}
                    className={clsx('absolute flex items-center gap-1 rounded-full bg-black/55 py-0.5 pr-2 pl-1 text-[11px] font-black whitespace-nowrap text-amber-200', pos === 0 ? 'top-1/2 left-full ml-1 -translate-y-1/2' : pos === 2 ? 'top-1/2 left-full ml-1 -translate-y-1/2' : 'top-full left-1/2 mt-1 -translate-x-1/2')}
                    aria-label={t("{name}'s groups", { name: p?.username ?? '' })}
                  >
                    <span className="card-back inline-block h-4 w-3 rounded-[2px]" />+{v.dealPoints[seat]}
                  </button>
                )}
              </div>
            );
          })}
          {/* the sets on the table this round, each in front of its player */}
          <div className="preserve-3d pointer-events-none absolute inset-0 z-20">
            {onTable.map(({ player, cards }) => {
              const slot = slotOf(player, v.you);
              const isWinner = !playing && last?.winner === player;
              const to = decided === 'sweep' && winnerSlot !== null ? PILE_AT[winnerSlot]! : SET_AT[slot]!;
              return (
                <div
                  key={`${v.rounds.length}-${player}`}
                  className="absolute"
                  style={{ left: `${to.x}%`, top: `${to.y}%`, translate: '-50% -50%', opacity: decided === 'sweep' ? 0 : 1, scale: decided === 'sweep' ? '0.4' : '1', transition: `left ${SWEEP_MS}ms ease-in, top ${SWEEP_MS}ms ease-in, opacity ${SWEEP_MS}ms ease-in, scale ${SWEEP_MS}ms ease-in` }}
                >
                  <div className={clsx('card-in flex flex-col items-center rounded-lg p-0.5', isWinner && 'shadow-[0_0_0_3px_#fcd34d,0_0_18px_4px_rgb(252_211_77/0.7)]')}>
                    <div className="flex">
                      {cards.map((c, i) => (
                        <PlayingCard key={c} card={c} size="sm" className={clsx(i > 0 && '-ml-5')} />
                      ))}
                    </div>
                    <span className={clsx('mt-0.5 rounded px-1 text-[9px] font-bold whitespace-nowrap', isWinner ? 'bg-amber-300 text-ink-950' : 'bg-black/55 text-white')}>
                      {handName(cards)}
                      {isWinner && ` · +${last!.points}`}
                    </span>
                  </div>
                </div>
              );
            })}
            {v.phase === 'ARRANGING' && (
              <div className="absolute top-1/2 left-1/2 -translate-1/2 rounded-xl bg-black/40 px-3 py-1.5 text-center text-xs font-bold whitespace-nowrap text-white">
                {waiting ? t('{n} still arranging…', { n: waiting }) : t('Everyone is Up — showing the cards')}
              </div>
            )}
          </div>
        </div>
      </div>
      <Modal open={zoom !== null} onClose={() => setZoom(null)} title={zoom !== null ? t("{name}'s groups", { name: players[zoom]?.username ?? '' }) : ''}>
        {zoom !== null && (
          <div className="space-y-2">
            {setsOf(zoom).map((g) => (
              <div key={g.round} className={clsx('flex items-center gap-3 rounded-xl border p-2', g.won ? 'border-emerald-500 bg-emerald-500/10' : 'border-ink-200 dark:border-ink-700')}>
                <span className="w-20 text-xs leading-tight">
                  <b>{t('Round {r}/4', { r: g.round + 1 })}</b>
                  <br />
                  {handName(g.cards)} {g.won && '✓'}
                </span>
                <span className="flex">
                  {g.cards.map((c, k) => (
                    <PlayingCard key={c} card={c} size="sm" className={clsx(k > 0 && '-ml-3')} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

/**
 * Your sets (after Up), in the order they go down; ones already on the table fade. On your turn
 * the next one is highlighted — tap it to put it on the table. Plus the deal summary.
 */
function MyGroups({ v, name, onShow }: { v: HazariView; name: (i: number) => string; onShow: () => void }) {
  const mine = v.arranged;
  const myTurn = v.phase === 'REVEAL' && v.turn === v.you && !v.forfeited?.[v.you];
  const done = v.rounds.length + (v.current?.groups.some((g) => g.player === v.you) ? 1 : 0);
  return (
    <div className="space-y-2">
      {mine && (
        <div className="flex flex-wrap justify-center gap-2">
          {mine.map((g, r) => {
            const next = myTurn && r === done;
            return (
              <button
                key={r}
                type="button"
                disabled={!next}
                onClick={onShow}
                className={clsx(
                  'flex flex-col items-center rounded-lg p-1 transition outline-none',
                  r < done ? 'opacity-35' : 'bg-ink-100 dark:bg-ink-800',
                  next && '-translate-y-1 cursor-pointer bg-amber-100 ring-4 ring-amber-400 dark:bg-amber-500/20',
                )}
              >
                <span className="flex">
                  {g.map((c, i) => (
                    <PlayingCard key={c} card={c} size="sm" className={clsx(i > 0 && '-ml-5')} />
                  ))}
                </span>
                <span className="text-[10px] font-semibold">
                  {r + 1}. {handName(g)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {myTurn && (
        <Button size="lg" className="w-full" onClick={onShow}>
          {t('Put on the table')} ▶
        </Button>
      )}
      {(v.phase === 'DEAL_END' || v.phase === 'OVER') && v.rounds.length === 4 && (
        <div className="rounded-xl border border-ink-200 p-2 text-sm dark:border-ink-700">
          <p className="mb-1 text-center font-bold">{t('This deal')}</p>
          <ol className="space-y-0.5">
            {v.rounds.map((r, i) => (
              <li key={i} className="flex justify-between">
                <span>
                  {i + 1}. {name(r.winner)} — {handName(r.groups[r.winner]!)}
                </span>
                <span className="font-bold">+{r.points}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
