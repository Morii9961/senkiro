import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TOKYO_CORRIDOR_FRAME, wgs84ToZone9 } from '@senkiro/rail-3d-core';
import { describe, expect, it, vi } from 'vitest';

import {
  assertPlateauSafeFetchOptions,
  computeEcefToFloatingCorridorMatrix,
  computeTilePrecisionCorrectionOffset,
  convertPlateauEllipsoidalHeightToTp,
  createPlateauCorsFetchAdapter,
  createPlateauSafeRequestInit,
  DEFAULT_HERO_BOX_SPECS,
  DEPRECATED_SHINJUKU_LEGACY_URLS,
  ecefToFloatingLocal,
  evaluateFloatingOriginRebase,
  findPlateauLayerByUrl,
  floatingLocalToZone9,
  GeoidDoubleSubtractionError,
  geodeticToEcef,
  getDefaultMacroTokyoLayers,
  getHeroBoxSpec,
  getPlateauAttributionText,
  getPlateauV10Layers,
  getPlateauV11Layers,
  isDeprecatedLegacyPlateauUrl,
  PLATEAU_HOST,
  PlateauCorsFetchPlugin,
  PlateauCorsPolicyError,
  sampleTokyoCoreGeoidUndulationM,
  TOKYO_CORE_PLATEAU_LAYERS,
  TOKYO_CORE_WARDS,
  TOKYO_HUB_FLY_TO_ANCHORS,
  tagGsiDemOrthometricHeight,
  tagPlateauEllipsoidalHeight,
  zone9ToFloatingLocal,
} from '../src/plateau/index.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('P3.5-3D-V2-W1-S1 M1 · 7-ward PLATEAU 2025 registry, CORS guard & coordinates', () => {
  it('matches all 7 wards and 60 verified 2025 URLs from docs/3d-research/v2-tokyo-core-plateau.json', () => {
    const rawJson = JSON.parse(
      readFileSync(`${repoRoot}docs/3d-research/v2-tokyo-core-plateau.json`, 'utf8'),
    ) as {
      wards: {
        wardCode: string;
        layers: {
          catalogDatasetId: string;
          url: string;
          tilesetFormatVersion: string;
          tileContainer: string;
        }[];
      }[];
      legacyRegistryDelta: {
        entries: { url: string; inCurrentCatalog: boolean }[];
      };
    };

    expect(TOKYO_CORE_WARDS).toHaveLength(7);
    expect(TOKYO_CORE_PLATEAU_LAYERS).toHaveLength(60);

    const docUrls = rawJson.wards.flatMap((w) => w.layers.map((l) => l.url));
    expect(docUrls).toHaveLength(60);

    for (const ward of rawJson.wards) {
      for (const layer of ward.layers) {
        const reg = findPlateauLayerByUrl(layer.url);
        expect(reg, `Missing URL in registry: ${layer.catalogDatasetId}`).toBeDefined();
        expect(reg?.wardCode).toBe(ward.wardCode);
        expect(reg?.tilesetFormatVersion).toBe(layer.tilesetFormatVersion);
        expect(reg?.tileContainer).toBe(layer.tileContainer);
        expect(new URL(layer.url).hostname).toBe(PLATEAU_HOST);
      }
    }

    // 11 v1.1 layers (10 Taito + 1 Shibuya brid_lod2), 49 v1.0 layers
    expect(getPlateauV11Layers()).toHaveLength(11);
    expect(getPlateauV10Layers()).toHaveLength(49);

    // Explicitly excludes the 3 deprecated legacy Shinjuku URLs
    const deprecatedInDoc = rawJson.legacyRegistryDelta.entries
      .filter((entry) => entry.inCurrentCatalog === false)
      .map((entry) => entry.url);
    expect(deprecatedInDoc).toHaveLength(3);
    expect(DEPRECATED_SHINJUKU_LEGACY_URLS).toHaveLength(3);
    for (const legacyUrl of deprecatedInDoc) {
      expect(findPlateauLayerByUrl(legacyUrl)).toBeUndefined();
      expect(isDeprecatedLegacyPlateauUrl(legacyUrl)).toBe(true);
    }

    expect(getDefaultMacroTokyoLayers().length).toBeGreaterThanOrEqual(12);
    expect(getPlateauAttributionText(['13104', '13113'])).toContain('新宿区・渋谷区');
  });

  it('loads Shinjuku and Shibuya 300 m hero boxes and 8 hub anchors matching research JSON', () => {
    const heroJson = JSON.parse(
      readFileSync(`${repoRoot}docs/3d-research/v2-hero-anchors-and-corridors.json`, 'utf8'),
    ) as {
      shibuya: {
        heroBox: {
          widthM: number;
          depthM: number;
          extent6677: { eastMin: number; eastMax: number; northMin: number; northMax: number };
        };
      };
      shinjukuSupplement: {
        heroBox: {
          widthM: number;
          depthM: number;
          extent6677: { eastMin: number; eastMax: number; northMin: number; northMax: number };
        };
      };
      hubFlyToAnchors: { hubs: { hub: string }[] };
    };

    expect(DEFAULT_HERO_BOX_SPECS).toHaveLength(2);
    const shinjuku = getHeroBoxSpec('shinjuku');
    const shibuya = getHeroBoxSpec('shibuya');
    expect(shinjuku.widthM).toBe(300);
    expect(shinjuku.depthM).toBe(300);
    expect(shinjuku.extent6677).toEqual(heroJson.shinjukuSupplement.heroBox.extent6677);
    // W3-S3: Shibuya cutout extends 150 m west (-12240.249) to enclose Shibuya 109 (SB-08 ≈ -12184.4).
    expect(shibuya.widthM).toBe(450);
    expect(shibuya.depthM).toBe(300);
    expect(shibuya.extent6677.eastMin).toBe(-12240.249);
    expect(shibuya.extent6677.eastMin).toBeLessThan(-12229);
    expect(shibuya.extent6677.eastMax).toBe(heroJson.shibuya.heroBox.extent6677.eastMax);
    expect(shibuya.extent6677.northMin).toBe(heroJson.shibuya.heroBox.extent6677.northMin);
    expect(shibuya.extent6677.northMax).toBe(heroJson.shibuya.heroBox.extent6677.northMax);
    expect(TOKYO_HUB_FLY_TO_ANCHORS).toHaveLength(heroJson.hubFlyToAnchors.hubs.length);
  });

  it('enforces simple-CORS GET (mode=cors, credentials=omit, no custom headers, no Range) and blocks legacy URLs', async () => {
    const recorded: { url: string; init: RequestInit | undefined }[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      recorded.push({ url: String(input), init });
      return new Response(JSON.stringify({ asset: { version: '1.0' } }), { status: 200 });
    });

    const adapter = createPlateauCorsFetchAdapter(mockFetch);
    const validUrl = TOKYO_CORE_PLATEAU_LAYERS[0]?.url ?? '';
    const res = await adapter.fetch(validUrl);
    expect(res.ok).toBe(true);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.init?.mode).toBe('cors');
    expect(recorded[0]?.init?.credentials).toBe('omit');
    expect(recorded[0]?.init?.method).toBe('GET');
    expect(recorded[0]?.init?.headers).toBeUndefined();

    // Forbidden headers, credentials, mode, Range must be rejected
    expect(() => assertPlateauSafeFetchOptions({ credentials: 'include' })).toThrow(
      PlateauCorsPolicyError,
    );
    expect(() => assertPlateauSafeFetchOptions({ mode: 'no-cors' })).toThrow(
      PlateauCorsPolicyError,
    );
    expect(() => assertPlateauSafeFetchOptions({ headers: { 'X-Custom-Header': '1' } })).toThrow(
      PlateauCorsPolicyError,
    );
    expect(() => assertPlateauSafeFetchOptions({ headers: { Range: 'bytes=0-1023' } })).toThrow(
      PlateauCorsPolicyError,
    );
    expect(() =>
      assertPlateauSafeFetchOptions({ headers: { Authorization: 'Bearer abc' } }),
    ).toThrow(PlateauCorsPolicyError);

    // Safe RequestInit retains AbortSignal without leaking headers
    const controller = new AbortController();
    const safeInit = createPlateauSafeRequestInit({ signal: controller.signal });
    expect(safeInit).toEqual({
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });

    // Deprecated legacy Shinjuku URLs must be rejected
    for (const legacyUrl of DEPRECATED_SHINJUKU_LEGACY_URLS) {
      await expect(adapter.fetch(legacyUrl)).rejects.toThrow(PlateauCorsPolicyError);
    }

    // Plugin locks tiles.fetchOptions and routes fetchData through the safe adapter
    const plugin = new PlateauCorsFetchPlugin(adapter);
    const fakeTiles = { fetchOptions: { credentials: 'include' as RequestCredentials } };
    plugin.init(fakeTiles);
    expect(fakeTiles.fetchOptions).toEqual({ mode: 'cors', credentials: 'omit' });
    await plugin.fetchData(validUrl);
    expect(adapter.getStats().tilesetRequests).toBe(2);
    expect(adapter.getStats().blockedPolicyViolations).toBe(3);
  });

  it('enforces single geoid N subtraction for PLATEAU and rejects any subtraction on GSI DEM TP heights', () => {
    const shinjukuPos = { lon: 139.7005, lat: 35.695 };
    const nM = sampleTokyoCoreGeoidUndulationM(shinjukuPos, 'GSIGEO2011');
    expect(nM).toBeGreaterThan(36.0);
    expect(nM).toBeLessThan(37.5);

    const rawPlateau = tagPlateauEllipsoidalHeight(74.41);
    const convertedTp = convertPlateauEllipsoidalHeightToTp(rawPlateau, shinjukuPos);
    expect(convertedTp.heightKind).toBe('orthometric_tp');
    expect(convertedTp.geoidModelApplied).toBe('GSIGEO2011');
    expect(convertedTp.heightM).toBeCloseTo(74.41 - nM, 6);

    // Double subtraction on already-converted PLATEAU height MUST throw
    expect(() => convertPlateauEllipsoidalHeightToTp(convertedTp, shinjukuPos)).toThrow(
      GeoidDoubleSubtractionError,
    );

    // Subtracting N from GSI DEM orthometric TP height MUST throw
    const gsiDemHeight = tagGsiDemOrthometricHeight(37.7);
    expect(() => convertPlateauEllipsoidalHeightToTp(gsiDemHeight, shinjukuPos)).toThrow(
      GeoidDoubleSubtractionError,
    );
  });

  it('performs double-precision ECEF <-> EPSG:6677 <-> floating local transforms with sub-millimeter precision', () => {
    const shinjuku = { lon: 139.7005, lat: 35.695 };
    const nShinjuku = sampleTokyoCoreGeoidUndulationM(shinjuku, 'GSIGEO2011');
    const tpHeightM = 37.5;
    const ecef = geodeticToEcef(shinjuku, tpHeightM + nShinjuku);

    const floating = ecefToFloatingLocal(ecef);
    expect(Math.abs(floating.corridorLocal.x)).toBeLessThan(1e-4);
    expect(Math.abs(floating.corridorLocal.z)).toBeLessThan(1e-4);
    expect(floating.corridorLocal.y).toBeCloseTo(tpHeightM, 5);
    expect(floating.heightTp.heightKind).toBe('orthometric_tp');

    // Shibuya (~4 km south) roundtrip and floating origin precision
    const shibuya = { lon: 139.701457, lat: 35.658966 };
    const shibuyaZone9 = wgs84ToZone9(shibuya);
    const renderOrigin = { x: 0, y: 0, z: 3840 };
    const shibuyaLocal = zone9ToFloatingLocal(
      shibuyaZone9,
      tagGsiDemOrthometricHeight(15.2),
      renderOrigin,
    );
    const roundtrip = floatingLocalToZone9(shibuyaLocal, renderOrigin);
    expect(roundtrip.zone9.eastM).toBeCloseTo(shibuyaZone9.eastM, 6);
    expect(roundtrip.zone9.northM).toBeCloseTo(shibuyaZone9.northM, 6);
    expect(roundtrip.heightTpM).toBeCloseTo(15.2, 6);

    // Global ECEF->Corridor matrix aligns corridor origin at TP=0 to (0, 0, 0)
    const matrix = computeEcefToFloatingCorridorMatrix();
    const originEcef = geodeticToEcef(shinjuku, nShinjuku);
    const e = matrix.elements;
    const mx =
      (e[0] ?? 0) * originEcef.xM +
      (e[4] ?? 0) * originEcef.yM +
      (e[8] ?? 0) * originEcef.zM +
      (e[12] ?? 0);
    const my =
      (e[1] ?? 0) * originEcef.xM +
      (e[5] ?? 0) * originEcef.yM +
      (e[9] ?? 0) * originEcef.zM +
      (e[13] ?? 0);
    const mz =
      (e[2] ?? 0) * originEcef.xM +
      (e[6] ?? 0) * originEcef.yM +
      (e[10] ?? 0) * originEcef.zM +
      (e[14] ?? 0);
    expect(Math.abs(mx)).toBeLessThan(1e-2);
    expect(Math.abs(my)).toBeLessThan(1e-2);
    expect(Math.abs(mz)).toBeLessThan(1e-2);

    // Tile precision correction detects Earth curvature sag (~5 m at 8 km Ueno/Taito)
    const ueno = { lon: 139.77655, lat: 35.71349 };
    const uenoEcef = geodeticToEcef(ueno, 15.0 + sampleTokyoCoreGeoidUndulationM(ueno));
    const correction = computeTilePrecisionCorrectionOffset(uenoEcef);
    expect(correction.exactFloatingLocal.y).toBeCloseTo(15.0, 4);
    expect(correction.deltaCorrectionM.y).toBeGreaterThan(2.0);

    // Rebase triggers beyond 8000 m
    const noRebase = evaluateFloatingOriginRebase(
      { x: 5000, y: 30, z: 3000 },
      { x: 0, y: 0, z: 0 },
    );
    expect(noRebase.rebased).toBe(false);
    const rebased = evaluateFloatingOriginRebase({ x: 9200, y: 30, z: 0 }, { x: 0, y: 0, z: 0 });
    expect(rebased.rebased).toBe(true);
    expect(rebased.renderOrigin.x % TOKYO_CORRIDOR_FRAME.tileSizeM).toBe(0);
  });

  it('keeps 3d-tiles-renderer isolated to @senkiro/rail-3d-scene and absent from apps/web package.json', () => {
    const webPkg = JSON.parse(readFileSync(`${repoRoot}apps/web/package.json`, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(webPkg.dependencies?.['3d-tiles-renderer']).toBeUndefined();
    expect(webPkg.devDependencies?.['3d-tiles-renderer']).toBeUndefined();

    const scenePkg = JSON.parse(
      readFileSync(`${repoRoot}packages/rail-3d-scene/package.json`, 'utf8'),
    ) as {
      dependencies?: Record<string, string>;
      exports?: Record<string, unknown>;
    };
    expect(scenePkg.dependencies?.['3d-tiles-renderer']).toBeDefined();
    expect(scenePkg.exports?.['./plateau']).toBeDefined();
    expect(scenePkg.exports?.['./terrain']).toBeDefined();
  });
});
