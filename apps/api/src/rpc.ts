/**
 * The HTTP surface of the sync contract. It depends on Hono and the contracts only, so that
 * clients can import {@link SyncApi} as a type without pulling in the database or the
 * accounts library.
 */
import {
  type AccountDeletionRequest,
  type AccountDeletionResponse,
  type AccountExportRequest,
  type AccountExportResponse,
  parseAccountDeletionRequest,
  parseSyncPullRequest,
  parseSyncPushRequest,
  SYNC_PROTOCOL_VERSION,
  type SyncPullRequest,
  type SyncPullResponse,
  type SyncPushEnvelope,
  type SyncPushRequest,
  type SyncPushResponse,
} from '@senkiro/contracts';
import { Hono, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { SyncRequestError } from './errors.ts';

/**
 * Optional request header naming the account the client believes it is signed in to. The
 * session cookie is shared by all tabs, so another tab can switch accounts at any moment; the
 * header stops this tab from writing one person's history into the other's account.
 */
export const ACCOUNT_HEADER = 'x-senkiro-account';

/**
 * Fits one operation of the largest legal payload with room to spare: 1,000,000 UTF-16 units
 * are at most 3 MB of UTF-8, plus escaping.
 */
export const MAX_PUSH_BODY_BYTES = 8 * 1024 * 1024;
const MAX_SMALL_BODY_BYTES = 64 * 1024;

export interface AccountIdentity {
  accountId: string;
  email: string;
}

/** What the server offers, so that a client shows only the sign-in methods that work. */
export interface AuthMethods {
  signUp: boolean;
  emailAndPassword: true;
  passkey: boolean;
  /** Provider IDs for `signIn.social`, e.g. `github`. */
  oauth: string[];
}

export interface SyncApiServices {
  /** The account of the request's session, plus refreshed cookies to pass on. */
  authenticate(
    headers: Headers,
  ): Promise<{ account: AccountIdentity; setCookies: readonly string[] } | null>;
  /** Throws `SyncRequestError` with status 429 when the account asks too often. */
  throttle(accountId: string, action: 'sync' | 'account-data'): void;
  authMethods: AuthMethods;
  push(accountId: string, request: SyncPushEnvelope): Promise<SyncPushResponse>;
  pull(accountId: string, request: SyncPullRequest): Promise<SyncPullResponse>;
  exportAccount(accountId: string): Promise<AccountExportResponse>;
  /** Resolves after the commit. */
  deleteAccount(accountId: string): Promise<AccountDeletionResponse>;
  /** Cookies that make the browser forget a session that no longer exists. */
  expireSessionCookies(): Promise<readonly string[]>;
}

type Env = { Variables: { account: AccountIdentity } };

function parseExportRequest(value: unknown): AccountExportRequest {
  if (typeof value !== 'object' || value === null || Object.keys(value).length !== 1) {
    throw new SyncRequestError('INVALID_REQUEST', 'protocolVersion is the only field');
  }
  return { protocolVersion: SYNC_PROTOCOL_VERSION };
}

/** Reads a JSON message; an unknown protocol version is reported as such, not as bad input. */
function message<In, Out extends object>(
  parse: (value: unknown) => Out,
): MiddlewareHandler<Env, string, { in: { json: In }; out: { json: Out } }> {
  return async (c, next) => {
    const value = await c.req.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) {
        throw new SyncRequestError('INVALID_REQUEST', 'The body is not valid JSON.');
      }
      throw error;
    });
    const { protocolVersion } = (value ?? {}) as { protocolVersion?: unknown };
    if (typeof protocolVersion !== 'number') {
      throw new SyncRequestError('INVALID_REQUEST', 'protocolVersion must be a number');
    }
    if (protocolVersion !== SYNC_PROTOCOL_VERSION) {
      throw new SyncRequestError(
        'PROTOCOL_MISMATCH',
        `This server speaks sync protocol ${SYNC_PROTOCOL_VERSION}.`,
      );
    }
    c.req.addValidatedData('json', parse(value));
    await next();
  };
}

const limitBody = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: () => {
      throw new SyncRequestError('INVALID_REQUEST', `The body exceeds ${maxSize} bytes.`, 413);
    },
  });

const requireJson = createMiddleware(async (c, next) => {
  // Also keeps out cross-site form posts, which cannot send this type without a preflight.
  const type = c.req.header('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (type !== 'application/json') {
    throw new SyncRequestError('INVALID_REQUEST', 'Send application/json.', 415);
  }
  await next();
});

export function createSyncApi(services: SyncApiServices) {
  const requireAccount = (action: 'sync' | 'account-data') =>
    createMiddleware<Env>(async (c, next) => {
      const session = await services.authenticate(c.req.raw.headers);
      if (session === null) {
        throw new SyncRequestError('UNAUTHENTICATED', 'Sign in first.');
      }
      const expected = c.req.header(ACCOUNT_HEADER);
      if (expected !== undefined && expected !== session.account.accountId) {
        throw new SyncRequestError('UNAUTHENTICATED', 'Signed in to a different account.');
      }
      services.throttle(session.account.accountId, action);
      for (const cookie of session.setCookies) {
        c.header('set-cookie', cookie, { append: true });
      }
      c.set('account', session.account);
      await next();
    });

  return new Hono<Env>()
    .get('/api/auth-config', (c) => c.json(services.authMethods, 200))
    .get('/api/account', requireAccount('sync'), (c) => c.json(c.var.account, 200))
    .post(
      '/api/sync/push',
      requireJson,
      requireAccount('sync'),
      limitBody(MAX_PUSH_BODY_BYTES),
      message<SyncPushRequest, SyncPushEnvelope>(parseSyncPushRequest),
      async (c) => c.json(await services.push(c.var.account.accountId, c.req.valid('json')), 200),
    )
    .post(
      '/api/sync/pull',
      requireJson,
      requireAccount('sync'),
      limitBody(MAX_SMALL_BODY_BYTES),
      message<SyncPullRequest, SyncPullRequest>(parseSyncPullRequest),
      async (c) => c.json(await services.pull(c.var.account.accountId, c.req.valid('json')), 200),
    )
    .post(
      '/api/account/export',
      requireJson,
      requireAccount('account-data'),
      limitBody(MAX_SMALL_BODY_BYTES),
      message<AccountExportRequest, AccountExportRequest>(parseExportRequest),
      async (c) => c.json(await services.exportAccount(c.var.account.accountId), 200),
    )
    .post(
      '/api/account/delete',
      requireJson,
      requireAccount('account-data'),
      limitBody(MAX_SMALL_BODY_BYTES),
      message<AccountDeletionRequest, AccountDeletionRequest>(parseAccountDeletionRequest),
      async (c) => {
        const { accountId } = c.var.account;
        if (c.req.valid('json').confirmAccountId !== accountId) {
          throw new SyncRequestError(
            'INVALID_REQUEST',
            'confirmAccountId is not the signed-in account.',
          );
        }
        const deletion = await services.deleteAccount(accountId);
        c.header('set-cookie', undefined);
        for (const cookie of await services.expireSessionCookies()) {
          c.header('set-cookie', cookie, { append: true });
        }
        return c.json(deletion, 200);
      },
    );
}

/** For `hc<SyncApi>()`; import it with `import type`. */
export type SyncApi = ReturnType<typeof createSyncApi>;
