import { ContractViolationError, type SyncErrorResponse } from '@senkiro/contracts';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import { deleteAccount, exportAccount } from './account.ts';
import { AUTH_BASE_PATH, type AuthConfig, CLIENT_IP_HEADER, createAuth } from './auth.ts';
import type { Database } from './db/database.ts';
import { SyncRequestError } from './errors.ts';
import { describeError, type Log } from './log.ts';
import { createRateLimiter, type RateLimit } from './rate-limit.ts';
import { ACCOUNT_HEADER, createSyncApi } from './rpc.ts';
import { type Clock, pullOps, pushOps } from './sync/store.ts';

const MINUTE = 60_000;
const DEFAULT_LIMITS = {
  /** Before the session is read, so that guessing cookies is slow too. */
  perIp: { max: 600, windowMs: MINUTE },
  syncPerAccount: { max: 300, windowMs: MINUTE },
  accountDataPerAccount: { max: 10, windowMs: 10 * MINUTE },
} as const satisfies Record<string, RateLimit>;

export interface AppOptions {
  db: Database;
  auth: AuthConfig;
  log: Log;
  /** Address of the caller for rate limits, from the socket or a trusted proxy. */
  clientIp: (c: Context) => string;
  now?: Clock;
  limits?: Partial<Record<keyof typeof DEFAULT_LIMITS, RateLimit>>;
}

const tooMany = (seconds: number) =>
  new SyncRequestError('INTERNAL', 'Too many requests; try again later.', 429, seconds);

export function createApp({
  db,
  auth: authConfig,
  log,
  clientIp,
  now = Date.now,
  limits,
}: AppOptions) {
  const auth = createAuth(db, authConfig, log);
  const { perIp, syncPerAccount, accountDataPerAccount } = { ...DEFAULT_LIMITS, ...limits };
  const limitIp = createRateLimiter(perIp, now);
  const limitAccount = {
    sync: createRateLimiter(syncPerAccount, now),
    'account-data': createRateLimiter(accountDataPerAccount, now),
  };
  const origins = new Set([authConfig.publicUrl, ...authConfig.webOrigins]);

  const syncApi = createSyncApi({
    authMethods: {
      signUp: authConfig.allowSignUp,
      emailAndPassword: true,
      passkey: true,
      oauth: (['github', 'google'] as const).filter((id) => authConfig.oauth[id] !== undefined),
    },
    async authenticate(headers) {
      const result = await auth.api.getSession({ headers, returnHeaders: true });
      return result.response === null
        ? null
        : {
            account: { accountId: result.response.user.id, email: result.response.user.email },
            setCookies: result.headers.getSetCookie(),
          };
    },
    throttle(accountId, action) {
      const seconds = limitAccount[action](accountId);
      if (seconds > 0) {
        throw tooMany(seconds);
      }
    },
    push: (accountId, request) => pushOps(db, accountId, request, now),
    pull: (accountId, request) => pullOps(db, accountId, request, now),
    exportAccount: (accountId) => exportAccount(db, accountId, now),
    deleteAccount: (accountId) => deleteAccount(db, accountId, now),
    async expireSessionCookies() {
      const { authCookies } = await auth.$context;
      return Object.values(authCookies).map(({ name, attributes }) =>
        [
          `${name}=`,
          'Max-Age=0',
          `Path=${attributes.path ?? '/'}`,
          'HttpOnly',
          'SameSite=Lax',
          ...(attributes.secure ? ['Secure'] : []),
        ].join('; '),
      );
    },
  });

  const app = new Hono();

  app.use(async (c, next) => {
    const started = performance.now();
    await next();
    // The matched pattern and never the URL: OAuth callbacks carry codes in their query.
    log('info', 'request', {
      method: c.req.method,
      route: routePath(c, -1),
      status: c.res.status,
      ms: Math.round(performance.now() - started),
    });
  });
  app.use(secureHeaders({ crossOriginResourcePolicy: 'same-site' }));
  app.use('/api/*', async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
  });
  app.use(
    '/api/*',
    cors({
      origin: [...origins],
      credentials: true,
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['content-type', ACCOUNT_HEADER],
      exposeHeaders: ['retry-after', 'x-retry-after'],
      maxAge: 600,
    }),
  );
  app.use('/api/*', async (c, next) => {
    // Better Auth checks its own routes; `getSession` for the others checks nothing.
    const origin = c.req.header('origin');
    if (origin !== undefined && !origins.has(origin)) {
      throw new SyncRequestError('INVALID_REQUEST', 'This origin is not trusted.', 403);
    }
    const seconds = limitIp(clientIp(c));
    if (seconds > 0) {
      throw tooMany(seconds);
    }
    await next();
  });

  app.get('/healthz', (c) => c.json({ ok: true }, 200));
  app.on(
    ['GET', 'POST'],
    `${AUTH_BASE_PATH}/*`,
    bodyLimit({
      maxSize: 64 * 1024,
      onError: () => {
        throw new SyncRequestError('INVALID_REQUEST', 'The body is too large.', 413);
      },
    }),
    (c) => {
      const headers = new Headers(c.req.raw.headers);
      headers.set(CLIENT_IP_HEADER, clientIp(c));
      return auth.handler(new Request(c.req.raw, { headers }));
    },
  );
  app.route('/', syncApi);

  const fail = (
    c: Context,
    code: SyncErrorResponse['error']['code'],
    message: string,
    status: SyncRequestError['status'] | 404,
  ) => c.json({ error: { code, message } } satisfies SyncErrorResponse, status);

  app.notFound((c) => fail(c, 'INVALID_REQUEST', 'There is no such route.', 404));
  app.onError((error, c) => {
    if (error instanceof SyncRequestError) {
      if (error.retryAfterSeconds !== null) {
        c.header('retry-after', String(error.retryAfterSeconds));
      }
      return fail(c, error.code, error.message, error.status);
    }
    if (error instanceof ContractViolationError && error.code === 'INVALID_SYNC_MESSAGE') {
      return fail(c, 'INVALID_REQUEST', error.issues.join('; '), 400);
    }
    if (error instanceof HTTPException && error.status < 500) {
      return fail(c, 'INVALID_REQUEST', 'The request could not be read.', 400);
    }
    log('error', 'unhandled', { route: routePath(c, -1), ...describeError(error) });
    return fail(c, 'INTERNAL', 'The server failed; try again later.', 500);
  });
  return app;
}
