import { describe, expect, it } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildLabelCandidates, labelTier, trackRange } from '../src/scene/labelModel.ts';

describe('Kyoto wayfinding labels', () => {
  it('uses fitted-view zoom and keeps the tier stable inside both hysteresis bands', () => {
    expect(labelTier(0, 1)).toBe(0);
    expect(labelTier(0, 1.2)).toBe(0);
    expect(labelTier(1, 1.2)).toBe(1);
    expect(labelTier(0, 1.27)).toBe(1);
    expect(labelTier(1, 1.9)).toBe(1);
    expect(labelTier(2, 1.9)).toBe(2);
    expect(labelTier(1, 2.03)).toBe(2);
    expect(labelTier(2, 0.97)).toBe(0);
  });

  it('shows four station entities and five floor badges at home in all languages', () => {
    const dataset = kyotoHubDataset;
    const { anchors } = buildStationInstances(dataset, null, true);
    for (const locale of ['zh-CN', 'ja', 'en'] as const) {
      const candidates = buildLabelCandidates(
        dataset,
        {
          anchors,
          tier: 0,
          selection: null,
          currentLink: null,
          endpoints: [null, null],
        },
        locale,
      );
      expect(candidates.filter(({ kind }) => kind === 'station').map(({ key }) => key)).toEqual(
        dataset.complex.stationIds,
      );
      expect(candidates.filter(({ kind }) => kind === 'floor')).toHaveLength(5);
      expect(candidates.some(({ kind }) => ['gate', 'transfer', 'vertical'].includes(kind))).toBe(
        false,
      );
      expect(candidates.every(({ title }) => !/[.…]$/.test(title))).toBe(true);
    }
  });

  it('formats track pairs, contiguous groups and separated numbers', () => {
    expect(trackRange(['1', '2'])).toBe('1·2');
    expect(trackRange(['1', '2', '3', '4'])).toBe('1–4');
    expect(trackRange(['1', '3', '4'])).toBe('1·3·4');
  });
});
