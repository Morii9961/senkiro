// @vitest-environment jsdom
import type { JourneyRideInput, SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ROLLING_STOCK_CATALOG } from '../../../../packages/rolling-stock/src/catalog-entry.ts';
import { listLineOrderedSegments } from '../../src/features/journey/index.ts';
import {
  type VehicleCatalogItem,
  VehicleDetailPanel,
  VehicleGallery,
  type VehicleStageProps,
} from '../../src/features/vehicles/index.ts';
import { createTestQuery, MemoryJourneyStoreFixture } from './journey-test-harness.ts';

function MockStage({ seriesId, theme }: VehicleStageProps) {
  return (
    <div data-mock-stage={seriesId} data-theme={theme}>
      Mock 3D Stage ({seriesId})
    </div>
  );
}

describe('S3 Vehicle catalog, preview non-mutation, confirmation & deduplication', () => {
  it('browsing and previewing series never writes ride records or changes ridden counts', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const editSpy = vi.spyOn(store, 'editRide');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }
    expect(snapRes.value.counts.vehicleSeries).toBe(0);

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
      />,
    );

    // Featured 6 shown by default
    expect(document.querySelectorAll('[data-series-card]')).toHaveLength(6);

    // Click N700S to preview
    fireEvent.click(screen.getByText('新干线 N700S'));
    expect(screen.getByText('Mock 3D Stage (sk:vehicle:jp:shinkansen-n700s)')).toBeInTheDocument();
    expect(screen.getByText('代表性外观 3D 示意')).toBeInTheDocument();
    expect(screen.getByText('官方事实已核实')).toBeInTheDocument();

    // No writes occurred during browsing/previewing
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(editSpy).not.toHaveBeenCalled();

    // Return to list and toggle archived series: every entry of the catalog, however many there are
    fireEvent.click(screen.getByRole('button', { name: /返回图鉴列表/ }));
    fireEvent.click(screen.getByRole('button', { name: '含归档全系列' }));
    expect(document.querySelectorAll('[data-series-card]')).toHaveLength(
      ROLLING_STOCK_CATALOG.length,
    );
  });

  it('takes the old stage away when another series is chosen', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const read = await store.readJourney(createTestQuery());
    if (!read.ok) {
      throw new Error('no journey');
    }
    const panel = (id: string) => {
      const series = ROLLING_STOCK_CATALOG.find((entry) => entry.id === id);
      if (!series) {
        throw new Error(id);
      }
      return (
        <VehicleDetailPanel
          series={series}
          snapshot={read.value}
          trackGraph={kansaiTrackGraph}
          theme="light"
          lang="zh-CN"
          stageComponent={MockStage}
          onAssignVehicle={vi.fn()}
          onBack={() => undefined}
        />
      );
    };
    const { rerender } = render(panel('sk:vehicle:jp:keihan-8000'));
    rerender(panel('sk:vehicle:jp:kintetsu-80000'));
    const stages = [...document.querySelectorAll('[data-mock-stage]')];
    expect(stages.map((stage) => stage.getAttribute('data-mock-stage'))).toEqual([
      'sk:vehicle:jp:kintetsu-80000',
    ]);
  });

  it('deduplicates two rides confirming the same vehicle series to 1, and clearing removes the ridden badge', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const segs = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    const s1 = segs[0];
    const s2 = segs[1];
    if (!s1 || !s2) {
      return;
    }

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    await store.confirmRides({
      confirmationKey: 'conf-v1',
      travelDate: '2026-12-01',
      legs: [
        {
          ride: {
            id: 'sk:ride:kansai:v-test-1',
            travelDate: '2026-12-01',
            originStationId: s1.fromStationId,
            destinationStationId: s1.toStationId,
            segmentIds: [s1.id],
            lineId: kyotoLineId,
            vehicleSeriesId: null,
            trainNumber: null,
            farePaidYen: null,
            notes: null,
            externalIds: {},
            names: { ja: null, ja_kana: null, zh: null, en: null },
            provenance: {
              sourceIds: ['sk:source:user:self-reported'],
              dataNature: 'unknown',
              lastVerifiedAt: null,
            },
            validFrom: null,
            validTo: null,
            createdAt: '2026-12-01T00:00:00Z',
            updatedAt: '2026-12-01T00:00:00Z',
          },
          segments: [
            {
              rideId: 'sk:ride:kansai:v-test-1',
              segmentId: s1.id,
              direction: 'forward',
              operatingKm: s1.operatingKm,
            },
          ],
          visits: [
            {
              rideId: 'sk:ride:kansai:v-test-1',
              stationId: s1.fromStationId,
              visitKind: 'boarded',
            },
            { rideId: 'sk:ride:kansai:v-test-1', stationId: s1.toStationId, visitKind: 'alighted' },
          ],
        },
        {
          ride: {
            id: 'sk:ride:kansai:v-test-2',
            travelDate: '2026-12-02',
            originStationId: s2.fromStationId,
            destinationStationId: s2.toStationId,
            segmentIds: [s2.id],
            lineId: kyotoLineId,
            vehicleSeriesId: 'sk:vehicle:jp:jr-west-225',
            trainNumber: null,
            farePaidYen: null,
            notes: null,
            externalIds: {},
            names: { ja: null, ja_kana: null, zh: null, en: null },
            provenance: {
              sourceIds: ['sk:source:user:self-reported'],
              dataNature: 'unknown',
              lastVerifiedAt: null,
            },
            validFrom: null,
            validTo: null,
            createdAt: '2026-12-02T00:00:00Z',
            updatedAt: '2026-12-02T00:00:00Z',
          },
          segments: [
            {
              rideId: 'sk:ride:kansai:v-test-2',
              segmentId: s2.id,
              direction: 'forward',
              operatingKm: s2.operatingKm,
            },
          ],
          visits: [
            {
              rideId: 'sk:ride:kansai:v-test-2',
              stationId: s2.fromStationId,
              visitKind: 'boarded',
            },
            { rideId: 'sk:ride:kansai:v-test-2', stationId: s2.toStationId, visitKind: 'alighted' },
          ],
        },
      ],
    });

    const jr225 = ROLLING_STOCK_CATALOG.find((v) => v.id === 'sk:vehicle:jp:jr-west-225');
    expect(jr225).toBeDefined();
    if (!jr225) {
      return;
    }

    const readSnap = async () => {
      const res = await store.readJourney(createTestQuery());
      if (!res.ok) {
        throw new Error('Failed to read journey');
      }
      return res.value;
    };

    let snap = await readSnap();
    expect(snap.counts.vehicleSeries).toBe(1);

    const assign = async (rideId: SkId<'ride'>, vehicleSeriesId: SkId<'vehicle'> | null) => {
      const target = snap.timeline.find((e) => e.ride.id === rideId);
      if (!target) {
        return;
      }
      await store.editRide({
        ...target,
        ride: { ...target.ride, vehicleSeriesId },
      });
      snap = await readSnap();
    };

    const { rerender } = render(
      <VehicleDetailPanel
        series={jr225}
        snapshot={snap}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        onAssignVehicle={assign}
      />,
    );

    // Assign JR 225 to the other ride too -> count stays 1 (deduplicated)
    const select = screen.getByLabelText('选择一条已保存的乘车记录');
    fireEvent.change(select, { target: { value: 'sk:ride:kansai:v-test-1' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认为本次实乘车型' }));
    });
    expect(snap.counts.vehicleSeries).toBe(1);

    // Clear both rides -> ridden badge disappears
    await assign('sk:ride:kansai:v-test-1', null);
    await assign('sk:ride:kansai:v-test-2', null);
    rerender(
      <VehicleDetailPanel
        series={jr225}
        snapshot={snap}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        onAssignVehicle={assign}
      />,
    );
    expect(snap.counts.vehicleSeries).toBe(0);
    expect(screen.getByText('未确认实乘')).toBeInTheDocument();
  });
});

