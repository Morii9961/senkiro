// @vitest-environment jsdom
import {
  computeJourneyCoverage,
  type JourneyRideInput,
  makeLocalizedNames,
  type SkId,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  analyzeSegmentSelection,
  buildManualRideLeg,
  type JourneyVehicleSummary,
  JourneyWorkspace,
  listLineOrderedSegments,
} from '../../src/features/journey/index.ts';
import type { RideDraft } from '../../src/features/route/ride-draft.ts';
import {
  createSyntheticSpecSegments,
  createTestQuery,
  MemoryJourneyStoreFixture,
} from './journey-test-harness.ts';

const TEST_VEHICLES: readonly JourneyVehicleSummary[] = [
  {
    id: 'sk:vehicle:jp:jr-west-225',
    seriesCode: '225',
    names: makeLocalizedNames({
      ja: 'JR西日本 225系',
      zh: 'JR西日本 225系',
      en: 'JR West 225 Series',
    }),
  },
];

describe('S2 Journey workspace, manual contiguous/reverse entry, backfill & coverage', () => {
  it('renders empty state cleanly and computes spec §3 coverage examples (2/5 & 1/4 km, 44 metro nulls, 0 km denominator)', async () => {
    // 1. Spec §3 5-segment example: [1, 1, 2, null, null], ride 1st and 4th -> 2/5 and 1/4 km
    const specSegments = createSyntheticSpecSegments();
    const specCoverage = computeJourneyCoverage(specSegments, [
      'sk:segment:kansai:spec-s1',
      'sk:segment:kansai:spec-s4',
    ]);
    expect(specCoverage.riddenSegments).toBe(2);
    expect(specCoverage.totalSegments).toBe(5);
    expect(specCoverage.segmentRatio).toBeCloseTo(0.4);
    expect(specCoverage.knownRiddenKm).toBe(1);
    expect(specCoverage.knownTotalKm).toBe(4);
    expect(specCoverage.unknownKmSegments).toBe(2);
    expect(specCoverage.knownKmRatio).toBeCloseTo(0.25);

    // 2. Real Kansai Osaka Metro Tanimachi + Yotsubashi + Sakaisuji 44 null-km segments -> zero denominator
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const metroSnap = await store.readJourney(
      createTestQuery({
        lineIds: [
          'sk:line:kansai:osaka-metro-tanimachi',
          'sk:line:kansai:osaka-metro-yotsubashi',
          'sk:line:kansai:osaka-metro-sakaisuji',
        ],
      }),
    );
    expect(metroSnap.ok).toBe(true);
    if (!metroSnap.ok) {
      return;
    }
    expect(metroSnap.value.coverage.unknownKmSegments).toBe(44);
    expect(metroSnap.value.coverage.knownKmRatio).toBeNull();

    render(
      <JourneyWorkspace
        snapshot={metroSnap.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
      />,
    );

    expect(screen.getByText('暂无实乘记录')).toBeInTheDocument();
    expect(screen.getByText('无已知营业里程')).toBeInTheDocument();
    expect(screen.getByText(/未披露营业里程的区段不计入公里分母/)).toBeInTheDocument();
  });

  it('supports manual contiguous & reverse entry, detects gaps, handles ¥0 vs null, and deduplicates double clicks', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const ordered = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    expect(ordered.length).toBeGreaterThanOrEqual(4);

    // Non-contiguous gap detection (seg 0 and seg 2)
    const nonContig = analyzeSegmentSelection(
      kansaiTrackGraph,
      [ordered[0]?.id ?? ('x' as SkId<'segment'>), ordered[2]?.id ?? ('y' as SkId<'segment'>)],
      'forward',
    );
    expect(nonContig.contiguous).toBe(false);
    expect(nonContig.chains).toHaveLength(2);

    // Reverse entry over first two contiguous segments
    const twoIds = [ordered[0]?.id, ordered[1]?.id].filter(Boolean) as SkId<'segment'>[];
    const forwardRes = analyzeSegmentSelection(kansaiTrackGraph, twoIds, 'forward');
    const reverseRes = analyzeSegmentSelection(kansaiTrackGraph, twoIds, 'reverse');
    expect(reverseRes.contiguous).toBe(true);
    expect(reverseRes.originStationId).toBe(forwardRes.destinationStationId);
    expect(reverseRes.destinationStationId).toBe(forwardRes.originStationId);
    expect(reverseRes.stationOrder).toHaveLength(3);

    // Verify Invariant 6: intermediate station is passed_through, only endpoints boarded/alighted
    const built = buildManualRideLeg({
      graph: kansaiTrackGraph,
      rideId: 'sk:ride:kansai:test-rev-1',
      travelDate: '2026-12-03',
      selectedSegmentIds: twoIds,
      direction: 'reverse',
      primaryLineId: kyotoLineId,
      vehicleSeriesId: null,
      farePaidYen: 0,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) {
      return;
    }
    expect(built.input.ride.farePaidYen).toBe(0);
    expect(built.input.ride.provenance.dataNature).toBe('unknown');
    expect(built.input.visits.map((v) => v.visitKind)).toEqual([
      'boarded',
      'passed_through',
      'alighted',
    ]);

    // Interactive UI: test invalid date rejection, ¥0 entry, cancel, and double-click confirmation
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    const onRefresh = vi.fn();
    render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={onRefresh}
        initialComposerOpen
      />,
    );

    // Select JR Kyoto Line
    const lineSelect = screen.getByLabelText('选择线路');
    fireEvent.change(lineSelect, { target: { value: kyotoLineId } });

    // Check first two segments
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0] as HTMLElement);
    fireEvent.click(checkboxes[1] as HTMLElement);

    // Toggle reverse
    fireEvent.click(screen.getByRole('button', { name: '反向' }));

    // Invalid date must be rejected
    const dateInput = screen.getByLabelText('乘车日期');
    fireEvent.change(dateInput, { target: { value: '2026-02-30' } });
    fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('YYYY-MM-DD');
    expect(confirmSpy).not.toHaveBeenCalled();

    // Fix date, enter 0 yen (free)
    fireEvent.change(dateInput, { target: { value: '2026-12-03' } });
    fireEvent.change(screen.getByLabelText(/实际付款/), { target: { value: '0' } });
    expect(screen.getByText(/0 日元（记为免费）/)).toBeInTheDocument();

    // Double-click confirm quickly -> only 1 call
    const saveBtn = screen.getByRole('button', { name: '确认保存实乘' });
    await act(async () => {
      fireEvent.click(saveBtn);
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
    const firstArg = confirmSpy.mock.calls[0]?.[0];
    expect(firstArg?.legs[0]?.ride.farePaidYen).toBe(0);
    expect(firstArg?.legs[0]?.segments[0]?.direction).toBe('reverse');
  });

  it('reviews multi-leg Route drafts, backfills missing-segments, blocks empty save, and supports edit/undo/delete/keyboard/errors', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const segs = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    const leg1Draft: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: segs[0]?.fromStationId ?? ('sk:station:kansai:a' as SkId<'station'>),
      destinationStationId: segs[0]?.toStationId ?? ('sk:station:kansai:b' as SkId<'station'>),
      segmentIds: [segs[0]?.id ?? ('sk:segment:kansai:s' as SkId<'segment'>)],
      lineId: kyotoLineId,
      vehicleSeriesId: null,
      trainNumber: '3456M',
      farePaidYen: null,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: { sourceIds: ['sk:source:test'], dataNature: 'derived', lastVerifiedAt: null },
      validFrom: null,
      validTo: null,
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    let currentSnap = snapRes.value;
    const refresh = async () => {
      const next = await store.readJourney(createTestQuery());
      if (next.ok) {
        currentSnap = next.value;
      }
    };

    const { rerender } = render(
      <JourneyWorkspace
        snapshot={currentSnap}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={refresh}
        initialRouteDrafts={{
          drafts: [leg1Draft],
          skipped: [{ legId: 'leg-missing-2', reason: 'missing-segments' }],
          travelDate: '2026-12-03',
        }}
      />,
    );

    // Both legs displayed; missing-segments tagged
    expect(screen.getByText(/missing-segments/)).toBeInTheDocument();

    // Skipping the only valid leg disables save & displays warning
    fireEvent.click(screen.getByRole('button', { name: '已选入' }));
    expect(screen.getByText(/禁止空保存/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确认保存实乘' })).toBeDisabled();

    // Re-include leg 1 & save
    fireEvent.click(screen.getByRole('button', { name: '跳过本腿' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(currentSnap.timeline).toHaveLength(1);

    // Rerender with updated timeline and test long station name + failure + keyboard + undo/delete
    const savedEntry = currentSnap.timeline[0];
    expect(savedEntry).toBeDefined();
    if (!savedEntry) {
      return;
    }
    const longStationEntry: JourneyRideInput = {
      ...savedEntry,
      ride: {
        ...savedEntry.ride,
        notes: '大阪梅田（阪急・阪神・JR・Osaka Metro 総合連絡複合駅）長站名折行テスト',
      },
    };
    await store.editRide(longStationEntry);
    await refresh();

    const onSelectRide = vi.fn();
    rerender(
      <JourneyWorkspace
        snapshot={currentSnap}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={refresh}
        onSelectRide={onSelectRide}
      />,
    );

    // Unknown fare renders UnknownValue
    expect(screen.getByText('未知')).toBeInTheDocument();
    expect(screen.getByText('未确认车型')).toBeInTheDocument();

    // Keyboard Enter on listitem triggers onSelectRide
    const item = screen.getByRole('listitem');
    fireEvent.keyDown(item, { key: 'Enter' });
    expect(onSelectRide).toHaveBeenCalledTimes(1);

    // Simulate STORAGE_FAILURE on delete -> error banner shows and record remains intact
    store.failNextWrite('STORAGE_FAILURE');
    fireEvent.click(screen.getByRole('button', { name: '删除' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认删除' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('本地存储写入失败');
    expect(currentSnap.timeline).toHaveLength(1);

    // Now undo succeeds and restores prior state
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    });
    expect(currentSnap.timeline).toHaveLength(1);
  });
});
