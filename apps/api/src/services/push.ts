/**
 * Phone push notifications for the Android app (Firebase Cloud Messaging, HTTP v1).
 *
 * The app registers its FCM token with POST /api/me/push-tokens. Every in-app player
 * notification (NotificationService.notifyPlayer) is then also sent to the player's phones,
 * on the Android channel that fits it, with the app's own sound — also when the app is closed.
 *
 * Setup: the Firebase service-account key (Firebase console → Project settings → Service
 * accounts → Generate new private key) as the secret FCM_SERVICE_ACCOUNT (the whole JSON).
 * Without it nothing is sent and everything else works as before.
 */
import type { NotificationType } from '@arena/shared';
import { all, run } from '../lib/db';

export interface PushMessage {
  type: NotificationType;
  title: string;
  body: string;
  link?: string | null;
}

/** sends one message to all of a player's phones; never throws */
export type PushSender = (userId: string, n: PushMessage) => Promise<void>;

/** Android notification channels, made by the app (MainActivity) with their own sounds */
export function channelFor(type: NotificationType): { channel: 'invites' | 'games' | 'wallet'; sound: string } {
  if (type === 'MATCH_INVITE' || type === 'MATCH_REMATCH') return { channel: 'invites', sound: 'pmt_invite' };
  if (type.startsWith('MATCH_') || type === 'TOURNAMENT_PRIZE' || type === 'DISPUTE_UPDATE' || type === 'REFUND') return { channel: 'games', sound: 'pmt_ping' };
  return { channel: 'wallet', sound: 'pmt_ping' };
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id: string;
}

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = (s: string) => b64url(enc.encode(s));

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

/** OAuth access tokens last an hour; one per isolate is plenty */
let cachedToken: { email: string; token: string; expiresAt: number } | null = null;

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.email === sa.client_email && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64urlText(
    JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }),
  )}`;
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned)));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${unsigned}.${b64url(sig)}`,
  });
  if (!res.ok) throw new Error(`FCM auth failed: ${res.status} ${await res.text()}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { email: sa.client_email, token: j.access_token, expiresAt: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw) as ServiceAccount;
    return sa.client_email && sa.private_key && sa.project_id ? sa : null;
  } catch {
    console.warn('FCM_SERVICE_ACCOUNT is not valid JSON; phone notifications are off');
    return null;
  }
}

/** The real sender. `fetchImpl` is for tests. */
export function fcmSender(db: D1Database, sa: ServiceAccount, fetchImpl: typeof fetch = fetch): PushSender {
  return async (userId, n) => {
    try {
      const tokens = await all<{ token: string }>(db, 'SELECT token FROM push_tokens WHERE user_id = ? ORDER BY last_seen_at DESC LIMIT 5', userId);
      if (tokens.length === 0) return;
      const auth = await accessToken(sa);
      const { channel, sound } = channelFor(n.type);
      const invite = channel === 'invites';
      for (const { token } of tokens) {
        const res = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: 'POST',
          headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: n.title, body: n.body },
              data: { link: n.link ?? '/notifications', type: n.type },
              android: {
                priority: 'HIGH',
                // an invite is useless after the room has filled up or closed
                ttl: invite ? '900s' : '86400s',
                notification: {
                  channel_id: channel,
                  sound,
                  icon: 'ic_stat_pmt',
                  color: '#7C3AED',
                  // a newer message about the same room replaces the older one
                  tag: n.link ?? n.type,
                  default_vibrate_timings: true,
                  notification_priority: invite ? 'PRIORITY_MAX' : 'PRIORITY_HIGH',
                  visibility: 'PUBLIC',
                },
              },
            },
          }),
        });
        if (res.ok) continue;
        const text = await res.text();
        // the app was uninstalled or the token rotated: forget it
        if (res.status === 404 || /UNREGISTERED/.test(text)) await run(db, 'DELETE FROM push_tokens WHERE token = ?', token);
        else console.warn('FCM send failed', res.status, text.slice(0, 300));
      }
    } catch (e) {
      console.warn('push failed', e instanceof Error ? e.message : e);
    }
  };
}

export class PushTokenService {
  constructor(
    private readonly db: D1Database,
    private readonly now: () => number,
  ) {}

  /** a phone signs in: the token now belongs to this player (a shared phone moves with the sign-in) */
  async register(userId: string, token: string, platform: string): Promise<void> {
    const now = this.now();
    await run(
      this.db,
      `INSERT INTO push_tokens (token, user_id, platform, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform, last_seen_at = excluded.last_seen_at`,
      token,
      userId,
      platform,
      now,
      now,
    );
  }

  /** signing out on the phone: stop sending there */
  async unregister(userId: string, token: string): Promise<void> {
    await run(this.db, 'DELETE FROM push_tokens WHERE token = ? AND user_id = ?', token, userId);
  }
}
