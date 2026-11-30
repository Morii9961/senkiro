/**
 * Domain Contract §7.2 — optional trilingual `reasonNames` on `StationComplexExclusion`.
 * Station names and distances below are structural placeholders, not railway facts.
 */
import { describe, expect, it } from 'vitest';
import {
  type LocalizedNames,
  makeLocalizedNames,
  resolveLocalizedName,
  type StationComplex,
  type StationComplexExclusion,
} from '../src/index.ts';
import { testProvenance } from './fixtures.ts';

function complexWith(explicitlyExcluded: StationComplexExclusion[]): StationComplex {
  return {
    id: 'sk:complex:kansai:test-hub',
    externalIds: {},
    names: makeLocalizedNames({ ja: 'テスト' }),
    provenance: testProvenance,
    validFrom: null,
    validTo: null,
    stationIds: ['sk:station:kansai:test-a', 'sk:station:kansai:test-b'],
    coordinates: [135.5, 34.7],
    wardOrCity: null,
    explicitlyExcluded,
  };
}

const reasonNames: LocalizedNames = {
  ja: '約 1 km 北にある別の駅',
  ja_kana: null,
  en: 'A separate station about 1 km north',
  zh: '位于约 1 km 北侧的另一座车站',
};

describe('StationComplexExclusion.reasonNames (§7.2)', () => {
  it('still accepts v1.0 data without reasonNames (backward compatible)', () => {
    // A literal shaped exactly like pre-§7.2 data, with no reasonNames key at all.
    const legacy = {
      name: 'テスト駅',
      stationId: 'sk:station:kansai:test-c',
      reason: '约 1 km 北',
    } as const;
    const complex = complexWith([legacy]);
    expect(complex.explicitlyExcluded[0]?.reasonNames).toBeUndefined();
    expect(complex.explicitlyExcluded[0]?.reason).toBe('约 1 km 北');
  });

  it('accepts exclusions carrying trilingual reasonNames with ja_kana null', () => {
    const complex = complexWith([
      {
        name: 'テスト駅',
        stationId: 'sk:station:kansai:test-c',
        reason: reasonNames.zh ?? '',
        reasonNames,
      },
      { name: '名前のみ', reason: '只有名称的排除项' },
    ]);
    expect(complex.explicitlyExcluded).toHaveLength(2);
    expect(complex.explicitlyExcluded[0]?.reasonNames?.ja_kana).toBeNull();
  });

  it('resolves reasonNames in each locale per §2 without fallback when all three exist', () => {
    expect(resolveLocalizedName(reasonNames, 'zh-CN')).toEqual({
      text: reasonNames.zh,
      resolvedLocale: 'zh-CN',
      isFallback: false,
    });
    expect(resolveLocalizedName(reasonNames, 'ja')).toEqual({
      text: reasonNames.ja,
      resolvedLocale: 'ja',
      isFallback: false,
    });
    expect(resolveLocalizedName(reasonNames, 'en')).toEqual({
      text: reasonNames.en,
      resolvedLocale: 'en',
      isFallback: false,
    });
  });

  it('follows the §2 fallback order when a language is missing', () => {
    const zhOnly = makeLocalizedNames({ zh: '仅中文说明' });
    expect(resolveLocalizedName(zhOnly, 'ja')).toEqual({
      text: '仅中文说明',
      resolvedLocale: 'zh-CN',
      isFallback: true,
    });
    expect(resolveLocalizedName(zhOnly, 'en')).toMatchObject({
      text: '仅中文说明',
      isFallback: true,
    });

    const jaEn = makeLocalizedNames({ ja: '日本語の説明', en: 'English note' });
    expect(resolveLocalizedName(jaEn, 'zh-CN')).toEqual({
      text: '日本語の説明',
      resolvedLocale: 'ja',
      isFallback: true,
    });

    const enOnly = makeLocalizedNames({ en: 'English only' });
    expect(resolveLocalizedName(enOnly, 'ja')).toMatchObject({
      text: 'English only',
      resolvedLocale: 'en',
    });
  });

  it('reports unknown when every field is null so the UI can show reason instead', () => {
    expect(resolveLocalizedName(makeLocalizedNames(), 'en')).toEqual({
      text: '—',
      resolvedLocale: 'unknown',
      isFallback: true,
    });
  });
});
