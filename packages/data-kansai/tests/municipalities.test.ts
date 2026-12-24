import * as atlas from '@senkiro/data-kansai';
import {
  getKansaiStationMunicipality,
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_DATE,
  KANSAI_MUNICIPALITY_SOURCES,
  KANSAI_MUNICIPALITY_VERSION,
  kansaiMunicipalities,
  kansaiStationMunicipalityCodes,
  loadKansaiMunicipalityBoundaries,
  unresolvedKansaiStationMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { beforeAll, describe, expect, it } from 'vitest';

const date = '2026-12-03';
const version = KANSAI_MUNICIPALITY_VERSION;

/**
 * Upper bound for the hook that lazy-loads the ~5.3 MB of generated boundary modules.
 * With the Vitest module cache cleared, the load measured 2.0–2.8 s for this file alone and
 * 7.5–10.2 s under the root `pnpm test --force` fan-out (P3.5-R6 report); 30 s keeps about
 * 3× headroom over the worst reading. The test that walks every boundary takes 0.3 s alone but
 * passed the default 5 s in a full run on a busy machine, so it has the same limit.
 */
const BOUNDARY_TIMEOUT_MS = 30_000;

describe('versioned Kansai municipality supplement', () => {
  let geometries: Awaited<ReturnType<typeof loadKansaiMunicipalityBoundaries>>;

  beforeAll(async () => {
    geometries = await loadKansaiMunicipalityBoundaries();
  }, BOUNDARY_TIMEOUT_MS);

  it('maps ride endpoints using real Osaka, Kyoto and Kobe station IDs', () => {
    const endpoints = [
      ['sk:station:kansai:jr-west-osaka', '27127', '27', '大阪市北区'],
      ['sk:station:kansai:jr-west-shinosaka', '27123', '27', '大阪市淀川区'],
      ['sk:station:kansai:jr-west-kyoto', '26106', '26', '京都市下京区'],
      ['sk:station:kansai:jr-west-sannomiya', '28110', '28', '神戸市中央区'],
      ['sk:station:kansai:jr-west-kobe', '28110', '28', '神戸市中央区'],
    ] as const;
    for (const [stationId, municipalityCode, prefectureCode, ja] of endpoints) {
      expect(getKansaiStationMunicipalityEvidence(stationId, date, version)).toEqual({
        stationId,
        municipalityCode,
        prefectureCode,
        names: { ja, ja_kana: null, en: null, zh: null },
      });
    }
    expect(new Set(endpoints.slice(-2).map(([, code]) => code)).size).toBe(1);
  });

  it('accepts an equivalent station label prefixed by its source prefecture name', () => {
    const expected = [
      ['sk:station:kansai:jr-west-bantan-takeda', '28225'],
      ['sk:station:kansai:jr-west-himeji', '28201'],
      ['sk:station:kansai:jr-west-maibara', '25214'],
      ['sk:station:kansai:kintetsu-kintetsu-nara', '29201'],
    ] as const;
    for (const [stationId, municipalityCode] of expected) {
      expect(getKansaiStationMunicipality(stationId, date, version)?.municipalityCode).toBe(
        municipalityCode,
      );
    }
  });

  it('keeps an explicit null for every unresolved station without modifying the TrackGraph', () => {
    const { stations } = atlas.kansaiTrackGraph;
    expect(kansaiStationMunicipalityCodes.size).toBe(stations.length);
    expect(stations).toHaveLength(878);
    const unresolved = new Map(
      unresolvedKansaiStationMunicipalities.map((row) => [row.stationId, row]),
    );
    expect(unresolved.size).toBe(unresolvedKansaiStationMunicipalities.length);
    for (const { id, municipalityCode } of stations) {
      expect(municipalityCode, id).toBeNull();
      expect(kansaiStationMunicipalityCodes.has(id), id).toBe(true);
      const code = kansaiStationMunicipalityCodes.get(id);
      expect(code === null, id).toBe(unresolved.has(id));
      if (code !== null && code !== undefined) {
        expect(kansaiMunicipalities.has(code), id).toBe(true);
      }
    }
  });

  it('rejects unavailable versions, historical dates, invalid dates and foreign IDs', () => {
    const station = 'sk:station:kansai:jr-west-osaka';
    expect(getKansaiStationMunicipality(station, KANSAI_MUNICIPALITY_DATE, version)).not.toBeNull();
    expect(getKansaiStationMunicipality(station, '2020-09-30', version)).toBeNull();
    expect(getKansaiStationMunicipality(station, '2026-02-30', version)).toBeNull();
    expect(getKansaiStationMunicipality(station, date, 'n03-2026')).toBeNull();
    expect(
      getKansaiStationMunicipality('sk:station:kanto:jr-east-tokyo', date, version),
    ).toBeNull();
  });

  it('expires the 2020 ward polygon on the verified Kyoto boundary change and cites the Statistics Bureau primary table', () => {
    const station = 'sk:station:kansai:kintetsu-takeda';
    expect(getKansaiStationMunicipality(station, '2022-08-19', version)).toMatchObject({
      municipalityCode: '26109',
      validTo: '2022-08-20',
    });
    expect(getKansaiStationMunicipality(station, '2022-08-20', version)).toBeNull();
    expect(getKansaiStationMunicipality(station, date, version)).toBeNull();

    const statSource = KANSAI_MUNICIPALITY_SOURCES.find(
      (s) => s.id === 'sk:source:jp:stat-census-2025-municipality-changes',
    );
    expect(statSource).toBeDefined();
    expect(statSource?.url).toBe(
      'https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx',
    );
    for (const wardCode of ['26107', '26109'] as const) {
      const ward = kansaiMunicipalities.get(wardCode);
      expect(ward?.validTo).toBe('2022-08-20');
      expect(ward?.provenance.sourceIds).toContain(
        'sk:source:jp:stat-census-2025-municipality-changes',
      );
      expect(ward?.provenance.sourceIds).toContain('sk:source:kyoto:municipal-boundary-history');
      expect(ward?.provenance.sourceIds).toContain('sk:source:jp:estat-census-small-areas-2020');
    }
  });

  it('pairs every leaf code with attributed geometry on the lazy subpath', {
    timeout: BOUNDARY_TIMEOUT_MS,
  }, () => {
    expect(atlas).not.toHaveProperty('loadKansaiMunicipalityBoundaries');
    expect(Object.keys(geometries)).toHaveLength(kansaiMunicipalities.size);
    expect(Object.values(geometries).some(({ type }) => type === 'MultiPolygon')).toBe(true);
    const sources = new Set(KANSAI_MUNICIPALITY_SOURCES.map(({ id }) => id));
    for (const [code, municipality] of kansaiMunicipalities) {
      expect(code).toMatch(/^\d{5}$/);
      expect(municipality.prefectureCode).toBe(code.slice(0, 2));
      expect(municipality.provenance.sourceIds.length).toBeGreaterThan(0);
      expect(municipality.provenance.sourceIds.every((id) => sources.has(id))).toBe(true);
      const geometry = geometries[code];
      expect(geometry).toBeDefined();
      const polygons =
        geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.coordinates;
      for (const polygon of polygons ?? []) {
        for (const ring of polygon) {
          expect(ring.length).toBeGreaterThanOrEqual(4);
          expect(ring[0]).toEqual(ring.at(-1));
          expect(ring[0]?.[0]).toBeGreaterThan(130);
          expect(ring[0]?.[1]).toBeLessThan(40);
        }
      }
    }
    for (const city of ['26100', '27100', '27140', '28100']) {
      expect(kansaiMunicipalities.has(city)).toBe(false);
    }
  });
});
