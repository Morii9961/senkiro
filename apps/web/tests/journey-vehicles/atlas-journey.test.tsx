// @vitest-environment jsdom
import type { SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { loadKansaiMunicipalityBoundaries } from '@senkiro/data-kansai/municipalities';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ROLLING_STOCK_CATALOG } from '../../../../packages/rolling-stock/src/catalog-entry.ts';
import { AtlasJourneyPanel } from '../../src/features/atlas/journey/index.ts';
import {
  buildManualRideLeg,
  JourneyWorkspace,
  listLineOrderedSegments,
} from '../../src/features/journey/index.ts';
import { createTestQuery, MemoryJourneyStoreFixture } from './journey-test-harness.ts';

describe('S3 Atlas lighting layer, municipality evidence, and cross-view consistency', () => {
  it('lights only ridden segment IDs, keeps boundaries lazy until municipality mode, and handles Kyoto 2022-08-20 expiry & ambiguous null', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const ordered = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    const seg0 = ordered[0];
    const seg1 = ordered[1];
    expect(seg0 && seg1).toBeTruthy();
    if (!seg0 || !seg1) {
      return;
    }

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    // Seed a synthetic probe ride that must NEVER light up Atlas
    store.seedProbeSynthetic({
      ride: {
        id: 'sk:ride:kansai:synthetic-probe',
        travelDate: '2026-12-03',
        originStationId: seg1.fromStationId,
        destinationStationId: seg1.toStationId,
        segmentIds: [seg1.id],
        lineId: kyotoLineId,
        vehicleSeriesId: 'sk:vehicle:jp:jr-west-223',
        trainNumber: null,
        farePaidYen: null,
        notes: null,
        externalIds: {},
        names: { ja: null, ja_kana: null, zh: null, en: null },
        provenance: {
          sourceIds: ['sk:source:probe'],
          dataNature: 'synthetic',
          lastVerifiedAt: null,
        },
        validFrom: null,
        validTo: null,
        createdAt: '2026-12-03T00:00:00Z',
        updatedAt: '2026-12-03T00:00:00Z',
      },
      segments: [
        {
          rideId: 'sk:ride:kansai:synthetic-probe',
          segmentId: seg1.id,
          direction: 'forward',
          operatingKm: seg1.operatingKm,
        },
      ],
      visits: [
        {
          rideId: 'sk:ride:kansai:synthetic-probe',
          stationId: seg1.fromStationId,
          visitKind: 'boarded',
        },
      ],
    });

    // Real ride on seg0 + visit to Kyoto Takeda post-2022-08-20 (expired) + JR Central Kyoto (ambiguous)
    const legBuilt = buildManualRideLeg({
      graph: kansaiTrackGraph,
      rideId: 'sk:ride:kansai:real-1',
      travelDate: '2026-12-03',
      selectedSegmentIds: [seg0.id],
      direction: 'forward',
      primaryLineId: kyotoLineId,
      vehicleSeriesId: 'sk:vehicle:jp:jr-west-225',
      farePaidYen: 580,
    });
    expect(legBuilt.ok).toBe(true);
    if (!legBuilt.ok) {
      return;
    }

    await store.confirmRides({
      confirmationKey: 'conf-atlas-1',
      travelDate: '2026-12-03',
      legs: [
        {
          ...legBuilt.input,
          visits: [
            ...legBuilt.input.visits,
            {
              rideId: legBuilt.input.ride.id,
              stationId: 'sk:station:kansai:kintetsu-takeda',
              visitKind: 'transferred',
            },
            {
              rideId: legBuilt.input.ride.id,
              stationId: 'sk:station:kansai:jr-central-kyoto',
              visitKind: 'alighted',
            },
            {
              rideId: legBuilt.input.ride.id,
              stationId: 'sk:station:kansai:jr-west-osaka',
              visitKind: 'boarded',
            },
          ],
        },
      ],
    });

    const snapRes = await store.readJourney(createTestQuery());
    expect(snapRes.ok).toBe(true);
    if (!snapRes.ok) {
      return;
    }

    const lazyLoaderSpy = vi.fn(() => loadKansaiMunicipalityBoundaries());

    render(
      <AtlasJourneyPanel
        trackGraph={kansaiTrackGraph}
        snapshot={snapRes.value}
        lang="zh-CN"
        theme="light"
        loadBoundaries={lazyLoaderSpy}
      />,
    );

    // Line mode: boundaries must NOT be loaded yet
    expect(lazyLoaderSpy).not.toHaveBeenCalled();

    // seg0 is lit, seg1 (synthetic only) remains unlit!
    const litPath = document.querySelector(`[data-segment-id="${seg0.id}"][data-lit="true"]`);
    const unlitPath = document.querySelector(`[data-segment-id="${seg1.id}"][data-lit="false"]`);
    expect(litPath).not.toBeNull();
    expect(unlitPath).not.toBeNull();

    // Click lit segment to inspect evidence
    if (litPath) {
      fireEvent.click(litPath);
    }
    expect(screen.getByText(/已点亮（真实 segment ID 匹配）/)).toBeInTheDocument();
    expect(screen.getByText('sk:ride:kansai:real-1')).toBeInTheDocument();

    // Switch to municipality mode -> triggers lazy load and shows Kyoto 2022-08-20 expiry & ambiguous null + Statistics Bureau link
    fireEvent.click(screen.getByRole('button', { name: '市区町村边界' }));
    await waitFor(() => {
      expect(lazyLoaderSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/27127/)).toBeInTheDocument();
    expect(document.querySelector('[data-unresolved-reason="expired-kyoto-ward"]')).not.toBeNull();
    expect(document.querySelector('[data-unresolved-reason="ambiguous-or-edge"]')).not.toBeNull();

    // Expand sources and verify ap_munis_2025.xlsx is directly reachable
    fireEvent.click(screen.getByRole('button', { name: /查看来源与统计局/ }));
    expect(
      screen.getByText('https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx'),
    ).toBeInTheDocument();
  });

  it('keeps Timeline and Atlas highlights consistent across confirm and delete', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const ordered = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    const seg0 = ordered[0];
    if (!seg0) {
      return;
    }

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const readSnap = async () => {
      const res = await store.readJourney(createTestQuery());
      if (!res.ok) {
        throw new Error('read failed');
      }
      return res.value;
    };

    let snap = await readSnap();
    const vehicles = ROLLING_STOCK_CATALOG.map((v) => ({
      id: v.id,
      names: v.names,
      seriesCode: v.seriesCode,
    }));

    const refresh = async () => {
      snap = await readSnap();
    };

    const { rerender } = render(
      <div>
        <JourneyWorkspace
          snapshot={snap}
          trackGraph={kansaiTrackGraph}
          vehicles={vehicles}
          lang="zh-CN"
          callbacks={store}
          onRefresh={refresh}
          initialComposerOpen
        />
        <AtlasJourneyPanel
          trackGraph={kansaiTrackGraph}
          snapshot={snap}
          lang="zh-CN"
          theme="light"
        />
      </div>,
    );

    // Select Kyoto line & first segment, save
    fireEvent.change(screen.getByLabelText('选择线路'), { target: { value: kyotoLineId } });
    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });

    rerender(
      <div>
        <JourneyWorkspace
          snapshot={snap}
          trackGraph={kansaiTrackGraph}
          vehicles={vehicles}
          lang="zh-CN"
          callbacks={store}
          onRefresh={refresh}
        />
        <AtlasJourneyPanel
          trackGraph={kansaiTrackGraph}
          snapshot={snap}
          lang="zh-CN"
          theme="light"
        />
      </div>,
    );

    expect(
      document.querySelector(`[data-segment-id="${seg0.id}"][data-lit="true"]`),
    ).not.toBeNull();
    expect(document.querySelector('[data-atlas-seg-ratio]')).toHaveTextContent('1 /');

    // Delete from timeline -> Atlas unlights
    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认删除' }));
    });

    rerender(
      <div>
        <JourneyWorkspace
          snapshot={snap}
          trackGraph={kansaiTrackGraph}
          vehicles={vehicles}
          lang="zh-CN"
          callbacks={store}
          onRefresh={refresh}
        />
        <AtlasJourneyPanel
          trackGraph={kansaiTrackGraph}
          snapshot={snap}
          lang="zh-CN"
          theme="light"
        />
      </div>,
    );

    expect(document.querySelector(`[data-segment-id="${seg0.id}"][data-lit="true"]`)).toBeNull();
    expect(document.querySelector('[data-atlas-seg-ratio]')).toHaveTextContent('0 /');
  });
});
