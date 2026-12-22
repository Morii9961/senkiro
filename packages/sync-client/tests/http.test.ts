import { asSyncCursor } from '@senkiro/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAccountClient, createHttpTransport, createSyncClient } from '../src/index.ts';
import { API_URL, newCredentials, openDevice, startServer, type TestServer } from './fixtures.ts';

const answering = (body: string, status: number, headers: Record<string, string> = {}) =>
  (async () => new Response(body, { status, headers })) as typeof fetch;
const error = (code: string) => JSON.stringify({ error: { code, message: 'because' } });
const PULL = { protocolVersion: 1, deviceId: 'device', cursor: null, limit: 1 } as const;

describe('HTTP transport', () => {
  it.each([
    ['rate-limited', error('INTERNAL'), 429, { 'retry-after': '7' }, 7000],
    ['server', error('INTERNAL'), 500, {}, null],
    ['server', error('INVALID_REQUEST'), 403, {}, null],
    ['server', '<html>gateway</html>', 502, {}, null],
    ['invalid-request', error('INVALID_REQUEST'), 400, {}, null],
    ['too-large', error('INVALID_REQUEST'), 413, {}, null],
    ['protocol-mismatch', error('PROTOCOL_MISMATCH'), 400, {}, null],
    ['invalid-cursor', error('INVALID_CURSOR'), 409, {}, null],
    ['signed-out', error('UNAUTHENTICATED'), 401, {}, null],
    // A captive portal, or an address that serves the web page.
    ['invalid-response', '<html>welcome</html>', 200, {}, null],
    ['invalid-response', '{"ops":[],"nextCursor":null,"hasMore":true}', 200, {}, null],
  ] as const)('reports %s for %s with status %i', async (reason, body, status, headers, wait) => {
    const transport = createHttpTransport({
      baseUrl: API_URL,
      fetch: answering(body, status, headers),
    });
    await expect(transport.pull('account', PULL)).rejects.toMatchObject({
      reason,
      retryAfterMs: wait,
    });
  });

  it('gives up on a server that never answers', async () => {
    const hanging = ((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as typeof fetch;
    const transport = createHttpTransport({ baseUrl: API_URL, fetch: hanging, timeoutMs: 20 });
    await expect(transport.getAccount()).rejects.toMatchObject({ reason: 'offline' });
  });

  it('sends the cookie, the account and the cursor', async () => {
    let request: Request | undefined;
    let credentials: string | undefined;
    const transport = createHttpTransport({
      baseUrl: API_URL,
      fetch: (async (input, init) => {
        credentials = init?.credentials;
        request = new Request(input, init);
        return Response.json({ ops: [], nextCursor: 'c1_x', hasMore: false });
      }) as typeof fetch,
    });
    await transport.pull('account', { ...PULL, cursor: asSyncCursor('c1_x') });
    expect(credentials).toBe('include');
    expect(request?.headers.get('x-senkiro-account')).toBe('account');
    expect(await request?.json()).toEqual({ ...PULL, cursor: 'c1_x' });
  });

  it('turns failures of a sync into outcomes', async () => {
    const { driver, close } = await openDevice({} as TestServer);
    const client = createSyncClient({
      driver,
      transport: createHttpTransport({
        baseUrl: API_URL,
        fetch: answering(error('INTERNAL'), 429, { 'retry-after': '3' }),
      }),
    });
    expect(await client.sync()).toEqual({
      status: 'failed',
      reason: 'rate-limited',
      message: 'because',
      retryAfterMs: 3000,
    });
    await close();
  });
});

describe('accounts', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await startServer();
  });
  afterAll(() => server.close());

  it('signs up, out and in again, and explains what went wrong', async () => {
    const { accounts, transport } = await openDevice(server);
    const { email, password } = newCredentials();
    expect(await accounts.getAuthMethods()).toEqual({
      signUp: true,
      emailAndPassword: true,
      passkey: true,
      oauth: [],
    });
    const reasonOf = (attempt: Promise<unknown>) =>
      attempt.then(
        () => null,
        ({ reason }: { reason: string }) => reason,
      );
    expect(await reasonOf(accounts.signUp({ email, password: 'short' }))).toBe(
      'password-too-short',
    );
    expect(await reasonOf(accounts.signUp({ email, password: 'x'.repeat(200) }))).toBe(
      'password-too-long',
    );
    expect(await reasonOf(accounts.signUp({ email: 'nobody', password }))).toBe('invalid-email');
    expect(await reasonOf(accounts.signUp({ email, password }))).toBeNull();
    expect(await transport.getAccount()).toMatchObject({ email });
    await accounts.signOut();
    expect(await transport.getAccount()).toBeNull();
    expect(await reasonOf(accounts.signUp({ email, password }))).toBe('email-taken');
    expect(await reasonOf(accounts.signIn({ email, password: `${password}x` }))).toBe(
      'invalid-credentials',
    );
    expect(await reasonOf(accounts.signIn({ email, password }))).toBeNull();
    expect(await transport.getAccount()).toMatchObject({ email });
    expect(await reasonOf(accounts.startOAuth('github', API_URL))).toBe('server');
  });

  it('names the page of an OAuth provider the server is set up for', async () => {
    const configured = await startServer({ github: { clientId: 'test-id', clientSecret: 'x' } });
    const { accounts } = await openDevice(configured);
    expect((await accounts.getAuthMethods()).oauth).toEqual(['github']);
    const url = new URL(await accounts.startOAuth('github', `${API_URL}/account`));
    expect([url.host, url.searchParams.get('client_id')]).toEqual(['github.com', 'test-id']);
    await configured.close();
  });

  it('reports a server that cannot be reached or closes registration', async () => {
    const offline = createAccountClient({
      baseUrl: API_URL,
      fetch: (async () => {
        throw new TypeError('fetch failed');
      }) as typeof fetch,
    });
    await expect(offline.signIn(newCredentials())).rejects.toMatchObject({ reason: 'offline' });
    const closed = createAccountClient({
      baseUrl: API_URL,
      fetch: answering('{"code":"EMAIL_PASSWORD_SIGN_UP_DISABLED","message":"Closed."}', 400),
    });
    await expect(closed.signUp(newCredentials())).rejects.toMatchObject({
      reason: 'sign-up-disabled',
    });
  });
});
