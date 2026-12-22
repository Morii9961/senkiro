import type { AuthConfig, OAuthCredentials } from './auth.ts';

export interface ServerConfig {
  databaseUrl: string;
  host: string;
  port: number;
  trustProxy: boolean;
  auth: AuthConfig;
}

/** Names the variables that are wrong and never repeats their values. */
export class ConfigError extends Error {
  constructor(issues: readonly string[]) {
    super(`Invalid configuration:\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

const isLocal = (hostname: string) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost');

export function readConfig(env: Readonly<Record<string, string | undefined>>): ServerConfig {
  const issues: string[] = [];
  // Compose passes unset variables as empty strings.
  const read = (name: string) => env[name]?.trim() || undefined;
  const required = (name: string) => {
    const value = read(name);
    if (value === undefined) {
      issues.push(`${name} is required`);
    }
    return value ?? '';
  };
  const flag = (name: string, fallback: boolean) => {
    const value = read(name);
    if (value !== undefined && value !== 'true' && value !== 'false') {
      issues.push(`${name} must be true or false`);
    }
    return value === undefined ? fallback : value === 'true';
  };
  const origin = (name: string, value: string) => {
    const url = URL.canParse(value) ? new URL(value) : null;
    if (
      url === null ||
      url.origin !== value.replace(/\/$/, '') ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal(url.hostname)))
    ) {
      issues.push(`${name} must be an https origin without a path (http only for localhost)`);
      return '';
    }
    return url.origin;
  };
  const oauth = (name: string): OAuthCredentials | undefined => {
    const clientId = read(`${name}_CLIENT_ID`);
    const clientSecret = read(`${name}_CLIENT_SECRET`);
    if (clientId !== undefined && clientSecret !== undefined) {
      return { clientId, clientSecret };
    }
    if (clientId !== undefined || clientSecret !== undefined) {
      issues.push(`${name}_CLIENT_ID and ${name}_CLIENT_SECRET belong together`);
    }
    return undefined;
  };

  const databaseUrl = required('DATABASE_URL');
  const secret = required('AUTH_SECRET');
  if (secret !== '' && (secret.length < 32 || /change|replace|example|secret/i.test(secret))) {
    issues.push('AUTH_SECRET must be at least 32 random characters');
  }
  const publicUrlText = required('PUBLIC_URL');
  const publicUrl = publicUrlText && origin('PUBLIC_URL', publicUrlText);
  const webOrigins = (read('WEB_ORIGINS') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => origin('WEB_ORIGINS', value));
  const port = Number(read('PORT') ?? '8787');
  if (!Number.isInteger(port) || port < 0 || port > 65_535) {
    issues.push('PORT must be a port number');
  }
  const hostOf = (value: string) => (value ? new URL(value).hostname : '');
  const passkeyRpId = read('PASSKEY_RP_ID') ?? hostOf(webOrigins[0] ?? publicUrl);
  for (const host of [...webOrigins, publicUrl].filter(Boolean).map(hostOf)) {
    if (host !== passkeyRpId && !host.endsWith(`.${passkeyRpId}`)) {
      issues.push(
        `PASSKEY_RP_ID must be a domain shared by PUBLIC_URL and WEB_ORIGINS; ${host} is outside it`,
      );
    }
  }
  const github = oauth('GITHUB');
  const google = oauth('GOOGLE');
  const config: ServerConfig = {
    databaseUrl,
    host: read('HOST') ?? '0.0.0.0',
    port,
    trustProxy: flag('TRUST_PROXY', false),
    auth: {
      publicUrl,
      secret,
      webOrigins,
      passkeyRpId,
      allowSignUp: flag('ALLOW_SIGN_UP', true),
      oauth: { ...(github && { github }), ...(google && { google }) },
    },
  };
  if (issues.length > 0) {
    throw new ConfigError(issues);
  }
  return config;
}
