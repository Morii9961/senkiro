import { isSkId } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  FEATURED_VEHICLE_SERIES_IDS,
  getFeaturedRollingStock,
  getRollingStockById,
  LAB_C_INVENTORY_DELTA,
  PRIOR_ARCHIVE_ASSETS,
  ROLLING_STOCK_CATALOG,
} from '../src/catalog-entry.ts';

describe('S0 Lab A/B/C archive audit & deduplicated catalog', () => {
  it('registers all 13 core prior assets from Lab A and Lab B', () => {
    expect(PRIOR_ARCHIVE_ASSETS).toHaveLength(13);
    const labA = PRIOR_ARCHIVE_ASSETS.filter((item) => item.archiveLab === 'Lab A');
    const labB = PRIOR_ARCHIVE_ASSETS.filter((item) => item.archiveLab === 'Lab B');
    expect(labA).toHaveLength(3);
    expect(labB).toHaveLength(10);

    for (const asset of PRIOR_ARCHIVE_ASSETS) {
      expect(isSkId(asset.canonicalSeriesId, 'vehicle')).toBe(true);
      expect(asset.archivePaths.length).toBeGreaterThan(0);
      expect(asset.sourceUrls.length).toBeGreaterThan(0);
      expect(asset.license.length).toBeGreaterThan(0);
      expect(getRollingStockById(asset.canonicalSeriesId)).not.toBeNull();
    }
  });

  it('reconciles Lab C parts, 7-row CSV catalog and 24-entry spec list without duplicating E235', () => {
    expect(LAB_C_INVENTORY_DELTA.catalogCsvRowCount).toBe(7);
    expect(LAB_C_INVENTORY_DELTA.catalogCsvDistinctSeries).toHaveLength(6);
    expect(LAB_C_INVENTORY_DELTA.vehicleSpecCountIncludingGeneric).toBe(24);
    expect(LAB_C_INVENTORY_DELTA.deduplicatedToCoreSeries[0]?.canonicalSeriesId).toBe(
      'sk:vehicle:jp:jr-east-e235-0',
    );
  });

  it('deduplicates all canonical series IDs and covers the 6 featured series cleanly', () => {
    const ids = ROLLING_STOCK_CATALOG.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    // The catalog grows with every batch of seat maps and models, so no total is fixed here.
    expect(ids).toEqual(
      expect.arrayContaining(PRIOR_ARCHIVE_ASSETS.map((a) => a.canonicalSeriesId)),
    );

    const featured = getFeaturedRollingStock();
    expect(featured).toHaveLength(6);
    expect(featured.map((item) => item.id)).toEqual([...FEATURED_VEHICLE_SERIES_IDS]);

    // JR 225 appears once (deduplicated from Lab B sk:vehicle:jr-225).
    const jr225Matches = ROLLING_STOCK_CATALOG.filter((item) => item.seriesCode === '225');
    expect(jr225Matches).toHaveLength(1);
    expect(jr225Matches[0]?.id).toBe('sk:vehicle:jp:jr-west-225');
    expect(jr225Matches[0]?.archiveLinks[0]?.legacyId).toBe('sk:vehicle:jr-225');

    // Service names are never used as series IDs or codes.
    const haruka = getRollingStockById('sk:vehicle:jp:jr-west-281');
    expect(haruka?.seriesCode).toBe('281');
    const hinotori = getRollingStockById('sk:vehicle:jp:kintetsu-80000');
    expect(hinotori?.seriesCode).toBe('80000');
  });

  it('provides valid SkId, sources and modelNature for every catalog entry', () => {
    for (const item of ROLLING_STOCK_CATALOG) {
      expect(isSkId(item.id, 'vehicle')).toBe(true);
      expect(isSkId(item.operatorId, 'operator')).toBe(true);
      expect(item.sources.length).toBeGreaterThanOrEqual(2);
      expect(['verified-dimensions', 'representative']).toContain(item.modelNature);
      expect(['verified', 'representative', 'unknown']).toContain(item.factConfidence);
    }
  });
});
