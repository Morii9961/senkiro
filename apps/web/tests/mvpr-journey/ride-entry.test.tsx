// @vitest-environment jsdom
import {
  type ConfirmJourneyRidesInput,
  type JourneyResult,
  type Locale,
  makeLocalizedNames,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { openJourneyStore } from '@senkiro/journey-store';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  JourneyWorkspace,
  type JourneyWriteCallbacks,
  type RouteDraftReview,
} from '../../src/features/journey/JourneyWorkspace.tsx';
import { buildManualRideLeg } from '../../src/features/journey/manual-segment-builder.ts';
import type { RideEntryStart } from '../../src/features/journey/ride-entry-composer.tsx';
import {
  baselineRideEntry,
  type RideEntryDependencies,
} from '../../src/features/journey/ride-entry-data.ts';
import { findLinePaths, findServicePaths } from '../../src/features/journey/ride-entry-paths.ts';
import {
  paidAmount,
  startRideEntrySettings,
} from '../../src/features/journey/ride-entry-review.ts';
import {
  createTestQuery,
  MemoryJourneyStoreFixture,
} from '../journey-vehicles/journey-test-harness.ts';
import {
  airport,
  airportLine,
  fixtureDate,
  fixtureDependencies,
  fixtureVehicles,
  hineno,
  loopDestination,
  loopLine,
  loopOrigin,
  rinku,
  series223,
  series225,
  series235,
  series281,
} from './fixtures.ts';

