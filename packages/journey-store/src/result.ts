import type { JourneyFailureCode, JourneyResult } from '@senkiro/contracts';
import { JourneyBackupError } from '@senkiro/local-db';

export class JourneyStoreError extends Error {
  constructor(
    readonly code: JourneyFailureCode,
    message: string,
  ) {
    super(message);
  }
}

export async function journeyResult<T>(work: () => Promise<T>): Promise<JourneyResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    const known = error instanceof JourneyStoreError || error instanceof JourneyBackupError;
    return {
      ok: false,
      code: known ? error.code : 'STORAGE_FAILURE',
      message: known ? error.message : 'The journey database operation failed.',
    };
  }
}

export function validateInput<T>(check: () => T): T {
  try {
    return check();
  } catch (error) {
    throw new JourneyStoreError(
      'INVALID_INPUT',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** JSON object key order is immaterial; array order is part of the submitted evidence. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, child: unknown) => {
    if (child === null || typeof child !== 'object' || Array.isArray(child)) {
      return child;
    }
    return Object.fromEntries(
      Object.entries(child).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  });
}
