// @vitest-environment jsdom
/** P4-S11: steps, ramps and the like within one floor are marked on the plan and in its legend. */
import type { StationHubDataset } from '@senkiro/contracts';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import * as stations from '../../data-stations/src/index.ts';
import { floorsTopDown, StationPlan2D } from '../src/index.ts';
import { fixtureHub } from './fixtures.ts';
import { render } from './render.tsx';

const hubs = Object.entries(stations).flatMap(([name, value]) =>
  name.endsWith('HubDataset') ? [[name, value as StationHubDataset] as const] : [],
);

function plan(dataset: StationHubDataset, floor: number, onSelect = vi.fn()) {
  return render(
    <StationPlan2D
      dataset={dataset}
      locale="zh-CN"
      theme="light"
      activeFloor={floor}
      selectedId={null}
      onSelect={onSelect}
    />,
  );
}
const legendOf = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-label="图例"] li')].map((item) => item.textContent);

describe('half-level ways on the plan', () => {
  it('covers thirteen hubs', () => {
    expect(hubs).toHaveLength(13);
  });

  it.each(hubs)(
    '%s: marks each one once, on its floor, clear of the others',
    (_name, dataset) => {
      const places = new Map(dataset.places.map((place) => [place.id, place]));
      const ordinals = new Map(dataset.levels.map(({ id, ordinal }) => [id, ordinal]));
      const floorOf = (id: (typeof dataset.places)[number]['id']) => {
        const place = places.get(id);
        return place && ordinals.get(place.levelId);
      };
      for (const floor of floorsTopDown(dataset.levels)) {
        const view = plan(dataset, floor);
        const marks = [...view.container.querySelectorAll('[data-plan-half-level]')];
        const expected = dataset.links.filter(
          ({ kind, ways, fromPlaceId, toPlaceId }) =>
            kind === 'passage' &&
            ways?.length &&
            floorOf(fromPlaceId) === floor &&
            floorOf(toPlaceId) === floor,
        );
        expect(marks.map((mark) => mark.getAttribute('data-link-id')).sort()).toEqual(
          expected.map(({ id }) => id).sort(),
        );
        for (const mark of marks) {
          const link = expected.find(({ id }) => id === mark.getAttribute('data-link-id'));
          const drawn = [...mark.querySelectorAll('[data-plan-symbol]')].map((symbol) =>
            symbol.getAttribute('data-plan-symbol'),
          );
          expect(drawn.sort()).toEqual([...(link?.ways ?? [])].sort());
        }
        // The legend names exactly the symbols this floor shows.
        const shown = new Set(
          [...view.container.querySelectorAll('[data-plan-symbol]')].map((symbol) =>
            symbol.getAttribute('data-plan-symbol'),
          ),
        );
        const legend = legendOf(view.container);
        for (const [kind, label] of [
          ['stairs', '楼梯'],
          ['steps', '台阶'],
          ['escalator', '自动扶梯'],
          ['elevator', '电梯'],
          ['ramp', '坡道'],
          ['moving_walkway', '自动步道'],
        ] as const) {
          expect(legend.includes(label), `${floor} ${kind}`).toBe(shown.has(kind));
        }
        view.unmount();
      }
    },
    30_000,
  );

  it('opens the passage it stands for', () => {
    const dataset = fixtureHub();
    const passage = dataset.links.find(({ kind }) => kind === 'passage');
    if (!passage) {
      throw new Error('fixture passage expected');
    }
    passage.ways = ['steps', 'ramp'];
    const floor = dataset.levels.find(
      ({ id }) => id === dataset.places.find((place) => place.id === passage.fromPlaceId)?.levelId,
    );
    const onSelect = vi.fn();
    const view = plan(dataset, floor?.ordinal ?? 0, onSelect);
    const mark = view.container.querySelector('[data-plan-half-level]');
    expect(mark?.getAttribute('aria-label')).toContain('台阶 / 坡道');
    act(() => mark?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onSelect).toHaveBeenCalledWith(passage.id);
    view.unmount();
  });
});
