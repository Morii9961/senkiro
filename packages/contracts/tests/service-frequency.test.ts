import { describe, expect, it } from 'vitest';
import {
  assertServiceFrequency,
  makeLocalizedNames,
  type ServiceFrequency,
  type ServicePattern,
} from '../src/index.ts';

// Fictional service fixture; times and provenance exercise the contract only.
const pattern: ServicePattern = {
  id: 'sk:service:test:a-b',
  externalIds: {},
  names: makeLocalizedNames(),
  provenance: {
    sourceIds: ['sk:source:test:fixture'],
    dataNature: 'manual-verified',
    lastVerifiedAt: null,
  },
  validFrom: null,
  validTo: null,
  operatorId: 'sk:operator:test:a',
  railLineIds: ['sk:line:test:a'],
  serviceCategory: 'fixture',
  stopStationIds: ['sk:station:test:a', 'sk:station:test:b'],
  throughServiceId: null,
};

function frequency(): ServiceFrequency {
  return {
    servicePatternId: pattern.id,
    stopOffsets: [
      { stationId: 'sk:station:test:a', arrivalOffsetMinutes: null, departureOffsetMinutes: 0 },
      { stationId: 'sk:station:test:b', arrivalOffsetMinutes: 6, departureOffsetMinutes: null },
    ],
    headways: [
      {
        dayType: 'daily',
        fromTime: '23:00',
        toTime: '24:30',
        headwayMinutesMin: 8,
        headwayMinutesMax: 12,
      },
    ],
    schedulePrecision: 'frequency',
    provenance: { ...pattern.provenance },
    validFrom: null,
    validTo: null,
  };
}

describe('assertServiceFrequency', () => {
  it('accepts ordered offsets with unknown values and an after-midnight band', () => {
    expect(() => assertServiceFrequency(frequency(), pattern)).not.toThrow();
  });

  it('rejects a different station order', () => {
    const freq = frequency();
    freq.stopOffsets.reverse();
    expect(() => assertServiceFrequency(freq, pattern)).toThrow(/station order/);
  });

  it('rejects a departure earlier than its arrival', () => {
    const freq = frequency();
    freq.stopOffsets[1] = {
      stationId: 'sk:station:test:b',
      arrivalOffsetMinutes: 6,
      departureOffsetMinutes: 5,
    };
    expect(() => assertServiceFrequency(freq, pattern)).toThrow(/non-decreasing/);
  });

  it('rejects a reversed headway range', () => {
    const freq = frequency();
    freq.headways = freq.headways.map((band) => ({ ...band, headwayMinutesMin: 13 }));
    expect(() => assertServiceFrequency(freq, pattern)).toThrow(/min <= max/);
  });

  it('rejects an empty source list', () => {
    const freq = frequency();
    freq.provenance.sourceIds = [];
    expect(() => assertServiceFrequency(freq, pattern)).toThrow(/sourceIds/);
  });

  it('rejects synthetic provenance', () => {
    const freq = frequency();
    freq.provenance.dataNature = 'synthetic';
    expect(() => assertServiceFrequency(freq, pattern)).toThrow(/provenance/);
  });
});
