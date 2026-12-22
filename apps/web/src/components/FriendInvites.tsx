/**
 * Playing again with friends, without sending links:
 *   - RecentPlayersInvite: in a private room's lobby, the people you have played with, each with an
 *     Invite button (and "Invite all").
 *   - InvitePopup: on the friend's screen, a live pop-up "X invited you to play 29" with one-tap Join.
 *     It also lands in their notifications if they were away.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Check, Send, Users, X } from 'lucide-react';
import type { MatchDto, RecentPlayerDto } from '@arena/shared';
import { useMe } from '../auth/AuthProvider';
import { playSound } from '../games/shared/sound';
import { ApiError, post } from '../lib/api';
import { timeAgo, tokens } from '../lib/format';
import { useApi } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { t } from '../lib/i18n';
import { Button, useToast } from './ui';

/** a friend can be asked again after this long (the server allows once a minute) */
const ASK_AGAIN_MS = 60_000;

function Avatar({ name }: { name: string }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-emerald-500 text-base font-bold text-white uppercase">{name.trim().charAt(0) || '?'}</span>;
}

export function RecentPlayersInvite({ match }: { match: MatchDto }) {
  const toast = useToast();
  const list = useApi<RecentPlayerDto[]>('/api/matches/recent-players');
  const [invited, setInvited] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  const seated = new Set(match.players.map((p) => p.playerNumber));
  const people = (list.data ?? []).filter((p) => !seated.has(p.playerNumber));
  if (people.length === 0) return null;
  const waiting = (id: string) => Date.now() - (invited[id] ?? 0) < ASK_AGAIN_MS;
  const notYet = people.filter((p) => !waiting(p.userId));

  const send = async (ids: string[], key: string) => {
    setBusy(key);
    try {
      await post<{ sent: string[] }>(`/api/matches/${match.id}/invite`, { userIds: ids });
      const now = Date.now();
      setInvited((old) => ({ ...old, ...Object.fromEntries(ids.map((id) => [id, now])) }));
      toast.success(ids.length === 1 ? t('Invite sent.') : t('Invites sent.'));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t('Could not send the invite. Try again.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t('Play again with people you know:')}</p>
        {notYet.length > 1 && (
          <Button size="sm" variant="outline" icon={<Users className="size-4" />} disabled={busy !== null} onClick={() => send(notYet.map((p) => p.userId), 'all')}>
            {t('Invite all')}
          </Button>
        )}
      </div>
      <ul className="max-h-80 divide-y divide-ink-100 overflow-y-auto rounded-xl border border-ink-200 dark:divide-ink-800 dark:border-ink-700">
        {people.map((p) => {
          const done = waiting(p.userId);
          return (
            <li key={p.userId} className="flex items-center gap-3 px-3 py-2.5">
              <Avatar name={p.displayName || p.username} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.displayName || p.username}</p>
                <p className="truncate text-xs text-ink-500">
                  {t(p.lastGameName)} · {t('{n} games together', { n: String(p.games) })} · {timeAgo(p.lastPlayedAt)}
                </p>
              </div>
              <Button
                size="sm"
                variant={done ? 'outline' : 'primary'}
                icon={done ? <Check className="size-4" /> : <Send className="size-4" />}
                disabled={done || busy !== null}
                onClick={() => send([p.userId], p.userId)}
              >
                {done ? t('Invited') : t('Invite')}
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-500">{t('They get a pop-up and a notification, and join with one tap.')}</p>
    </div>
  );
}

interface InviteEvent {
  matchId: string;
  code: string;
  from: string;
  gameId: string;
  gameName: string;
  stakeUnits: number;
}

/** how long an invite pop-up stays on screen (it also waits in the notifications) */
const POPUP_MS = 90_000;

export function InvitePopup() {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const [invites, setInvites] = useState<(InviteEvent & { at: number })[]>([]);
  const [busy, setBusy] = useState(false);

  useRealtime(`user:${me.id}`, (m) => {
    if (m.type !== 'match.invite' || !m.data) return;
    const x = m.data as InviteEvent;
    setInvites((old) => [{ ...x, at: Date.now() }, ...old.filter((o) => o.matchId !== x.matchId)].slice(0, 3));
    playSound('turn');
    navigator.vibrate?.([120, 80, 120]);
  });
  useEffect(() => {
    if (invites.length === 0) return;
    const timer = setInterval(() => setInvites((old) => old.filter((o) => Date.now() - o.at < POPUP_MS)), 5000);
    return () => clearInterval(timer);
  }, [invites.length]);

  const x = invites[0];
  if (!x) return null;
  const close = () => setInvites((old) => old.slice(1));
  const join = async () => {
    setBusy(true);
    try {
      const m = await post<MatchDto>('/api/matches/join-by-code', { code: x.code });
      close();
      navigate(`/matches/${m.id}`);
    } catch (e) {
      close();
      if (e instanceof ApiError && e.code === 'ALREADY_IN_MATCH') navigate(`/matches/${x.matchId}`);
      else if (e instanceof ApiError && e.code === 'INSUFFICIENT_BALANCE') toast.error(e.message);
      else navigate(`/r/${x.code}`); // shows why (room full, already started) and what to do
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="alertdialog" aria-label={t('Game invite')} className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-md animate-[invite-in_.25s_ease-out] lg:bottom-6">
      <div className="rounded-2xl border border-brand-200 bg-white p-4 shadow-2xl dark:border-brand-500/30 dark:bg-ink-900">
        <div className="flex items-start gap-3">
          <Avatar name={x.from} />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <strong>{x.from}</strong> {t('invited you to play')} <strong>{t(x.gameName)}</strong>
            </p>
            <p className="mt-0.5 text-xs text-ink-500">
              {t('Stake')}: {tokens(x.stakeUnits)}
              {invites.length > 1 && ` · ${t('{n} more invites', { n: String(invites.length - 1) })}`}
            </p>
          </div>
          <button type="button" onClick={close} className="rounded-lg p-1 text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800" aria-label={t('Close')}>
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={close}>
            {t('Later')}
          </Button>
          <Button icon={<Users className="size-4" />} disabled={busy} onClick={join}>
            {t('Join')}
          </Button>
        </div>
      </div>
    </div>
  );
}
