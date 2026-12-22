import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../src/db/database.ts';
import * as schema from '../src/db/schema.ts';
import { ORIGIN, openTestDatabase, startTestApp, TestBrowser } from './fixtures.ts';

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await openTestDatabase());
});
afterAll(() => close());

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest();
const base64url = (data: Uint8Array) => Buffer.from(data).toString('base64url');

/** An ES256 authenticator, just enough of WebAuthn to answer the server's challenges. */
function createAuthenticator(rpId: string, origin: string) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' });
  const id = randomBytes(16);
  let uses = 0;
  const clientData = (type: string, challenge: string) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const authenticatorData = (flags: number, attested = Buffer.alloc(0)) => {
    uses += 1;
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(uses);
    return Buffer.concat([sha256(rpId), Buffer.from([flags]), counter, attested]);
  };
  const credential = (response: Record<string, string>) => ({
    id: base64url(id),
    rawId: base64url(id),
    type: 'public-key',
    clientExtensionResults: {},
    response,
  });
  return {
    register(challenge: string) {
      const coseKey = Buffer.concat([
        Buffer.from('a5010203262001215820', 'hex'),
        Buffer.from(jwk.x as string, 'base64url'),
        Buffer.from('225820', 'hex'),
        Buffer.from(jwk.y as string, 'base64url'),
      ]);
      const attested = Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, coseKey]);
      const data = authenticatorData(0x45, attested);
      // { fmt: 'none', attStmt: {}, authData: <bytes> } in CBOR.
      const attestationObject = Buffer.concat([
        Buffer.from('a3', 'hex'),
        Buffer.from('63666d74646e6f6e65', 'hex'),
        Buffer.from('6761747453746d74a0', 'hex'),
        Buffer.from('686175746844617461', 'hex'),
        Buffer.from([0x58, data.length]),
        data,
      ]);
      return credential({
        clientDataJSON: base64url(clientData('webauthn.create', challenge)),
        attestationObject: base64url(attestationObject),
      });
    },
    authenticate(challenge: string) {
      const clientDataJSON = clientData('webauthn.get', challenge);
      const data = authenticatorData(0x05);
      const signature = sign('sha256', Buffer.concat([data, sha256(clientDataJSON)]), privateKey);
      return credential({
        clientDataJSON: base64url(clientDataJSON),
        authenticatorData: base64url(data),
        signature: base64url(signature),
      });
    },
  };
}

describe('passkeys', () => {
  const challengeOf = async (response: Response) => {
    expect(response.status).toBe(200);
    return ((await response.json()) as { challenge: string }).challenge;
  };

  it('are added to an account and then sign in on their own', async () => {
    const server = startTestApp(db);
    const authenticator = createAuthenticator('localhost', ORIGIN);
    const browser = new TestBrowser(server);
    const { accountId } = await browser.signUp();
    const toRegister = await challengeOf(
      await browser.fetch('/api/auth/passkey/generate-register-options'),
    );
    const registered = await browser.post('/api/auth/passkey/verify-registration', {
      response: authenticator.register(toRegister),
      name: 'test key',
    });
    expect(registered.status).toBe(200);
    expect(
      await db.select().from(schema.passkey).where(eq(schema.passkey.userId, accountId)),
    ).toHaveLength(1);

    const visitor = new TestBrowser(server);
    const toSign = await challengeOf(
      await visitor.fetch('/api/auth/passkey/generate-authenticate-options'),
    );
    const answer = authenticator.authenticate(toSign);
    expect(
      (await visitor.post('/api/auth/passkey/verify-authentication', { response: answer })).status,
    ).toBe(200);
    expect(await (await visitor.fetch('/api/account')).json()).toMatchObject({ accountId });

    // The challenge is used up.
    const replay = new TestBrowser(server);
    expect(
      (await replay.post('/api/auth/passkey/verify-authentication', { response: answer })).ok,
    ).toBe(false);
  });

  it('made on another site are refused', async () => {
    const browser = new TestBrowser(startTestApp(db));
    await browser.signUp();
    const challenge = await challengeOf(
      await browser.fetch('/api/auth/passkey/generate-register-options'),
    );
    const foreign = createAuthenticator('localhost', 'https://evil.example');
    const response = await browser.post('/api/auth/passkey/verify-registration', {
      response: foreign.register(challenge),
    });
    expect(response.ok).toBe(false);
  });
});
