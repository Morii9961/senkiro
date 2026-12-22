import {
  type AccountDeletionResponse,
  type AccountExportResponse,
  asSyncCursor,
  type SyncErrorResponse,
  type SyncPullResponse,
  type SyncPushResponse,
} from '@senkiro/contracts';
import { parseJourneyJson } from '@senkiro/local-db';
import { eq, sql } from 'drizzle-orm';
import { hc } from 'hono/client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Database } from '../src/db/database.ts';
import * as schema from '../src/db/schema.ts';
import type { SyncApi } from '../src/rpc.ts';
import {
  API_URL,
  fakeEmail,
  fakePassword,
  openTestDatabase,
  rideId,
  rideOp,
  ridePayload,
  startTestApp,
  TestBrowser,
} from './fixtures.ts';

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await openTestDatabase());
});
afterAll(() => close());
afterEach(() => vi.restoreAllMocks());

const push = (browser: TestBrowser, ops: unknown[], headers?: Record<string, string>) =>
  browser.post('/api/sync/push', { protocolVersion: 1, deviceId: 'device-a', ops }, headers);
const pull = (browser: TestBrowser, cursor: string | null = null) =>
  browser.post('/api/sync/pull', { protocolVersion: 1, deviceId: 'device-b', cursor, limit: 500 });
const exportAll = (browser: TestBrowser) =>
  browser.post('/api/account/export', { protocolVersion: 1 });
const remove = (browser: TestBrowser, confirmAccountId: string) =>
  browser.post('/api/account/delete', { protocolVersion: 1, confirmAccountId });
const errorOf = async (response: Response) =>
  [response.status, ((await response.json()) as SyncErrorResponse).error.code] as const;

describe('sessions', () => {
  it('sign up, out and in again with a cookie that scripts cannot read', async () => {
    const server = startTestApp(db, { auth: { publicUrl: 'https://api.example.test' } });
    const browser = new TestBrowser(server);
    const { response, email, password, accountId } = await browser.signUp();
    const cookie = response.headers.getSetCookie().find((c) => c.includes('session_token')) ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Secure/i);
    expect(await (await browser.fetch('/api/account')).json()).toEqual({ accountId, email });

    expect((await browser.post('/api/auth/sign-out', {})).status).toBe(200);
    expect(await errorOf(await browser.fetch('/api/account'))).toEqual([401, 'UNAUTHENTICATED']);
    const wrong = await browser.post('/api/auth/sign-in/email', {
      email,
      password: `${password}x`,
    });
    expect(wrong.status).toBe(401);
    expect((await browser.post('/api/auth/sign-in/email', { email, password })).status).toBe(200);
    expect((await browser.fetch('/api/account')).status).toBe(200);
  });

  it('store no profile, address or browser, and only a hash of the password', async () => {
    const { accountId, password } = await new TestBrowser(startTestApp(db)).signUp();
    const [user] = await db.select().from(schema.user).where(eq(schema.user.id, accountId));
    expect(user).toMatchObject({ name: '', image: null });
    const [session] = await db
      .select()
      .from(schema.session)
      .where(eq(schema.session.userId, accountId));
    expect([session?.ipAddress, session?.userAgent].filter(Boolean)).toEqual([]);
    const [account] = await db
      .select()
      .from(schema.account)
      .where(eq(schema.account.userId, accountId));
    expect(account?.password).toBeTruthy();
    expect(account?.password).not.toContain(password);
  });

  it('refuse sign-up when the operator closed it', async () => {
    const server = startTestApp(db, { auth: { allowSignUp: false } });
    const browser = new TestBrowser(server);
    const response = await browser.post('/api/auth/sign-up/email', {
      email: fakeEmail(),
      password: fakePassword(),
      name: '',
    });
    expect(response.ok).toBe(false);
    expect(await (await browser.fetch('/api/auth-config')).json()).toMatchObject({ signUp: false });
  });

  it('offer an OAuth provider only when it is configured', async () => {
    const start = (server: ReturnType<typeof startTestApp>) =>
      new TestBrowser(server).post('/api/auth/sign-in/social', { provider: 'github' });
    const without = startTestApp(db);
    expect(await (await new TestBrowser(without).fetch('/api/auth-config')).json()).toEqual({
      signUp: true,
      emailAndPassword: true,
      passkey: true,
      oauth: [],
    });
    expect((await start(without)).ok).toBe(false);
    const configured = startTestApp(db, {
      auth: { oauth: { github: { clientId: 'fake-id', clientSecret: fakePassword() } } },
    });
    expect(
      await (await new TestBrowser(configured).fetch('/api/auth-config')).json(),
    ).toMatchObject({ oauth: ['github'] });
    const { url } = (await (await start(configured)).json()) as { url: string };
    expect(new URL(url).host).toBe('github.com');
  });
});