const query = createTestQuery();
const fixtureStore = new MemoryJourneyStoreFixture(kansaiTrackGraph);
function value<T>(result: JourneyResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.code}: ${result.message}`);
  }
  return result.value;
}

async function mount({
  line = airportLine,
  endpoints,
  drafts,
  deps,
  callbacks = fixtureStore,
  lang = 'zh-CN',
}: {
  line?: SkId<'line'>;
  endpoints?: RideEntryStart;
  drafts?: RouteDraftReview;
  deps?: RideEntryDependencies;
  callbacks?: JourneyWriteCallbacks;
  lang?: Locale;
} = {}) {
  const snapshot = value(await fixtureStore.readJourney(query));
  return render(
    <JourneyWorkspace
      snapshot={snapshot}
      trackGraph={kansaiTrackGraph}
      vehicles={fixtureVehicles}
      lang={lang}
      callbacks={callbacks}
      onRefresh={() => {}}
      initialComposerOpen
      {...(drafts ? { initialRouteDrafts: drafts } : {})}
      initialDate={fixtureDate}
      initialLineId={line}
      {...(endpoints ? { initialEndpoints: endpoints } : {})}
      {...(deps ? { rideEntryDependencies: deps } : {})}
    />,
  );
}

function search(label: string, text: string) {
  const input = screen.getByRole('combobox', { name: label });
  fireEvent.change(input, { target: { value: text } });
  return input;
}

function select(field: HTMLElement, choice: string) {
  fireEvent.change(field, { target: { value: choice } });
}

function chooseLoop() {
  const paths = screen.getAllByRole('radio');
  expect(paths.length).toBeGreaterThanOrEqual(2);
  expect(screen.queryByRole('region', { name: '单程' })).toBeNull();
  fireEvent.click(paths[0] as HTMLElement);
  fireEvent.click(screen.getByRole('button', { name: '往返' }));
  return {
    go: within(screen.getByRole('region', { name: '去程' })),
    back: within(screen.getByRole('region', { name: '回程' })),
  };
}

it('searches Japanese, Chinese and English, reverses airport segments, and filters known service vehicles', async () => {
  const confirm = vi
    .fn<JourneyWriteCallbacks['confirmRides']>()
    .mockImplementation(async (input) => ({
      ok: true,
      value: { rideIds: input.legs.map(({ ride }) => ride.id) },
    }));
  await mount({
    callbacks: {
      confirmRides: confirm,
      editRide: fixtureStore.editRide,
      undoRide: fixtureStore.undoRide,
      deleteRide: fixtureStore.deleteRide,
    },
  });
  const board = search('上车站', 'ひねの');
  fireEvent.keyDown(board, { key: 'ArrowDown' });
  expect(board).toHaveAttribute('aria-activedescendant');
  fireEvent.keyDown(board, { key: 'Enter' });
  search('下车站', 'Kansai-airport');
  fireEvent.click(screen.getByRole('option', { name: /関西空港/ }));
  expect(screen.getByText(/日根野 → りんくうタウン → 関西空港/)).toBeInTheDocument();
  const oneWay = within(screen.getByRole('region', { name: '单程' }));
  select(oneWay.getByLabelText('实际乘坐服务'), 'w0-airport-rapid');
  expect(oneWay.getByRole('button', { name: '223系' })).toBeInTheDocument();
  expect(oneWay.getByRole('button', { name: '225系' })).toBeInTheDocument();
  expect(oneWay.queryByRole('button', { name: '281系' })).toBeNull();
  expect(oneWay.queryByRole('option', { name: /HARUKA/ })).toBeNull();
  fireEvent.click(oneWay.getByRole('button', { name: '225系' }));
  expect(screen.getByText('此经路暂无有据总价。')).toBeInTheDocument();
  expect(confirm).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '确认并保存乘车' })));
  const leg = confirm.mock.calls[0]?.[0].legs[0];
  expect(leg?.ride).toMatchObject({
    originStationId: hineno,
    destinationStationId: airport,
    vehicleSeriesId: series225,
    farePaidYen: null,
  });
  expect(leg?.segments.map(({ direction }) => direction)).toEqual(['reverse', 'reverse']);
  expect(leg?.visits.map(({ visitKind }) => visitKind)).toEqual([
    'boarded',
    'passed_through',
    'alighted',
  ]);
});

it('keeps service date evidence and manually selected catalog entries distinct', async () => {
  const confirm = vi
    .fn<JourneyWriteCallbacks['confirmRides']>()
    .mockImplementation(async (input) => ({
      ok: true,
      value: { rideIds: input.legs.map(({ ride }) => ride.id) },
    }));
  await mount({
    endpoints: { originStationId: airport, destinationStationId: hineno },
    callbacks: {
      confirmRides: confirm,
      editRide: fixtureStore.editRide,
      undoRide: fixtureStore.undoRide,
      deleteRide: fixtureStore.deleteRide,
    },
  });
  select(screen.getByLabelText('实际乘坐服务'), 'w0-haruka');
  expect(screen.getByRole('button', { name: '281系' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '223系' })).toBeNull();
  fireEvent.change(screen.getByLabelText('乘车日期'), { target: { value: '2026-12-05' } });
  expect(screen.queryByRole('button', { name: '281系' })).toBeNull();
  expect(screen.getByRole('button', { name: '确认并保存乘车' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '服务未记录' }));
  fireEvent.click(screen.getByRole('button', { name: '搜索其他车型' }));
  search('搜索其他车型', 'a series with no match');
  expect(screen.getByText(/目录无匹配项/)).toBeInTheDocument();
  search('搜索其他车型', 'ｅ２３５');
  fireEvent.click(screen.getByRole('option', { name: /E235系/ }));
  expect(screen.getByText(/乘客在目录手选/)).toBeInTheDocument();
  select(screen.getByLabelText('实付方式'), 'pass');
  expect(confirm).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '确认并保存乘车' })));
  expect(confirm.mock.calls[0]?.[0].legs[0].ride).toMatchObject({
    vehicleSeriesId: series235,
    farePaidYen: null,
    externalIds: {
      'senkiro:ride-entry:payment': 'pass',
      'senkiro:ride-entry:vehicle': '{"method":"catalog","sourceRefs":[]}',
    },
  });
});

it('shows two distinct loop routes, requires via for a full loop, and identifies same-name stations', async () => {
  const segments = kansaiTrackGraph.segments.filter(({ railLineIds }) =>
    railLineIds.includes(loopLine),
  );
  expect(findLinePaths(segments, loopOrigin, loopOrigin, null)).toEqual([]);
  expect(findLinePaths(segments, loopOrigin, loopOrigin, loopDestination)).toHaveLength(2);
  expect(findLinePaths(segments, loopOrigin, hineno, null)).toEqual([]);
  expect(
    findLinePaths(
      segments.map((segment) => ({
        ...segment,
        provenance: { ...segment.provenance, dataNature: 'synthetic' },
      })),
      loopOrigin,
      loopDestination,
      null,
    ),
  ).toEqual([]);
  await mount({
    line: loopLine,
    endpoints: { originStationId: loopOrigin, destinationStationId: loopDestination },
  });
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: '清除 上车站' }));
  expect(screen.getByRole('combobox', { name: '上车站' })).toHaveValue('');
  const sameNames = ['sk:station:kansai:test-one', 'sk:station:kansai:test-two'] as const;
  const station = kansaiTrackGraph.stations.find(({ id }) => id === airport);
  const second = kansaiTrackGraph.operators.find(({ id }) => id !== station?.operatorId);
  const sampleSegment = kansaiTrackGraph.segments[0];
  if (!station || !second || !sampleSegment) {
    throw new Error('fixture requires station and operator');
  }
  const copy: TrackGraph = {
    ...kansaiTrackGraph,
    stations: [
      ...kansaiTrackGraph.stations,
      ...sameNames.map((id, index) => ({
        ...station,
        id,
        names: makeLocalizedNames({ zh: '同名站', ja: '同名駅', en: 'Same name' }),
        operatorId: index === 0 ? station.operatorId : second.id,
      })),
    ],
    segments: [
      ...kansaiTrackGraph.segments,
      ...sameNames.map((id, index) => ({
        ...sampleSegment,
        id: `sk:segment:kansai:sample-${index}` as const,
        fromStationId: id,
        toStationId: airport,
        railLineIds: [airportLine],
      })),
    ],
  };
  const snapshot = value(await fixtureStore.readJourney(query));
  const { unmount } = render(
    <JourneyWorkspace
      snapshot={snapshot}
      initialComposerOpen
      initialLineId={airportLine}
      trackGraph={copy}
      vehicles={[]}
      lang="zh-CN"
      callbacks={fixtureStore}
      onRefresh={() => {}}
    />,
  );
  const allBoards = screen.getAllByRole('combobox', { name: '上车站' });
  fireEvent.change(allBoards.at(-1) as HTMLElement, { target: { value: '同名駅' } });
  const options = screen.getAllByRole('option', { name: /同名站/ });
  expect(options).toHaveLength(2);
  expect(options[0]?.textContent).not.toBe(options[1]?.textContent);
  unmount();
});

it('uses a proven through handoff and rejects an otherwise identical discontinuous segment pair', () => {
  const source = kansaiTrackGraph.segments.filter(({ railLineIds }) =>
    railLineIds.includes(airportLine),
  );
  const first = source.find(({ fromStationId }) => fromStationId === airport);
  const second = source.find(({ toStationId }) => toStationId === hineno);
  const boundary = kansaiTrackGraph.stations.find(({ id }) => id === rinku);
  if (!first || !second || !boundary) {
    throw new Error('incomplete airport fixture');
  }
  const alias = 'sk:station:kansai:fixture-alias';
  const complex: SkId<'complex'> = 'sk:complex:kansai:fixture-complex';
  const foreign = 'sk:operator:jp:fixture-boundary';
  const graph: TrackGraph = {
    ...kansaiTrackGraph,
    stations: [
      ...kansaiTrackGraph.stations.map((station) =>
        station.id === rinku ? { ...station, stationComplexId: complex } : station,
      ),
      { ...boundary, id: alias, stationComplexId: complex, operatorId: foreign },
    ],
    segments: kansaiTrackGraph.segments.map((segment) =>
      segment.id === second.id
        ? { ...segment, fromStationId: alias, operatorId: foreign }
        : segment,
    ),
  };
  const pattern = {
    segmentIds: [first.id, second.id],
    stationIds: [airport, rinku, alias, hineno] as const,
    stopStationIds: [airport, hineno] as const,
    validFrom: null,
    validTo: null,
    routeServiceId: null,
    sourceRefs: ['fixture through handoff'],
  };
  const service = {
    id: 'fixture through',
    names: makeLocalizedNames(),
    lineIds: [airportLine] as const,
    patterns: [pattern],
  };
  expect(findServicePaths(graph, service, airport, hineno, null)).toEqual([]);
  const through = {
    throughServiceId: 'sk:through:kansai:fixture' as const,
    stopStationIds: [...pattern.stationIds],
  };
  const matches = findServicePaths(
    graph,
    { ...service, patterns: [{ ...pattern, through }] },
    airport,
    hineno,
    null,
  );
  expect(matches[0]?.path.operatorIds).toEqual([first.operatorId, foreign]);
  expect(matches[0]?.path.stationIds).toEqual([airport, rinku, alias, hineno]);
  const haruka = baselineRideEntry.services.find(({ id }) => id === 'w0-haruka');
  expect(haruka && findServicePaths(kansaiTrackGraph, haruka, airport, rinku, null)).toEqual([]);
});

it('rolls back a mixed-date SQLite batch, replays a lost receipt once, and restores an edited old ride', async ({
  onTestFinished,
}) => {
  const driver = await openNodeLocalDb();
  onTestFinished(() => driver.close());
  const store = await openJourneyStore(driver, {
    nodeId: 'mvpr_journey',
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
  const seedId = 'sk:ride:kansai:mvpr-existing' as const;
  const existingLeg = buildManualRideLeg({
    graph: kansaiTrackGraph,
    rideId: seedId,
    travelDate: fixtureDate,
    selectedSegmentIds: kansaiTrackGraph.segments
      .filter(({ railLineIds }) => railLineIds.includes(airportLine))
      .map(({ id }) => id),
    direction: 'reverse',
    primaryLineId: airportLine,
    vehicleSeriesId: series225,
    farePaidYen: 0,
    notes: '原备注',
  });
  if (!existingLeg.ok) {
    throw new Error(existingLeg.reason);
  }
  const original = existingLeg.input;
  const seedInput = {
    ...original,
    ride: { ...original.ride, externalIds: { before: 'legacy-source' } },
  };
  value(
    await store.confirmRides({
      confirmationKey: 'mvpr-existing',
      travelDate: fixtureDate,
      legs: [seedInput],
    }),
  );
  const payloads: ConfirmJourneyRidesInput[] = [];
  let failure: string | null = null;
  const callbacks: JourneyWriteCallbacks = {
    ...store,
    confirmRides: vi.fn<JourneyWriteCallbacks['confirmRides']>(async (input) => {
      payloads.push(structuredClone(input));
      const second = input.legs[1];
      if (!second) {
        throw new Error('Missing return');
      }
      if (payloads.length === 1) {
        const conflict = {
          ...second,
          ride: { ...second.ride, id: seedId },
          segments: second.segments.map((segment) => ({ ...segment, rideId: seedId })),
          visits: second.visits.map((visit) => ({ ...visit, rideId: seedId })),
        };
        const result = await store.confirmRides({ ...input, legs: [input.legs[0], conflict] });
        failure = result.ok ? 'unexpected success' : result.code;
        return result;
      }
      const persisted = await store.confirmRides(input);
      return payloads.length === 2 && persisted.ok
        ? { ok: false, code: 'STORAGE_FAILURE', message: 'Lost receipt' }
        : persisted;
    }),
  };
  const before = value(await store.exportBackup('json'));
  const mounted = await mount({
    line: loopLine,
    endpoints: { originStationId: loopOrigin, destinationStationId: loopDestination },
    deps: { ...fixtureDependencies, supportsMixedDates: true },
    callbacks,
  });
  const { go, back } = chooseLoop();
  fireEvent.change(back.getByLabelText('乘车日期'), { target: { value: '2026-12-05' } });
  select(go.getByLabelText('实际乘坐服务'), 'fixture-outbound');
  select(back.getByLabelText('实际乘坐服务'), 'fixture-return');
  select(go.getByLabelText('席别与附加券'), 'fixture-reserved');
  select(back.getByLabelText('席别与附加券'), 'fixture-green');
  fireEvent.click(go.getByRole('button', { name: '223系' }));
  fireEvent.click(back.getByRole('button', { name: '281系' }));
  expect(await go.findByRole('button', { name: '按此金额记录' })).toBeInTheDocument();
  expect(await back.findByText('仅有部分分项，合计未知。')).toBeInTheDocument();
  expect(go.queryByText(/已确认实付/)).toBeNull();
  fireEvent.click(go.getByRole('button', { name: '按此金额记录' }));
  select(back.getByLabelText('实付方式'), 'unallocated');
  const save = () =>
    act(async () => fireEvent.click(screen.getByRole('button', { name: '一次确认去返两条' })));
  await save();
  expect(failure).toBe('CONFLICT');
  expect(value(await store.exportBackup('json'))).toEqual(before);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(back.getByLabelText('乘车日期')).toHaveValue('2026-12-05');
  expect(back.getByLabelText('席别与附加券')).toHaveValue('fixture-green');
  await save();
  const written = value(await store.exportBackup('json'));
  await save();
  expect(value(await store.exportBackup('json'))).toEqual(written);
  expect(payloads).toHaveLength(3);
  expect(payloads[1]).toEqual(payloads[0]);
  expect(payloads[2]).toEqual(payloads[1]);
  const facts = value(await store.readJourney({ ...query, lineIds: [loopLine] }));
  expect(facts.timeline.map(({ ride }) => ride.travelDate)).toEqual(['2026-12-05', fixtureDate]);
  expect(payloads[0]?.travelDate).toBe(fixtureDate);
  const [goRide, backRide] = payloads[0]?.legs ?? [];
  expect(goRide?.ride).toMatchObject({
    travelDate: fixtureDate,
    farePaidYen: 760,
    vehicleSeriesId: series223,
    externalIds: { 'senkiro:ride-entry:seat': 'fixture-reserved' },
  });
  expect(backRide?.ride).toMatchObject({
    travelDate: '2026-12-05',
    farePaidYen: null,
    vehicleSeriesId: series281,
    externalIds: {
      'senkiro:ride-entry:seat': 'fixture-green',
      'senkiro:ride-entry:payment': 'unallocated',
    },
  });
  expect(backRide?.ride.segmentIds).toEqual([...(goRide?.ride.segmentIds ?? [])].reverse());
  expect(facts.counts.riddenSegments).toBe(goRide?.ride.segmentIds.length);
  expect(facts.counts.visitedStations).toBe(2);
  mounted.unmount();

  const seedSnapshot = value(await store.readJourney({ ...query, lineIds: [airportLine] }));
  const old = seedSnapshot.timeline[0];
  if (!old) {
    throw new Error('Missing legacy ride');
  }
  render(
    <JourneyWorkspace
      snapshot={seedSnapshot}
      trackGraph={kansaiTrackGraph}
      vehicles={fixtureVehicles}
      lang="zh-CN"
      callbacks={store}
      onRefresh={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: '编辑' }));
  fireEvent.change(screen.getByLabelText(/乘车备注/), { target: { value: '只改备注' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '保存修改' })));
  const edited = value(await store.readJourney({ ...query, lineIds: [airportLine] })).timeline[0];
  expect(edited).toEqual({
    ...old,
    ride: { ...old.ride, notes: '只改备注', updatedAt: edited?.ride.updatedAt },
  });
  value(await store.undoRide(seedId));
  const restored = value(await store.readJourney({ ...query, lineIds: [airportLine] })).timeline[0];
  expect(restored).toEqual({ ...old, ride: { ...old.ride, updatedAt: restored?.ride.updatedAt } });
});

it('retains per-leg dates in one payload and respects an adapter without mixed-date support', async () => {
  const endpoints = { originStationId: loopOrigin, destinationStationId: loopDestination };
  const confirm = vi
    .fn<JourneyWriteCallbacks['confirmRides']>()
    .mockResolvedValue({ ok: false, code: 'STORAGE_FAILURE', message: 'test' });
  const callbacks = {
    confirmRides: confirm,
    editRide: fixtureStore.editRide,
    undoRide: fixtureStore.undoRide,
    deleteRide: fixtureStore.deleteRide,
  };
  const mounted = await mount({ line: loopLine, endpoints, deps: fixtureDependencies, callbacks });
  const { back } = chooseLoop();
  fireEvent.change(back.getByLabelText('乘车日期'), { target: { value: '2026-12-05' } });
  expect(screen.getByRole('button', { name: '一次确认去返两条' })).toBeDisabled();
  expect(confirm).not.toHaveBeenCalled();
  mounted.unmount();

  await mount({
    line: loopLine,
    endpoints,
    deps: { ...fixtureDependencies, supportsMixedDates: true },
    callbacks,
  });
  const legs = chooseLoop();
  fireEvent.change(legs.back.getByLabelText('乘车日期'), { target: { value: '2026-12-05' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '一次确认去返两条' })));
  expect(confirm.mock.calls[0]?.[0].legs.map(({ ride }) => ride.travelDate)).toEqual([
    fixtureDate,
    '2026-12-05',
  ]);
  fireEvent.change(legs.go.getByLabelText(/乘车备注/), { target: { value: '新内容' } });
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '一次确认去返两条' })));
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  expect(confirm.mock.calls[0]?.[0].confirmationKey).not.toBe(
    confirm.mock.calls[1]?.[0].confirmationKey,
  );
});

it('requires fresh confirmation when a provider revises the amount for the same request', () => {
  const settings = {
    ...startRideEntrySettings(fixtureDate),
    payment: 'quote' as const,
    acceptedQuote: { key: 'same-request', amountYen: 760 },
  };
  const review = {
    basis: null,
    products: [],
    product: null,
    key: 'same-request',
    vehicles: [],
    quoting: false,
    quote: { status: 'verified' as const, amountYen: 760, components: [], sourceRefs: ['fixture'] },
  };
  expect(paidAmount(settings, review)).toBe(760);
  expect(
    paidAmount(settings, { ...review, quote: { ...review.quote, amountYen: 800 } }),
  ).toBeNull();
  expect(paidAmount(settings, { ...review, key: 'different-request' })).toBeNull();
});

it('prefills only the boarding station when destinationStationId is omitted or null, then quotes and saves after choosing alighting station', async () => {
  const cases: readonly RideEntryStart[] = [
    { originStationId: hineno },
    { originStationId: hineno, destinationStationId: null },
  ];
  for (const endpoints of cases) {
    const quote = vi.fn<NonNullable<RideEntryDependencies['quote']>>(async () => ({
      status: 'verified',
      amountYen: 380,
      components: [
        {
          id: 'base',
          names: makeLocalizedNames({ zh: '基础运价', ja: '普通運賃', en: 'Base fare' }),
          amountYen: 380,
        },
      ],
      sourceRefs: ['fixture-quote'],
    }));
    const confirm = vi
      .fn<JourneyWriteCallbacks['confirmRides']>()
      .mockImplementation(async (input) => ({
        ok: true,
        value: { rideIds: input.legs.map(({ ride }) => ride.id) },
      }));
    const mounted = await mount({
      line: airportLine,
      endpoints,
      deps: { ...baselineRideEntry, quote },
      callbacks: {
        confirmRides: confirm,
        editRide: fixtureStore.editRide,
        undoRide: fixtureStore.undoRide,
        deleteRide: fixtureStore.deleteRide,
      },
    });
    expect(screen.getByRole('combobox', { name: '上车站' })).toHaveValue('日根野');
    expect(screen.getByRole('combobox', { name: '下车站' })).toHaveValue('');
    expect(screen.queryByRole('region', { name: '单程' })).toBeNull();
    expect(screen.getByRole('button', { name: '确认并保存乘车' })).toBeDisabled();
    expect(quote).not.toHaveBeenCalled();

    search('下车站', 'Kansai-airport');
    fireEvent.click(screen.getByRole('option', { name: /関西空港/ }));
    expect(screen.getByText(/日根野 → りんくうタウン → 関西空港/)).toBeInTheDocument();
    await waitFor(() =>
      expect(quote).toHaveBeenCalledWith(
        expect.objectContaining({
          originStationId: hineno,
          destinationStationId: airport,
        }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: '按此金额记录' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: '确认并保存乘车' })));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]?.[0].legs[0]?.ride).toMatchObject({
      originStationId: hineno,
      destinationStationId: airport,
      farePaidYen: 380,
    });
    mounted.unmount();
  }
});

it('keeps immediate path, quote and save behavior unchanged when both endpoints are prefilled', async () => {
  const endpoints: RideEntryStart = { originStationId: hineno, destinationStationId: airport };
  const quote = vi.fn<NonNullable<RideEntryDependencies['quote']>>(async () => ({
    status: 'verified',
    amountYen: 380,
    components: [
      {
        id: 'base',
        names: makeLocalizedNames({ zh: '基础运价', ja: '普通運賃', en: 'Base fare' }),
        amountYen: 380,
      },
    ],
    sourceRefs: ['fixture-quote'],
  }));
  const confirm = vi
    .fn<JourneyWriteCallbacks['confirmRides']>()
    .mockImplementation(async (input) => ({
      ok: true,
      value: { rideIds: input.legs.map(({ ride }) => ride.id) },
    }));
  await mount({
    line: airportLine,
    endpoints,
    deps: { ...baselineRideEntry, quote },
    callbacks: {
      confirmRides: confirm,
      editRide: fixtureStore.editRide,
      undoRide: fixtureStore.undoRide,
      deleteRide: fixtureStore.deleteRide,
    },
  });
  expect(screen.getByRole('combobox', { name: '上车站' })).toHaveValue('日根野');
  expect(screen.getByRole('combobox', { name: '下车站' })).toHaveValue('関西空港');
  expect(screen.getByText(/日根野 → りんくうタウン → 関西空港/)).toBeInTheDocument();
  expect(screen.getByRole('region', { name: '单程' })).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: '按此金额记录' }));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '确认并保存乘车' })));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(confirm.mock.calls[0]?.[0].legs[0]?.ride).toMatchObject({
    originStationId: hineno,
    destinationStationId: airport,
    farePaidYen: 380,
  });
});

it('opens a Route draft at leg review and preserves the same directed ride evidence', async () => {
  const confirmed = vi.fn<JourneyWriteCallbacks['confirmRides']>().mockResolvedValue({
    ok: true,
    value: { rideIds: [] },
  });
  const path = findLinePaths(
    kansaiTrackGraph.segments.filter(({ railLineIds }) => railLineIds.includes(airportLine)),
    hineno,
    airport,
    null,
  )[0];
  if (!path) {
    throw new Error('Expected the published airport track section.');
  }
  const provenance = {
    sourceIds: ['sk:source:fixture:route'],
    dataNature: 'derived' as const,
    lastVerifiedAt: null,
    note: 'Route draft fixture.',
  };
  await mount({
    drafts: {
      drafts: [
        {
          travelDate: fixtureDate,
          originStationId: hineno,
          destinationStationId: airport,
          lineId: airportLine,
          segmentIds: [...path.segmentIds],
          vehicleSeriesId: null,
          trainNumber: null,
          farePaidYen: null,
          notes: null,
          externalIds: {},
          names: makeLocalizedNames(),
          provenance,
          validFrom: null,
          validTo: null,
        },
      ],
      skipped: [],
      travelDate: fixtureDate,
    },
    callbacks: {
      confirmRides: confirmed,
      editRide: fixtureStore.editRide,
      undoRide: fixtureStore.undoRide,
      deleteRide: fixtureStore.deleteRide,
    },
  });
  expect(screen.queryByRole('combobox', { name: '上车站' })).toBeNull();
  expect(
    document.querySelector('[data-ride-entry-stage="segments"] [data-review-leg]'),
  ).toBeVisible();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: '确认保存实乘' })));
  const saved = confirmed.mock.calls[0]?.[0].legs[0];
  expect(saved?.ride).toMatchObject({
    originStationId: hineno,
    destinationStationId: airport,
    lineId: airportLine,
    travelDate: fixtureDate,
    segmentIds: path.segmentIds,
    provenance,
  });
  expect(saved?.segments.map(({ direction }) => direction)).toEqual(['reverse', 'reverse']);
  expect(saved?.visits.map(({ visitKind }) => visitKind)).toEqual([
    'boarded',
    'passed_through',
    'alighted',
  ]);
});
