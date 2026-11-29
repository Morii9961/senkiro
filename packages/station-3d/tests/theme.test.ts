import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { OPERATOR_TINTS, STATION_PALETTES, zoneFill } from '../src/theme.ts';

function lab(hex: string) {
  const { r, g, b } = new Color(hex);
  const f = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : ((24389 / 27) * v + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return { l: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

describe('washi materials', () => {
  it('shares semantic keys, keeps major surfaces light and retains material hues', () => {
    const { light, dark } = STATION_PALETTES;
    expect(Object.keys(dark)).toEqual(Object.keys(light));
    const surfaces = [
      'unpaid',
      'paid',
      'wall',
      'platform',
      'column',
      'stairs',
      'elevatorGlass',
    ] as const;
    for (const [from, to] of [
      ...surfaces.map((key) => [light[key], dark[key]] as const),
      ...['jr-west', 'jr-central', 'kintetsu', 'kyoto-subway'].map((operator) => {
        const tint = OPERATOR_TINTS[operator];
        if (!tint) {
          throw new Error(`Missing Kyoto operator tint for ${operator}`);
        }
        return tint;
      }),
    ]) {
      const a = lab(from);
      const b = lab(to);
      const hue = (Math.abs(Math.atan2(a.b, a.a) - Math.atan2(b.b, b.a)) * 180) / Math.PI;
      expect(Math.min(hue, 360 - hue), from).toBeLessThanOrEqual(6);
      expect(a.l - b.l, from).toBeGreaterThanOrEqual(0);
      expect(a.l - b.l, from).toBeLessThanOrEqual(7);
      expect(b.l, to).toBeGreaterThanOrEqual(68);
    }
  });

  it('distinguishes the Kyoto fare zones in both themes', () => {
    const dataset = kyotoHubDataset;
    const zones = [...new Set(dataset.places.map(({ fareZone }) => fareZone))].filter(
      (zone) => zone === 'unpaid' || zone.startsWith('paid:'),
    );
    for (const palette of Object.values(STATION_PALETTES)) {
      const colors = zones.map((zone) => ({ zone, ...lab(zoneFill(palette, zone, false)) }));
      for (const [index, first] of colors.entries()) {
        for (const second of colors.slice(index + 1)) {
          const distance = Math.hypot(first.l - second.l, first.a - second.a, first.b - second.b);
          expect(distance, [first.zone, second.zone].join(' / ')).toBeGreaterThanOrEqual(12);
        }
      }
    }
  });
});
