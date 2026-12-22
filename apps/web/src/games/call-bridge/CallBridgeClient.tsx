import { useState } from 'react';
import type { CallBridgeView } from '@arena/games/views';
import { Button, Modal } from '../../components/ui';
import { t } from '../../lib/i18n';
import { CardTable } from '../shared/CardTable';
import { GameMessage, NumberPicker, seatPlayers, seatStatuses, TurnClock } from '../shared/GameUi';
import type { GameClientProps } from '../types';

/** scores are kept in tenths; Bangladeshi scoring only gives whole points (older games may show a decimal) */
const score = (tenths: number) => (tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1));

export function CallBridgeClient({ match, room }: GameClientProps) {
  const v = room.view as CallBridgeView | null;
  const [call, setCall] = useState(2);
  const [sheet, setSheet] = useState(false);
  // the score sheet opens by itself at the end of each round (once)
  const [closedRound, setClosedRound] = useState(0);
  const [rules, setRules] = useState(false);
  const players = seatPlayers(match);
  if (!v) return <GameMessage>{t('Waiting for all four players to sit down…')}</GameMessage>;
  const myTurn = v.turn === v.you;
  const name = (i: number) => (i === v.you ? t('You') : (players[i]?.username ?? `Seat ${i + 1}`));
  const minCall = v.minCall ?? 2;
  const maxCall = v.maxCall ?? 8;
  const chosen = Math.min(maxCall, Math.max(minCall, call));

  const statuses = seatStatuses(match, room.presence, { autoPlay: v.autoPlay, left: v.forfeited });
  const myCall = v.bids[v.you] ?? null;
  const onEdge = v.phase === 'PLAYING' && myCall !== null && v.tricksWon[v.you] === myCall + 1;

  let message: string;
  if (v.phase === 'OVER') message = v.draw ? t('Game over — draw, stakes refunded') : v.winner === v.you ? t('You won the game! 🎉') : t('{name} won the game', { name: name(v.winner!) });
  else if (v.phase === 'ROUND_END') message = t('Round {n} finished — next deal coming', { n: v.round });
  else if (v.phase === 'BIDDING') message = myTurn ? t('Your call: how many tricks will you win?') : t('{name} is calling…', { name: name(v.turn) });
  else message = myTurn ? t('Your turn — play a highlighted card') : t('{name} is playing…', { name: name(v.turn) });
  if (v.autoPlay?.[v.you] && v.phase !== 'OVER') message = t('You are on auto-play — play a card to take back control');
  else if (onEdge) message = `${message} · ${t('Careful: one more trick loses your call')}`;

  return (
    <div className="space-y-2 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold sm:text-sm">{t('Round {n} of {total} · ♠ spades are trump', { n: Math.max(v.round, 1), total: v.rounds })}</span>
        <span className="flex items-center gap-1.5">
          <button type="button" onClick={() => setSheet(true)} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-800">
            {t('Scores')}
          </button>
          <button type="button" onClick={() => setRules(true)} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-800">
            {t('Rules')}
          </button>
          <TurnClock deadline={v.deadline} serverOffset={room.serverOffset} />
        </span>
      </div>
      <GameMessage tone={v.phase === 'OVER' ? (v.winner === v.you ? 'success' : v.draw ? 'info' : 'danger') : onEdge ? 'danger' : 'info'}>{message}</GameMessage>
      <CardTable
        match={match}
        you={v.you}
        turn={v.phase === 'BIDDING' || v.phase === 'PLAYING' ? v.turn : null}
        handCounts={v.handCounts}
        trick={v.trick}
        lastTrick={v.lastTrick}
        hand={v.hand}
        legal={v.legal}
        onPlay={myTurn && v.phase === 'PLAYING' ? (card) => room.send({ t: 'move', data: { action: 'play', card } }) : undefined}
        seatExtra={(s) => `${v.tricksWon[s]}/${v.bids[s] ?? '–'} · ${score(v.scores[s]!)}`}
        seatStatus={(s) => statuses[s]}
        centre={v.lastTrick ? <span className="rounded-full bg-black/30 px-3 py-1 text-xs font-semibold text-white">{t('Last trick → {name}', { name: name(v.lastTrick.winner) })}</span> : null}
        overlay={
          myTurn && v.phase === 'BIDDING' ? (
            <div className="space-y-2 text-center">
              <p className="text-sm font-bold">{t('Your call: how many tricks will you win?')}</p>
              <NumberPicker min={minCall} max={maxCall} value={chosen} onChange={setCall} />
              <Button className="w-full" onClick={() => room.send({ t: 'move', data: { action: 'bid', call: chosen } })}>
                {t('Call {n}', { n: chosen })}
              </Button>
              <p className="text-[11px] text-white/70">{t('Win {a} or {b} tricks to score +{c}.', { a: chosen, b: chosen + 1, c: chosen >= 8 ? 13 : chosen })}</p>
            </div>
          ) : null
        }
      />
      {room.lastError && <p className="text-center text-sm text-rose-600">{room.lastError}</p>}
      <Modal
        open={sheet || ((v.phase === 'ROUND_END' || v.phase === 'OVER') && v.history.length > 0 && closedRound !== v.round)}
        onClose={() => {
          setSheet(false);
          setClosedRound(v.round);
        }}
        title={t('Score sheet')}
      >
        {v.history.length === 0 ? (
          <p className="text-sm text-ink-500">{t('No rounds finished yet.')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-center text-sm">
              <thead>
                <tr className="text-xs text-ink-500">
                  <th className="px-2 py-1 text-left">{t('Round')}</th>
                  {[0, 1, 2, 3].map((i) => (
                    <th key={i} className="px-2 py-1">
                      {name(i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {v.history.map((h, r) => (
                  <tr key={r} className="border-t border-ink-100 dark:border-ink-800">
                    <td className="px-2 py-1 text-left">{r + 1}</td>
                    {h.delta.map((d, i) => (
                      <td key={i} className={d >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                        {h.tricks[i]}/{h.bids[i]} ({d >= 0 ? '+' : ''}
                        {score(d)})
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t-2 border-ink-200 font-bold dark:border-ink-700">
                  <td className="px-2 py-1 text-left">{t('Total')}</td>
                  {v.scores.map((x, i) => (
                    <td key={i}>{score(x)}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>
      <Modal open={rules} onClose={() => setRules(false)} title={t('Rules (Bangladeshi Call Bridge)')}>
        <p className="text-sm">
          {t(
            'Turns go to the right. Call 2–8 tricks. Follow suit if you can (any card of that suit). If you can’t, you must play a spade that beats the spades already played; if you have none that can, play any card. Win exactly your call or one more: +call (a call of 8 scores +13). Fewer, or two or more extra tricks: −call. Highest total after {n} rounds wins; a tie on top goes to more calls made, then the last round.',
            { n: v.rounds },
          )}
        </p>
      </Modal>
    </div>
  );
}
