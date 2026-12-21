import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FACADE_PBR_SET_IDS } from '@senkiro/city-3d-core';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import {
  BUILDING_PBR_SET_IDS,
  GROUND_PBR_SET_IDS,
  HDRI_IDS,
  inspectJpeg,
  inspectRadianceHdr,
  manifestProblems,
  openStrictAssetLibrary,
  PBR_MAP_KINDS,
  PBR_SET_IDS,
  type PbrHdriManifest,
} from '../src/index.ts';
import { createNodeFsAssetReader, nodeSha256, WORLD_3D_ASSETS_DIR } from '../src/node-fs-reader.ts';

const manifest = JSON.parse(
  readFileSync(join(WORLD_3D_ASSETS_DIR, 'pbr-hdri-manifest.json'), 'utf8'),
) as PbrHdriManifest;

const allEntries = [
  ...manifest.pbrSets.flatMap((set) => PBR_MAP_KINDS.map((kind) => set.maps[kind])),
  ...manifest.hdris,
];

function onDisk(file: string): Uint8Array {
  return new Uint8Array(readFileSync(join(WORLD_3D_ASSETS_DIR, file)));
}

const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

describe('manifest covers the whole contract', () => {
  it('validates and lists exactly 10 PBR sets and 3 HDRIs', () => {
    expect(manifestProblems(manifest).problems).toEqual([]);
    expect(manifest.pbrSets.map((s) => s.id)).toEqual([...PBR_SET_IDS]);
    expect(PBR_SET_IDS).toHaveLength(10);
    expect(manifest.hdris.map((h) => h.id)).toEqual([...HDRI_IDS]);
  });

  it('uses the facade PBR set ids of @senkiro/city-3d-core for the six building sets', () => {
    expect([...BUILDING_PBR_SET_IDS]).toEqual([...FACADE_PBR_SET_IDS]);
    expect(manifest.pbrSets.filter((s) => s.group === 'building').map((s) => s.id)).toEqual([
      'wall_concrete',
      'wall_tile',
      'wall_plaster',
      'wall_brick',
      'wall_siding',
      'roof_concrete',
    ]);
    expect(manifest.pbrSets.filter((s) => s.group === 'ground').map((s) => s.id)).toEqual([
      ...GROUND_PBR_SET_IDS,
    ]);
  });

  it('maps the three time-of-day slots to the agreed Poly Haven 1k HDRIs', () => {
    expect(manifest.hdris.map((h) => [h.id, h.polyHavenId, h.timeOfDay])).toEqual([
      ['day_puresky', 'kloofendal_38d_partly_cloudy_puresky', 'day'],
      ['dusk_puresky', 'qwantani_dusk_1_puresky', 'dusk'],
      ['night_station', 'dresden_station_night', 'night'],
    ]);
    for (const hdri of manifest.hdris) {
      expect(hdri.source.url).toBe(
        `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${hdri.polyHavenId}_1k.hdr`,
      );
    }
  });

  it('records CC0 provenance for every file: Poly Haven id, original URL, md5 and SHA-256', () => {
    expect(manifest.source).toMatchObject({ provider: 'Poly Haven', license: 'CC0-1.0' });
    for (const set of manifest.pbrSets) {
      expect(set.license).toBe('CC0-1.0');
      expect(set.pageUrl).toBe(`https://polyhaven.com/a/${set.polyHavenId}`);
      for (const kind of PBR_MAP_KINDS) {
        const { source } = set.maps[kind];
        expect(source.url).toMatch(
          new RegExp(
            `^https://dl\\.polyhaven\\.org/file/ph-assets/Textures/jpg/1k/${set.polyHavenId}/`,
          ),
        );
        expect(source.md5).toMatch(/^[0-9a-f]{32}$/);
        expect(source.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
    }
  });
});

describe('every real file is on disk and matches the manifest', () => {
  it('has 30 PBR maps and 3 HDRIs, and nothing else in the asset tree', () => {
    expect(allEntries).toHaveLength(33);
    const pbrFiles = readdirSync(join(WORLD_3D_ASSETS_DIR, 'pbr'), { recursive: true })
      .map(String)
      .filter((f) => f.endsWith('.jpg'));
    expect(pbrFiles).toHaveLength(30);
    expect(readdirSync(join(WORLD_3D_ASSETS_DIR, 'hdri')).sort()).toEqual([
      'day_puresky.hdr',
      'dusk_puresky.hdr',
      'night_station.hdr',
    ]);
  });

  it.each(allEntries.map((e) => [e.file, e] as const))('%s', (file, entry) => {
    const path = join(WORLD_3D_ASSETS_DIR, file);
    expect(existsSync(path)).toBe(true);
    expect(statSync(path).size).toBe(entry.bytes);
    const bytes = onDisk(file);
    if (entry.mime === 'image/jpeg') {
      expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xff, 0xd8, 0xff]);
      expect(inspectJpeg(bytes)).toEqual({ format: 'jpeg', width: 1024, height: 1024 });
    } else {
      expect(new TextDecoder().decode(bytes.subarray(0, 10))).toBe('#?RADIANCE');
      expect(inspectRadianceHdr(bytes)).toEqual({
        format: 'radiance-hdr',
        width: 1024,
        height: 512,
      });
    }
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
  });

  it('keeps verbatim files byte-identical to the md5 Poly Haven published', () => {
    const verbatim = [
      ...manifest.hdris,
      ...manifest.pbrSets.flatMap((s) => PBR_MAP_KINDS.map((k) => s.maps[k])),
    ].filter((e) => e.processing === 'verbatim');
    expect(verbatim.length).toBeGreaterThanOrEqual(3);
    for (const entry of verbatim) {
      const bytes = onDisk(entry.file);
      expect(createHash('md5').update(bytes).digest('hex')).toBe(entry.source.md5);
    }
  });

  it('stays within the asset budget', () => {
    const total = allEntries.reduce((sum, e) => sum + e.bytes, 0);
    expect(total).toBe(manifest.totalBytes);
    expect(total).toBeLessThan(16 * 1024 * 1024);
    for (const entry of allEntries) {
      expect(entry.bytes).toBeLessThan(2 * 1024 * 1024);
    }
  });
});

