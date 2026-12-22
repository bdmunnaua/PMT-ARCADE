import { useEffect, useState } from 'react';
import { label as cardLabel, SUIT_NAME, SUIT_SYMBOL } from '@arena/games/cards';
import type { TwentyNineView } from '@arena/games/views';
import { Button, Modal } from '../../components/ui';
import { t } from '../../lib/i18n';
import { CardTable } from '../shared/CardTable';
import { GameMessage, NumberPicker, seatPlayers, seatStatuses, TurnClock } from '../shared/GameUi';
import type { GameClientProps } from '../types';

const TEAM_TONE = ['#38bdf8', '#f97316'];
const SUITS = ['S', 'H', 'D', 'C'] as const;
const MAX_BID = 28;
const SUIT_BN: Record<string, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };

const VOID_TEXT: Record<NonNullable<TwentyNineView['voidReason']>, string> = {
  ALL_PASS: 'Everyone passed — cards thrown in, next deal coming',
  NOT_ASKED: 'Nobody asked for the trump — hand cancelled, next deal coming',
  NO_OPPONENT_TRUMP: 'The opponents held no trump — hand cancelled, next deal coming',
  SEVENTH_WEAK: 'No point card of trump besides the 7th card — hand cancelled, next deal coming',
};

/**
 * The trump card in the table's corner. Face down until the trump is shown: the bidder can tap it
 * to peek, others are told it is hidden. Once shown it stays face up with its colour for everyone.
 */
function TrumpCard({ v }: { v: TwentyNineView }) {
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (!peek) return;
    const id = setTimeout(() => setPeek(false), 4000);
    return () => clearTimeout(id);
  }, [peek]);
  if (v.single !== null && v.single !== undefined) {
    return (
      <div className="grid h-11 w-8 place-items-center rounded-md bg-white/90 text-center text-[9px] leading-tight font-bold text-ink-700 shadow-lg">
        {t('No trump')}
      </div>
    );
  }
  if (!v.trumpChosen && !v.trump) return null;
  const shown = v.trumpRevealed && v.trump;
  const face = shown || (peek && v.trump) ? v.trump : null;
  const red = face === 'H' || face === 'D';
  return (
    <button
      type="button"
      onClick={() => !shown && setPeek((p) => !p)}
      className="relative flex items-center gap-1"
      aria-label={face ? `${t('Trump')}: ${t(SUIT_BN[face]!)}` : t('Trump card (hidden)')}
    >
      {face ? (
        <span className={`grid h-11 w-8 place-items-center rounded-md bg-white shadow-lg ring-2 ${shown ? 'ring-amber-300' : 'ring-violet-400'}`}>
          <span className={`text-2xl leading-none ${red ? 'text-[#d61f45]' : 'text-[#141824]'}`}>{SUIT_SYMBOL[face]}</span>
        </span>
      ) : (
        <span className="card-back block h-11 w-8 rounded-md shadow-lg ring-2 ring-white/40" />
      )}
      <span className="rounded bg-black/55 px-1.5 text-[9px] font-bold text-white">{face ? t(SUIT_BN[face]!) : t('Trump')}</span>
      {peek && !face && <span className="absolute top-full left-0 mt-1 w-32 rounded-lg bg-black/80 px-2 py-1 text-left text-[10px] text-white">{t('Hidden — only the bidder knows the trump until someone asks to see it.')}</span>}
    </button>
  );
}

