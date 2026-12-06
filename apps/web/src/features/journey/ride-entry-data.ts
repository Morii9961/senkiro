import {
  type LocalizedNames,
  makeLocalizedNames,
  type SkId,
  type SurchargeType,
} from '@senkiro/contracts';
import {
  inDateRange,
  type LineId,
  type RideEntryPattern,
  type RideEntryService,
  type SegmentId,
  type StationId,
} from './ride-entry-paths.ts';

export interface RideEntryContext {
  readonly travelDate: string;
  readonly originStationId: StationId;
  readonly destinationStationId: StationId;
  readonly lineIds: readonly LineId[];
  readonly segmentIds: readonly SegmentId[];
  readonly serviceKey: string | null;
  readonly routeServiceId: SkId<'service'> | null;
}

export interface RideEntryProduct {
  readonly id: string;
  readonly names: LocalizedNames;
  readonly surcharges: readonly SurchargeType[];
}

export interface RideEntryQuote {
  readonly status: 'verified' | 'partial';
  readonly amountYen: number | null;
  readonly components: readonly { id: string; names: LocalizedNames; amountYen: number | null }[];
  readonly sourceRefs: readonly string[];
}

export interface RideEntryVehicleCandidate {
  readonly id: SkId<'vehicle'>;
  readonly sourceRefs: readonly string[];
}

export interface RideEntryDependencies {
  readonly services: readonly RideEntryService[];
  readonly stationSearchTerms?: Readonly<Partial<Record<StationId, readonly string[]>>>;
  readonly products?: (context: RideEntryContext) => readonly RideEntryProduct[];
  readonly quote?: (
    context: RideEntryContext & { readonly product: RideEntryProduct | null },
  ) => Promise<RideEntryQuote | null>;
  readonly vehicleCandidates?: (context: RideEntryContext) => readonly RideEntryVehicleCandidate[];
  /** Set when the mounted JourneyAccess accepts mixed ride dates atomically. */
  readonly supportsMixedDates?: boolean;
}

const airportLine = 'sk:line:kansai:jr-west-kansai-airport';
const airport = 'sk:station:kansai:jr-west-ksj-007958';
const rinku = 'sk:station:kansai:jr-west-ksj-007996';
const hineno = 'sk:station:kansai:jr-west-ksj-008072';
const airportSegments = [
  'sk:segment:kansai:jr-west-kansai-airport-jr-west-ksj-007958-jr-west-ksj-007996',
  'sk:segment:kansai:jr-west-kansai-airport-jr-west-ksj-007996-jr-west-ksj-008072',
] as const;
const airportEvidence = 'docs/mvp-revision-data/facts/airport.md';
const evidenceDate = '2026-12-04';
const airportRapid = 'w0-airport-rapid';
const haruka = 'w0-haruka';

function airportPattern(reverse: boolean, allStops: boolean, ref: string): RideEntryPattern {
  const stationIds: StationId[] = reverse ? [hineno, rinku, airport] : [airport, rinku, hineno];
  return {
    stationIds,
    segmentIds: reverse ? [...airportSegments].reverse() : airportSegments,
    stopStationIds: allStops ? stationIds : [airport, hineno],
    validFrom: evidenceDate,
    validTo: evidenceDate,
    // Baseline Route's HARUKA service IDs describe Kyoto–Shin-Osaka, not this corridor.
    routeServiceId: null,
    sourceRefs: [`${airportEvidence} ${ref}`],
  };
}

// Published W0 evidence supplies this day's subset while W1-S2 and W1-S5 are in flight.
export const baselineRideEntry: RideEntryDependencies = {
  supportsMixedDates: true,
  stationSearchTerms: {
    [airport]: ['関西空港', 'かんさいくうこう', 'Kansai-airport', '关西机场', 'JR-S47', 'KIX'],
    [hineno]: ['日根野', 'ひねの', 'Hineno', 'JR-S45', 'JR-R45'],
    [rinku]: ['りんくうタウン', 'Rinkū-town', 'Rinku Town', '临空城', 'JR-S46'],
  },
  services: [
    {
      id: airportRapid,
      names: makeLocalizedNames({
        ja: '関空快速',
        ja_kana: 'かんくうかいそく',
        en: 'Airport Rapid',
        zh: '关空快速',
      }),
      lineIds: [airportLine],
      patterns: [
        airportPattern(false, true, 'A-S01 4120M'),
        airportPattern(true, true, 'A-S01 5101M'),
      ],
    },
    {
      id: haruka,
      names: makeLocalizedNames({
        ja: '特急はるか',
        ja_kana: 'はるか',
        en: 'HARUKA',
        zh: '关空特急 HARUKA',
      }),
      lineIds: [airportLine],
      patterns: [airportPattern(false, false, 'A-S02 1002M')],
    },
  ],
  vehicleCandidates: ({ serviceKey, travelDate, lineIds }) => {
    if (!lineIds.includes(airportLine)) {
      return [];
    }
    const candidates = {
      [airportRapid]: [
        { id: 'sk:vehicle:jp:jr-west-223', from: '2018-03-17', ref: 'A-V01' },
        { id: 'sk:vehicle:jp:jr-west-225', from: '2011-12-01', ref: 'A-V02（公告月）' },
      ],
      [haruka]: [{ id: 'sk:vehicle:jp:jr-west-281', from: '1994-09-04', ref: 'A-V04' }],
    } as const;
    const applicable =
      serviceKey === airportRapid || serviceKey === haruka ? candidates[serviceKey] : [];
    return applicable
      .filter(({ from }) => inDateRange(travelDate, from, null))
      .map(({ id, ref }) => ({
        id,
        sourceRefs: [`${airportEvidence} ${ref}`],
      }));
  },
};
