// @vitest-environment jsdom
/** P4-S6-F: a lift-only route with unconfirmed links offers the fully confirmed way beside it. */
import type { SkId } from '@senkiro/contracts';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { nagoyaHubDataset, shinagawaHubDataset } from '../../data-stations/src/index.ts';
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
    expect(notice()?.textContent).toContain('过 4 次检票口（这条 2 次）');
    expect(unverified()).toBeGreaterThan(0);
    act(() => notice()?.querySelector('button')?.click());
    expect(notice()?.dataset.routeConfirmedWay).toBe('true');
    expect(unverified()).toBe(0);
    act(() => notice()?.querySelector('button')?.click());
    expect(notice()?.dataset.routeConfirmedWay).toBe('false');
    expect(unverified()).toBeGreaterThan(0);
  });
});
