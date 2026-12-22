import type { SyncOpLogEntry } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { buildJourneyBackup, readStorableState } from '../src/index.ts';
import { rideFacts, rideId, syncOp, ticket, ticketId } from './sync-fixtures.ts';

const fold = (ops: SyncOpLogEntry[]) => buildJourneyBackup(ops);

describe('buildJourneyBackup', () => {
  it('takes the latest state of every entity and keeps the whole log', () => {
    const [a, b] = [rideId('a'), rideId('b')];
    const ops = [
      syncOp(3, 'ride', a, rideFacts(a, { notes: 'last' })),
      syncOp(1, 'ride', a, rideFacts(a, { notes: 'first' })),
      syncOp(2, 'ride', b, rideFacts(b)),
      syncOp(4, 'ride', b, null),
    ];
    const backup = fold(ops);
    expect(backup.rides.map(({ id, notes }) => [id, notes])).toEqual([[a, 'last']]);
    expect(backup.visitedStations.every((row) => row.rideId === a)).toBe(true);
    expect(backup.opLog).toHaveLength(4);
    expect(fold([...ops].reverse())).toEqual(backup);
  });

  it('drops the link of a ticket whose ride is gone and restores it with the ride', () => {
    const [a, t] = [rideId('a'), ticketId('t')];
    const ops = [
      syncOp(1, 'ride', a, rideFacts(a)),
      syncOp(2, 'ticket', t, { action: 'collect', ticket: ticket(t, a) }),
      syncOp(3, 'ride', a, null),
    ];
    expect(fold(ops).tickets.map((row) => row.rideId)).toEqual([null]);
    expect(
      fold([...ops, syncOp(4, 'ride', a, rideFacts(a))]).tickets.map((row) => row.rideId),
    ).toEqual([a]);
  });

  it('attributes a municipality to its first real ride, names included', () => {
    const place = (
      id: ReturnType<typeof rideId>,
      travelDate: string,
      name: string,
      nature = 'unknown',
    ) => rideFacts(id, { travelDate }, { municipality: name, dataNature: nature });
    const [a, b, c] = [rideId('a'), rideId('b'), rideId('c')];
    const ops = [
      syncOp(1, 'ride', a, place(a, '2026-05-02', 'from a')),
      syncOp(2, 'ride', b, place(b, '2026-05-01', 'from b')),
      syncOp(3, 'ride', c, place(c, '2026-01-01', 'from c', 'synthetic')),
    ];
    const visit = (list: SyncOpLogEntry[]) =>
      fold(list).municipalityVisits.map((row) => [
        row.triggeredByRideId,
        row.firstVisitedAt,
        row.names.ja,
      ]);
    expect(visit(ops)).toEqual([[b, '2026-05-01', 'from b']]);
    const withoutB = [...ops, syncOp(4, 'ride', b, null)];
    expect(visit(withoutB)).toEqual([[a, '2026-05-02', 'from a']]);
    expect(visit([...withoutB, syncOp(5, 'ride', a, null)])).toEqual([[c, '2026-01-01', 'from c']]);
  });

  it('passes over an operation it cannot store and falls back to the last good state', () => {
    const a = rideId('a');
    const broken = rideFacts(a, { notes: 'broken' });
    broken.segments = [];
    const good = syncOp(1, 'ride', a, rideFacts(a, { notes: 'good' }));
    const bad = syncOp(2, 'ride', a, broken);
    expect(readStorableState(bad)).toBeNull();
    const backup = fold([good, bad]);
    expect(backup.rides.map(({ notes }) => notes)).toEqual(['good']);
    expect(backup.opLog).toHaveLength(2);
    expect(fold([bad]).rides).toEqual([]);
  });
});
