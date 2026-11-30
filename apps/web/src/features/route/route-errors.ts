/** Errors of the route service, kept tiny so the shell can use them without the client. */
import type { RouteWorkerErrorCode } from '@senkiro/contracts';

export type RouteServiceErrorCode =
  | RouteWorkerErrorCode
  | 'timeout'
  | 'cancelled'
  | 'disposed'
  | 'unexpected-response';

export class RouteServiceError extends Error {
  readonly code: RouteServiceErrorCode;

  constructor(code: RouteServiceErrorCode, message: string) {
    super(message);
    this.name = 'RouteServiceError';
    this.code = code;
  }
}

export function isRouteServiceError(
  value: unknown,
  code?: RouteServiceErrorCode,
): value is RouteServiceError {
  return value instanceof RouteServiceError && (code === undefined || value.code === code);
}