function createRide(
  id: SkId<'ride'>,
  lineId: SkId<'line'>,
  from: SkId<'station'>,
  to: SkId<'station'>,
  overrides: Partial<JourneyRideInput['ride']> = {},
): JourneyRideInput {
  const segment = kansaiTrackGraph.segments.find(
    (seg) =>
      seg.railLineIds.includes(lineId) &&
      ((seg.fromStationId === from && seg.toStationId === to) ||
        (seg.fromStationId === to && seg.toStationId === from)),
  );
  if (!segment) {
    throw new Error(`Missing ride segment for ${from} → ${to}`);
  }
  return {
    ride: {
      id,
      travelDate: '2026-12-05',
      originStationId: from,
      destinationStationId: to,
      segmentIds: [segment.id],
      lineId,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: null,
      notes: null,
      externalIds: {},
      names: { ja: null, ja_kana: null, zh: null, en: null },
      provenance: {
        sourceIds: ['sk:source:user:self-reported'],
        dataNature: 'unknown',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
      createdAt: '2026-12-05T00:00:00Z',
      updatedAt: '2026-12-05T00:00:00Z',
      ...overrides,
    },
    segments: [],
    visits: [],
  };
}

const KEIHAN = 'sk:vehicle:jp:keihan-8000';
const keihanRide = (id: SkId<'ride'>, overrides?: Partial<JourneyRideInput['ride']>) =>
  createRide(
    id,
    'sk:line:kansai:keihan-main',
    'sk:station:kansai:keihan-yodoyabashi',
    'sk:station:kansai:keihan-ksj-007141',
    overrides,
  );

const jrKyotoRide = (id: SkId<'ride'>, overrides?: Partial<JourneyRideInput['ride']>) =>
  createRide(
    id,
    'sk:line:kansai:jr-west-kyoto',
    'sk:station:kansai:jr-west-ksj-006096',
    'sk:station:kansai:jr-west-ksj-006152',
    overrides,
  );

function catalogSeries(id: SkId<'vehicle'>) {
  const result = ROLLING_STOCK_CATALOG.find((item) => item.id === id);
  if (!result) {
    throw new Error(`Missing series ${id}`);
  }
  return result;
}

describe('E7 vehicle detail ride confirmation', () => {
  it('excludes the unrelated JR ride and requires an explicit selection for a Keihan candidate', async () => {
    const unrelated = jrKyotoRide('sk:ride:kansai:e7-unrelated');
    const matched = keihanRide('sk:ride:kansai:e7-matched');
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph, [unrelated, matched]);
    const result = await store.readJourney(createTestQuery());
    if (!result.ok) {
      throw new Error('Failed to read journey');
    }
    const assign = vi.fn();
    render(
      <VehicleDetailPanel
        series={catalogSeries(KEIHAN)}
        snapshot={result.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        onAssignVehicle={assign}
      />,
    );
    const select = screen.getByLabelText('选择一条已保存的乘车记录');
    const confirm = screen.getByRole('button', { name: '确认为本次实乘车型' });
    expect(screen.queryByRole('option', { name: /西大路.*桂川/ })).not.toBeInTheDocument();
    expect(select).toHaveValue('');
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(assign).not.toHaveBeenCalled();
    fireEvent.change(select, { target: { value: matched.ride.id } });
    fireEvent.click(confirm);
    expect(assign).toHaveBeenCalledExactlyOnceWith(matched.ride.id, KEIHAN);
  });

  it('requires an assigned line at a known through boundary and preserves review when coverage is incomplete', async () => {
    const missing = keihanRide('sk:ride:kansai:e7-missing', {
      lineId: null,
      segmentIds: [],
    });
    const tooEarly = keihanRide('sk:ride:kansai:e7-too-early', { travelDate: '1989-09-26' });
    const firstDay = keihanRide('sk:ride:kansai:e7-first-day', { travelDate: '1989-09-27' });
    function rideOn(line: SkId<'line'>, id: SkId<'ride'>) {
      const segment = kansaiTrackGraph.segments.find(({ railLineIds }) =>
        railLineIds.includes(line),
      );
      if (!segment) {
        throw new Error(`Missing track data for ${line}`);
      }
      return createRide(id, line, segment.fromStationId, segment.toStationId);
    }
    const unrelatedThrough = rideOn('sk:line:kansai:kyoto-subway-tozai', 'sk:ride:kansai:e7-tozai');
    const possibleThrough = rideOn('sk:line:kansai:hanshin-namba', 'sk:ride:kansai:e7-hanshin');
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph, [
      missing,
      tooEarly,
      firstDay,
      unrelatedThrough,
      possibleThrough,
    ]);
    const snapshot = await store.readJourney(createTestQuery());
    if (!snapshot.ok) {
      throw new Error('Failed to read journey');
    }
    const assign = vi.fn();
    const panel = (series: VehicleCatalogItem) => (
      <VehicleDetailPanel
        series={series}
        snapshot={snapshot.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        onAssignVehicle={assign}
      />
    );
    const { rerender } = render(panel(catalogSeries(KEIHAN)));
    const select = screen.getByLabelText('选择一条已保存的乘车记录');
    const confirm = screen.getByRole('button', { name: '确认为本次实乘车型' });
    const values = (label: string) =>
      Array.from(
        screen.getByRole('group', { name: label }).querySelectorAll('option'),
        ({ value }) => value,
      );
    expect(values('线路匹配的候选')).toEqual([firstDay.ride.id]);
    expect(values('资料不足，需自行核实')).toEqual([missing.ride.id]);
    expect(select).toHaveValue('');
    expect(confirm).toBeDisabled();

    const kintetsu = 'sk:vehicle:jp:kintetsu-80000';
    rerender(panel(catalogSeries(kintetsu)));
    const currentSelect = screen.getByLabelText('选择一条已保存的乘车记录');
    const currentConfirm = screen.getByRole('button', { name: '确认为本次实乘车型' });
    expect(screen.queryByRole('group', { name: '线路匹配的候选' })).not.toBeInTheDocument();
    expect(values('资料不足，需自行核实')).toEqual([possibleThrough.ride.id, missing.ride.id]);
    expect(currentSelect).toHaveValue('');
    expect(currentConfirm).toBeDisabled();
    fireEvent.change(currentSelect, { target: { value: possibleThrough.ride.id } });
    expect(screen.getByText('现有资料不足。请确认你记得实际乘坐的是此车型。')).toBeVisible();
    fireEvent.click(currentConfirm);
    expect(assign).toHaveBeenCalledExactlyOnceWith(possibleThrough.ride.id, kintetsu);

    rerender(panel({ ...catalogSeries(KEIHAN), assignedLineIds: [] }));
    expect(values('资料不足，需自行核实')).toContain(unrelatedThrough.ride.id);
    expect(screen.getByLabelText('选择一条已保存的乘车记录')).toHaveValue('');
  });

  it('keeps historical confirmations clearable from their own series and respects an undo', async () => {
    const jrHistory = jrKyotoRide('sk:ride:kansai:e7-old-keihan', { vehicleSeriesId: KEIHAN });
    const jrSeries = 'sk:vehicle:jp:jr-west-225';
    const otherHistory = keihanRide('sk:ride:kansai:e7-old-jr', { vehicleSeriesId: jrSeries });
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph, [jrHistory, otherHistory]);
    const read = async () => {
      const snapshot = await store.readJourney(createTestQuery());
      if (!snapshot.ok) {
        throw new Error('Failed to read journey');
      }
      return snapshot.value;
    };
    const assign = vi.fn(async (id: SkId<'ride'>, seriesId: SkId<'vehicle'> | null) => {
      if (id !== jrHistory.ride.id) {
        throw new Error('Unexpected historical record edit');
      }
      const result = await store.editRide({
        ...jrHistory,
        ride: { ...jrHistory.ride, vehicleSeriesId: seriesId },
      });
      expect(result.ok).toBe(true);
    });
    const panel = async (id = KEIHAN as SkId<'vehicle'>) => (
      <VehicleDetailPanel
        series={catalogSeries(id)}
        snapshot={await read()}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        onAssignVehicle={assign}
      />
    );
    const { rerender } = render(await panel());
    const select = screen.getByLabelText('选择一条已保存的乘车记录');
    const historical = screen.getByRole('group', { name: '已确认此车型' });
    expect(historical.querySelectorAll('option')).toHaveLength(1);
    expect(historical.querySelector('option')).toHaveValue(jrHistory.ride.id);
    expect(select).toHaveValue('');
    fireEvent.change(select, { target: { value: jrHistory.ride.id } });
    expect(screen.getByRole('button', { name: '确认为本次实乘车型' })).toBeDisabled();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '清除该次记录车型' })),
    );
    expect(assign).toHaveBeenCalledExactlyOnceWith(jrHistory.ride.id, null);
    rerender(await panel());
    expect(screen.getByText(/没有可确认的记录/)).toBeVisible();
    expect(
      (await read()).timeline.find(({ ride }) => ride.id === otherHistory.ride.id)?.ride
        .vehicleSeriesId,
    ).toBe(jrSeries);

    const undone = await store.undoRide(jrHistory.ride.id);
    expect(undone.ok).toBe(true);
    rerender(await panel(jrSeries));
    expect(screen.getByLabelText('选择一条已保存的乘车记录')).toHaveValue('');
    rerender(await panel());
    expect(screen.getByRole('group', { name: '已确认此车型' }).querySelector('option')).toHaveValue(
      jrHistory.ride.id,
    );
    expect(screen.getByLabelText('选择一条已保存的乘车记录')).toHaveValue('');
    expect(assign).toHaveBeenCalledTimes(1);
  });
});