export function TwentyNineClient({ match, room }: GameClientProps) {
  const v = room.view as TwentyNineView | null;
  const [bid, setBid] = useState(16);
  const [rules, setRules] = useState(false);
  const players = seatPlayers(match);
  if (!v) return <GameMessage>{t('Waiting for all four players to sit down…')}</GameMessage>;
  const myTurn = v.turn === v.you;
  const name = (i: number) => (i === v.you ? t('You') : (players[i]?.username ?? `Seat ${i + 1}`));
  const myTeam = v.yourTeam ?? 0;
  const minBid = v.bid === null ? 16 : v.bid + 1;
  const chosenBid = Math.min(MAX_BID, Math.max(minBid, bid));
  const send = (data: unknown) => room.send({ t: 'move', data });
  const choosingTrump = myTurn && v.phase === 'TRUMP';
  const deciding = myTurn && v.phase === 'DOUBLE';
  const multiplier = v.multiplier ?? 1;
  const single = v.single ?? null;
  const statuses = seatStatuses(match, room.presence, { autoPlay: v.autoPlay });
  const suit = (x: string) => `${SUIT_SYMBOL[x as keyof typeof SUIT_SYMBOL]} ${t(SUIT_BN[x]!)}`;
  const last = v.history[v.history.length - 1];
  const teamName = (team: number) => (team === myTeam ? t('Your team') : t('Opponents'));

  // what happened in the hand that just ended
  let result: string | null = null;
  if (v.phase === 'HAND_END' || v.phase === 'OVER') {
    if (v.voidReason) result = t(VOID_TEXT[v.voidReason]);
    else if (last && v.handNumber > 0) {
      const team = last.bidder % 2;
      if (last.single) result = t(last.made ? '{who} won the single hand: +3' : '{who} lost the single hand: −3', { who: name(last.bidder) });
      else
        result = t(last.made ? '{team} made it: {pts} of {target} points → +{n}' : '{team} missed: {pts} of {target} points → −{n}', {
          team: teamName(team),
          pts: last.points[team]!,
          target: last.target,
          n: last.multiplier ?? 1,
        });
    }
  }

  let message: string;
  if (v.phase === 'OVER') message = v.draw ? t('Match drawn — stakes refunded') : v.winnerTeam === myTeam ? t('Your team won! 🎉') : t('The other team won');
  else if (v.phase === 'HAND_END') message = v.handNumber === 0 ? t('Dealing…') : (result ?? t('Hand finished — next deal coming'));
  else if (v.phase === 'BIDDING') message = myTurn ? t('Your bid') : t('{name} is bidding…', { name: name(v.turn) });
  else if (v.phase === 'TRUMP') message = myTurn ? t('You won the bid — choose the trump colour') : t('{name} is choosing the trump colour…', { name: name(v.turn) });
  else if (v.phase === 'DOUBLE')
    message = myTurn ? t(v.doubleStage === 'REDOUBLE' ? 'You were doubled — redouble?' : 'Double the bid?') : t(v.doubleStage === 'REDOUBLE' ? '{name} is deciding on a redouble…' : '{name} is deciding on a double…', { name: name(v.turn) });
  else if (single !== null) message = myTurn ? t('Your turn — single hand by {name}', { name: name(single) }) : t('Single hand by {name} — {who} is playing…', { name: name(single), who: name(v.turn) });
  else message = myTurn ? t('Your turn') : t('{name} is playing…', { name: name(v.turn) });
  if (v.autoPlay?.[v.you] && v.phase !== 'OVER') message = t('You are on auto-play — play a card to take back control');

  const trumpText = single !== null
    ? t('none (single hand)')
    : v.trump
      ? `${suit(v.trump)}${v.trumpRevealed ? '' : v.trumpCard ? ` — ${t('7th card {card} (only you know it)', { card: cardLabel(v.trumpCard) })}` : ` ${t('(only you know it)')}`}`
      : v.trumpChosen
        ? t(v.seventh ? '7th card, face down' : 'chosen, hidden')
        : '—';

  return (
    <div className="space-y-2 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs sm:text-sm">
        <span className="font-semibold">
          {t('Hand {n} of max {max}', { n: Math.max(v.handNumber, 1), max: v.maxHands ?? 12 })} · {t('bid')} {v.bid ?? '–'}
          {v.bidder !== null ? ` ${t('by {name}', { name: name(v.bidder) })}` : ''}
          {v.phase !== 'BIDDING' && v.bidder !== null ? ` · ${t('target')} ${v.target}` : ''}
          {multiplier === 4 ? ` · ${t('redoubled ×4')}` : multiplier === 2 ? ` · ${t('doubled ×2')}` : ''}
        </span>
        <span>
          {t('Trump')}: {trumpText}
        </span>
        <span className="flex items-center gap-1.5">
          <button type="button" onClick={() => setRules(true)} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-ink-800">
            {t('Rules')}
          </button>
          <TurnClock deadline={v.deadline} serverOffset={room.serverOffset} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center text-xs sm:text-sm">
        {[0, 1].map((team) => (
          <div key={team} className="rounded-xl border-2 px-2 py-1 sm:px-3 sm:py-2" style={{ borderColor: TEAM_TONE[team] }}>
            <p className="font-semibold">{teamName(team)}</p>
            <p>{t('Game {g}/6 · hand {p} pts', { g: `${v.gameScore[team] > 0 ? '+' : ''}${v.gameScore[team]}`, p: v.teamPoints[team] })}</p>
          </div>
        ))}
      </div>
      <GameMessage tone={v.phase === 'OVER' ? (v.winnerTeam === myTeam ? 'success' : v.draw ? 'info' : 'danger') : 'info'}>{message}</GameMessage>
      <CardTable
        match={match}
        you={v.you}
        turn={v.phase === 'HAND_END' || v.phase === 'OVER' ? null : v.turn}
        handCounts={v.handCounts}
        trick={v.trick}
        lastTrick={v.lastTrick}
        hand={v.hand}
        legal={v.legal}
        teamTone={(s) => TEAM_TONE[s % 2]}
        seatStatus={(s) => statuses[s]}
        corner={v.phase !== 'BIDDING' && v.phase !== 'OVER' ? <TrumpCard v={v} /> : null}
        onPlay={myTurn && v.phase === 'PLAYING' ? (card) => send({ action: 'play', card }) : undefined}
        seatExtra={(s) => {
          if (v.phase === 'BIDDING') return v.passed[s] ? t('pass') : v.bidder === s ? `${t('bid')} ${v.bid}` : '';
          const notes: string[] = [];
          if (single === s) notes.push(t('single hand'));
          else if (single !== null && (single + 2) % 4 === s) notes.push(t('sits out'));
          if (v.bidder === s && single === null) notes.push(`${t('bidder')} ${v.bid}${v.trumpFaceDown ? ` · ${t('7th card')}` : ''}`);
          if (v.revealedBy === s) notes.push(t('asked trump'));
          if (v.pairShown?.player === s) notes.push(t('marriage'));
          return notes.join(' · ');
        }}
        centre={
          result && v.phase === 'HAND_END' ? (
            <span className="block max-w-[15rem] rounded-xl bg-black/55 px-3 py-2 text-center text-xs font-bold whitespace-normal text-amber-200">{result}</span>
          ) : v.lastTrick ? (
            <span className="rounded-full bg-black/30 px-3 py-1 text-xs font-semibold text-white">{t('Last trick → {name}', { name: name(v.lastTrick.winner) })} (+{v.lastTrick.points})</span>
          ) : null
        }
        overlay={
          myTurn && v.phase === 'BIDDING' ? (
            <div className="space-y-2 text-center">
              <p className="text-sm font-bold">
                {t('Your bid')} {v.bid !== null ? `(${t('now {n}', { n: v.bid })})` : ''}
              </p>
              <NumberPicker min={minBid} max={MAX_BID} value={chosenBid} onChange={setBid} />
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => send({ action: 'bid', bid: chosenBid })}>
                  {t('Bid {n}', { n: chosenBid })}
                </Button>
                <Button className="flex-1" variant="secondary" onClick={() => send({ action: 'bid', bid: null })}>
                  {t('Pass')}
                </Button>
              </div>
            </div>
          ) : choosingTrump ? (
            <div className="space-y-2 text-center">
              <p className="text-sm font-bold">{t('Choose the trump colour')}</p>
              <div className="grid grid-cols-4 gap-2">
                {SUITS.map((x) => {
                  const red = x === 'H' || x === 'D';
                  const held = v.hand.filter((c) => c[1] === x).length;
                  return (
                    <button
                      key={x}
                      type="button"
                      onClick={() => send({ action: 'trump', suit: x })}
                      className="flex flex-col items-center rounded-xl bg-white py-2 font-black shadow transition hover:-translate-y-0.5 hover:ring-2 hover:ring-amber-300"
                      aria-label={`Trump ${SUIT_NAME[x]}`}
                    >
                      <span className={red ? 'text-3xl leading-none text-[#d61f45]' : 'text-3xl leading-none text-[#141824]'}>{SUIT_SYMBOL[x]}</span>
                      <span className="text-[10px] text-ink-600">
                        {t(SUIT_BN[x]!)} · {held}
                      </span>
                    </button>
                  );
                })}
              </div>
              <Button variant="secondary" className="w-full" onClick={() => send({ action: 'trump', seventh: true })}>
                7th card (সপ্তম তাস)
              </Button>
              <p className="text-[11px] text-white/70">{t('You keep all your cards. The 7th card sets your next card aside face down, unseen — its colour becomes trump.')}</p>
            </div>
          ) : deciding ? (
            <div className="space-y-2 text-center">
              <p className="text-sm font-bold">{t(v.doubleStage === 'REDOUBLE' ? 'Redouble? (×4)' : 'Double? (×2)')}</p>
              <p className="text-[11px] text-white/70">
                {v.doubleStage === 'REDOUBLE' ? t('Your team was doubled. Redouble makes this hand worth ±4.') : t('Think {name} will miss {n}? Double makes this hand worth ±2.', { name: name(v.bidder!), n: v.bid ?? 16 })}
              </p>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => send({ action: 'double', yes: true })}>
                  {t(v.doubleStage === 'REDOUBLE' ? 'Redouble' : 'Double')}
                </Button>
                <Button className="flex-1" variant="secondary" onClick={() => send({ action: 'double', yes: false })}>
                  {t('No')}
                </Button>
              </div>
            </div>
          ) : null
        }
        handActions={
          <>
            {v.canSingle && (
              <Button size="sm" variant="outline" onClick={() => send({ action: 'single' })}>
                {t('Single hand (±3)')}
              </Button>
            )}
            {v.canReveal && (
              <Button size="sm" variant="secondary" onClick={() => send({ action: 'reveal' })}>
                {t('Show colour')} (কালার দেখান)
              </Button>
            )}
            {v.canShowPair && (
              <Button size="sm" onClick={() => send({ action: 'pair' })}>
                {t('Marriage')} (ম্যারেজ) K+Q
              </Button>
            )}
          </>
        }
      />
      {room.lastError && <p className="text-center text-sm text-rose-600">{room.lastError}</p>}
      <Modal open={rules} onClose={() => setRules(false)} title={t('Rules (Bangladeshi 29)')}>
        <p className="text-sm">
          {t(
            'Turns go to the right. Card points: J 3 · 9 2 · A 1 · 10 1 (28 per hand). Bid 16–28 on your first four cards; if the first three pass, the cards are thrown in. The bidder secretly picks the trump colour (or the unseen 7th card) and keeps all cards. The opponents may double (×2), then the bidder or partner may redouble (×4). Before the first card anyone may play a single hand: alone, no trump, all 8 tricks for +3 (otherwise −3). Follow suit; if you can’t, you may ask to see the trump — then you must play a trump if you have one. If nobody ever asks, the hand is cancelled. Marriage (K+Q of trump) can be shown after a trick has finished since the trump was shown: −4 to the target for the bidding team (not for bids of 16–18), +4 for the other team. The bidding team needs the target: +1, otherwise −1. First team to +6 wins; after {max} played hands the higher score wins.',
            { max: v.maxHands ?? 12 },
          )}
        </p>
      </Modal>
    </div>
  );
}
