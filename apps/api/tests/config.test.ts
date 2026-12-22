import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ConfigError, readConfig } from '../src/config.ts';

const valid = {
  DATABASE_URL: 'postgres://localhost/test',
  AUTH_SECRET: randomBytes(32).toString('hex'),
  PUBLIC_URL: 'https://api.example.test',
  WEB_ORIGINS: 'https://example.test, https://www.example.test/',
  PASSKEY_RP_ID: 'example.test',
};

const issuesOf = (env: Record<string, string | undefined>) => {
  try {
    readConfig({ ...valid, ...env });
  } catch (error) {
    if (error instanceof ConfigError) {
      return error.message;
    }
    throw error;
  }
  return null;
};

describe('configuration', () => {
  it('reads a complete environment and treats empty variables as unset', () => {
    const config = readConfig({ ...valid, GITHUB_CLIENT_ID: '', GITHUB_CLIENT_SECRET: ' ' });
    expect(config).toMatchObject({ port: 8787, trustProxy: false });
    expect(config.auth).toMatchObject({
      publicUrl: 'https://api.example.test',
      webOrigins: ['https://example.test', 'https://www.example.test'],
      allowSignUp: true,
      oauth: {},
    });
  });

  it('defaults the passkey domain to the web application', () => {
    const env = { ...valid, PASSKEY_RP_ID: undefined, PUBLIC_URL: 'http://localhost:8787' };
    expect(readConfig({ ...env, WEB_ORIGINS: '' }).auth.passkeyRpId).toBe('localhost');
    expect(readConfig({ ...env, WEB_ORIGINS: 'http://localhost:5173' }).auth.passkeyRpId).toBe(
      'localhost',
    );
  });

  it.each([
    [{ DATABASE_URL: undefined }, 'DATABASE_URL'],
    [{ AUTH_SECRET: 'short' }, 'AUTH_SECRET'],
    [{ AUTH_SECRET: 'replace-me-with-openssl-rand-hex-32' }, 'AUTH_SECRET'],
    [{ PUBLIC_URL: 'http://api.example.test' }, 'PUBLIC_URL'],
    [{ PUBLIC_URL: 'https://api.example.test/path' }, 'PUBLIC_URL'],
    [{ WEB_ORIGINS: '*' }, 'WEB_ORIGINS'],
    [{ PASSKEY_RP_ID: 'other.test' }, 'PASSKEY_RP_ID'],
    [{ GOOGLE_CLIENT_ID: 'only-half' }, 'GOOGLE_CLIENT_SECRET'],
    [{ ALLOW_SIGN_UP: 'nope' }, 'ALLOW_SIGN_UP'],
    [{ PORT: 'http' }, 'PORT'],
  ])('names what is wrong in %o without repeating a value', (env, name) => {
    const message = issuesOf(env);
    expect(message).toContain(name);
    expect(message).not.toContain(valid.AUTH_SECRET);
  });
});