describe('building diffuse maps are mean-normalised photographs', () => {
  const target = manifest.processing.meanNormalization.targetLinearMean;

  it.each(manifest.pbrSets.filter((s) => s.group === 'building').map((s) => [s.id, s] as const))(
    '%s',
    (_id, set) => {
      const image = jpeg.decode(onDisk(set.maps.diff.file), {
        useTArray: true,
        formatAsRGBA: true,
      });
      expect([image.width, image.height]).toEqual([1024, 1024]);
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumSq = 0;
      let maxChroma = 0;
      const levels = new Set<number>();
      const pixels = image.width * image.height;
      for (let i = 0; i < image.data.length; i += 4) {
        const r = image.data[i] as number;
        const g = image.data[i + 1] as number;
        const b = image.data[i + 2] as number;
        levels.add(g);
        sumR += SRGB_TO_LINEAR[r] as number;
        sumG += SRGB_TO_LINEAR[g] as number;
        sumB += SRGB_TO_LINEAR[b] as number;
        sumSq += (SRGB_TO_LINEAR[g] as number) ** 2;
        maxChroma = Math.max(maxChroma, Math.abs(r - g), Math.abs(g - b));
      }
      const meanG = sumG / pixels;
      for (const mean of [sumR / pixels, meanG, sumB / pixels]) {
        expect(Math.abs(mean - target) / target).toBeLessThan(0.02);
      }
      // Neutral: hue comes from the building colour, not from the texture.
      expect(maxChroma).toBeLessThanOrEqual(3);
      // Not a flat fill: the photographed structure survives (smooth plaster is the quietest set).
      const variance = sumSq / pixels - meanG ** 2;
      expect(Math.sqrt(variance)).toBeGreaterThan(0.002);
      expect(levels.size).toBeGreaterThanOrEqual(16);
      expect(
        set.maps.diff.meanNormalization?.linearMeanAfter.every(
          (m) => Math.abs(m - target) / target < 0.02,
        ),
      ).toBe(true);
    },
  );

  it('leaves ground sets in their photographed colour', () => {
    for (const set of manifest.pbrSets.filter((s) => s.group === 'ground')) {
      expect(set.maps.diff.meanNormalization).toBeNull();
    }
    const asphalt = manifest.pbrSets.find((s) => s.id === 'asphalt_worn');
    expect(asphalt?.maps.diff.processing).toMatch(/^(verbatim|re-encoded q\d+)$/);
  });
});

describe('the strict loader verifies everything through its own path', () => {
  it('opens the library from disk and verifies all 33 files', async () => {
    const library = await openStrictAssetLibrary({
      read: createNodeFsAssetReader(),
      sha256: nodeSha256,
    });
    await expect(library.verifyAll()).resolves.toEqual({
      files: 33,
      totalBytes: manifest.totalBytes,
    });
  });

  it('works with the Web Crypto SHA-256 default as well', async () => {
    const library = await openStrictAssetLibrary({ read: createNodeFsAssetReader() });
    const set = await library.loadPbrSet('wall_tile');
    expect(set.maps.diff.colorSpace).toBe('srgb');
    expect(set.maps.nor.colorSpace).toBe('linear');
    const hdri = await library.loadHdri('night_station');
    expect([hdri.width, hdri.height]).toEqual([1024, 512]);
  });
});
