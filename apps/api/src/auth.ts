import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import type { Database } from './db/database.ts';
import { authSchema } from './db/schema.ts';
import { type Log, redact } from './log.ts';

export const AUTH_BASE_PATH = '/api/auth';
/** Set by the server on every request it hands to Better Auth, replacing a client's value. */
export const CLIENT_IP_HEADER = 'x-senkiro-client-ip';

const DAY = 60 * 60 * 24;

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
}

export interface AuthConfig {
  /** The origin under which browsers reach this server. */
  publicUrl: string;
  secret: string;
  /** Web origins that may send the session cookie, besides `publicUrl`. */
  webOrigins: readonly string[];
  /** Domain that passkeys are bound to; changing it later makes existing ones useless. */
  passkeyRpId: string;
  allowSignUp: boolean;
  /** A provider without credentials does not exist for clients. */
  oauth: { github?: OAuthCredentials; google?: OAuthCredentials };
  authRateLimit?: { max: number; windowSeconds: number };
}

/** The parts the application uses; the inferred type names transitive packages. */
export interface Auth {
  handler(request: Request): Promise<Response>;
  api: {
    getSession(options: { headers: Headers; returnHeaders: true }): Promise<{
      headers: Headers;
      response: { user: { id: string; email: string } } | null;
    }>;
  };
  $context: Promise<{
    authCookies: Record<
      string,
      { name: string; attributes: { path?: string; secure?: boolean; domain?: string } }
    >;
  }>;
}

export function createAuth(db: Database, config: AuthConfig, log: Log): Auth {
  const { publicUrl, allowSignUp, oauth } = config;
  const origins = [...new Set([publicUrl, ...config.webOrigins])];
  const { windowSeconds = 60, max = 60 } = config.authRateLimit ?? {};
  const limit = { window: windowSeconds, max };
  const provider = (credentials: OAuthCredentials) => ({
    ...credentials,
    disableSignUp: !allowSignUp,
  });
  const auth = betterAuth({
    appName: 'SENKIRO',
    baseURL: publicUrl,
    basePath: AUTH_BASE_PATH,
    secret: config.secret,
    trustedOrigins: origins,
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema, transaction: true }),
    emailAndPassword: { enabled: true, disableSignUp: !allowSignUp, minPasswordLength: 10 },
    socialProviders: {
      ...(oauth.github && { github: provider(oauth.github) }),
      ...(oauth.google && { google: provider(oauth.google) }),
    },
    account: {
      encryptOAuthTokens: true,
      // Without a mail server no address is ever verified, so an equal address proves nothing.
      accountLinking: { disableImplicitLinking: true },
    },
    session: { expiresIn: 60 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: true,
      window: limit.window,
      max: limit.max,
      // Sign-in and sign-up have stricter built-in limits unless a test needs its own.
      ...(config.authRateLimit && {
        customRules: {
          '/sign-in/*': limit,
          '/sign-up/*': limit,
        },
      }),
    },
    advanced: { cookiePrefix: 'senkiro', ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
    plugins: [passkey({ rpID: config.passkeyRpId, rpName: 'SENKIRO', origin: origins })],
    // The account export has no place for a profile, so none is collected.
    disabledPaths: ['/update-user'],
    databaseHooks: {
      user: {
        create: { before: async (row) => ({ data: { ...row, name: '', image: null } }) },
        update: { before: async (row) => ({ data: { ...row, name: '', image: null } }) },
      },
      session: {
        create: { before: async (row) => ({ data: { ...row, ipAddress: '', userAgent: '' } }) },
      },
    },
    telemetry: { enabled: false },
    // Unexpected errors go to the application's handler, which logs them without parameters.
    onAPIError: { throw: true },
    logger: {
      level: 'warn',
      log: (level, message) => {
        log(level === 'error' ? 'error' : 'warn', 'auth', { message: redact(message) });
      },
    },
  });
  return auth as unknown as Auth;
}
