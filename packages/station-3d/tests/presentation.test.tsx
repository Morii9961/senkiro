// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import type { Locale, StationHubDataset } from '@senkiro/contracts';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { nameText } from '../src/i18n.ts';
import { floorLabel, floorsTopDown } from '../src/plan2d/layout.ts';
import { findStationRoute } from '../src/route/search.ts';
import { floorDisplayName, presentationOf } from '../src/scene/presentation.ts';
import { RoutePanel } from '../src/ui/RoutePanel.tsx';
import { RoutePicker } from '../src/ui/RoutePicker.tsx';
import { StationExplorer } from '../src/ui/StationExplorer.tsx';
import { render } from './render.tsx';

const hubs: Array<[string, StationHubDataset, boolean]> = [
  ['kyoto', kyotoHubDataset, true],
  ['umeda', umedaHubDataset, false],
  ['shinjuku', shinjukuHubDataset, false],
];
const locales: Locale[] = ['zh-CN', 'ja', 'en'];

/** The floor name rule `StationExplorer` applied before P1-S4 moved it into presentation.ts. */
function legacyFloorName(dataset: StationHubDataset, ordinal: number, locale: Locale): string {
  const isKyoto = dataset.complex.id === 'sk:complex:kansai:kyoto';
  const fallback = floorLabel(dataset.levels, ordinal, locale);
  const entry = isKyoto && dataset.levels.find((level) => level.ordinal === ordinal);
  return (entry ? nameText(entry.names, locale) : null) ?? fallback;
}

describe.each(hubs)(
  '%s presentation matches the pre-migration explorer',
  (_hub, dataset, kyoto) => {
    it('keeps the Kyoto-only floor names, details tab and compact floor menu', () => {
      const presentation = presentationOf(dataset);
      expect(presentation.localizedFloorNames).toBe(kyoto);
      expect(presentation.detailsOnSelect).toBe(kyoto);
      expect(presentation.compactFloors).toBe(kyoto);
      for (const locale of locales) {
        for (const ordinal of floorsTopDown(dataset.levels)) {
          expect(floorDisplayName(dataset, ordinal, locale), `${locale} ${ordinal}`).toBe(
            legacyFloorName(dataset, ordinal, locale),
          );
        }
      }
    });

    it('renders the same toolbar and selection behaviour', () => {
      const { container, unmount } = render(<StationExplorer dataset={dataset} locale="en" />);
      const compact = container.querySelector('[data-compact-floors]');
      expect(compact !== null).toBe(kyoto);
      const guide = container.querySelector('[data-guide-tab]');
      expect(guide?.getAttribute('data-guide-tab')).toBe('route');
      const platform = container.querySelector<SVGGElement>('[data-place-id][role="button"]');
      if (!platform) {
        throw new Error('No selectable place in the default plan');
      }
      act(() => platform.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      expect(guide?.getAttribute('data-guide-tab')).toBe(kyoto ? 'details' : 'route');
      unmount();
    }, 20_000);
  },
);

it('keeps hub IDs out of the explorer chrome', () => {
  for (const file of [
    'StationExplorer.tsx',
    'Toolbar.tsx',
    'RoutePanel.tsx',
    'StationDetails.tsx',
  ]) {
    const path = ['..', 'src', 'ui', file].join('/');
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(source, file).not.toMatch(/sk:complex:/u);
  }
});

it('prints localized floor names in the route panel and picker (no 中2F in English)', () => {
  const graph = buildIndoorGraph(umedaHubDataset);
  const route = findStationRoute(graph, {
    complexId: umedaHubDataset.complex.id,
    fromPlaceId: 'sk:place:umeda:jr-1-2',
    toPlaceId: 'sk:place:umeda:metro-1',
    mode: 'step_free',
  });
  expect(route.reachable).toBe(true);
  for (const [locale, mezzanine] of [
    ['en', 'M2F'],
    ['zh-CN', '2 层夹层'],
  ] as const) {
    const panel = render(
      <RoutePanel
        route={route}
        graph={graph}
        operators={umedaHubDataset.operators}
        sources={umedaHubDataset.sources}
        locale={locale}
        active={null}
        stepFree
        onStep={() => undefined}
      />,
    );
    expect(panel.container.textContent).toContain(mezzanine);
    expect(panel.container.textContent).not.toContain('中2F');
    panel.unmount();
  }
  const picker = render(
    <RoutePicker
      dataset={umedaHubDataset}
      locale="en"
      from=""
      to=""
      stepFree={false}
      onFrom={() => undefined}
      onTo={() => undefined}
      onMode={() => undefined}
    />,
  );
  expect(picker.container.textContent).not.toContain('中2F');
  picker.unmount();
});
