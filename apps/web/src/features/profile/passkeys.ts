/**
 * Passkeys through the browser's own dialog, with `@better-auth/passkey/client`. Only its two
 * ceremonies are needed, so they get a plain `fetch` in place of the whole Better Auth client.
 */
import { passkeyClient } from '@better-auth/passkey/client';

export type PasskeyFailure = 'cancelled' | 'already-registered' | 'sign-in-again' | 'failed';

export class PasskeyError extends Error {
  readonly reason: PasskeyFailure;

  constructor(reason: PasskeyFailure, message: string) {
    super(message);
    this.name = 'PasskeyError';
    this.reason = reason;
  }
}

const REASONS: Readonly<Record<string, PasskeyFailure>> = {
  AUTH_CANCELLED: 'cancelled',
  ERROR_CEREMONY_ABORTED: 'cancelled',
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED: 'already-registered',
  SESSION_NOT_FRESH: 'sign-in-again',
};

interface RequestOptions {
  method?: string;
  query?: Record<string, string>;
  body?: unknown;
}

function authFetch(baseUrl: string) {
  return async (path: string, { method = 'GET', query, body }: RequestOptions = {}) => {
    const url = new URL(`/api/auth${path}`, baseUrl);
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, value);
    }
    try {
      const response = await fetch(url, {
        method,
        credentials: 'include',
        ...(body === undefined
          ? {}
          : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
      });
      const { status, statusText } = response;
      const answer: unknown = await response.json().catch(() => null);
      return response.ok
        ? { data: answer, error: null }
        : { data: null, error: { ...(answer as object | null), status, statusText } };
    } catch {
      return { data: null, error: { status: 0, statusText: 'offline', message: 'No answer.' } };
    }
  };
}

type Plugin = ReturnType<typeof passkeyClient>;
type Fetch = Parameters<Plugin['getActions']>[0];
type Store = Parameters<Plugin['getActions']>[1];

export const passkeysAvailable = (): boolean => typeof PublicKeyCredential === 'function';

export function createPasskeys(baseUrl: string) {
  const actions = passkeyClient().getActions(
    authFetch(baseUrl) as unknown as Fetch,
    { notify: () => undefined } as unknown as Store,
  );
  async function settle(ceremony: Promise<{ error: object | null }>): Promise<void> {
    const { error } = await ceremony;
    if (error !== null) {
      const { code, message } = error as { code?: string; message?: string };
      throw new PasskeyError(REASONS[code ?? ''] ?? 'failed', message ?? 'The passkey failed.');
    }
  }
  return {
    signIn: () => settle(actions.signIn.passkey()),
    /** Adds a passkey to the signed-in account. */
    add: () => settle(actions.passkey.addPasskey()),
  };
}
