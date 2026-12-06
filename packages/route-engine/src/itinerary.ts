import {
  assertRouteItinerary,
  type ItineraryFare,
  type ItineraryFareRequest,
  makeLocalizedNames,
  type Provenance,
  type RouteItinerary,
  type RouteLeg,
  type RouteQuery,
  type RouteRideLeg,
  type RouteWarningCode,
  type ServiceFareProducts,
  type ServicePattern,
} from '@senkiro/contracts';
import { japaneseHolidaySource } from './calendar.ts';
import { stableHash } from './hash.ts';
import type { RouteNetwork } from './network.ts';
import type { RideTrack } from './ride-path.ts';
import type { Arrival, RideChoice } from './search.ts';

export type FareCalculator = (request: ItineraryFareRequest) => ItineraryFare;
export type ResolveFareProducts = (
  pattern: ServicePattern,
  travelDate: string,
) => ServiceFareProducts | undefined;

const warningMessages = {
  'frequency-schedule': makeLocalizedNames({
    zh: '乘车时间依据标准所需时间和发车间隔估算。',
    ja: '標準所要時間と運転間隔に基づく概算です。',
    en: 'Travel time is estimated from standard ride times and service intervals.',
  }),
  'transfer-estimated': makeLocalizedNames({
    zh: '换乘预留为估算，非实测步行时间。',
    ja: '乗換の余裕時間は目安で、実測の徒歩時間ではありません。',
    en: 'The transfer allowance is an estimate of time to allow for the transfer.',
  }),
  'endpoint-differs': makeLocalizedNames({
    zh: '所选地点有多个成员站，请确认本方案的实际出发站和到达站。',
    ja: '選択したエリアに複数の駅があります。この経路の出発駅と到着駅をご確認ください。',
    en: 'The selected place contains multiple stations. Check this route’s actual departure and arrival stations.',
  }),
  'step-free-unverified': makeLocalizedNames({
    zh: '部分换乘的无台阶信息尚未核实。',
    ja: '一部の乗換経路で段差の有無を確認できていません。',
    en: 'Step-free access is unverified for some transfers.',
  }),
  'fare-products-unverified': makeLocalizedNames({
    zh: '部分列车的附加票要求尚未核实。',
    ja: '一部の列車で追加料金の条件を確認できていません。',
    en: 'Supplement requirements are unverified for some rides.',
  }),
  'fare-unavailable': makeLocalizedNames({
    zh: '本方案的总票价无法确定。',
    ja: 'この経路の合計運賃は確定できません。',
    en: 'The total fare for this itinerary is unavailable.',
  }),
} satisfies Record<RouteWarningCode, ReturnType<typeof makeLocalizedNames>>;

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

function combineProvenance(records: readonly Provenance[]): Provenance {
  const dates = records.flatMap(({ lastVerifiedAt }) =>
    lastVerifiedAt === null ? [] : [lastVerifiedAt],
  );
  return {
    sourceIds: unique(records.flatMap(({ sourceIds }) => sourceIds)),
    dataNature: records.some(({ dataNature }) => dataNature === 'synthetic')
      ? 'synthetic'
      : 'derived',
    lastVerifiedAt: dates.length === records.length ? (dates.sort()[0] ?? null) : null,
  };
}

