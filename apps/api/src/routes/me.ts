import { Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { creatorSubmissionSchema, matchListQuerySchema, paginationSchema, playerMessageSchema, transactionQuerySchema, updateProfileSchema } from '@arena/shared';
import type { AppEnv } from '../env';
import { ok, param, parseBody, parseQuery } from '../lib/http';
import { rateLimit, requireUser } from '../middleware';

/** the Android app's FCM token (phone push notifications) */
const pushTokenSchema = z.object({ token: z.string().min(20).max(4096), platform: z.enum(['android', 'ios']).default('android') });

const markReadSchema = z.object({ ids: z.array(z.string().max(64)).max(100).optional(), all: z.boolean().optional() });

export function meRoutes(auth: MiddlewareHandler<AppEnv>) {
  const r = new Hono<AppEnv>();
  r.use('/me', auth, requireUser);
  r.use('/me/*', auth, requireUser);
  r.use('/notifications', auth, requireUser);
  r.use('/notifications/*', auth, requireUser);

  r.get('/me', async (c) => ok(c, await c.get('services').players.me(c.get('user'))));

  r.patch('/me', async (c) => {
    const input = await parseBody(c, updateProfileSchema);
    const services = c.get('services');
    const user = await services.players.updateProfile(c.get('user'), input);
    return ok(c, await services.players.me(user));
  });

  /** the Android app registers for phone notifications after sign-in, and drops the token on sign-out */
  r.post('/me/push-tokens', rateLimit('player_message'), async (c) => {
    const input = await parseBody(c, pushTokenSchema);
    await c.get('services').pushTokens.register(c.get('user').id, input.token, input.platform);
    return ok(c, { registered: true });
  });
  r.post('/me/push-tokens/remove', async (c) => {
    const input = await parseBody(c, pushTokenSchema);
    await c.get('services').pushTokens.unregister(c.get('user').id, input.token);
    return ok(c, { removed: true });
  });

  r.get('/me/wallet', async (c) => ok(c, await c.get('services').wallets.getWallet(c.get('user').id)));

  // messages to the team (advice, requests, problems) and the team's replies
  r.get('/me/messages', async (c) => ok(c, await c.get('services').inbox.mine(c.get('user').id)));
  r.post('/me/messages', rateLimit('player_message'), async (c) => {
    const body = await parseBody(c, playerMessageSchema);
    return ok(c, await c.get('services').inbox.send(c.get('user'), body), 201);
  });

  // creator rewards
  r.get('/me/creator', async (c) => ok(c, await c.get('services').creators.me(c.get('user'))));
  r.post('/me/creator', rateLimit('creator_submit'), async (c) => {
    const body = await parseBody(c, creatorSubmissionSchema);
    return ok(c, await c.get('services').creators.submit(c.get('user'), body), 201);
  });

  r.get('/me/transactions', async (c) => {
    const q = parseQuery(c, transactionQuerySchema);
    const page = await c.get('services').players.transactions(c.get('user').id, q);
    return ok(c, { ...page, page: q.page, pageSize: q.pageSize });
  });

  r.get('/me/transactions/:id', async (c) => ok(c, await c.get('services').players.transactionDetail(c.get('user').id, param(c, 'id'))));

  r.get('/me/matches', async (c) => {
    const q = parseQuery(c, matchListQuerySchema);
    const page = await c.get('services').matches.listMine(c.get('user').id, q);
    return ok(c, { ...page, page: q.page, pageSize: q.pageSize });
  });

  r.get('/notifications', async (c) => {
    const q = parseQuery(c, paginationSchema.extend({ unread: z.enum(['1', '0']).optional() }));
    const page = await c.get('services').notifications.list(c.get('user').id, 'PLAYER', q.page, q.pageSize, q.unread === '1');
    return ok(c, { ...page, page: q.page, pageSize: q.pageSize });
  });

  r.get('/notifications/unread-count', async (c) => {
    const services = c.get('services');
    const user = c.get('user');
    const [player, admin] = await Promise.all([services.notifications.unreadCount(user.id, 'PLAYER'), services.notifications.unreadCount(user.id, 'ADMIN')]);
    return ok(c, { player, admin });
  });

  r.post('/notifications/read', async (c) => {
    const input = await parseBody(c, markReadSchema);
    await c.get('services').notifications.markRead(c.get('user').id, 'PLAYER', input.all ? 'all' : (input.ids ?? []));
    return ok(c, { ok: true });
  });

  return r;
}
