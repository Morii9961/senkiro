import type {
  AccountDeletionResponse,
  AccountExportResponse,
  SyncPullRequest,
  SyncPullResponse,
  SyncPushRequest,
  SyncPushResponse,
} from '@senkiro/contracts';

export interface SyncAccount {
  accountId: string;
  email: string;
}

/** Why a sync could not finish. None of them loses anything; the next sync goes on. */
export type SyncFailureReason =
  /** No answer at all: no network, server down, or a timeout. */
  | 'offline'
  | 'rate-limited'
  /** The server is there and failed, or something else answers at its address. */
  | 'server'
  /** App and server are of versions that do not understand each other. */
  | 'protocol-mismatch'
  | 'invalid-request'
  | 'invalid-response';

export class SyncTransportError extends Error {
  readonly reason: SyncFailureReason | 'signed-out' | 'invalid-cursor' | 'too-large';
  /** How long the server asked to wait. */
  readonly retryAfterMs: number | null;

  constructor(
    reason: SyncTransportError['reason'],
    message: string,
    options: { cause?: unknown; retryAfterMs?: number | null } = {},
  ) {
    super(message, 'cause' in options ? { cause: options.cause } : undefined);
    this.name = 'SyncTransportError';
    this.reason = reason;
    this.retryAfterMs = options.retryAfterMs ?? null;
  }
}

/**
 * The five requests of the sync contract. Every method rejects with `SyncTransportError`.
 * `accountId` is the account the caller believes to be signed in; a transport must fail with
 * `signed-out` instead of acting for any other one.
 */
export interface SyncTransport {
  /** The signed-in account; `null` without a session. */
  getAccount(): Promise<SyncAccount | null>;
  push(accountId: string, request: SyncPushRequest): Promise<SyncPushResponse>;
  pull(accountId: string, request: SyncPullRequest): Promise<SyncPullResponse>;
  exportAccount(accountId: string): Promise<AccountExportResponse>;
  deleteAccount(accountId: string): Promise<AccountDeletionResponse>;
}
