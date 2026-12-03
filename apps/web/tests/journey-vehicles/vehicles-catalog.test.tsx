// @vitest-environment jsdom
import type { SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ROLLING_STOCK_CATALOG } from '../../../../packages/rolling-stock/src/catalog-entry.ts';
import { listLineOrderedSegments } from '../../src/features/journey/index.ts';
import {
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

    // Return to list and toggle archived series (18 total)
    fireEvent.click(screen.getByRole('button', { name: /返回图鉴列表/ }));
    fireEvent.click(screen.getByRole('button', { name: '含归档全系列' }));
    expect(document.querySelectorAll('[data-series-card]')).toHaveLength(18);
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
