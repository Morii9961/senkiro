import type { SkId } from '@senkiro/contracts';
import { type MuseumTicketFace, validateMuseumTicketFace } from './ticket-museum-api.ts';

/**
 * One printed part ("联") of a collected set. `setId` groups the base ticket with the
 * add-on bought for the same ride; `part` is 1-based in evidence order (base first).
 */
export interface TicketFaceRecord {
  readonly ticketId: SkId<'ticket'>;
  readonly setId: string;
  readonly part: number;
  readonly partCount: number;
  readonly face: MuseumTicketFace;
}

/**
 * Port for persisting product faces. The shared contract has no fare-kind fields yet
 * (Contract Request in docs/dispatch/reports/mvpr-museum.md), so production hosts may omit
 * it; tickets then reopen with their v1 `templateId` look. Exit wires the real store.
 */
export interface TicketFaceStore {
  listFaces(): Promise<readonly TicketFaceRecord[]>;
  saveFaces(records: readonly TicketFaceRecord[]): Promise<void>;
}

/** Drops records whose face fails validation, so a bad row degrades to the legacy look. */
export function sanitizeFaceRecords(
  records: readonly TicketFaceRecord[],
): ReadonlyMap<SkId<'ticket'>, TicketFaceRecord> {
  const map = new Map<SkId<'ticket'>, TicketFaceRecord>();
  for (const record of records) {
    try {
      validateMuseumTicketFace(record.face);
      map.set(record.ticketId, record);
    } catch {
      // Invalid face → ticket keeps its persisted templateId rendering.
    }
  }
  return map;
}

/** In-memory store for previews and tests (clearly not durable). */
export function createMemoryTicketFaceStore(
  initial: readonly TicketFaceRecord[] = [],
): TicketFaceStore {
  const rows = new Map<SkId<'ticket'>, TicketFaceRecord>();
  for (const row of initial) {
    rows.set(row.ticketId, row);
  }
  return {
    async listFaces() {
      return [...rows.values()];
    },
    async saveFaces(records) {
      for (const record of records) {
        rows.set(record.ticketId, record);
      }
    },
  };
}
