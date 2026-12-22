import type { SyncErrorCode } from '@senkiro/contracts';

export type SyncErrorStatus = 400 | 401 | 403 | 409 | 413 | 415 | 429 | 500;

const DEFAULT_STATUS: Readonly<Record<SyncErrorCode, SyncErrorStatus>> = {
  UNAUTHENTICATED: 401,
  PROTOCOL_MISMATCH: 409,
  INVALID_REQUEST: 400,
  INVALID_CURSOR: 409,
  INTERNAL: 500,
};

/** Fails the whole request; the caller must not have stored anything. */
export class SyncRequestError extends Error {
  readonly code: SyncErrorCode;
  readonly status: SyncErrorStatus;
  readonly retryAfterSeconds: number | null;

  constructor(
    code: SyncErrorCode,
    message: string,
    status: SyncErrorStatus = DEFAULT_STATUS[code],
    retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = 'SyncRequestError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
