/**
 * Vertical-datum policy for every source family the compiler reads. PLATEAU CityGML (EPSG:6697 +
 * T.P.) and GSI DEM tiles are already orthometric heights: they pass straight through and any
 * attempt to subtract a geoid from them throws. Only ellipsoidal sources (3D Tiles positions in
 * ECEF) are converted, exactly once per dataset, through the core `GeoidSubtractionLedger`.
 */

import {
  GeoidDoubleSubtractionError,
  type GeoidSampler,
  GeoidSubtractionLedger,
  orthometricHeight,
  requireOrthometricValue,
  type VerticalDatum,
  VerticalDatumError,
} from '@senkiro/city-3d-core';

export type HeightSourceKind = 'gsi-dem' | 'plateau-citygml' | 'plateau-3dtiles';

export const SOURCE_VERTICAL_DATUM: Readonly<Record<HeightSourceKind, VerticalDatum>> = {
  'gsi-dem': 'orthometric_tp',
  'plateau-citygml': 'orthometric_tp',
  'plateau-3dtiles': 'ellipsoidal_h',
};

export interface HeightLedgerEntry {
  readonly datasetKey: string;
  readonly sourceKind: HeightSourceKind;
  readonly treatment: 'orthometric-pass-through' | 'geoid-subtracted-once';
  readonly geoidModel: string | null;
}

export class DatasetHeightGuard {
  readonly #ledger = new GeoidSubtractionLedger();
  readonly #native = new Map<string, HeightSourceKind>();
  readonly #entries = new Map<string, HeightLedgerEntry>();

  /**
   * Registers an orthometric dataset and returns its heights untouched. A sample of the values is
   * checked through the core tagged-height API so a non-finite height fails loudly.
   */
  passThrough<T extends Float32Array | Float64Array>(
    datasetKey: string,
    sourceKind: HeightSourceKind,
    heights: T,
  ): T {
    if (SOURCE_VERTICAL_DATUM[sourceKind] !== 'orthometric_tp') {
      throw new VerticalDatumError(
        `${datasetKey}: ${sourceKind} carries ellipsoidal heights and must be converted with subtractGeoidOnce().`,
      );
    }
    if (this.#ledger.hasSubtracted(datasetKey)) {
      throw new GeoidDoubleSubtractionError(
        `${datasetKey} already had a geoid subtracted; it cannot also be orthometric.`,
      );
    }
    for (let i = 0; i < heights.length; i += Math.max(1, Math.floor(heights.length / 64))) {
      const h = heights[i] as number;
      if (!Number.isNaN(h)) {
        requireOrthometricValue(orthometricHeight(h));
      }
    }
    this.#native.set(datasetKey, sourceKind);
    this.#entries.set(datasetKey, {
      datasetKey,
      sourceKind,
      treatment: 'orthometric-pass-through',
      geoidModel: null,
    });
    return heights;
  }

  /** H = h − N for an ellipsoidal dataset, once. Orthometric datasets are refused. */
  subtractGeoidOnce(
    datasetKey: string,
    sourceKind: HeightSourceKind,
    heights: Float32Array | Float64Array,
    lonLat: ArrayLike<number>,
    sampler: GeoidSampler | null,
  ): void {
    const native = this.#native.get(datasetKey);
    if (native !== undefined || SOURCE_VERTICAL_DATUM[sourceKind] === 'orthometric_tp') {
      throw new GeoidDoubleSubtractionError(
        `${datasetKey} (${native ?? sourceKind}) is already orthometric T.P.; refusing to subtract the geoid undulation again.`,
      );
    }
    if (!sampler) {
      throw new VerticalDatumError(
        `${datasetKey}: ${sourceKind} heights are ellipsoidal and no geoid sampler was supplied; refusing to guess N.`,
      );
    }
    this.#ledger.subtractOnce(datasetKey, heights, lonLat, sampler);
    this.#entries.set(datasetKey, {
      datasetKey,
      sourceKind,
      treatment: 'geoid-subtracted-once',
      geoidModel: sampler.modelId,
    });
  }

  entries(): HeightLedgerEntry[] {
    return [...this.#entries.values()].sort((a, b) => a.datasetKey.localeCompare(b.datasetKey));
  }
}
