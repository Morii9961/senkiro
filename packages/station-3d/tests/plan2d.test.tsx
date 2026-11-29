// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import {
  buildIndoorGraph,
  findStationRoute,
  floorLayout,
  floorsTopDown,
  northVector,
  panelGrid,
  StationPlan2D,
  type StationPlan2DProps,
} from '../src/index.ts';
import { COMPLEX, fixtureHub, pl, place } from './fixtures.ts';
import { render } from './render.tsx';

describe('plan layout', () => {
  it('lists floors top-down and splits unlinked parts of a floor into panels', () => {
    const hub = fixtureHub();
    expect(floorsTopDown(hub.levels)).toEqual([0, -1, -2]);
    hub.places.push(
      place('island', 'a-1f', 'concourse', 'unpaid', { x0: 200, z0: 0, x1: 210, z1: 4 }),
    );
    const layout = floorLayout(hub, 0);
    expect(layout.blocks).toHaveLength(2);
    const grid = panelGrid(layout, 960, 520);
    expect(grid.panels).toHaveLength(2);
    // Panels never overlap.
    const [a, b] = grid.panels;
    if (a !== undefined && b !== undefined) {
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(apart).toBe(true);
    }
  });

  it('turns a floor whose main block is taller than wide', () => {
    const hub = fixtureHub();
    hub.places = hub.places.map((p) =>
      p.id === pl('hall') ? { ...p, footprint: [{ x0: 0, z0: -40, x1: 10, z1: 40 }] } : p,
    );
    expect(floorLayout(hub, 0).rotated).toBe(true);
    expect(floorLayout(fixtureHub(), 0).rotated).toBe(false);
  });

  it('turns the compass with the floor and keeps it unknown without a source', () => {
    expect(northVector(false, 'z-')).toEqual({ x: 0, y: -1 });
    expect(northVector(true, 'x-')).toEqual({ x: -0, y: -1 });
    expect(northVector(false, null)).toBeNull();
  });
});

