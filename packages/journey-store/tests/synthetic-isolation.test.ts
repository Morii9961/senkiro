import type { JourneyRideInput } from '@senkiro/contracts';
import { JourneyRepository } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { expect, it } from 'vitest';
import { openJourneyStore } from '../src/index.ts';
import { catalogFor, query } from './catalog-fixture.ts';
import { date, names, now, rideInput, segment, station, ticketFor, vehicle } from './fixtures.ts';

it('counts only the confirmed user ride across every SQLite dimension and point-light ID', async () => {
  const confirmed = rideInput('user-confirmed', 'user', '11111');
  const rawProbe = rideInput('probe', 'probe', '22222', date, 'synthetic');
  const probeId = 'sk:ride:local:probe-integration';
  const probe: JourneyRideInput = {
    ...rawProbe,
    ride: { ...rawProbe.ride, id: probeId },
    segments: rawProbe.segments.map((row) => ({ ...row, rideId: probeId })),
    visits: rawProbe.visits.map((row) => ({ ...row, rideId: probeId })),
  };
  const unprefixed = rideInput('normal-id', 'unprefixed', '33333', date, 'synthetic');
  const earlierSameArea = rideInput('earlier', 'early', '11111', '2026-11-01', 'synthetic');
  const options = { nodeId: 'isolation', now };
  const driver = await openNodeLocalDb();
  try {
    const store = await openJourneyStore(driver, {
      ...options,
      catalogs: [catalogFor(confirmed, probe, unprefixed, earlierSameArea)],
    });
    const legacy = await JourneyRepository.open(driver, options);
    const snapshot = () => store.readJourney(query);
    const expectOnlyConfirmed = async () => {
      const value = await snapshot();
      expect(value.ok).toBe(true);
      if (!value.ok) {
        throw new Error(value.message);
      }
      expect(value.value.timeline.map(({ ride }) => ride.id)).toEqual([confirmed.ride.id]);
      expect(value.value.highlights).toEqual({
        segmentIds: [segment('user')],
        stationIds: [station('user-a'), station('user-b')],
        municipalityCodes: ['11111'],
        prefectureCodes: ['11'],
        vehicleSeriesIds: [vehicle('user')],
      });
      expect(value.value.counts).toEqual({
        riddenSegments: 1,
        visitedStations: 2,
        municipalities: 1,
        prefectures: 1,
        vehicleSeries: 1,
      });
      expect(value.value.coverage.riddenSegments).toBe(1);
      expect(value.value.coverage.totalSegments).toBe(4);
    };

    expect(
      await store.confirmRides({ confirmationKey: 'user', travelDate: date, legs: [confirmed] }),
    ).toMatchObject({ ok: true });
    await legacy.recordRide(probe);
    await expectOnlyConfirmed();
    expect(await store.readTicketCandidate(probeId)).toEqual({ ok: true, value: null });

    await legacy.recordRide(unprefixed);
    await expectOnlyConfirmed();
    expect(await store.readTicketCandidate(unprefixed.ride.id)).toEqual({ ok: true, value: null });

    await legacy.recordRide(earlierSameArea);
    expect(
      await driver.execute(
        "SELECT triggered_by_ride_id FROM municipality_visits WHERE municipality_code = '11111'",
      ),
    ).toEqual([[earlierSameArea.ride.id]]);
    await expectOnlyConfirmed();
    expect(await driver.execute('SELECT COUNT(*) FROM ride_records')).toEqual([[4]]);
    expect(await store.readTicketCandidate(confirmed.ride.id)).toEqual({
      ok: true,
      value: { ride: confirmed.ride, originNames: names, destinationNames: names },
    });
  } finally {
    await driver.close();
  }
});

it('collects a valid snapshot once and keeps its fields after the linked ride is deleted', async () => {
  const confirmed = rideInput('user');
  const ticket = ticketFor(confirmed.ride.id);
  const driver = await openNodeLocalDb();
  try {
    const store = await openJourneyStore(driver, { nodeId: 'tickets', now });
    expect(
      await store.confirmRides({ confirmationKey: 'user', travelDate: date, legs: [confirmed] }),
    ).toMatchObject({ ok: true });
    expect(
      await store.saveTicket({ ...ticket, qrCode: 'forbidden' } as typeof ticket),
    ).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(await store.saveTicket(ticket)).toEqual({ ok: true, value: ticket });
    expect(await store.saveTicket(ticket)).toEqual({ ok: true, value: ticket });
    expect(await store.saveTicket({ ...ticket, seatClassLabel: 'changed' })).toMatchObject({
      ok: false,
      code: 'CONFLICT',
    });
    expect(await store.deleteRide(confirmed.ride.id)).toMatchObject({ ok: true });
    const detached = { ...ticket, rideId: null };
    expect(await store.saveTicket(ticket)).toEqual({ ok: true, value: detached });
    expect(await store.listTickets()).toEqual({ ok: true, value: [detached] });
    expect(await store.readTicketCandidate(confirmed.ride.id)).toEqual({ ok: true, value: null });
    expect(
      await driver.execute("SELECT COUNT(*) FROM sync_oplog WHERE entity_type = 'ticket'"),
    ).toEqual([[1]]);
  } finally {
    await driver.close();
  }
});
