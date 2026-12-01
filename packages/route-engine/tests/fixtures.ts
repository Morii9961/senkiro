import type {
  BaseEntity,
  EntityIdPrefix,
  HeadwayBand,
  RailLine,
  RouteArea,
  ServiceFrequency,
  ServicePattern,
  SkId,
  Station,
  TrackSegment,
} from '@senkiro/contracts';
import type { RouteNetworkInput } from '../src/index.ts';

export function testId<T extends EntityIdPrefix>(kind: T, name: string): SkId<T> {
  return `sk:${kind}:test:${name}`;
}

export function entity<T extends EntityIdPrefix>(kind: T, name: string): BaseEntity<T> {
  return {
    id: testId(kind, name),
    externalIds: {},
    names: { ja: name, ja_kana: null, en: null, zh: null },
    provenance: {
      sourceIds: ['synthetic-test-fixture'],
      dataNature: 'synthetic',
      lastVerifiedAt: null,
    },
    validFrom: null,
    validTo: null,
  };
}

export function station(name: string, complex?: string, operator = 'rail'): Station {
  return {
    ...entity('station', name),
    operatorId: testId('operator', operator),
    railLineIds: [],
    stationComplexId: complex === undefined ? null : testId('complex', complex),
    stationCode: null,
    coordinates: [0, 0],
    municipalityCode: null,
    wardOrCity: null,
    fareZoneTags: [],
  };
}

export function connect(
  input: RouteNetworkInput,
  railLine: RailLine,
  pairs: readonly (readonly [string, string])[],
): RailLine {
  input.trackGraph.lines.push(railLine);
  for (const [from, to] of pairs) {
    input.trackGraph.segments.push(segment(railLine, from, to));
  }
  return railLine;
}

export function line(
  name: string,
  stops: string[],
  operator = 'rail',
  lineClass: RailLine['lineClass'] = 'trunk',
): RailLine {
  return {
    ...entity('line', name),
    operatorId: testId('operator', operator),
    color: '#000',
    stationCodePrefix: null,
    lineClass,
    stationIds: stops.map((stop) => testId('station', stop)),
    coverageStatus: 'full',
  };
}

export function segment(line: RailLine, from: string, to: string): TrackSegment {
  return {
    ...entity('segment', `${line.id.split(':').at(-1)}-${from}-${to}`),
    fromStationId: testId('station', from),
    toStationId: testId('station', to),
    railLineIds: [line.id],
    operatorId: line.operatorId,
    geometry: [],
    operatingKm: null,
    distanceNature: 'unknown',
    lineClass: line.lineClass,
    isShinkansen: line.lineClass === 'shinkansen',
    parallelConventionalLineId: null,
    fareZoneTags: [],
  };
}

export function pattern(
  name: string,
  stops: string[],
  lines: string[] = ['rail'],
  operator = 'rail',
): ServicePattern {
  return {
    ...entity('service', name),
    operatorId: testId('operator', operator),
    railLineIds: lines.map((id) => testId('line', id)),
    serviceCategory: 'Synthetic fixture',
    stopStationIds: stops.map((stop) => testId('station', stop)),
    throughServiceId: null,
    fareProducts: { required: [], optional: [], unsupportedRequired: [] },
  };
}

export function band(dayType: HeadwayBand['dayType'], min = 10, max = min): HeadwayBand {
  return {
    dayType,
    fromTime: '06:00',
    toTime: '25:00',
    headwayMinutesMin: min,
    headwayMinutesMax: max,
  };
}

export function frequency(
  pattern: ServicePattern,
  offsets: readonly (number | null)[],
  headways = [band('daily')],
): ServiceFrequency {
  return {
    servicePatternId: pattern.id,
    stopOffsets: pattern.stopStationIds.map((stationId, index) => ({
      stationId,
      arrivalOffsetMinutes: offsets[index] ?? null,
      departureOffsetMinutes: offsets[index] ?? null,
    })),
    headways,
    schedulePrecision: 'frequency',
    // The contract requires this shape; synthetic provenance is retained on the parent pattern.
    provenance: { ...pattern.provenance, dataNature: 'manual-verified' },
    validFrom: null,
    validTo: null,
  };
}

export function area(name: string, members: string[]): RouteArea {
  return {
    ...entity('area', name),
    region: 'kansai',
    members: members.map((id) => ({
      stationId: testId('station', id),
      role: 'core',
      accessNote: null,
    })),
  };
}

export function networkInput(stations: string[]): RouteNetworkInput {
  return {
    region: 'kansai',
    trackGraph: {
      operators: [],
      stations: stations.map((name) => station(name)),
      lines: [],
      segments: [],
      complexes: [],
      interchanges: [],
      sources: [],
    },
    serviceGraph: {
      servicePatterns: [],
      frequencies: [],
      trips: [],
      stopTimes: [],
      throughServices: [],
    },
    areas: [],
    hubTransferProfiles: [],
  };
}
