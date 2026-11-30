import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../src/index.ts';
import { kantoTrackGraph } from '../src/kanto-preview/index.ts';

/** Domain Contract §7.2: trilingual `reasonNames` on every Kansai `explicitlyExcluded` entry. */
describe('explicitlyExcluded reasonNames (§7.2)', () => {
  const kansaiExclusions = kansaiTrackGraph.complexes.flatMap((cx) =>
    cx.explicitlyExcluded.map((ex) => ({ complexId: cx.id, ex })),
  );

  it('covers all 14 Kansai exclusions', () => {
    expect(kansaiExclusions).toHaveLength(14);
  });

  it('gives every Kansai exclusion ja / en / zh text, zh equal to reason and ja_kana null', () => {
    for (const { complexId, ex } of kansaiExclusions) {
      const names = ex.reasonNames;
      expect(names, `${complexId} · ${ex.name}`).toBeDefined();
      expect(names?.zh).toBe(ex.reason);
      expect(names?.ja_kana).toBeNull();
      expect(names?.ja?.trim()).toBeTruthy();
      expect(names?.en?.trim()).toBeTruthy();
    }
  });

  it('repeats every distance in reason in the ja and en text', () => {
    for (const { ex } of kansaiExclusions) {
      const distances = ex.reason.match(/\d+(?:\.\d+)? km/g) ?? [];
      for (const d of distances) {
        expect(ex.reasonNames?.ja).toContain(d);
        expect(ex.reasonNames?.en).toContain(d);
      }
    }
  });

  it('no longer shows simplified-Chinese explanations in the ja / en text of the Kyoto complex', () => {
    const kyoto = kansaiTrackGraph.complexes.find((cx) => cx.id === 'sk:complex:kansai:kyoto');
    expect(kyoto?.explicitlyExcluded.map((ex) => ex.stationId)).toEqual([
      'sk:station:kansai:hankyu-kyoto-kawaramachi',
      'sk:station:kansai:keihan-gion-shijo',
      'sk:station:kansai:hankyu-karasuma',
      'sk:station:kansai:kyoto-subway-shijo',
      'sk:station:kansai:keihan-shichijo',
    ]);
    for (const ex of kyoto?.explicitlyExcluded ?? []) {
      // Simplified-only characters used in the Chinese reasons (东 / 严 / 站 / 复).
      expect(ex.reasonNames?.ja).not.toMatch(/[东严站复]/u);
      // Every station named in the Kyoto English text has a verified English name.
      expect(ex.reasonNames?.en).not.toMatch(/\p{Script=Han}/u);
    }
  });

  it('leaves Kanto preview exclusions without reasonNames (no reliable trilingual text yet)', () => {
    const kanto = kantoTrackGraph.complexes.flatMap((cx) => cx.explicitlyExcluded);
    expect(kanto).toHaveLength(3);
    for (const ex of kanto) {
      expect(ex.reasonNames).toBeUndefined();
      expect(ex.reason.trim()).toBeTruthy();
    }
  });
});
