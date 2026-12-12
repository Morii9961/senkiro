// @vitest-environment jsdom
import {
  computeJourneyCoverage,
  type JourneyRideInput,
  makeLocalizedNames,
  type SkId,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
} from '@senkiro/data-kansai/municipalities';
import { openJourneyStore } from '@senkiro/journey-store';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  analyzeSegmentSelection,
  buildManualRideLeg,
  buildReviewedRideLeg,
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
        initialLineId={kyotoLineId}
        initialEndpoints={{
          originStationId: built.input.ride.originStationId,
          destinationStationId: built.input.ride.destinationStationId,
        }}
      />,
    );

    // Invalid date must be rejected
    const dateInput = screen.getByLabelText('乘车日期');
    fireEvent.change(dateInput, { target: { value: '2026-02-30' } });
    expect(screen.getByRole('button', { name: '确认并保存乘车' })).toBeDisabled();
    expect(screen.getByText(/YYYY-MM-DD/)).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();

    // Fix date, enter 0 yen (free)
    fireEvent.change(dateInput, { target: { value: '2026-12-03' } });
    fireEvent.change(screen.getByLabelText('实付方式'), { target: { value: 'manual' } });
    fireEvent.change(screen.getByLabelText('确认实付（日元）'), { target: { value: '0' } });
    expect(screen.getByText(/已确认实付.*0/)).toBeInTheDocument();

    // Double-click confirm quickly -> only 1 call
    const saveBtn = screen.getByRole('button', { name: '确认并保存乘车' });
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

