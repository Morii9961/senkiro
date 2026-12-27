// @vitest-environment jsdom
/** P4-S6-F: a lift-only route with unconfirmed links offers the fully confirmed way beside it. */
import type { SkId } from '@senkiro/contracts';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  hakataHubDataset,
  nagoyaHubDataset,
  shinagawaHubDataset,
} from '../../data-stations/src/index.ts';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { findConfirmedAlternative, findStationRoute } from '../src/route/search.ts';
import { StationExplorer } from '../src/ui/StationExplorer.tsx';
import { type Rendered, render } from './render.tsx';

const FROM = 'sk:place:nagoya:jr-central-platform-2' as SkId<'place'>;
const TO = 'sk:place:nagoya:meitetsu-platform-1' as SkId<'place'>;
const complexId = nagoyaHubDataset.complex.id;
let view: Rendered | undefined;

afterEach(() => {
  view?.unmount();
  view = undefined;
});

describe('confirmed way', () => {
  const graph = buildIndoorGraph(nagoyaHubDataset);

  it('is confirmed throughout and costs more gates than the chosen route', () => {
    const query = { complexId, fromPlaceId: FROM, toPlaceId: TO, mode: 'step_free' } as const;
    const usual = findStationRoute(graph, query);
    const confirmed = findConfirmedAlternative(graph, query);
    expect(usual.reachable && usual.unconfirmedStepFreeCount).toBeGreaterThan(0);
    expect(confirmed?.unconfirmedStepFreeCount).toBe(0);
    expect(confirmed?.gatePasses).toBeGreaterThan(usual.reachable ? usual.gatePasses : 0);
    expect(findConfirmedAlternative(graph, { ...query, mode: 'standard' })).toBeNull();
  });

  it('is not offered where the chosen route is confirmed already', () => {
    const hub = shinagawaHubDataset;
    const shinagawa = buildIndoorGraph(hub);
    const ends = hub.places.filter(({ kind }) => kind === 'platform');
    for (const from of ends) {
      for (const to of ends.filter((place) => place !== from)) {
        expect(
          findConfirmedAlternative(shinagawa, {
            complexId: hub.complex.id,
            fromPlaceId: from.id,
            toPlaceId: to.id,
            mode: 'step_free',
          }),
        ).toBeNull();
      }
    }
  });

  it('can be shown and left again from the route panel', () => {
    const element = (stepFree: boolean) => (
      <StationExplorer
        dataset={nagoyaHubDataset}
        locale="zh-CN"
        stepFree={stepFree}
        routeFromId={FROM}
        routeToId={TO}
      />
    );
    view = render(element(false));
    const notice = () =>
      view?.container.querySelector<HTMLElement>('[data-route-confirmed-way]') ?? null;
    const unverified = () =>
      [...(view?.container.querySelectorAll('[data-route-step]') ?? [])].filter((step) =>
        step.textContent?.includes('未核实'),
      ).length;
    expect(notice()).toBeNull();
    view.rerender(element(true));
    expect(notice()?.textContent).toContain('过 4 次闸机（这条 2 次）');
    expect(unverified()).toBeGreaterThan(0);
    act(() => notice()?.querySelector('button')?.click());
    expect(notice()?.dataset.routeConfirmedWay).toBe('true');
    expect(unverified()).toBe(0);
    act(() => notice()?.querySelector('button')?.click());
    expect(notice()?.dataset.routeConfirmedWay).toBe('false');
    expect(unverified()).toBeGreaterThan(0);
  });

  it.each([
    ['zh-CN', '，途经', '的检票口内。'],
    ['ja', '、', 'の改札内を通ります。'],
    ['en', ', through the paid area of ', '.'],
  ] as const)('names the company the confirmed way passes, in %s', (locale, before, after) => {
    const hub = hakataHubDataset;
    const query = {
      complexId: hub.complex.id,
      fromPlaceId: 'sk:place:hakata:jr-kyushu-platform-1-2',
      toPlaceId: 'sk:place:hakata:subway-exit-e2',
      mode: 'step_free',
    } as const;
    const areas = findConfirmedAlternative(buildIndoorGraph(hub), query)?.viaPaidAreas ?? [];
    expect(areas).toHaveLength(1);
    // The usual route needs no such area, so this is not «the only way in the model».
    expect(areas[0]?.reason).toBe('only_confirmed_way');
    const names = hub.operators
      .filter(({ id }) => areas[0]?.operatorIds.includes(id))
      .map(({ names: name }) => name[locale === 'zh-CN' ? 'zh' : locale] ?? name.ja);
    expect(names.length).toBeGreaterThan(0);
    view = render(
      <StationExplorer
        dataset={hub}
        locale={locale}
        stepFree
        routeFromId={query.fromPlaceId}
        routeToId={query.toPlaceId}
      />,
    );
    const text = view.container.querySelector('[data-route-confirmed-way]')?.textContent ?? '';
    expect(text).toContain(before);
    expect(text).toContain(after);
    for (const name of names) {
      expect(text).toContain(name);
    }
  });
});

it('shows a line the host cannot open as plain text, not as a button', () => {
  const platform = nagoyaHubDataset.places.find(({ id }) => id === FROM);
  const line = platform?.tracks?.[0]?.services[0]?.railLineId;
  const name = nagoyaHubDataset.lines.find(({ id }) => id === line)?.names.ja ?? '';
  const element = (open: boolean) => (
    <StationExplorer
      dataset={nagoyaHubDataset}
      locale="ja"
      selectedId={FROM}
      onNavigateExternalLine={() => {}}
      isExternalLine={() => open}
    />
  );
  view = render(element(true));
  const buttons = () =>
    [...(view?.container.querySelectorAll('button') ?? [])].filter(
      (button) => button.textContent === name,
    );
  expect(buttons().length).toBeGreaterThan(0);
  view.rerender(element(false));
  expect(buttons()).toHaveLength(0);
  expect(view.container.textContent).toContain(`${name} · `);
});