describe('requests', () => {
  it('need a session on every account route', async () => {
    const browser = new TestBrowser(startTestApp(db));
    for (const response of [
      await browser.fetch('/api/account'),
      await push(browser, []),
      await pull(browser),
      await exportAll(browser),
      await remove(browser, 'x'),
    ]) {
      expect(await errorOf(response)).toEqual([401, 'UNAUTHENTICATED']);
    }
    browser.cookies.set('senkiro.session_token', 'forged.token');
    expect(await errorOf(await pull(browser))).toEqual([401, 'UNAUTHENTICATED']);
  });

  it('are answered with the contract errors', async () => {
    const browser = new TestBrowser(startTestApp(db));
    await browser.signUp();
    const post = (body: unknown, headers?: Record<string, string>) =>
      browser.post('/api/sync/pull', body, headers);
    const valid = { protocolVersion: 1, deviceId: 'd', cursor: null, limit: 1 };
    expect((await post(valid)).status).toBe(200);
    for (const [body, expected] of [
      [{ ...valid, protocolVersion: 2 }, [409, 'PROTOCOL_MISMATCH']],
      [{ ...valid, protocolVersion: undefined }, [400, 'INVALID_REQUEST']],
      [{ ...valid, limit: 501 }, [400, 'INVALID_REQUEST']],
      [{ ...valid, extra: 1 }, [400, 'INVALID_REQUEST']],
      [{ ...valid, cursor: '1-0-node' }, [400, 'INVALID_REQUEST']],
      [{ ...valid, cursor: asSyncCursor('unknown') }, [409, 'INVALID_CURSOR']],
      [{ ...valid, deviceId: 'nul\0' }, [400, 'INVALID_REQUEST']],
      ['{"protocolVersion":1', [400, 'INVALID_REQUEST']],
      ['null', [400, 'INVALID_REQUEST']],
    ] as const) {
      expect(await errorOf(await post(body)), JSON.stringify(body)).toEqual(expected);
    }
    expect(await errorOf(await post(valid, { 'content-type': 'text/plain' }))).toEqual([
      415,
      'INVALID_REQUEST',
    ]);
    expect(await errorOf(await browser.fetch('/api/nowhere'))).toEqual([404, 'INVALID_REQUEST']);
    expect(await errorOf(await post({ ...valid, deviceId: 'x'.repeat(70_000) }))).toEqual([
      413,
      'INVALID_REQUEST',
    ]);
    expect(
      await errorOf(await push(browser, [{ opId: 'big', payloadJson: 'x'.repeat(9_000_000) }])),
    ).toEqual([413, 'INVALID_REQUEST']);
    expect(await errorOf(await push(browser, Array(201).fill({ opId: 'x' })))).toEqual([
      400,
      'INVALID_REQUEST',
    ]);
  });

  it('carry the largest legal operation', async () => {
    const browser = new TestBrowser(startTestApp(db));
    await browser.signUp();
    const id = rideId('large');
    const base = JSON.stringify(ridePayload(id, { notes: '' })).length;
    const payloadJson = JSON.stringify(ridePayload(id, { notes: '駅'.repeat(1_000_000 - base) }));
    expect(payloadJson).toHaveLength(1_000_000);
    const response = await push(browser, [rideOp({ entityId: id, payloadJson })]);
    expect(((await response.json()) as SyncPushResponse).results[0]?.status).toBe('accepted');
    const { ops } = (await (await pull(browser)).json()) as SyncPullResponse;
    expect(ops[0]?.payloadJson === payloadJson).toBe(true);
  });

  it('from other origins are refused, and only trusted ones may read answers', async () => {
    const server = startTestApp(db);
    const browser = new TestBrowser(server);
    await browser.signUp();
    const allowed = await browser.fetch('/api/account');
    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect(allowed.headers.get('access-control-allow-credentials')).toBe('true');
    expect(allowed.headers.get('cache-control')).toBe('no-store');

    const evil = new TestBrowser(server, 'https://evil.example');
    for (const [name, value] of browser.cookies) {
      evil.cookies.set(name, value);
    }
    const refused = await push(evil, [rideOp()]);
    expect(refused.headers.get('access-control-allow-origin')).toBeNull();
    expect(await errorOf(refused)).toEqual([403, 'INVALID_REQUEST']);
    expect((await evil.post('/api/auth/sign-out', {})).ok).toBe(false);
    expect((await browser.fetch('/api/account')).status).toBe(200);
  });

  it('are limited per address and per account, and say when to come back', async () => {
    const limited = async (limits: Parameters<typeof startTestApp>[1]) => {
      const browser = new TestBrowser(startTestApp(db, limits));
      await browser.signUp();
      const statuses: number[] = [];
      let last = new Response();
      for (let index = 0; index < 4; index += 1) {
        last = await pull(browser);
        statuses.push(last.status);
      }
      expect(Number(last.headers.get('retry-after'))).toBeGreaterThan(0);
      return statuses;
    };
    expect(await limited({ limits: { syncPerAccount: { max: 2, windowMs: 60_000 } } })).toEqual([
      200, 200, 429, 429,
    ]);
    // The sign-up is the first request from this address.
    expect(await limited({ limits: { perIp: { max: 3, windowMs: 60_000 } } })).toEqual([
      200, 200, 429, 429,
    ]);
    const guesses = new TestBrowser(
      startTestApp(db, { auth: { authRateLimit: { max: 3, windowSeconds: 60 } } }),
    );
    const body = { email: fakeEmail(), password: fakePassword() };
    const statuses: number[] = [];
    for (let index = 0; index < 5; index += 1) {
      statuses.push((await guesses.post('/api/auth/sign-in/email', body)).status);
    }
    expect(statuses).toEqual([401, 401, 401, 429, 429]);
  });
});

