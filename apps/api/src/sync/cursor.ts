import { asSyncCursor, type SyncCursor } from '@senkiro/contracts';
import { SyncRequestError } from '../errors.ts';

const PATTERN = /^c1_([0-9a-f]{32})_([1-9]\d{0,15})$/;

export function createLogEpoch(): string {
  return crypto.randomUUID().replaceAll('-', '');
}

export function encodeCursor(logEpoch: string, seq: number): SyncCursor {
  return asSyncCursor(`c1_${logEpoch}_${seq}`);
}

/**
 * The epoch belongs to one account's log, so a cursor of another account, of a deleted and
 * re-created account, or from before a database restore is unknown here. So is a position
 * past the end: that log was cut back, and reading on would skip whatever replaces the rest.
 */
export function decodeCursor(
  cursor: SyncCursor | null,
  log: { logEpoch: string; lastSeq: number },
): number {
  if (cursor === null) {
    return 0;
  }
  const match = PATTERN.exec(cursor);
  const seq = Number(match?.[2]);
  if (match === null || match[1] !== log.logEpoch || seq > log.lastSeq) {
    throw new SyncRequestError('INVALID_CURSOR', 'This cursor is unknown; pull again from null.');
  }
  return seq;
}