describe('<StationPlan2D />', () => {
  const base = (): StationPlan2DProps => ({
    dataset: fixtureHub(),
    locale: 'en',
    theme: 'light',
    activeFloor: 0,
    selectedId: null,
  });

  it('uses full Kyoto names, track badges, and pictograms on every floor', () => {
    const dataset = kyotoHubDataset;
    for (const activeFloor of floorsTopDown(dataset.levels)) {
      const view = render(
        <StationPlan2D {...base()} dataset={dataset} activeFloor={activeFloor} />,
      );
      const map = view.container;
      expect(map.querySelector('[aria-label="Legend"]')).not.toBeNull();
      expect(map.querySelector('svg[role="group"]')?.textContent).not.toMatch(
        /…|\b(?:SEL|SE|SL)\b/,
      );
      expect(map.querySelectorAll('[data-plan-note] p')).toHaveLength(2);
      const ids = new Set(
        dataset.levels.filter(({ ordinal }) => ordinal === activeFloor).map(({ id }) => id),
      );
      expect(map.querySelectorAll('[data-plan-track-chip]')).toHaveLength(
        dataset.places.filter(({ kind, levelId }) => kind === 'platform' && ids.has(levelId))
          .length,
      );
      const titles = [...map.querySelectorAll('[data-plan-panel-header] strong')].map(
        (el) => el.textContent,
      );
      expect(new Set(titles).size).toBe(titles.length);
      for (const marker of map.querySelectorAll('[data-portal-place]')) {
        const place = dataset.places.find(
          ({ id }) => id === marker.getAttribute('data-portal-place'),
        );
        const x = Number(marker.getAttribute('data-portal-x'));
        const z = Number(marker.getAttribute('data-portal-z'));
        expect(place?.footprint.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)).toBe(
          true,
        );
      }
      view.unmount();
    }
  });

  it('shows Umeda B1F gaps only for verified public passages', () => {
    const dataset = umedaHubDataset;
    const view = render(<StationPlan2D {...base()} dataset={dataset} activeFloor={-1} />);
    const connectors = [...view.container.querySelectorAll('[data-plan-connection]')];
    expect(
      connectors.some(
        (element) =>
          element.getAttribute('data-plan-connection') ===
          'sk:link:umeda:whity-main-via-metro-south-out',
      ),
    ).toBe(true);
    for (const connector of connectors) {
      const link = dataset.links.find(
        ({ id }) => id === connector.getAttribute('data-plan-connection'),
      );
      expect(link).toMatchObject({ connection: 'verified', kind: 'passage' });
      const endpoints = dataset.places.filter(
        ({ id }) => id === link?.fromPlaceId || id === link?.toPlaceId,
      );
      expect(endpoints.map(({ fareZone }) => fareZone)).toEqual(['unpaid', 'unpaid']);
    }
    view.unmount();
  });

  it('draws the places of the active floor only', () => {
    const view = render(<StationPlan2D {...base()} />);
    const ids = [...view.container.querySelectorAll('[data-place-id]')].map((n) =>
      n.getAttribute('data-place-id'),
    );
    expect(ids).toContain(pl('hall'));
    expect(ids).not.toContain(pl('a-plat'));
    view.unmount();
  });

  it('reports floor changes and selections through callbacks', () => {
    const onFloorChange = vi.fn();
    const onSelect = vi.fn();
    const view = render(
      <StationPlan2D {...base()} onFloorChange={onFloorChange} onSelect={onSelect} />,
    );
    const button = view.container.querySelector('[data-floor-button="-1"]');
    act(() => button?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onFloorChange).toHaveBeenCalledWith(-1);
    const hall = view.container.querySelector(`[data-place-id="${pl('hall')}"] rect`);
    act(() => hall?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onSelect).toHaveBeenCalledWith(pl('hall'));
    view.unmount();
  });

  it('highlights a route and the selection', () => {
    const hub = fixtureHub();
    const route = findStationRoute(buildIndoorGraph(hub), {
      complexId: COMPLEX,
      fromPlaceId: pl('entrance'),
      toPlaceId: pl('a-hall'),
      mode: 'standard',
    });
    if (!route.reachable) {
      throw new Error('fixture route expected');
    }
    const view = render(
      <StationPlan2D
        {...base()}
        dataset={hub}
        route={route}
        selectedId={pl('a-hall')}
        theme="dark"
      />,
    );
    const hall = view.container.querySelector(`[data-place-id="${pl('a-hall')}"] rect`);
    expect(hall?.getAttribute('stroke')).toBe('#2f7bff');
    const gate = view.container.querySelector('[data-link-id="sk:link:test:a-gate"] line');
    expect(gate?.getAttribute('stroke')).toBe('#ff5a30');
    view.unmount();
  });

  it('zooms each SVG independently and resets them together', () => {
    const hub = fixtureHub();
    hub.places.push(
      place('isolated', 'a-1f', 'concourse', 'unpaid', { x0: 170, z0: 40, x1: 180, z1: 46 }),
    );
    const view = render(<StationPlan2D {...base()} dataset={hub} />);
    const panels = [...view.container.querySelectorAll('svg[role="group"]')];
    expect(panels).toHaveLength(2);
    const transforms = () =>
      panels.map((svg) => svg.querySelector('[data-plan-transform]')?.getAttribute('transform'));
    const before = transforms();
    act(() =>
      panels[0]?.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -150, bubbles: true, cancelable: true }),
      ),
    );
    expect(transforms()[0]).not.toBe(before[0]);
    expect(transforms()[1]).toBe(before[1]);
    act(() =>
      view.container.querySelector<HTMLButtonElement>('button[aria-label="Reset plan"]')?.click(),
    );
    expect(transforms()).toEqual(before);
    view.unmount();
  });

  it('clamps vertical symbols to their own floor footprint', () => {
    const hub = fixtureHub();
    const link = hub.links.find(({ kind }) => kind === 'elevator');
    if (link) {
      link.position = { x: 100, z: 100 };
    }
    const view = render(<StationPlan2D {...base()} dataset={hub} />);
    for (const marker of view.container.querySelectorAll('[data-portal-place]')) {
      const place = hub.places.find(({ id }) => id === marker.getAttribute('data-portal-place'));
      const x = Number(marker.getAttribute('data-portal-x'));
      const z = Number(marker.getAttribute('data-portal-z'));
      expect(place?.footprint.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)).toBe(
        true,
      );
    }
    expect(
      view.container.querySelector('[data-portal-place="sk:place:test:a-land-1f"]'),
    ).not.toBeNull();
    view.unmount();
  });

  it('presents unknown names and orientation honestly in three locales', () => {
    for (const locale of ['zh-CN', 'ja', 'en'] as const) {
      const view = render(
        <StationPlan2D {...base()} locale={locale} selectedId={pl('a-land-1f')} />,
      );
      expect(
        view.container.querySelector('[data-compass="unknown"] [data-unknown]'),
      ).not.toBeNull();
      expect(
        view.container.querySelector('[data-selected-name] [data-unknown="unknown"]'),
      ).not.toBeNull();
      view.unmount();
    }
    const known = render(<StationPlan2D {...base()} planNorth="z-" />);
    expect(known.container.querySelector('[data-compass="known"]')).not.toBeNull();
    known.unmount();
  });
});