describe('R1 coordinator counterexamples: direction, provenance, retry and atomic blocking', () => {
  const arashiyamaSegId =
    'sk:segment:kansai:hankyu-arashiyama-hankyu-ksj-005967-hankyu-ksj-006010' as SkId<'segment'>;
  const arashiyamaLineId = 'sk:line:kansai:hankyu-arashiyama' as SkId<'line'>;
  const st006010 = 'sk:station:kansai:hankyu-ksj-006010' as SkId<'station'>;
  const st005967 = 'sk:station:kansai:hankyu-ksj-005967' as SkId<'station'>;

  const tanimachiLineId = 'sk:line:kansai:osaka-metro-tanimachi' as SkId<'line'>;
  const tmSeg1 =
    'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007030-osaka-metro-ksj-007032' as SkId<'segment'>;
  const tmSeg2Rev =
    'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007032' as SkId<'segment'>;
  const tmSeg3 =
    'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007040' as SkId<'segment'>;
  const tmStStart = 'sk:station:kansai:osaka-metro-ksj-007030' as SkId<'station'>;
  const tmStEnd = 'sk:station:kansai:osaka-metro-ksj-007040' as SkId<'station'>;

  it('preserves Hankyu Arashiyama reverse endpoints (006010 -> 005967), provenance & validFrom through confirmRides', async () => {
    const draft: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: st005967,
      segmentIds: [arashiyamaSegId],
      lineId: arashiyamaLineId,
      vehicleSeriesId: null,
      trainNumber: 'A1205',
      farePaidYen: 170,
      notes: null,
      externalIds: { gtfs: 'hankyu-arashiyama-rev' },
      names: makeLocalizedNames({ ja: '嵐山線', zh: '岚山线', en: 'Arashiyama Line' }),
      provenance: {
        sourceIds: ['sk:source:hankyu:timetable'],
        dataNature: 'derived',
        lastVerifiedAt: '2026-12-01',
        note: 'Derived from Hankyu Arashiyama timetable pattern',
      },
      validFrom: '2026-01-01',
      validTo: '2027-01-01',
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{ drafts: [draft], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    expect(screen.getByText(/路网推导/)).toBeInTheDocument();
    expect(screen.getByText(/松尾大社 → 嵐山/)).toBeInTheDocument();
    expect(screen.getByLabelText(/实际付款/)).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: '按此金额记录' }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    const payload = confirmSpy.mock.calls[0]?.[0];
    const submittedLeg = payload?.legs[0];
    expect(submittedLeg?.ride.originStationId).toBe(st006010);
    expect(submittedLeg?.ride.destinationStationId).toBe(st005967);
    expect(submittedLeg?.ride.segmentIds).toEqual([arashiyamaSegId]);
    expect(submittedLeg?.ride.trainNumber).toBe('A1205');
    expect(submittedLeg?.ride.farePaidYen).toBe(170);
    expect(submittedLeg?.ride.validFrom).toBe('2026-01-01');
    expect(submittedLeg?.ride.validTo).toBe('2027-01-01');
    expect(submittedLeg?.ride.externalIds).toEqual({
      gtfs: 'hankyu-arashiyama-rev',
      'senkiro:ride-entry:payment': 'quote',
      'senkiro:ride-entry:route-draft-quote': '{"travelDate":"2026-12-03","amountYen":170}',
    });
    expect(submittedLeg?.ride.provenance).toEqual(draft.provenance);
    expect(submittedLeg?.segments).toHaveLength(1);
    expect(submittedLeg?.segments[0]?.segmentId).toBe(arashiyamaSegId);
    expect(submittedLeg?.segments[0]?.direction).toBe('reverse');
    expect(
      submittedLeg?.visits.map((v) => ({ stationId: v.stationId, visitKind: v.visitKind })),
    ).toEqual([
      { stationId: st006010, visitKind: 'boarded' },
      { stationId: st005967, visitKind: 'alighted' },
    ]);
  });

  it('assigns per-segment topological directions on mixed-direction path for both Route drafts and manual entry', async () => {
    const mixedDraft: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: tmStStart,
      destinationStationId: tmStEnd,
      segmentIds: [tmSeg1, tmSeg2Rev, tmSeg3],
      lineId: tanimachiLineId,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 240,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:osaka-metro:derived'],
        dataNature: 'derived',
        lastVerifiedAt: '2026-12-01',
      },
      validFrom: null,
      validTo: null,
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    const { unmount } = render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{ drafts: [mixedDraft], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    const routeLeg = confirmSpy.mock.calls[0]?.[0]?.legs[0];
    expect(routeLeg?.ride.segmentIds).toEqual([tmSeg1, tmSeg2Rev, tmSeg3]);
    expect(routeLeg?.segments.map((s) => s.direction)).toEqual(['forward', 'reverse', 'forward']);
    expect(routeLeg?.visits.map((v) => v.visitKind)).toEqual([
      'boarded',
      'passed_through',
      'passed_through',
      'alighted',
    ]);
    expect(routeLeg?.ride.provenance).toEqual(mixedDraft.provenance);
    unmount();

    // Also verify reverse traversal across the same mixed-topology segments via manual builder
    const manualRev = buildManualRideLeg({
      graph: kansaiTrackGraph,
      rideId: 'sk:ride:kansai:tm-mixed-rev',
      travelDate: '2026-12-03',
      selectedSegmentIds: [tmSeg1, tmSeg2Rev, tmSeg3],
      direction: 'reverse',
      primaryLineId: tanimachiLineId,
      vehicleSeriesId: null,
      farePaidYen: 240,
    });
    expect(manualRev.ok).toBe(true);
    if (manualRev.ok) {
      expect(manualRev.input.ride.originStationId).toBe(tmStEnd);
      expect(manualRev.input.ride.destinationStationId).toBe(tmStStart);
      expect(manualRev.input.ride.segmentIds).toEqual([tmSeg3, tmSeg2Rev, tmSeg1]);
      expect(manualRev.input.segments.map((s) => s.direction)).toEqual([
        'reverse',
        'forward',
        'reverse',
      ]);
    }
  });

  it('submits multi-leg Route drafts preserving each leg provenance, endpoints and ordered segments', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const kyotoSegs = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId);
    const firstKyotoSeg = kyotoSegs[0];
    if (!firstKyotoSeg) {
      return;
    }

    const leg1: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: st005967,
      segmentIds: [arashiyamaSegId],
      lineId: arashiyamaLineId,
      vehicleSeriesId: null,
      trainNumber: 'A1',
      farePaidYen: null,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:hankyu:1'],
        dataNature: 'official',
        lastVerifiedAt: '2026-12-01',
      },
      validFrom: '2026-01-01',
      validTo: null,
    };
    const leg2: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: firstKyotoSeg.fromStationId,
      destinationStationId: firstKyotoSeg.toStationId,
      segmentIds: [firstKyotoSeg.id],
      lineId: kyotoLineId,
      vehicleSeriesId: null,
      trainNumber: 'B2',
      farePaidYen: null,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:jr:2'],
        dataNature: 'derived',
        lastVerifiedAt: '2026-12-02',
      },
      validFrom: null,
      validTo: null,
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{ drafts: [leg1, leg2], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    const legs = confirmSpy.mock.calls[0]?.[0]?.legs ?? [];
    expect(legs).toHaveLength(2);
    expect(legs[0]?.ride.id).not.toBe(legs[1]?.ride.id);
    expect(legs[0]?.ride.originStationId).toBe(st006010);
    expect(legs[0]?.ride.destinationStationId).toBe(st005967);
    expect(legs[0]?.segments[0]?.direction).toBe('reverse');
    expect(legs[0]?.ride.provenance.dataNature).toBe('official');
    expect(legs[1]?.ride.originStationId).toBe(firstKyotoSeg.fromStationId);
    expect(legs[1]?.ride.destinationStationId).toBe(firstKyotoSeg.toStationId);
    expect(legs[1]?.segments[0]?.direction).toBe('forward');
    expect(legs[1]?.ride.provenance.dataNature).toBe('derived');
  });

  it('blocks synthetic plans from personal stats in both standalone and mixed batches while keeping manual entry', async () => {
    const syntheticDraft: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: st005967,
      segmentIds: [arashiyamaSegId],
      lineId: arashiyamaLineId,
      vehicleSeriesId: null,
      trainNumber: 'SYN-99',
      farePaidYen: 170,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:synthetic:demo'],
        dataNature: 'synthetic',
        lastVerifiedAt: null,
        note: 'Synthetic fixture only',
      },
      validFrom: null,
      validTo: null,
    };

    // Direct builder guard must reject synthetic unconditionally
    const directRes = buildReviewedRideLeg({
      graph: kansaiTrackGraph,
      rideId: 'sk:ride:kansai:syn-check',
      travelDate: '2026-12-03',
      leg: {
        key: 'draft-0',
        sourceKind: 'draft',
        include: true,
        legId: null,
        originStationId: st006010,
        destinationStationId: st005967,
        lineId: arashiyamaLineId,
        segmentIds: [arashiyamaSegId],
        direction: 'forward',
        farePaidYen: 170,
        fareInputText: '170',
        vehicleSeriesId: null,
        trainNumber: 'SYN-99',
        notes: null,
        externalIds: {},
        names: makeLocalizedNames(),
        provenance: syntheticDraft.provenance,
        validFrom: null,
        validTo: null,
        isSynthetic: false,
      },
    });
    expect(directRes).toEqual({ ok: false, reason: 'synthetic-draft' });

    // Standalone synthetic draft: cannot save; switch to manual entry remains available
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    const { rerender } = render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{ drafts: [syntheticDraft], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    expect(screen.getByText('合成方案（禁止入个人实乘）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '确认保存实乘' })).toBeDisabled();
    expect(confirmSpy).not.toHaveBeenCalled();

    // Clicking switch-to-manual opens clean endpoint entry.
    fireEvent.click(screen.getByRole('button', { name: '改用独立手动录入' }));
    expect(screen.getByRole('combobox', { name: '上车站' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: '下车站' })).toHaveValue('');

    // Mixed [derived, synthetic] batch: only derived is saved
    const derivedDraft: RideDraft = {
      ...syntheticDraft,
      provenance: {
        sourceIds: ['sk:source:hankyu:ok'],
        dataNature: 'derived',
        lastVerifiedAt: '2026-12-01',
      },
    };
    rerender(
      <JourneyWorkspace
        key="mixed-syn"
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{
          drafts: [derivedDraft, syntheticDraft],
          skipped: [],
          travelDate: '2026-12-03',
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    const savedBatch = confirmSpy.mock.calls[0]?.[0]?.legs ?? [];
    expect(savedBatch).toHaveLength(1);
    expect(savedBatch[0]?.ride.provenance.dataNature).toBe('derived');
  });

  it('preserves provenance, validFrom/To, trainNumber, segment directions and visits when edit only changes notes', async () => {
    const startMuni = getKansaiStationMunicipalityEvidence(
      tmStStart,
      '2026-12-03',
      KANSAI_MUNICIPALITY_VERSION,
    );
    const seedEntry: JourneyRideInput = {
      ride: {
        id: 'sk:ride:kansai:edit-preserve-1',
        travelDate: '2026-12-03',
        originStationId: tmStStart,
        destinationStationId: tmStEnd,
        segmentIds: [tmSeg1, tmSeg2Rev, tmSeg3],
        lineId: tanimachiLineId,
        vehicleSeriesId: 'sk:vehicle:jp:jr-west-225',
        trainNumber: '3456M',
        farePaidYen: 580,
        notes: '初始备注',
        externalIds: { odpt: 'trip-1' },
        names: makeLocalizedNames({ zh: '测试乘车' }),
        provenance: {
          sourceIds: ['sk:source:hankyu:odpt'],
          dataNature: 'derived',
          lastVerifiedAt: '2026-12-01',
          note: 'Derived from timetable',
        },
        validFrom: '2026-04-01',
        validTo: '2027-03-31',
        createdAt: '2026-12-01T01:02:03.000Z',
        updatedAt: '2026-12-01T01:02:03.000Z',
      },
      segments: [
        {
          rideId: 'sk:ride:kansai:edit-preserve-1',
          segmentId: tmSeg1,
          direction: 'forward',
          operatingKm: 1.1,
        },
        {
          rideId: 'sk:ride:kansai:edit-preserve-1',
          segmentId: tmSeg2Rev,
          direction: 'reverse',
          operatingKm: 0.9,
        },
        {
          rideId: 'sk:ride:kansai:edit-preserve-1',
          segmentId: tmSeg3,
          direction: 'forward',
          operatingKm: 1.2,
        },
      ],
      visits: [
        { rideId: 'sk:ride:kansai:edit-preserve-1', stationId: tmStStart, visitKind: 'boarded' },
        {
          rideId: 'sk:ride:kansai:edit-preserve-1',
          stationId: 'sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
          visitKind: 'transferred',
        },
        { rideId: 'sk:ride:kansai:edit-preserve-1', stationId: tmStEnd, visitKind: 'alighted' },
      ],
      municipalities: startMuni ? [startMuni] : [],
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph, [seedEntry]);
    const editSpy = vi.spyOn(store, 'editRide');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '编辑' }));
    expect(screen.getByText(/保留原记录来源、有效期、车次与拓扑方向/)).toBeInTheDocument();

    const notesInput = screen.getByLabelText(/乘车备注/);
    fireEvent.change(notesInput, { target: { value: '仅更新备注，不改动证据' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '保存修改' }));
    });

    expect(editSpy).toHaveBeenCalledTimes(1);
    const updated = editSpy.mock.calls[0]?.[0];
    expect(updated?.ride.id).toBe(seedEntry.ride.id);
    expect(updated?.ride.createdAt).toBe(seedEntry.ride.createdAt);
    expect(updated?.ride.originStationId).toBe(seedEntry.ride.originStationId);
    expect(updated?.ride.destinationStationId).toBe(seedEntry.ride.destinationStationId);
    expect(updated?.ride.segmentIds).toEqual(seedEntry.ride.segmentIds);
    expect(updated?.ride.trainNumber).toBe('3456M');
    expect(updated?.ride.farePaidYen).toBe(580);
    expect(updated?.ride.vehicleSeriesId).toBe('sk:vehicle:jp:jr-west-225');
    expect(updated?.ride.provenance).toEqual(seedEntry.ride.provenance);
    expect(updated?.ride.validFrom).toBe('2026-04-01');
    expect(updated?.ride.validTo).toBe('2027-03-31');
    expect(updated?.ride.notes).toBe('仅更新备注，不改动证据');
    expect(updated?.segments).toEqual(seedEntry.segments);
    expect(updated?.visits).toEqual(seedEntry.visits);
    expect(updated?.municipalities).toEqual(seedEntry.municipalities);
  });

  it('retries safely with identical confirmationKey, rideIds & timestamps after lost receipt, and switches key when content changes', async ({
    onTestFinished,
  }) => {
    const draft: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: st005967,
      segmentIds: [arashiyamaSegId],
      lineId: arashiyamaLineId,
      vehicleSeriesId: null,
      trainNumber: 'A1205',
      farePaidYen: 170,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:hankyu:timetable'],
        dataNature: 'derived',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
    };

    const driver = await openNodeLocalDb();
    onTestFinished(() => driver.close());
    const query = createTestQuery();
    const store = await openJourneyStore(driver, {
      nodeId: 'web_retry_test',
      catalogs: [
        {
          ...query,
          segments: kansaiTrackGraph.segments,
          lines: kansaiTrackGraph.lines,
          stations: kansaiTrackGraph.stations,
          municipalities: new Map(),
          stationMunicipality: () => null,
        },
      ],
    });
    let isoCallCount = 0;
    const isoSpy = vi.spyOn(Date.prototype, 'toISOString').mockImplementation(() => {
      isoCallCount += 1;
      return `2026-12-03T12:00:0${isoCallCount}.000Z`;
    });

    const recordedPayloads: Parameters<MemoryJourneyStoreFixture['confirmRides']>[0][] = [];
    let failMode: 'lost-ack-result' | 'none' = 'lost-ack-result';
    const callbacks = {
      confirmRides: vi.fn(
        async (input: Parameters<MemoryJourneyStoreFixture['confirmRides']>[0]) => {
          recordedPayloads.push(structuredClone(input));
          const res = await store.confirmRides(input);
          if (failMode === 'lost-ack-result') {
            // Simulate backend commit succeeded, but caller lost receipt
            failMode = 'none';
            return {
              ok: false as const,
              code: 'STORAGE_FAILURE' as const,
              message: 'Ack lost after write',
            };
          }
          return res;
        },
      ),
      editRide: store.editRide.bind(store),
      undoRide: store.undoRide.bind(store),
      deleteRide: store.deleteRide.bind(store),
    };

    let currentSnap = await store.readJourney(createTestQuery());
    if (!currentSnap.ok) {
      isoSpy.mockRestore();
      return;
    }
    const onRefresh = vi.fn(async () => {
      const next = await store.readJourney(createTestQuery());
      if (next.ok) {
        currentSnap = next;
      }
    });

    const { unmount } = render(
      <JourneyWorkspace
        snapshot={currentSnap.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={callbacks}
        onRefresh={onRefresh}
        initialRouteDrafts={{ drafts: [draft], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    // 1st click: commits in store, receipt lost -> STORAGE_FAILURE banner shown, composer stays open
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('本地存储写入失败');
    expect(onRefresh).not.toHaveBeenCalled();

    // Advance clock before retry & click again without editing anything
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(callbacks.confirmRides).toHaveBeenCalledTimes(2);
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Identical confirmationKey, rideIds, createdAt, updatedAt, and facts!
    expect(recordedPayloads[1]).toEqual(recordedPayloads[0]);
    if (currentSnap.ok) {
      expect(currentSnap.value.timeline).toHaveLength(1);
    }
    unmount();

    // Also verify rejected Promise handling + content-change allocates new confirmationKey
    const store2 = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snap2 = await store2.readJourney(createTestQuery());
    if (!snap2.ok) {
      isoSpy.mockRestore();
      return;
    }
    const payloads2: Parameters<MemoryJourneyStoreFixture['confirmRides']>[0][] = [];
    let rejectFirst = true;
    const rejectCallbacks = {
      confirmRides: vi.fn(
        async (input: Parameters<MemoryJourneyStoreFixture['confirmRides']>[0]) => {
          payloads2.push(structuredClone(input));
          if (rejectFirst) {
            rejectFirst = false;
            throw new Error('Timeout waiting for worker receipt');
          }
          return store2.confirmRides(input);
        },
      ),
      editRide: store2.editRide.bind(store2),
      undoRide: store2.undoRide.bind(store2),
      deleteRide: store2.deleteRide.bind(store2),
    };

    render(
      <JourneyWorkspace
        snapshot={snap2.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={rejectCallbacks}
        onRefresh={() => {}}
        initialRouteDrafts={{ drafts: [draft], skipped: [], travelDate: '2026-12-03' }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('本地存储写入失败');

    // Change fare after failure -> new confirmationKey & rideIds must be issued!
    const fareInput = screen.getByLabelText(/实际付款/);
    fireEvent.change(fareInput, { target: { value: '200' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });
    expect(payloads2).toHaveLength(2);
    expect(payloads2[1]?.confirmationKey).not.toBe(payloads2[0]?.confirmationKey);
    expect(payloads2[1]?.legs[0]?.ride.id).not.toBe(payloads2[0]?.legs[0]?.ride.id);
    expect(payloads2[1]?.legs[0]?.ride.farePaidYen).toBe(200);

    isoSpy.mockRestore();
  });

  it('blocks entire multi-leg batch atomically and names the failing leg when any selected leg cannot be built', async () => {
    const validLeg1: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: st005967,
      segmentIds: [arashiyamaSegId],
      lineId: arashiyamaLineId,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 170,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:hankyu:1'],
        dataNature: 'derived',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
    };
    const invalidLeg2: RideDraft = {
      travelDate: '2026-12-03',
      originStationId: st006010,
      destinationStationId: tmStEnd,
      // Mismatched/unknown segment on included leg #2
      segmentIds: ['sk:segment:kansai:does-not-exist' as SkId<'segment'>],
      lineId: tanimachiLineId,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 240,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:metro:bad'],
        dataNature: 'derived',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
    };

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const confirmSpy = vi.spyOn(store, 'confirmRides');
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      return;
    }

    render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{
          drafts: [validLeg1, invalidLeg2],
          skipped: [],
          travelDate: '2026-12-03',
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' }));
    });

    // Must not partially submit validLeg1 when invalidLeg2 fails
    expect(confirmSpy).not.toHaveBeenCalled();
    const leg2Error = document.querySelector('[data-leg-error="draft-1"]');
    expect(leg2Error).not.toBeNull();
    expect(leg2Error?.textContent).toContain('第 2 腿');
    expect(leg2Error?.textContent).toContain('不存在的区段');

    // Also test invalid fare text on an included valid draft leg blocks batch atomically
    const validLeg2: RideDraft = {
      ...validLeg1,
      originStationId: st005967,
      destinationStationId: st006010,
      segmentIds: [arashiyamaSegId],
    };
    const { rerender } = render(
      <JourneyWorkspace
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        vehicles={TEST_VEHICLES}
        lang="zh-CN"
        callbacks={store}
        onRefresh={() => {}}
        initialRouteDrafts={{
          drafts: [validLeg1, validLeg2],
          skipped: [],
          travelDate: '2026-12-03',
        }}
      />,
    );
    const fareInputs = screen.getAllByLabelText(/实际付款/);
    const secondFare = fareInputs[fareInputs.length - 1];
    if (secondFare) {
      fireEvent.change(secondFare, { target: { value: 'abc' } });
    }
    const saveButtons = screen.getAllByRole('button', { name: '确认保存实乘' });
    const lastSaveBtn = saveButtons[saveButtons.length - 1];
    if (lastSaveBtn) {
      await act(async () => {
        fireEvent.click(lastSaveBtn);
      });
    }
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert').some((el) => el.textContent?.includes('第 2 腿'))).toBe(
      true,
    );
    rerender(<div />);
  });
});
