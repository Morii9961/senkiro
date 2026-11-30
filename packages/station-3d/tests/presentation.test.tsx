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
import { nameText } from '../src/i18n.ts';
import { floorLabel, floorsTopDown } from '../src/plan2d/layout.ts';
import { floorDisplayName, presentationOf } from '../src/scene/presentation.ts';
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
      const platform = container.querySelector<SVGGElement>(
        '[data-place-id][role="button"]',
      );
      if (!platform) {
        throw new Error('No selectable place in the default plan');
      }
      act(() => platform.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      expect(guide?.getAttribute('data-guide-tab')).toBe(kyoto ? 'details' : 'route');
      unmount();
    });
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