function buildRide(
  network: RouteNetwork,
  choice: RideChoice,
  query: RouteQuery,
  resolveFareProducts: ResolveFareProducts,
): { leg: Omit<RouteRideLeg, 'id'>; usesShinkansen: boolean } | null {
  const { board, alight, headway } = choice;
  const run = network.runs[choice.run];
  const pattern = run === undefined ? undefined : network.patterns[run.pattern];
  const boardStation = network.trackGraph.stations[network.stopStations[board] ?? -1];
  const alightStation = network.trackGraph.stations[network.stopStations[alight] ?? -1];
  if (
    run === undefined ||
    pattern === undefined ||
    boardStation === undefined ||
    alightStation === undefined
  ) {
    return null;
  }

  const exact = run.kind === 'timetable';
  const sections = network.rideSections.slice(board + 1, alight + 1);
  const segments = sections.flatMap((section) => section?.segments ?? []);
  const complete = sections.every((section) => section?.segments != null);
  const sectionLines = unique(
    sections.flatMap((section) =>
      [section?.firstLine, section?.lastLine].flatMap((line) => (line === undefined ? [] : [line])),
    ),
  );
  const segmentLines = unique(
    segments.flatMap((segment) => {
      const line = network.segmentLine(segment, pattern);
      return line === undefined ? [] : [line];
    }),
  );
  const railLineIds =
    complete && segmentLines.length > 0
      ? segmentLines
      : sectionLines.length > 0
        ? sectionLines
        : pattern.railLineIds;
  const operators = unique(segments.map((segment) => segment.operatorId));
  const lineOperators = unique(
    railLineIds.flatMap((line) => {
      const operator = network.linesById.get(line)?.operatorId;
      return operator === undefined ? [] : [operator];
    }),
  );
  const orderedOperators = complete && operators.length > 0 ? operators : lineOperators;
  const through =
    pattern.throughServiceId === null
      ? undefined
      : network.throughServices.get(pattern.throughServiceId);
  const crossedBoundaryHandoff =
    sections.some((section) => section?.boundaryHandoff === true) && orderedOperators.length > 1;
  const isThrough =
    through !== undefined &&
    ((railLineIds.includes(through.fromRailLineId) && railLineIds.includes(through.toRailLineId)) ||
      crossedBoundaryHandoff);

  const operatorIds = isThrough
    ? unique([...orderedOperators, ...through.operatorIds])
    : orderedOperators.length > 0
      ? orderedOperators
      : [pattern.operatorId];
  const track: RideTrack = {
    segmentIds: complete ? segments.map((segment) => segment.id) : [],
    railLineIds: [...railLineIds],
    operatorIds,
    usesShinkansen:
      segments.some((segment) => segment.isShinkansen) ||
      railLineIds.some((id) => network.linesById.get(id)?.lineClass === 'shinkansen'),
  };
  const stopStationIds = exact
    ? Array.from(network.stopStations.subarray(board, alight + 1)).flatMap((station) => {
        const id = network.trackGraph.stations[station]?.id;
        return id === undefined ? [] : [id];
      })
    : pattern.stopStationIds.slice(
        network.stopSequences[board],
        (network.stopSequences[alight] ?? -1) + 1,
      );
  const source = exact ? run.trip.provenance : run.frequency.provenance;
  const provenance = combineProvenance([pattern.provenance, source]);
  const date = query.time.date;
  if (!exact && headway !== null && date >= '2026-01-01' && date <= '2027-12-31') {
    provenance.sourceIds.push(japaneseHolidaySource.id);
  }

  return {
    usesShinkansen: track.usesShinkansen,
    leg: {
      kind: 'ride',
      servicePatternId: pattern.id,
      serviceCategory: pattern.serviceCategory,
      tripId: exact ? run.trip.id : null,
      trainNumber: exact ? run.trip.trainNumber : null,
      operatorIds: track.operatorIds,
      railLineIds: track.railLineIds,
      throughServiceId: isThrough ? through.id : null,
      boardStationId: boardStation.id,
      alightStationId: alightStation.id,
      stopStationIds,
      segmentIds: track.segmentIds,
      departureTime: exact ? (network.departureTimes[board] ?? null) : null,
      arrivalTime: exact ? (network.arrivalTimes[alight] ?? null) : null,
      rideMinutes: (network.arrivals[alight] ?? 0) - (network.departures[board] ?? 0),
      headway,
      schedulePrecision: exact ? 'timetable' : 'frequency',
      fareProducts: resolveFareProducts(pattern, query.time.date) ?? null,
      provenance,
    },
  };
}

