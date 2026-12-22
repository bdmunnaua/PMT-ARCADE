import { beforeEach, describe, expect, it } from 'vitest';
import { NoopPublisher } from '../../apps/api/src/realtime/publisher';
import { createServices } from '../../apps/api/src/services/container';
import { channelFor, fcmSender, type PushMessage } from '../../apps/api/src/services/push';
import { createHarness, type Harness, type TestPlayer } from '../helpers/harness';

/** a throwaway service account with a real RSA key, so the JWT signing path runs */
async function fakeServiceAccount() {
  const pair = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = new Uint8Array((await crypto.subtle.exportKey('pkcs8', pair.privateKey)) as ArrayBuffer);
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der)).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
  return { client_email: `push-test-${crypto.randomUUID()}@pmt-arcade.iam.gserviceaccount.com`, private_key: pem, project_id: 'pmt-arcade' };
}

describe('phone push notifications (Android app)', () => {
  let h: Harness;
  let a: TestPlayer;
  const TOKEN = 'fcm-token-'.padEnd(60, 'x');

  beforeEach(async () => {
    h = await createHarness();
    a = await h.player('alice');
  });

  it('the app registers its token; a notification goes to that phone on the right channel with its sound', async () => {
    expect((await h.call('POST', '/api/me/push-tokens', { token: a.token, body: { token: TOKEN } })).status).toBe(200);
    const sent: { url: string; body: string }[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      sent.push({ url: String(url), body: String(init?.body ?? '') });
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
    // the OAuth exchange uses the global fetch: answer it here
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ access_token: 'oauth-ok', expires_in: 3600 }))) as typeof fetch;
    try {
      await fcmSender(h.db as unknown as D1Database, await fakeServiceAccount(), fakeFetch)(a.id, { type: 'MATCH_INVITE', title: 'bob invited you to play', body: 'Twenty-Nine for 100 PMT each.', link: '/r/ABC123' });
    } finally {
      globalThis.fetch = realFetch;
    }
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe('https://fcm.googleapis.com/v1/projects/pmt-arcade/messages:send');
    const msg = JSON.parse(sent[0]!.body).message;
    expect(msg).toMatchObject({ token: TOKEN, notification: { title: 'bob invited you to play' }, data: { link: '/r/ABC123' }, android: { priority: 'HIGH', notification: { channel_id: 'invites', sound: 'pmt_invite' } } });
  });

  it('a token the phone no longer has is forgotten', async () => {
    await h.call('POST', '/api/me/push-tokens', { token: a.token, body: { token: TOKEN } });
    const gone = (async () => new Response(JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }), { status: 404 })) as unknown as typeof fetch;
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ access_token: 'oauth-ok', expires_in: 3600 }))) as typeof fetch;
    try {
      await fcmSender(h.db as unknown as D1Database, await fakeServiceAccount(), gone)(a.id, { type: 'TOKENS_CREDITED', title: 'PMT received', body: '100 PMT' });
    } finally {
      globalThis.fetch = realFetch;
    }
    expect(await h.db.prepare('SELECT COUNT(*) AS n FROM push_tokens').first<number>('n')).toBe(0);
  });

  it('every player notification is also pushed; signing out removes the phone', async () => {
    const pushed: { userId: string; n: PushMessage }[] = [];
    const s = createServices(h.env, { requestId: 't', ip: null, userAgent: null, country: null }, { publisher: new NoopPublisher(), push: async (userId, n) => void pushed.push({ userId, n }) });
    await s.notifications.notifyPlayer(a.id, { type: 'MATCH_REMATCH', title: 'bob wants to play again', body: 'Ludo', link: '/matches/x' });
    expect(pushed).toEqual([{ userId: a.id, n: expect.objectContaining({ type: 'MATCH_REMATCH', link: '/matches/x' }) }]);

    await h.call('POST', '/api/me/push-tokens', { token: a.token, body: { token: TOKEN } });
    await h.call('POST', '/api/me/push-tokens/remove', { token: a.token, body: { token: TOKEN } });
    expect(await h.db.prepare('SELECT COUNT(*) AS n FROM push_tokens').first<number>('n')).toBe(0);
  });

  it('channels: invites ring loud, games and wallet use the soft ping', () => {
    expect(channelFor('MATCH_INVITE').channel).toBe('invites');
    expect(channelFor('MATCH_OPPONENT_FOUND').channel).toBe('games');
    expect(channelFor('SELL_APPROVED')).toEqual({ channel: 'wallet', sound: 'pmt_ping' });
  });
});
