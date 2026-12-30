import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JAPAN_LINES } from '../../data-japan/src/lines.ts';
import { JAPAN_STATIONS } from '../../data-japan/src/stations.ts';
import {
  builtinCityPacks,
  CITY_TILE_SIZE_M,
  type CityPackConfig,
  CityPackConfigError,
  cityTilePaths,
  createCityFrame,
  enuToSceneXYZ,
  getBuiltinCityPack,
  getJprcsZoneByEpsg,
  parseCityPackConfig,
  parseTileKey,
  tileIndexForJprcs,
  tileKey,
  tileOriginJprcs,
} from '../src/index.ts';

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

function rawPack(file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(SRC_DIR, 'city-packs', file), 'utf8')) as Record<
    string,
    unknown
  >;
}

/**
 * Configs kept for planning only (`--config <file>`). Their corridors are closed loops of station
 * chords, with corners no train could take, so they stay unregistered until they are compiled and
 * have a real alignment.
 */
const PLANNED_PACKS = ['tokyo-yamanote-loop'] as const;

function packOf(cityId: string): CityPackConfig {
  return PLANNED_PACKS.some((id) => id === cityId)
    ? parseCityPackConfig(rawPack(`${cityId}.json`))
    : getBuiltinCityPack(cityId);
}

describe('built-in city packs', () => {
  it('ships exactly the registered configs, in order, and all of them validate', () => {
    const ids = builtinCityPacks().map((p) => p.cityId);
    expect(ids).toEqual([
      'tokyo-yamanote-west',
      'osaka-umeda-loop',
      'sapporo-chuo',
      'kyoto-station-shijo',
      'yokohama-minatomirai',
      'nagoya-meieki-sakae',
      'osaka-namba',
      'osaka-loop-line',
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    const files = readdirSync(join(SRC_DIR, 'city-packs')).sort();
    expect(files).toEqual([...ids, ...PLANNED_PACKS].map((id) => `${id}.json`).sort());
  });

  it.each(PLANNED_PACKS)('keeps %s valid but unregistered', (cityId) => {
    expect(packOf(cityId).cityId).toBe(cityId);
    expect(builtinCityPacks().map((p) => p.cityId)).not.toContain(cityId);
    expect(() => getBuiltinCityPack(cityId)).toThrow(/No built-in city pack/);
  });

  it('registers the full loop separately from the existing Umeda corridor', () => {
    const loop = getBuiltinCityPack('osaka-loop-line');
    expect(loop.railCorridors[0]?.corridorId).toBe('jr-osaka-loop');
    expect(loop.stationHeroAnchors).toHaveLength(19);
    expect(getBuiltinCityPack('osaka-umeda-loop').stationHeroAnchors).toHaveLength(3);
  });

  // Hash of the parsed JSON, so checkout line endings do not matter.
  it.each([
    ['tokyo-yamanote-west', 'b1e7b20e495695ed12afb6000d25013be0a8a3da8e330a4bcb8500384d691ec7'],
    ['osaka-umeda-loop', '2f31f06c93910b4ed2f06aa5a33c6c85893e18e5935c6783701dfb1a927fdba8'],
    ['sapporo-chuo', 'dc532929097e1949196ce5d673fd2324066a3bc74a17cd2a79995d60913d74bf'],
  ])('leaves the content of %s unchanged', (cityId, sha256) => {
    const content = JSON.stringify(rawPack(`${cityId}.json`));
    expect(createHash('sha256').update(content).digest('hex')).toBe(sha256);
  });

  it.each([
    ['tokyo-yamanote-west', 6677, 'IX'],
    ['osaka-umeda-loop', 6674, 'VI'],
    ['sapporo-chuo', 6680, 'XII'],
    ['kyoto-station-shijo', 6674, 'VI'],
    ['yokohama-minatomirai', 6677, 'IX'],
    ['nagoya-meieki-sakae', 6675, 'VII'],
    ['osaka-namba', 6674, 'VI'],
    ['tokyo-yamanote-loop', 6677, 'IX'],
    ['osaka-loop-line', 6674, 'VI'],
  ] as const)('%s is declared in EPSG:%i (zone %s)', (cityId, epsg, roman) => {
    const pack = packOf(cityId);
    expect(pack.epsgZone).toBe(epsg);
    expect(getJprcsZoneByEpsg(pack.epsgZone).roman).toBe(roman);
    expect(pack.tileSizeM).toBe(256);
    expect(pack.verticalDatum.target).toBe('orthometric_tp');
  });

  it('cites a source for every dataset and station anchor', () => {
    for (const pack of [...builtinCityPacks(), ...PLANNED_PACKS.map(packOf)]) {
      const attributionIds = new Set(pack.attributions.map((a) => a.id));
      for (const d of pack.plateauDatasets) {
        expect(attributionIds.has(d.attributionId)).toBe(true);
        expect(d.url.startsWith('https://assets.cms.plateau.reearth.io/')).toBe(true);
      }
      for (const a of pack.stationHeroAnchors) {
        expect(attributionIds.has(a.coordinateAttributionId)).toBe(true);
      }
    }
  });

  it('describes a Shinjuku–Shibuya corridor of roughly 3.4 km on the zone plane', () => {
    const pack = getBuiltinCityPack('tokyo-yamanote-west');
    const frame = createCityFrame(pack);
    const corridor = pack.railCorridors[0];
    expect(corridor?.anchorSequence).toEqual(['shinjuku', 'yoyogi', 'harajuku', 'shibuya']);
    const points = (corridor?.anchorSequence ?? []).map((id) => {
      const anchor = pack.stationHeroAnchors.find((a) => a.anchorId === id);
      if (!anchor) {
        throw new Error(`missing anchor ${id}`);
      }
      return frame.lonLatToLocal(anchor.lonLat[0], anchor.lonLat[1]);
    });
    let length = 0;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      if (a && b) {
        length += Math.hypot(b.east - a.east, b.north - a.north);
      }
    }
    // Station-to-station chords; the official track distance is 3.4 km.
    expect(length).toBeGreaterThan(3_200);
    expect(length).toBeLessThan(3_800);
  });

  it('getBuiltinCityPack names the known packs when the id is unknown', () => {
    expect(() => getBuiltinCityPack('nagoya-meieki')).toThrow(/tokyo-yamanote-west/);
  });
});

/** Metres between two anchors of a pack on its zone plane. */
function anchorDistanceM(cityId: string, from: string, to: string): number {
  const pack = packOf(cityId);
  const frame = createCityFrame(pack);
  const [a, b] = [from, to].map((id) => {
    const anchor = pack.stationHeroAnchors.find((candidate) => candidate.anchorId === id);
    if (!anchor) {
      throw new Error(`missing anchor ${id}`);
    }
    return frame.lonLatToJprcs(anchor.lonLat[0], anchor.lonLat[1]);
  }) as [{ easting: number; northing: number }, { easting: number; northing: number }];
  return Math.hypot(b.easting - a.easting, b.northing - a.northing);
}

const NATIONAL_REF_PACKS = [
  'kyoto-station-shijo',
  'yokohama-minatomirai',
  'nagoya-meieki-sakae',
  'osaka-namba',
  'tokyo-yamanote-loop',
  'osaka-loop-line',
] as const;

/**
 * N02 files the eastern half of the Yamanote loop (Shinagawa, Tokyo, Ueno, Tabata) under the lines
 * that own the track, so its stations are not on N02's 山手線 there.
 */
const TRACK_OWNING_LINES: Readonly<Record<string, readonly string[]>> = {
  'jr-yamanote-loop': ['東海道線', '東北線'],
};

describe.each(NATIONAL_REF_PACKS)('%s against the national station catalogue', (cityId) => {
  const pack = packOf(cityId);
  const stations = new Map(JAPAN_STATIONS.map((s) => [s.id, s]));
  const lines = new Map(JAPAN_LINES.map((l) => [l.id, l]));

  it('keeps the origin, hubs and anchors inside the bbox', () => {
    const { west, south, east, north } = pack.bboxWgs84;
    for (const [lon, lat] of [
      pack.originLonLat,
      ...pack.hubs.map((h) => h.lonLat),
      ...pack.stationHeroAnchors.map((a) => a.lonLat),
    ]) {
      expect(lon).toBeGreaterThan(west);
      expect(lon).toBeLessThan(east);
      expect(lat).toBeGreaterThan(south);
      expect(lat).toBeLessThan(north);
    }
  });

  // Anchors and catalogue both use N02-25 platform midpoints; the catalogue rounds to 1e-5 degrees
  // (about 1 m), so 5 m still tells apart the platforms of neighbouring lines.
  it('resolves every stationRef to a station within 5 m', () => {
    const frame = createCityFrame(pack);
    for (const anchor of pack.stationHeroAnchors) {
      if (anchor.stationRef === null) {
        continue;
      }
      const station = stations.get(anchor.stationRef);
      expect(station, anchor.stationRef).toBeDefined();
      const [lon, lat] = station?.coordinates ?? [0, 0];
      const a = frame.lonLatToLocal(anchor.lonLat[0], anchor.lonLat[1]);
      const b = frame.lonLatToLocal(lon, lat);
      expect(Math.hypot(b.east - a.east, b.north - a.north), anchor.anchorId).toBeLessThan(5);
    }
  });

  it('runs each corridor through stations of its own line', () => {
    for (const corridor of pack.railCorridors) {
      expect(corridor.lineRefs).toHaveLength(1);
      for (const anchorId of corridor.anchorSequence) {
        const anchor = pack.stationHeroAnchors.find((a) => a.anchorId === anchorId);
        const served = stations.get(anchor?.stationRef ?? '')?.lineIds ?? [];
        const owners = TRACK_OWNING_LINES[corridor.corridorId] ?? [];
        if (served.some((id) => owners.includes(lines.get(id)?.nameJa ?? ''))) {
          continue;
        }
        const ids = served.flatMap((id) => [id, ...(lines.get(id)?.relatedLineIds ?? [])]);
        expect(ids, `${corridor.corridorId} at ${anchorId}`).toContain(corridor.lineRefs[0]);
      }
    }
  });
});

/**
 * Operating kilometres between neighbouring stations. Kyoto and Kintetsu values are the ones in
 * `data-kansai` (`operating-km.ts`); the others come from the station tables of the Japanese
 * Wikipedia line articles (read 2026-12-23), whose totals agree with N02-25 track lengths.
 *
 * A straight chord is shorter than the track, so it may exceed the published figure only by its
 * 0.1 km rounding, and may fall short by up to 30 %: curves (Minatomirai Line at Yokohama), plus
 * platform midpoints that differ from the kilometre posts (Sennichimae Line at Namba, 25 %).
 */
describe('neighbouring anchors lie as far apart as the operating kilometres say', () => {
  it.each([
    ['kyoto-station-shijo', 'kyoto-subway', 'gojo', 1.0],
    ['kyoto-station-shijo', 'gojo', 'shijo', 0.8],
    ['kyoto-station-shijo', 'karasuma', 'kyoto-kawaramachi', 0.9],
    ['yokohama-minatomirai', 'yokohama-minatomirai-line', 'shin-takashima', 0.8],
    ['yokohama-minatomirai', 'shin-takashima', 'minatomirai', 0.9],
    ['nagoya-meieki-sakae', 'nagoya-subway', 'fushimi', 1.4],
    ['nagoya-meieki-sakae', 'fushimi', 'sakae', 1.0],
    ['osaka-namba', 'sakuragawa', 'namba', 1.1],
    ['osaka-namba', 'namba', 'nippombashi', 0.7],
    ['osaka-namba', 'osaka-namba', 'kintetsu-nippombashi', 0.8],
  ] as const)('%s: %s to %s is %f km', (cityId, from, to, km) => {
    const chordKm = anchorDistanceM(cityId, from, to) / 1000;
    expect(chordKm).toBeLessThan(km + 0.1);
    expect(chordKm).toBeGreaterThan(km * 0.7);
  });
});

/** Full loops: closed polylines whose chords add up to a little less than the published length. */
describe.each([
  // 34.5 km and 21.7 km: loop lengths in operating kilometres.
  ['tokyo-yamanote-loop', 'jr-yamanote-loop', 30, 34.5],
  ['osaka-loop-line', 'jr-osaka-loop', 19, 21.7],
] as const)('%s', (cityId, corridorId, stationCount, km) => {
  const pack = packOf(cityId);
  const sequence = pack.railCorridors.find((c) => c.corridorId === corridorId)?.anchorSequence;

  it('visits every station once and returns to the first', () => {
    expect(sequence?.[0]).toBe(sequence?.at(-1));
    expect(new Set(sequence).size).toBe(stationCount);
    expect(sequence).toHaveLength(stationCount + 1);
    expect(pack.stationHeroAnchors).toHaveLength(stationCount);
  });

  it('is as long as the line, less the curves the chords cut off', () => {
    let metres = 0;
    for (const [i, id] of (sequence ?? []).entries()) {
      const next = sequence?.[i + 1];
      if (next) {
        const chord = anchorDistanceM(cityId, id, next);
        expect(chord, `${id} to ${next}`).toBeLessThan(2_600);
        metres += chord;
      }
    }
    expect(metres / 1000).toBeLessThan(km);
    expect(metres / 1000).toBeGreaterThan(km * 0.93);
  });
});

describe('parseCityPackConfig rejects bad configs with every issue listed', () => {
  it('catches a zone that does not fit the city', () => {
    const osakaInZoneIx = { ...rawPack('osaka-umeda-loop.json'), epsgZone: 6677 };
    expect(() => parseCityPackConfig(osakaInZoneIx)).toThrow(CityPackConfigError);
    try {
      parseCityPackConfig(osakaInZoneIx);
    } catch (error) {
      expect((error as CityPackConfigError).issues.some((i) => i.includes('implausible'))).toBe(
        true,
      );
    }
  });

  it('catches a non-JPRCS EPSG code and a wrong tile size', () => {
    expect(() => parseCityPackConfig({ ...rawPack('sapporo-chuo.json'), epsgZone: 4326 })).toThrow(
      /6669–6687/,
    );
    expect(() => parseCityPackConfig({ ...rawPack('sapporo-chuo.json'), tileSizeM: 512 })).toThrow(
      /tileSizeM/,
    );
  });

  it('catches an origin outside the bbox', () => {
    const raw = { ...rawPack('tokyo-yamanote-west.json'), originLonLat: [139.8, 35.67] };
    expect(() => parseCityPackConfig(raw)).toThrow(/originLonLat lies outside/);
  });

  it('catches dangling attribution and anchor references', () => {
    const raw = rawPack('osaka-umeda-loop.json');
    const corridors = raw.railCorridors as Record<string, unknown>[];
    const broken = {
      ...raw,
      attributions: (raw.attributions as { id: string }[]).filter((a) => a.id !== 'osm-odbl'),
      railCorridors: [{ ...corridors[0], anchorSequence: ['osaka', 'nowhere'] }],
    };
    try {
      parseCityPackConfig(broken);
      throw new Error('expected failure');
    } catch (error) {
      const issues = (error as CityPackConfigError).issues;
      expect(issues).toContain(
        'osm source osm-geofabrik-kansai references unknown attribution osm-odbl',
      );
      expect(issues).toContain(
        'rail corridor jr-osaka-loop-fukushima-temma references unknown anchor nowhere',
      );
    }
  });

  it('catches duplicate ids, mismatched PLATEAU ids and bad tile templates', () => {
    const raw = rawPack('tokyo-yamanote-west.json');
    const datasets = raw.plateauDatasets as Record<string, unknown>[];
    const broken = {
      ...raw,
      plateauDatasets: [datasets[0], datasets[0], { ...datasets[1], municipalityCode: '13113' }],
      gsiOrthoSource: {
        ...(raw.gsiOrthoSource as object),
        tileUrlTemplate: 'https://example.invalid/tiles.jpg',
      },
    };
    try {
      parseCityPackConfig(broken);
      throw new Error('expected failure');
    } catch (error) {
      const issues = (error as CityPackConfigError).issues;
      expect(issues).toContain('duplicate plateauDatasets.catalogId: 13104_bldg_lod2');
      expect(issues.some((i) => i.includes('does not match municipality 13113'))).toBe(true);
      expect(issues).toContain('tile source gsi-seamlessphoto must use {z}/{x}/{y} placeholders');
    }
  });

  it('rejects unknown keys (strict schema)', () => {
    expect(() =>
      parseCityPackConfig({ ...rawPack('sapporo-chuo.json'), hardcodedTokyoHack: true }),
    ).toThrow(CityPackConfigError);
  });
});

describe('city frame and tile grid', () => {
  it('puts the pack origin at local (0, 0) and round-trips lon/lat', () => {
    for (const pack of builtinCityPacks()) {
      const frame = createCityFrame(pack);
      const o = frame.lonLatToLocal(pack.originLonLat[0], pack.originLonLat[1]);
      expect(Math.abs(o.east)).toBeLessThan(1e-9);
      expect(Math.abs(o.north)).toBeLessThan(1e-9);
      const ll = frame.localToLonLat(1234.5, -987.25);
      const back = frame.lonLatToLocal(ll.lonDeg, ll.latDeg);
      expect(Math.abs(back.east - 1234.5)).toBeLessThan(1e-6);
      expect(Math.abs(back.north + 987.25)).toBeLessThan(1e-6);
    }
  });

  it('anchors tiles to the zone plane, independent of the pack origin', () => {
    expect(tileIndexForJprcs(-0.001, 0)).toEqual({ tx: -1, ty: 0 });
    expect(tileIndexForJprcs(255.999, 256)).toEqual({ tx: 0, ty: 1 });
    expect(tileOriginJprcs({ tx: -47, ty: 3 })).toEqual({ easting: -47 * 256, northing: 768 });
    const key = tileKey(6677, { tx: -47, ty: -135 });
    expect(key).toBe('6677/-47_-135');
    expect(parseTileKey(key)).toEqual({ epsg: 6677, tile: { tx: -47, ty: -135 } });
    expect(() => parseTileKey('9999/0_0')).toThrow();
    expect(cityTilePaths({ tx: -47, ty: -135 })).toEqual({
      dir: 'tiles/-47_-135',
      mesh: 'tiles/-47_-135/tile.senk3d',
      terrain: 'tiles/-47_-135/terrain.bin',
      giProbes: 'tiles/-47_-135/gi-probes.bin',
    });
  });

  it('covers each bbox with whole 256 m tiles containing every anchor', () => {
    // Whole bounding rectangles, not the smaller corridor tile selection in a compiled pack.
    const grids: Record<string, readonly [number, number]> = {
      'tokyo-yamanote-west': [10, 21],
      'osaka-umeda-loop': [14, 10],
      'sapporo-chuo': [8, 10],
      'kyoto-station-shijo': [11, 15],
      'yokohama-minatomirai': [13, 14],
      'nagoya-meieki-sakae': [16, 8],
      'osaka-namba': [10, 8],
      'osaka-loop-line': [35, 34],
    };
    for (const pack of builtinCityPacks()) {
      const frame = createCityFrame(pack);
      const tiles = frame.coveringTiles();
      const keys = new Set(tiles.map((t) => `${t.tx}_${t.ty}`));
      expect(tiles.length).toBeGreaterThan(20);
      const width = new Set(tiles.map((t) => t.tx)).size;
      const height = new Set(tiles.map((t) => t.ty)).size;
      expect([width, height], pack.cityId).toEqual(grids[pack.cityId]);
      expect(tiles.length).toBe(width * height);
      expect(keys.size).toBe(tiles.length);
      for (const anchor of pack.stationHeroAnchors) {
        const p = frame.lonLatToJprcs(anchor.lonLat[0], anchor.lonLat[1]);
        const t = tileIndexForJprcs(p.easting, p.northing, CITY_TILE_SIZE_M);
        expect(keys.has(`${t.tx}_${t.ty}`)).toBe(true);
      }
      const local = frame.tileOriginLocal(tiles[0] ?? { tx: 0, ty: 0 });
      expect(Number.isFinite(local.east) && Number.isFinite(local.north)).toBe(true);
    }
  });

  it('maps ENU to three.js scene axes (+X east, +Y up, −Z north)', () => {
    expect(enuToSceneXYZ(10, 20, 30)).toEqual([10, 30, -20]);
  });
});

describe('engine sources stay city-agnostic', () => {
  it('no TypeScript source outside the pack registry names a city, station or city coordinate', () => {
    const offenders: string[] = [];
    const cityWords =
      /\b(tokyo|shinjuku|shibuya|harajuku|yamanote|osaka|umeda|sapporo|odori|kyoto|yokohama|minatomirai|nagoya|sakae|namba|fukuoka)\b|東京|新宿|渋谷|大阪|札幌|京都|横浜|名古屋|難波/i;
    const decimalCoord = /\b1[2-5]\d\.\d{3,}|\b[2-4]\d\.\d{4,}/;
    // The scanner itself must bite.
    expect(cityWords.test('if (cityId === "osaka") {}')).toBe(true);
    expect(cityWords.test('GiProbeVolumeData')).toBe(false);
    expect(decimalCoord.test('const ORIGIN = [139.70061, 35.68976];')).toBe(true);
    for (const file of readdirSync(SRC_DIR)) {
      if (!file.endsWith('.ts') || file === 'builtin-city-packs.ts') {
        continue;
      }
      // "Tokyo Peil" (T.P.) is the name of Japan's national vertical datum, not a city reference.
      const text = readFileSync(join(SRC_DIR, file), 'utf8').replaceAll('Tokyo Peil', 'T.P.');
      if (cityWords.test(text) || decimalCoord.test(text)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
