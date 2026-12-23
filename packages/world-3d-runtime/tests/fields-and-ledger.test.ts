import { evaluateInteriorRoomParams, evaluateNightRoomLitFactor } from '@senkiro/world-3d-renderer';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AssetLedger, fetchBinary } from '../src/asset-ledger.ts';
import { windowAltitudeDeg } from '../src/city-layer.ts';
import { RoofHeightField, rasteriseRoofs } from '../src/height-field.ts';
import { trimmedLogMean } from '../src/luminance-meter.ts';
import { dialAngleRad } from '../src/train-displays.ts';
import { clockText, nightFactor } from '../src/world-runtime.ts';

describe('asset ledger', () => {
  const answer = (status: number, type = 'model/gltf-binary') =>
    (async () => new Response('x', { status, headers: { 'content-type': type } })) as typeof fetch;

  it('counts what loaded and names every 404', async () => {
    const ledger = new AssetLedger();
    await ledger.fetcher(() => 'glb', answer(200))('https://a.test/ok.glb');
    await ledger.fetcher(() => 'hdri', answer(404))('https://a.test/gone.hdr');
    const s = ledger.snapshot();
    expect(s.loaded.glb).toBe(1);
    expect(s.notFound).toBe(1);
    expect(s.failures).toEqual([{ category: 'hdri', url: 'https://a.test/gone.hdr', status: 404 }]);
  });

  it('fails on a missing file and on an HTML fallback page', async () => {
    await expect(fetchBinary('https://a.test/x', answer(404))).rejects.toMatchObject({
      code: 'ASSET_MISSING',
    });
    await expect(
      fetchBinary('https://a.test/x', answer(200, 'text/html; charset=utf-8')),
    ).rejects.toMatchObject({
      code: 'ASSET_MISSING',
    });
  });
});

describe('roof collider', () => {
  const roofs = new RoofHeightField();
  roofs.set('t', {
    minX: 0,
    minZ: 0,
    sizeM: 64,
    resolution: 64,
    heights: Float32Array.from({ length: 64 * 64 }, (_, i) => (i % 64 >= 32 ? 40 : Number.NaN)),
  });

  it('stops a ray at a wall and lets it pass over the roof', () => {
    const hit = roofs.raycast(new Vector3(8, 20, 30), new Vector3(1, 0, 0), 60);
    expect(hit).toBeGreaterThan(20);
    expect(hit).toBeLessThan(26);
    expect(roofs.raycast(new Vector3(8, 60, 30), new Vector3(1, 0, 0), 60)).toBeNull();
  });
});

describe('roof raster', () => {
  it('keeps the part of a building that reaches over its tile border', () => {
    // A 20 m square roof at 30 m, half of it west of the tile's western edge.
    const tile = rasteriseRoofs(
      new Float32Array([-10, 100, 30, 10, 100, 30, 10, 120, 30, -10, 120, 30]),
      new Uint32Array([0, 1, 2, 0, 2, 3]),
      1000,
      0,
      256,
    );
    expect(tile.sizeM / tile.resolution).toBe(2);
    const roofs = new RoofHeightField();
    roofs.set('t', tile);
    // Scene x = tile east + e, scene z = tile south − n.
    expect(roofs.roofAt(995, -110)).toBe(30);
    expect(roofs.roofAt(1005, -110)).toBe(30);
    expect(roofs.roofAt(985, -110)).toBeNull();
    expect(roofs.roofAt(995, -130)).toBeNull();
  });
});

describe('small maths', () => {
  it('lights fewer windows after midnight than in the evening, and none by day', () => {
    expect(windowAltitudeDeg(45, 12)).toBe(45);
    expect(windowAltitudeDeg(-30, 19.5)).toBeCloseTo(-3.4, 5);
    expect(windowAltitudeDeg(-30, 2)).toBeGreaterThan(windowAltitudeDeg(-30, 19.5));
  });

  it('has a third to a half of the rooms lit in the last sun of the day', () => {
    const altitude = windowAltitudeDeg(5.3, 16.6);
    let lit = 0;
    for (let i = 0; i < 4000; i += 1) {
      const room = evaluateInteriorRoomParams(i % 97, 2 + (i % 23), 2 * (i % 41));
      const { nightProgress, roomLit } = evaluateNightRoomLitFactor(
        altitude,
        room.activationThreshold,
      );
      lit += roomLit > nightProgress / 2 ? 1 : 0;
    }
    expect(lit / 4000).toBeGreaterThan(0.3);
    expect(lit / 4000).toBeLessThan(0.5);
  });

  it('meters a scene without letting a few lamps decide', () => {
    const values = Array.from({ length: 100 }, (_, i) => (i < 98 ? -2 : 6));
    expect(trimmedLogMean(values)).toBeCloseTo(0.25, 5);
    expect(trimmedLogMean([Number.NaN])).toBeNull();
  });

  it('writes the clock, the dial and the night', () => {
    expect(clockText(17.75)).toBe('17:45');
    expect(clockText(24)).toBe('00:00');
    expect(dialAngleRad(0)).toBeLessThan(dialAngleRad(60));
    expect(dialAngleRad(500)).toBe(dialAngleRad(120));
    expect([nightFactor(40), nightFactor(-12)]).toEqual([0, 1]);
  });
});
