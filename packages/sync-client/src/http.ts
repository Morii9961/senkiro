import type { SyncApi } from '@senkiro/api/rpc';
import {
  ContractViolationError,
  parseSyncPullResponse,
  parseSyncPushResponse,
  SYNC_PROTOCOL_VERSION,
  type SyncErrorResponse,
} from '@senkiro/contracts';
import { hc } from 'hono/client';
import { type SyncTransport, SyncTransportError } from './transport.ts';

export interface HttpOptions {
  /** Origin of the API, e.g. `https://api.example.org`. */
  baseUrl: string;
  /** Defaults to the platform's `fetch`. */
  fetch?: typeof fetch;
  /** Until the whole answer has arrived. */
  timeoutMs?: number;
}

/** The same name as in `@senkiro/api/rpc`, which is imported as a type only. */
const ACCOUNT_HEADER = 'x-senkiro-account';

/** Sends one request with the session cookie; `offline` when no complete answer arrives. */
export async function exchange(
  { timeoutMs = 60_000 }: Pick<HttpOptions, 'timeoutMs'>,
  send: (init: RequestInit) => Promise<Pick<Response, 'status' | 'headers' | 'text'>>,
): Promise<{ status: number; headers: Headers; body: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let status: number;
  let headers: Headers;
  let text: string;
  try {
    const response = await send({ credentials: 'include', signal: controller.signal });
    ({ status, headers } = response);
    text = await response.text();
  } catch (cause) {
    throw new SyncTransportError('offline', 'The server did not answer.', { cause });
  } finally {
    clearTimeout(timer);
  }
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not from the API, unless empty. The status decides what it means.
  }
  return { status, headers, body };
}

export function retryAfterMs(headers: Headers): number | null {
  const seconds = Number(headers.get('retry-after') ?? headers.get('x-retry-after') ?? Number.NaN);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

function failure(status: number, headers: Headers, body: unknown): SyncTransportError {
  const error = (body as Partial<SyncErrorResponse> | null)?.error;
  const message = error?.message ?? `The server answered with status ${status}.`;
  if (status === 429) {
    return new SyncTransportError('rate-limited', message, { retryAfterMs: retryAfterMs(headers) });
  }
  if (status === 413) {
    return new SyncTransportError('too-large', message);
  }
  switch (error?.code) {
    case 'UNAUTHENTICATED':
      return new SyncTransportError('signed-out', message);
    case 'INVALID_CURSOR':
      return new SyncTransportError('invalid-cursor', message);
    case 'PROTOCOL_MISMATCH':
      return new SyncTransportError('protocol-mismatch', message);
    case 'INVALID_REQUEST':
      return new SyncTransportError(status === 400 ? 'invalid-request' : 'server', message);
    default:
      return new SyncTransportError('server', message);
  }
}

/** Talks to `apps/api`. The session travels in its cookie, which scripts cannot read. */
export function createHttpTransport(options: HttpOptions): SyncTransport {
  const client = hc<SyncApi>(options.baseUrl, {
    fetch: options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init)),
  });

  async function request<T>(
    send: (init: RequestInit) => Promise<Pick<Response, 'status' | 'headers' | 'text'>>,
    parse: (body: unknown) => T,
  ): Promise<T> {
    const { status, headers, body } = await exchange(options, send);
    if (status !== 200) {
      throw failure(status, headers, body);
    }
    try {
      return parse(body);
    } catch (cause) {
      const detail = cause instanceof ContractViolationError ? `: ${cause.issues.join('; ')}` : '';
      throw new SyncTransportError(
        'invalid-response',
        `The server's answer does not follow the contract${detail}.`,
        { cause },
      );
    }
  }

  /** Rejects bodies that lack the parts this client goes on to use. */
  function shaped<T>(isValid: (body: T) => boolean) {
    return (body: unknown): T => {
      if (typeof body !== 'object' || body === null || !isValid(body as T)) {
        throw new Error('Unexpected body.');
      }
      return body as T;
    };
  }

  const headersFor = (accountId: string) => ({ headers: { [ACCOUNT_HEADER]: accountId } });
  const protocolVersion = SYNC_PROTOCOL_VERSION;

  return {
    async getAccount() {
      try {
        return await request(
          (init) => client.api.account.$get({}, { init }),
          shaped<{ accountId: string; email: string }>(
            ({ accountId, email }) => typeof accountId === 'string' && typeof email === 'string',
          ),
        );
      } catch (error) {
        if (error instanceof SyncTransportError && error.reason === 'signed-out') {
          return null;
        }
        throw error;
      }
    },
    push: (accountId, json) =>
      request(
        (init) => client.api.sync.push.$post({ json }, { init, ...headersFor(accountId) }),
        (body) => parseSyncPushResponse(body, json),
      ),
    pull: (accountId, json) =>
      request(
        (init) => client.api.sync.pull.$post({ json }, { init, ...headersFor(accountId) }),
        (body) => parseSyncPullResponse(body, json),
      ),
    exportAccount: (accountId) =>
      request(
        (init) =>
          client.api.account.export.$post(
            { json: { protocolVersion } },
            { init, ...headersFor(accountId) },
          ),
        shaped(
          ({ account, backup }) => account.accountId === accountId && backup.format === 'json',
        ),
      ),
    deleteAccount: (accountId) =>
      request(
        (init) =>
          client.api.account.delete.$post(
            { json: { protocolVersion, confirmAccountId: accountId } },
            { init, ...headersFor(accountId) },
          ),
        shaped((deletion) => deletion.accountId === accountId),
      ),
  };
}
