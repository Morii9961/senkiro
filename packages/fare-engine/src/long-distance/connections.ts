import {
  assertHonestFareQuote,
  createUnpricedFareQuote,
  type DataNature,
  type FareBreakdownItem,
  type FareQuote,
  type SkId,
  type UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import { createFareQuoteFields } from '../engine.ts';
import { quoteLongDistanceFare } from './base-fare.ts';
import type { LongDistanceFareInput } from './billing.ts';
import { type JrCompany, jrCompanyOf, type LongDistanceLeg, resolvedPathOf } from './route.ts';
import { cite, type LongDistanceRule, provenanceOf } from './rules.ts';
import { CONNECTING_LINE_STATIONS } from './station-tables.ts';
import { parseStationTable, placeSet, type StationId, samePlace } from './stations.ts';
import { JR_FARE_VERSION } from './version.ts';

/** The fare of the other railway for its own section, from its own source. */
export interface OtherRailwayFare {
  operatorId: SkId<'operator'>;
  amountYen: number | null;
  dataNature: DataNature;
  sourceIds: readonly string[];
}

export interface ThroughConnectionInput extends LongDistanceFareInput {
  /** One entry per railway between the two JR sections. */
  otherFares: readonly OtherRailwayFare[];
}

export const CONNECTING_RAILWAYS = {
  irIshikawa: 'sk:operator:jp:ksj-e2b7cf9462',
  ainokaze: 'sk:operator:jp:ksj-1db543e5ee',
  igr: 'sk:operator:jp:ksj-7905d55484',
  aoimori: 'sk:operator:jp:ksj-d8e2590c96',
} as const satisfies Record<string, SkId<'operator'>>;

/** Stations where JR and the other railways meet, each with the ID of every railway. */
export const CONNECTION_STATIONS = {
  金沢: ['sk:station:jp:ksj-002094', 'sk:station:jp:ksj-002093'],
  津幡: ['sk:station:jp:ksj-002010', 'sk:station:jp:ksj-002011'],
  倶利伽羅: ['sk:station:jp:ksj-001986', 'sk:station:jp:ksj-001987'],
  富山: ['sk:station:jp:ksj-001925', 'sk:station:jp:ksj-001926'],
  高岡: ['sk:station:jp:ksj-001873', 'sk:station:jp:ksj-001871'],
  盛岡: ['sk:station:jp:ksj-000790', 'sk:station:jp:ksj-000794'],
  好摩: ['sk:station:jp:ksj-000757', 'sk:station:jp:ksj-000758'],
  目時: ['sk:station:jp:ksj-000651', 'sk:station:jp:ksj-000652'],
  八戸: ['sk:station:jp:ksj-000625', 'sk:station:jp:ksj-000627'],
  野辺地: ['sk:station:jp:ksj-000523', 'sk:station:jp:ksj-000524'],
  青森: ['sk:station:jp:ksj-000527', 'sk:station:jp:ksj-000529'],
} as const satisfies Record<string, readonly [StationId, StationId]>;

type ConnectionStation = keyof typeof CONNECTION_STATIONS;
type ConnectingLine = keyof typeof CONNECTING_LINE_STATIONS;
/** Any station of these companies, or the stations of one line. */
type Side = readonly JrCompany[] | ConnectingLine;

interface Connection {
  rule: LongDistanceRule;
  /** Railways and stations in one direction; the other direction is the same connection. */
  over: readonly [
    operator: keyof typeof CONNECTING_RAILWAYS,
    from: ConnectionStation,
    to: ConnectionStation,
  ][];
  start: Side;
  end: Side;
}

const ALL_JR: readonly JrCompany[] = ['hokkaido', 'east', 'central', 'west', 'shikoku', 'kyushu'];

/** Every combination of the published tables that passes over the railways named here. */
const CONNECTIONS: readonly Connection[] = [
  {
    rule: 'connectionIshikawa',
    over: [['irIshikawa', '金沢', '津幡']],
    start: ALL_JR,
    end: 'nanao',
  },
  {
    rule: 'connectionIshikawa',
    over: [
      ['ainokaze', '高岡', '倶利伽羅'],
      ['irIshikawa', '倶利伽羅', '津幡'],
    ],
    start: 'himiJohana',
    end: 'nanao',
  },
  {
    rule: 'connectionIshikawa',
    over: [
      ['ainokaze', '富山', '倶利伽羅'],
      ['irIshikawa', '倶利伽羅', '津幡'],
    ],
    start: ['hokkaido', 'east', 'central', 'west', 'shikoku'],
    end: 'nanao',
  },
  {
    rule: 'connectionIshikawa',
    over: [['ainokaze', '富山', '高岡']],
    start: ['hokkaido', 'east', 'central', 'west'],
    end: 'himiJohana',
  },
  { rule: 'connectionIgr', over: [['igr', '盛岡', '好摩']], start: ALL_JR, end: ALL_JR },
  {
    rule: 'connectionAoimori',
    over: [['aoimori', '八戸', '野辺地']],
    start: ALL_JR,
    end: 'ominato',
  },
  {
    rule: 'connectionAoimori',
    over: [['aoimori', '青森', '野辺地']],
    start: ALL_JR,
    end: 'ominato',
  },
  {
    rule: 'connectionAoimori',
    over: [['aoimori', '青森', '八戸']],
    start: ['east'],
    end: 'hachinohe',
  },
  ...(['盛岡', '好摩'] as const).flatMap((south): Connection[] => {
    const over = (north: ConnectionStation): Connection['over'] => [
      ['igr', south, '目時'],
      ['aoimori', '目時', north],
    ];
    return [
      {
        rule: 'connectionAoimori',
        over: over('青森'),
        start: ['hokkaido', 'east'],
        end: ['hokkaido', 'east'],
      },
      { rule: 'connectionAoimori', over: over('野辺地'), start: ['east'], end: 'ominato' },
      { rule: 'connectionAoimori', over: over('八戸'), start: ['east'], end: 'hachinohe' },
    ];
  }),
];

const lineStations = new Map(
  Object.entries(CONNECTING_LINE_STATIONS).map(([line, table]) => [
    line,
    placeSet(parseStationTable(table).keys()),
  ]),
);

/** Lines whose stations 「各駅」 leaves out unless the table names them (notes 1 (5) and (6)). */
const NAMED_ONLY: Partial<Record<JrCompany, readonly ConnectingLine[]>> = {
  east: ['ominato'],
  west: ['nanao', 'etsumiHoku'],
};

function isOnSide(side: Side, stationId: StationId, company: JrCompany): boolean {
  if (typeof side === 'string') {
    return lineStations.get(side)?.has(stationId) ?? false;
  }
  const isNamedOnly = NAMED_ONLY[company]?.some((line) => lineStations.get(line)?.has(stationId));
  return side.includes(company) && isNamedOnly !== true;
}

function isConnectionStation(stationId: StationId, name: ConnectionStation): boolean {
  return CONNECTION_STATIONS[name].some((id) => samePlace(id, stationId));
}

/** Whether both legs meet at one station, under either railway's ID. */
function meets(before: LongDistanceLeg, after: LongDistanceLeg): boolean {
  const [from, to] = [before.toStationId, after.fromStationId];
  return (
    samePlace(from, to) ||
    Object.values(CONNECTION_STATIONS).some((ids) =>
      [from, to].every((end) => ids.some((id) => samePlace(id, end))),
    )
  );
}

/** The other railways' stretch as `[operator, from, to]`, one entry per railway. */
function stretches(legs: readonly LongDistanceLeg[]) {
  const result: { operatorId: SkId<'operator'>; from: StationId; to: StationId }[] = [];
  for (const { operatorId, fromStationId, toStationId } of legs) {
    const last = result.at(-1);
    if (last?.operatorId === operatorId) {
      last.to = toStationId;
    } else {
      result.push({ operatorId, from: fromStationId, to: toStationId });
    }
  }
  return result;
}

function findConnection(
  head: readonly LongDistanceLeg[],
  middle: readonly LongDistanceLeg[],
  tail: readonly LongDistanceLeg[],
): Connection | null {
  const first = head[0];
  const last = tail.at(-1);
  const startCompany = first && jrCompanyOf(first.operatorId);
  const endCompany = last && jrCompanyOf(last.operatorId);
  if (!first || !last || !startCompany || !endCompany) {
    return null;
  }
  const ends = [
    { stationId: first.fromStationId, company: startCompany },
    { stationId: last.toStationId, company: endCompany },
  ] as const;
  const forward = stretches(middle);
  const backward = forward
    .map(({ operatorId, from, to }) => ({ operatorId, from: to, to: from }))
    .reverse();
  const matches = (
    { over, start, end }: Connection,
    path: typeof forward,
    [a, b]: readonly [(typeof ends)[number], (typeof ends)[number]],
  ) =>
    over.length === path.length &&
    over.every(([operator, from, to], index) => {
      const stretch = path[index];
      return (
        stretch !== undefined &&
        stretch.operatorId === CONNECTING_RAILWAYS[operator] &&
        isConnectionStation(stretch.from, from) &&
        isConnectionStation(stretch.to, to)
      );
    }) &&
    isOnSide(start, a.stationId, a.company) &&
    isOnSide(end, b.stationId, b.company);
  return (
    CONNECTIONS.find(
      (connection) =>
        matches(connection, forward, ends) || matches(connection, backward, [ends[1], ends[0]]),
    ) ?? null
  );
}

/**
 * Prices a through ticket JR – other railway – JR: the km of both JR sections are added up and the
 * other railway's own fare is added (旅客営業規則 Article 68, 旅客連絡運輸規則 Articles 43 and 46). Only combinations of the published
 * tables are accepted; everything else needs separate tickets at the connecting stations.
 */
export function quoteThroughConnection(input: ThroughConnectionInput): FareQuote {
  const { request, route, otherFares } = input;
  const isOther = ({ operatorId }: LongDistanceLeg) => jrCompanyOf(operatorId) === null;
  const start = route.findIndex(isOther);
  if (start === -1) {
    return quoteLongDistanceFare(input);
  }
  const end = route.findLastIndex(isOther) + 1;
  const [head, middle, tail] = [route.slice(0, start), route.slice(start, end), route.slice(end)];
  const rule: LongDistanceRule = middle.some(
    ({ operatorId }) => operatorId === CONNECTING_RAILWAYS.aoimori,
  )
    ? 'connectionAoimori'
    : middle.some(({ operatorId }) => operatorId === CONNECTING_RAILWAYS.igr)
      ? 'connectionIgr'
      : 'connectionIshikawa';
  const base = {
    ...createFareQuoteFields(request),
    actualPath: route.length > 0 ? resolvedPathOf(route) : null,
    ruleVersionUsed: JR_FARE_VERSION.id,
  };
  const refuse = (
    status: UnpricedFareQuoteStatus,
    reason: string,
    explanation: FareQuote['explanation'],
  ): FareQuote => {
    const quote = createUnpricedFareQuote(
      { ...base, explanation, provenance: provenanceOf(explanation) },
      status,
      reason,
    );
    assertHonestFareQuote(quote);
    return quote;
  };
  const isBroken = route.some((leg, index) => {
    const before = route[index - 1];
    return before !== undefined && !meets(before, leg);
  });
  if (isBroken) {
    return refuse('ERROR', 'The legs of the route do not follow each other.', []);
  }
  const connection = middle.every(isOther) ? findConnection(head, middle, tail) : null;
  if (connection === null) {
    return refuse(
      'NOT_APPLICABLE',
      'The connection tables read for this engine do not list this journey as one through ticket. Buy tickets at the connecting stations; the JR distances are then not added up.',
      [cite(rule, 'REJECTED')],
    );
  }

  // Both JR sections as one: the other railway adds no JR distance.
  const joint = head.at(-1)?.toStationId;
  const jrRoute = [
    ...head,
    ...tail.map((leg, index) =>
      index === 0 && joint !== undefined ? { ...leg, fromStationId: joint } : leg,
    ),
  ];
  const jr = quoteLongDistanceFare({ ...input, route: jrRoute });
  const explanation = [cite(connection.rule), cite('connectionFare'), ...jr.explanation];
  if (jr.status !== 'OK') {
    return refuse(jr.status, jr.statusReason, explanation);
  }
  const breakdown: FareBreakdownItem[] = [...jr.breakdown];
  const sourceIds = new Set([...jr.provenance.sourceIds, ...provenanceOf(explanation).sourceIds]);
  let isSyntheticTariff = false;
  for (const { operatorId } of stretches(middle)) {
    const fare = otherFares.find((candidate) => candidate.operatorId === operatorId);
    if (fare === undefined || fare.amountYen === null) {
      return refuse(
        'MISSING_DATA',
        `The fare of ${operatorId} for its own section is not known.`,
        explanation,
      );
    }
    isSyntheticTariff ||= fare.dataNature === 'synthetic';
    for (const id of fare.sourceIds) {
      sourceIds.add(id);
    }
    breakdown.push({
      label: 'Fare of the connecting railway',
      productKind: 'base_fare',
      operatorId,
      distanceKm: null,
      amountYen: fare.amountYen,
      dataNature: fare.dataNature,
      notes: 'Added to the JR fare; its distance does not count as JR distance.',
    });
  }
  const quote: FareQuote = {
    ...base,
    status: 'OK',
    statusReason: 'Priced as a through ticket over a connecting railway.',
    isSyntheticTariff,
    tariffDisclaimer: isSyntheticTariff ? 'Contains sample amounts of another railway.' : null,
    billedPath: null,
    pathsDiffer: true,
    pathDiffSummary: 'The JR distances before and after the connecting railway are added up.',
    // Validity and stopovers have their own articles in the 連絡運輸規則; those were not read.
    validityDays: null,
    stopoverAllowed: null,
    explanation,
    provenance: { ...provenanceOf(explanation), sourceIds: [...sourceIds] },
    totalAmountYen: breakdown.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0),
    breakdown,
  };
  assertHonestFareQuote(quote);
  return quote;
}
