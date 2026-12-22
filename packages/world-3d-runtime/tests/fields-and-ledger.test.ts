import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AssetLedger, fetchBinary } from '../src/asset-ledger.ts';
import { RoofHeightField } from '../src/height-field.ts';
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

describe('small maths', () => {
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