export function toItinerary(
  network: RouteNetwork,
  query: RouteQuery,
  arrival: Arrival,
  fareCalculator: FareCalculator | undefined,
  resolveFareProducts: ResolveFareProducts = (pattern) => pattern.fareProducts,
): RouteItinerary | null {
  const legs: RouteLeg[] = [];
  let usesShinkansen = false;
  for (let current: Arrival | null = arrival; current?.choice; current = current.previous) {
    const ride = buildRide(network, current.choice, query, resolveFareProducts);
    if (ride === null) {
      return null;
    }
    usesShinkansen ||= ride.usesShinkansen;
    legs.push({ id: `r${current.rides - 1}`, ...ride.leg });
    if (current.choice.transfer !== null) {
      legs.push({ id: `t${current.rides - 2}`, ...current.choice.transfer });
    }
  }
  if (query.time.kind !== 'arrive_by') {
    legs.reverse();
  }
  const first = legs[0];
  const last = legs.at(-1);
  if (first?.kind !== 'ride' || last?.kind !== 'ride') {
    return null;
  }
  let rideIndex = 0;
  let transferIndex = 0;
  for (const leg of legs) {
    leg.id = leg.kind === 'ride' ? `r${rideIndex++}` : `t${transferIndex++}`;
  }
  const rides = legs.filter((leg) => leg.kind === 'ride');
  const transfers = legs.filter((leg) => leg.kind === 'transfer');
  const id = `itin-${stableHash(
    legs.map((leg) =>
      leg.kind === 'ride'
        ? [
            leg.servicePatternId,
            leg.tripId,
            leg.boardStationId,
            leg.alightStationId,
            leg.segmentIds,
          ]
        : [leg.fromStationId, leg.toStationId, leg.complexId, leg.preview],
    ),
  )}`;
  const fare =
    fareCalculator?.({
      itineraryId: id,
      ticketType: query.ticketType,
      travelDate: query.time.date,
      rides: rides.map((ride) => ({
        legId: ride.id,
        operatorIds: ride.operatorIds,
        railLineIds: ride.railLineIds,
        segmentIds: ride.segmentIds,
        boardStationId: ride.boardStationId,
        alightStationId: ride.alightStationId,
        servicePatternId: ride.servicePatternId,
        serviceCategory: ride.serviceCategory,
        throughServiceId: ride.throughServiceId,
        surcharges:
          ride.fareProducts?.required.flatMap(([first]) => (first === undefined ? [] : [first])) ??
          [],
      })),
    }) ?? null;
  const warning = (code: RouteWarningCode, matching: RouteLeg[] = []) => ({
    code,
    legIds: matching.map((leg) => leg.id),
    message: warningMessages[code],
  });
  const warnings: RouteItinerary['warnings'] = [];
  const frequency = rides.filter((leg) => leg.schedulePrecision === 'frequency');
  const unverifiedStepFree = transfers.filter((leg) => leg.stepFree === null);
  const unverifiedProducts = rides.filter((leg) => leg.fareProducts === null);
  if (frequency.length > 0) {
    warnings.push(warning('frequency-schedule', frequency));
  }
  if (transfers.length > 0) {
    warnings.push(warning('transfer-estimated', transfers));
  }
  if (query.origin.kind !== 'station' || query.destination.kind !== 'station') {
    warnings.push(warning('endpoint-differs'));
  }
  if (unverifiedStepFree.length > 0) {
    warnings.push(warning('step-free-unverified', unverifiedStepFree));
  }
  if (unverifiedProducts.length > 0) {
    warnings.push(warning('fare-products-unverified', unverifiedProducts));
  }
  if (fare?.totalAmountYen == null) {
    warnings.push(warning('fare-unavailable'));
  }

  const schedulePrecision = arrival.frequency ? 'frequency' : 'timetable';
  const itinerary: RouteItinerary = {
    id,
    legs,
    fare,
    warnings,
    schedulePrecision,
    usesShinkansen,
    originStationId: first.boardStationId,
    destinationStationId: last.alightStationId,
    duration: arrival.frequency
      ? {
          nature: 'frequency',
          minMinutes: arrival.min,
          expectedMinutes: arrival.expected,
          maxMinutes: arrival.max,
        }
      : {
          nature: 'timetable',
          minMinutes: arrival.latest ?? arrival.min,
          expectedMinutes: arrival.latest,
          maxMinutes: arrival.latest,
        },
    transfers: transfers.length,
    operatorIds: unique(rides.flatMap((leg) => leg.operatorIds)),
    requiresSurcharge: arrival.requiresSurcharge,
    stepFree: arrival.stepFree,
    gatePasses: transfers.reduce<number | null>(
      (sum, leg) => (sum === null || leg.gatePasses === null ? null : sum + leg.gatePasses),
      0,
    ),
    provenance: combineProvenance(rides.map((leg) => leg.provenance)),
  };
  assertRouteItinerary(itinerary);
  return itinerary;
}