describe('accounts', () => {
  it('cannot read or write each other', async () => {
    const server = startTestApp(db);
    const [alice, bob] = [new TestBrowser(server), new TestBrowser(server)];
    const { accountId: aliceId } = await alice.signUp();
    const { accountId: bobId } = await bob.signUp();
    const op = rideOp();
    await push(alice, [op]);
    expect(((await (await pull(bob)).json()) as SyncPullResponse).ops).toEqual([]);
    const { nextCursor } = (await (await pull(alice)).json()) as SyncPullResponse;
    expect(await errorOf(await pull(bob, nextCursor))).toEqual([409, 'INVALID_CURSOR']);
    expect((await exportAll(bob)).status).toBe(200);
    const { backup } = (await (await exportAll(bob)).json()) as AccountExportResponse;
    expect(parseJourneyJson(backup.text).opLog).toEqual([]);
    expect(await errorOf(await remove(bob, aliceId))).toEqual([400, 'INVALID_REQUEST']);

    // Another tab signed in to a different account; this one still means the old account.
    const headers = { 'x-senkiro-account': bobId };
    expect(await errorOf(await push(alice, [rideOp()], headers))).toEqual([401, 'UNAUTHENTICATED']);
    expect(((await (await pull(alice)).json()) as SyncPullResponse).ops).toHaveLength(1);
  });

  it('export everything as a backup that the local database accepts', async () => {
    const browser = new TestBrowser(startTestApp(db));
    const client = hc<SyncApi>(API_URL, { fetch: browser.fetch });
    const { accountId, email } = await browser.signUp();
    const [kept, gone] = [rideId('kept'), rideId('gone')];
    const ops = [
      rideOp({ entityId: kept }),
      rideOp({ entityId: gone }),
      rideOp({
        entityId: kept,
        payloadJson: JSON.stringify(ridePayload(kept, { notes: 'edited' })),
      }),
      rideOp({ entityId: gone, op: 'delete' }),
    ];
    await client.api.sync.push.$post({
      json: { protocolVersion: 1, deviceId: 'device-a', ops },
    });
    const response = await client.api.account.export.$post({ json: { protocolVersion: 1 } });
    const data = (await response.json()) as AccountExportResponse;
    expect(data.account).toMatchObject({ accountId, email });
    expect(data.devices.map(({ deviceId }) => deviceId)).toEqual(['device-a']);
    const backup = parseJourneyJson(data.backup.text);
    expect(backup.rides).toEqual([ridePayload(kept, { notes: 'edited' }).ride]);
    expect(backup.opLog.map(({ opId }) => opId).sort()).toEqual(ops.map(({ opId }) => opId).sort());
  });

  it('are deleted completely, and the same address starts from nothing', async () => {
    const server = startTestApp(db);
    const [browser, other, neighbour] = [0, 1, 2].map(() => new TestBrowser(server)) as [
      TestBrowser,
      TestBrowser,
      TestBrowser,
    ];
    const { accountId, email, password } = await browser.signUp();
    await neighbour.signUp();
    await push(neighbour, [rideOp()]);
    await other.post('/api/auth/sign-in/email', { email, password });
    const op = rideOp();
    await push(browser, [op, rideOp({ op: 'delete', entityId: op.entityId })]);
    const { nextCursor } = (await (await pull(browser)).json()) as SyncPullResponse;
    await browser.fetch('/api/auth/passkey/generate-register-options');
    await db.insert(schema.passkey).values({
      id: crypto.randomUUID(),
      publicKey: 'x',
      userId: accountId,
      credentialID: 'x',
      counter: 0,
      deviceType: 'x',
      backedUp: false,
    });

    const response = await remove(browser, accountId);
    expect(response.status).toBe(200);
    expect((await response.json()) as AccountDeletionResponse).toMatchObject({
      accountId,
      deletedOps: 2,
    });
    expect([...browser.cookies.keys()]).not.toContain('senkiro.session_token');
    expect(await errorOf(await pull(other))).toEqual([401, 'UNAUTHENTICATED']);
    // Any table: nothing may still mention the account or its address.
    const tables = await db.execute<{ name: string }>(
      sql`select tablename as name from pg_tables where schemaname = 'public'`,
    );
    for (const { name } of (tables as unknown as { rows: { name: string }[] }).rows) {
      const rows = await db.execute(sql`select * from ${sql.identifier(name)}`);
      const text = JSON.stringify(rows);
      expect(text, name).not.toContain(accountId);
      expect(text, name).not.toContain(email);
    }
    expect(((await (await pull(neighbour)).json()) as SyncPullResponse).ops).toHaveLength(1);

    await browser.signUp(email, password);
    expect(await errorOf(await pull(browser, nextCursor))).toEqual([409, 'INVALID_CURSOR']);
    expect(((await (await pull(browser)).json()) as SyncPullResponse).ops).toEqual([]);
  });

  it('stay whole when the deletion fails at its last step', async () => {
    const server = startTestApp(db);
    const browser = new TestBrowser(server);
    const { accountId } = await browser.signUp();
    await push(browser, [rideOp(), rideOp()]);
    await db.execute(sql`create function refuse() returns trigger language plpgsql as
      $$ begin raise exception 'refused'; end $$`);
    await db.execute(
      sql`create trigger refuse before delete on auth_user for each row execute function refuse()`,
    );
    try {
      expect(await errorOf(await remove(browser, accountId))).toEqual([500, 'INTERNAL']);
    } finally {
      await db.execute(sql`drop function refuse cascade`);
    }
    expect(((await (await pull(browser)).json()) as SyncPullResponse).ops).toHaveLength(2);
  });
});

