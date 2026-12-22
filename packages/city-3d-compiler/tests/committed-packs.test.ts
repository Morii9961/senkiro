import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBuiltinCityPack, tileIndexForJprcs } from '@senkiro/city-3d-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { createCompileContext } from '../src/compiler/context.ts';
import { nodeFsPackReader } from '../src/compiler/node-io.ts';
import { MemoryFetcher } from '../src/compiler/sources/fetcher.ts';
import { selectPackTiles } from '../src/compiler/tile-selection.ts';
import { PACK_MANIFEST_FILE } from '../src/pack-manifest.ts';
import { type PackVerifyReport, verifyPack } from '../src/pack-verify.ts';

const PACKS = fileURLToPath(new URL('../packs', import.meta.url));
const cityIds = readdirSync(PACKS, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

it('ships at least one compiled pack', () => {
  expect(cityIds.length).toBeGreaterThan(0);
});

describe.each(cityIds)('committed pack %s', (cityId) => {
  const root = join(PACKS, cityId);
  let report: PackVerifyReport;

  beforeAll(async () => {
    report = await verifyPack(nodeFsPackReader(root));
  }, 120_000);

  it('passes CRC-32, strict decoding and the zero-seam check on every tile', () => {
    expect(report.manifest.cityId).toBe(cityId);
    expect(report.filesChecked).toBe(report.manifest.tiles.length * 4);
    expect(report.bytesChecked).toBe(report.manifest.totals.bytes);
    expect(report.seamsChecked).toBeGreaterThan(report.manifest.tiles.length);
    expect(report.maxSeamDifferenceM).toBe(0);
  });

  it('holds exactly the files its manifest lists', () => {
    const onDisk = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => relative(root, join(f.parentPath, f.name)).replaceAll('\\', '/'))
      .sort();
    const listed = report.manifest.tiles.flatMap((t) => Object.values(t.files).map((f) => f.path));
    expect(onDisk).toEqual([...listed, PACK_MANIFEST_FILE].sort());
  });

  it('is the corridor its config describes, with every station on a compiled tile', () => {
    const { manifest } = report;
    const config = getBuiltinCityPack(cityId);
    const ctx = createCompileContext(config, new MemoryFetcher());
    expect(manifest.epsg).toBe(config.epsgZone);
    const keys = new Set(manifest.tiles.map((t) => `${t.tx}_${t.ty}`));
    if (manifest.scope.kind === 'corridor') {
      const expected = selectPackTiles(ctx, {
        kind: 'corridor',
        bufferOverrideM: manifest.scope.bufferM as number,
      });
      expect([...keys].sort()).toEqual(expected.map((t) => `${t.tx}_${t.ty}`).sort());
    }
    for (const a of config.stationHeroAnchors) {
      const p = ctx.frame.lonLatToJprcs(a.lonLat[0], a.lonLat[1]);
      const t = tileIndexForJprcs(p.easting, p.northing);
      expect(keys.has(`${t.tx}_${t.ty}`), a.anchorId).toBe(true);
    }
  });

  it('carries real content and complete, resolvable provenance', () => {
    const { manifest } = report;
    const config = getBuiltinCityPack(cityId);
    expect(manifest.totals.buildings).toBeGreaterThan(manifest.tiles.length);
    for (const t of manifest.tiles) {
      expect(t.stats.terrainNoData, t.key).toBe(0);
      expect(t.stats.giValidProbes, t.key).toBeGreaterThan(0);
      for (const id of t.attributionIds) {
        expect(manifest.attributions.some((a) => a.id === id)).toBe(true);
      }
    }
    for (const a of manifest.attributions) {
      expect(config.attributions).toContainEqual(a);
    }
    expect(manifest.heightLedger.every((e) => e.treatment === 'orthometric-pass-through')).toBe(
      true,
    );
    expect(manifest.sources.osm[0]?.resolvedUrl).toMatch(/\d{6}\.osm\.pbf$/);
    expect(JSON.stringify(manifest.sources.plateau)).toMatch(/_bldg_6697_op\.gml/);
  });

  it('is marked binary for git, so checkouts stay byte-exact', () => {
    const file = fileURLToPath(new URL('../.gitattributes', import.meta.url));
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toMatch(/\*\.senk3d binary\n\*\.bin binary\n\*\.jpg binary/);
  });
});
