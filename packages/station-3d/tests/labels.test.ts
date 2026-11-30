// @vitest-environment jsdom

import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import { StationPlan2D } from '../src/index.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildLabelCandidates, labelTier, trackRange } from '../src/scene/labelModel.ts';
import { render } from './render.tsx';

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

  it('drops line chips that only repeat the station name', () => {
    const { anchors } = buildStationInstances(kyotoHubDataset, null, true);
    for (const locale of ['zh-CN', 'ja', 'en'] as const) {
      const stations = buildLabelCandidates(
        kyotoHubDataset,
        { anchors, tier: 0, selection: null, currentLink: null, endpoints: [null, null] },
        locale,
      ).filter(({ kind }) => kind === 'station');
      expect(stations).toHaveLength(4);
      for (const station of stations) {
        for (const chip of station.chips) {
          expect(station.title, locale).not.toContain(chip.label);
        }
      }
      // «京都站（东海道新干线）» no longer carries a «东海道新干线» chip under it.
      expect(stations.find(({ key }) => key.includes('jr-central'))?.chips).toEqual([]);
      expect(stations.find(({ key }) => key.includes('jr-west'))?.chips.length).toBeGreaterThan(0);
    }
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

  it('splits combined track numbers before joining them', () => {
    expect(trackRange(['1', '2', '1・2'])).toBe('1·2');
    expect(trackRange(['3・4', '3', '4'])).toBe('3·4');
    expect(trackRange(['11/12', '13·14', '15', '16'])).toBe('11–16');
    expect(trackRange(['2', '1'])).toBe('1·2');
    expect(trackRange(['A', 'B・A'])).toBe('A·B');
  });

  it('labels the Umeda Hanshin platform 1·2 once in 3D and 2D', () => {
    const dataset = umedaHubDataset;
    const id = 'sk:place:umeda:hs-1-2';
    const { anchors } = buildStationInstances(dataset, null, true);
    const platform = buildLabelCandidates(
      dataset,
      { anchors, tier: 1, selection: null, currentLink: null, endpoints: [null, null] },
      'zh-CN',
    ).find(({ key }) => key === id);
    expect(platform?.title).toBe('1·2');
    const view = render(
      createElement(StationPlan2D, {
        dataset,
        locale: 'zh-CN',
        theme: 'light',
        activeFloor: -2,
        selectedId: null,
      }),
    );
    const capsule = view.container.querySelector(`[data-plan-track-chip="${id}"]`);
    expect(capsule?.textContent).toBe('1·2');
    view.unmount();
  });
});
