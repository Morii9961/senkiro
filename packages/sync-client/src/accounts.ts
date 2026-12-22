import { exchange, type HttpOptions, retryAfterMs } from './http.ts';
import { SyncTransportError } from './transport.ts';

/** What the server offers. Show nothing else: a method missing here does not work. */
export interface AuthMethods {
  signUp: boolean;
  emailAndPassword: boolean;
  passkey: boolean;
  /** Providers for `startOAuth`, e.g. `github`. */
  oauth: readonly string[];
}

export type AccountErrorReason =
  | 'invalid-credentials'
  | 'email-taken'
  | 'invalid-email'
  | 'password-too-short'
  | 'password-too-long'
  | 'sign-up-disabled'
  | 'rate-limited'
  | 'offline'
  | 'server';

export class AccountError extends Error {
  readonly reason: AccountErrorReason;
  readonly retryAfterMs: number | null;

  constructor(reason: AccountErrorReason, message: string, retryAfter: number | null = null) {
    super(message);
    this.name = 'AccountError';
    this.reason = reason;
    this.retryAfterMs = retryAfter;
  }
}

const REASONS: Readonly<Record<string, AccountErrorReason>> = {
  INVALID_EMAIL_OR_PASSWORD: 'invalid-credentials',
  USER_ALREADY_EXISTS: 'email-taken',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'email-taken',
  INVALID_EMAIL: 'invalid-email',
  VALIDATION_ERROR: 'invalid-email',
  PASSWORD_TOO_SHORT: 'password-too-short',
  PASSWORD_TOO_LONG: 'password-too-long',
  EMAIL_PASSWORD_SIGN_UP_DISABLED: 'sign-up-disabled',
};

export interface Credentials {
  email: string;
  password: string;
}

/**
 * Signing in and out. The session is a cookie for the API's origin, so the page and the API
 * must be on the same site. Passkeys need the browser's own dialog and stay with
 * `@better-auth/passkey/client`, pointed at the same `baseUrl`.
 *
 * Methods reject with `AccountError`. Signing out keeps the journey and what is known about
 * the account, so signing in again goes on where the last sync ended.
 */
export function createAccountClient(options: HttpOptions) {
  const send = options.fetch ?? ((input: string, init?: RequestInit) => fetch(input, init));

  async function request(path: string, json?: unknown): Promise<Record<string, unknown>> {
    const url = new URL(path, options.baseUrl).href;
    const answer = await exchange(options, (init) =>
      send(
        url,
        json === undefined
          ? init
          : {
              ...init,
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(json),
            },
      ),
    ).catch((error: unknown) => {
      throw error instanceof SyncTransportError
        ? new AccountError('offline', error.message)
        : error;
    });
    const { status, headers } = answer;
    const body = (answer.body ?? {}) as Record<string, unknown>;
    if (status === 200) {
      return body;
    }
    const message = typeof body.message === 'string' ? body.message : `Status ${status}.`;
    if (status === 429) {
      throw new AccountError('rate-limited', message, retryAfterMs(headers));
    }
    throw new AccountError(REASONS[String(body.code)] ?? 'server', message);
  }

  return {
    async getAuthMethods(): Promise<AuthMethods> {
      const { signUp, emailAndPassword, passkey, oauth } = await request('/api/auth-config');
      return {
        signUp: signUp === true,
        emailAndPassword: emailAndPassword === true,
        passkey: passkey === true,
        oauth: Array.isArray(oauth) ? oauth.filter((id) => typeof id === 'string') : [],
      };
    },
    async signUp({ email, password }: Credentials): Promise<void> {
      // The server keeps no names; its accounts library insists on the field.
      await request('/api/auth/sign-up/email', { email, password, name: '' });
    },
    async signIn({ email, password }: Credentials): Promise<void> {
      await request('/api/auth/sign-in/email', { email, password });
    },
    async signOut(): Promise<void> {
      await request('/api/auth/sign-out', {});
    },
    /** The provider's page to send the browser to. It comes back to `returnTo`, signed in. */
    async startOAuth(provider: string, returnTo: string): Promise<string> {
      const { url } = await request('/api/auth/sign-in/social', {
        provider,
        callbackURL: returnTo,
        errorCallbackURL: returnTo,
        disableRedirect: true,
      });
      if (typeof url !== 'string') {
        throw new AccountError('server', 'The server named no page to continue on.');
      }
      return url;
    },
  };
}

export type AccountClient = ReturnType<typeof createAccountClient>;