describe('logs', () => {
  it('hold no payload, address, password or token, whatever goes wrong', async () => {
    const consoles = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {}),
    );
    const server = startTestApp(db);
    const browser = new TestBrowser(server);
    const { email, password, accountId } = await browser.signUp();
    await new TestBrowser(server).signUp(email, password).catch(() => {});
    await browser.post('/api/auth/sign-in/email', { email, password: 'wrong-password' });
    await browser.fetch(`/api/auth/callback/github?code=SECRETCODE&state=SECRETSTATE`);
    const id = rideId('private');
    const secret = 'PRIVATE-NOTE';
    const op = rideOp({
      entityId: id,
      payloadJson: JSON.stringify(ridePayload(id, { notes: secret })),
    });
    await push(browser, [op]);
    // A failing statement: the driver's error quotes every parameter.
    await db.execute(
      sql`alter table sync_ops add constraint broken check (op <> 'delete') not valid`,
    );
    await db.execute(
      sql`alter table auth_user add constraint broken check (email = 'x') not valid`,
    );
    try {
      const failing = rideOp({ entityId: id, op: 'delete', payloadJson: `"${secret}"` });
      expect((await push(browser, [failing])).status).toBe(500);
      const other = fakeEmail();
      const response = await browser.post('/api/auth/sign-up/email', {
        email: other,
        password,
        name: secret,
      });
      expect(response.ok).toBe(false);
      const written = [
        ...server.lines,
        ...consoles.flatMap((spy) => spy.mock.calls.map((call) => call.map(String).join(' '))),
      ].join('\n');
      expect(written).toContain('"route":"/api/sync/push","status":500');
      expect(written).toContain('"sqlState":"23514"');
      const tokens = [...browser.cookies.values()].flatMap((value) => [
        value,
        decodeURIComponent(value).split('.')[0] as string,
      ]);
      for (const term of [
        ...[secret, 'SECRETCODE', 'SECRETSTATE', email, other, password, 'wrong-password'],
        ...[email, other].map((address) => address.split('@')[0] as string),
        ...[accountId, op.opId, id],
        ...tokens,
      ]) {
        expect(written).not.toContain(term);
      }
    } finally {
      await db.execute(sql`alter table sync_ops drop constraint broken`);
      await db.execute(sql`alter table auth_user drop constraint broken`);
    }
  });
});
