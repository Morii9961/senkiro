import { describe, expect, it } from 'vitest';
import {
  constantGeoidSampler,
  ellipsoidalHeight,
  GeoidDoubleSubtractionError,
  GeoidSubtractionLedger,
  gridGeoidSampler,
  orthometricHeight,
  requireOrthometricValue,
  toEllipsoidal,
  toOrthometricOnce,
  VerticalDatumError,
} from '../src/index.ts';

// A synthetic sampler: the value is arbitrary test data, not a claim about any real place.
const sampler = constantGeoidSampler('TEST-GEOID', 36.5);

describe('single geoid subtraction guard', () => {
  it('converts ellipsoidal h to orthometric H exactly once and records the correction', () => {
    const h = ellipsoidalHeight(80.25);
    const H = toOrthometricOnce(h, 135, 35, sampler);
    expect(H.datum).toBe('orthometric_tp');
    expect(H.valueM).toBeCloseTo(43.75, 12);
    expect(H.geoidCorrection).toEqual({
      modelId: 'TEST-GEOID',
      undulationM: 36.5,
      lonDeg: 135,
      latDeg: 35,
    });
  });

  it('refuses to subtract N from a value that is already orthometric', () => {
    const native = orthometricHeight(40);
    expect(() => toOrthometricOnce(native, 135, 35, sampler)).toThrow(GeoidDoubleSubtractionError);
    const converted = toOrthometricOnce(ellipsoidalHeight(80), 135, 35, sampler);
    expect(() => toOrthometricOnce(converted, 135, 35, sampler)).toThrow(/refusing to subtract/);
  });

  it('round-trips H → h → H and refuses to add N twice', () => {
    const h = toEllipsoidal(orthometricHeight(12.5), 140, 36, sampler);
    expect(h.valueM).toBeCloseTo(49, 12);
    expect(() => toEllipsoidal(h, 140, 36, sampler)).toThrow(VerticalDatumError);
    expect(toOrthometricOnce(h, 140, 36, sampler).valueM).toBeCloseTo(12.5, 12);
  });

  it('only hands orthometric values to the engine', () => {
    expect(requireOrthometricValue(orthometricHeight(3))).toBe(3);
    expect(() => requireOrthometricValue(ellipsoidalHeight(3))).toThrow(/toOrthometricOnce/);
  });

  it('rejects broken samplers instead of applying nonsense', () => {
    const broken = { modelId: 'BROKEN', undulationAt: () => -9999 };
    expect(() => toOrthometricOnce(ellipsoidalHeight(10), 135, 35, broken)).toThrow(/±120 m/);
    const nan = { modelId: 'NAN', undulationAt: () => Number.NaN };
    expect(() => toOrthometricOnce(ellipsoidalHeight(10), 135, 35, nan)).toThrow(
      VerticalDatumError,
    );
    expect(() => ellipsoidalHeight(Number.NaN)).toThrow(VerticalDatumError);
  });
});

describe('GeoidSubtractionLedger', () => {
  it('subtracts per dataset once and throws on a second pass', () => {
    const ledger = new GeoidSubtractionLedger();
    const heights = new Float64Array([100, 110]);
    ledger.subtractOnce('dataset-a', heights, [135, 35, 135.1, 35.1], sampler);
    expect([...heights]).toEqual([63.5, 73.5]);
    expect(ledger.hasSubtracted('dataset-a')).toBe(true);
    expect(ledger.modelFor('dataset-a')).toBe('TEST-GEOID');
    expect(() =>
      ledger.subtractOnce('dataset-a', heights, [135, 35, 135.1, 35.1], sampler),
    ).toThrow(GeoidDoubleSubtractionError);
    expect([...heights]).toEqual([63.5, 73.5]);
  });

  it('leaves the data untouched when any sample fails', () => {
    const ledger = new GeoidSubtractionLedger();
    const heights = new Float32Array([100, Number.NaN]);
    expect(() => ledger.subtractOnce('dataset-b', heights, [135, 35, 135, 35], sampler)).toThrow(
      VerticalDatumError,
    );
    expect(heights[0]).toBe(100);
    expect(ledger.hasSubtracted('dataset-b')).toBe(false);
    expect(() => ledger.subtractOnce('dataset-c', heights, [135, 35], sampler)).toThrow(
      /interleaved/,
    );
  });
});

describe('gridGeoidSampler', () => {
  const grid = gridGeoidSampler({
    modelId: 'TEST-GRID',
    west: 135,
    south: 34,
    dLonDeg: 1,
    dLatDeg: 1,
    cols: 2,
    rows: 2,
    values: new Float32Array([30, 32, 34, Number.NaN]),
  });

  it('interpolates bilinearly inside the grid', () => {
    const full = gridGeoidSampler({
      modelId: 'TEST-GRID-FULL',
      west: 135,
      south: 34,
      dLonDeg: 1,
      dLatDeg: 1,
      cols: 2,
      rows: 2,
      values: new Float64Array([30, 32, 34, 36]),
    });
    expect(full.undulationAt(135.5, 34.5)).toBeCloseTo(33, 12);
    expect(full.undulationAt(136, 35)).toBeCloseTo(36, 12);
  });

  it('throws outside the grid and next to no-data cells', () => {
    expect(() => grid.undulationAt(134.9, 34.5)).toThrow(/outside/);
    expect(() => grid.undulationAt(135.5, 34.5)).toThrow(/no data/);
  });

  it('validates the grid definition', () => {
    expect(() =>
      gridGeoidSampler({
        modelId: 'BAD',
        west: 0,
        south: 0,
        dLonDeg: 1,
        dLatDeg: 1,
        cols: 3,
        rows: 2,
        values: new Float32Array(4),
      }),
    ).toThrow(VerticalDatumError);
  });
});
