/**
 * P4-S6-F: the hub list on the map (grouped by region, folded to the region on screen) and
 * the way into a hub from the encyclopedia, Otemachi's own opening included.
 */
import { APP_HUBS, HUB_REGION } from '@senkiro/contracts';
import { kansaiAtlasBundle } from '@senkiro/data-kansai';
import { kantoPreviewAtlasBundle } from '@senkiro/data-kansai/kanto-preview';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { atlasLineAtHub } from '../src/data/hub-lines.ts';
import { getHub, HUBS, hubOpening } from '../src/data/hubs.ts';
import { hubForStation } from '../src/features/atlas/atlas-geojson.ts';
import { loadHubDataset } from '../src/slots/adapters/station-explorer.tsx';
import { renderApp } from './render-app.tsx';

const groups = () =>
  [...document.querySelectorAll<HTMLElement>('[data-hub-group]')].map((group) => [
    group.dataset.hubGroup,
    [...group.querySelectorAll<HTMLElement>('[data-hub]')].map((hub) => hub.dataset.hub),
  ]);

describe('hub list', () => {
  it('opens folded to the region on screen and unfolds to every hub, that region first', async () => {
    const user = userEvent.setup();
    await renderApp('/?region=kanto');
    const kanto = ['shinjuku', 'yokohama', 'tokyo', 'shinagawa', 'ikebukuro', 'shibuya'];
    expect(groups()).toEqual([['kanto', kanto]]);
    const toggle = screen.getByRole('button', { name: '全部 13 座' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(groups()).toEqual([
      ['kanto', kanto],
      ['kansai', ['umeda', 'kyoto', 'namba', 'sannomiya']],
      ['other', ['nagoya', 'sapporo', 'hakata']],
    ]);
    const other = screen.getByRole('region', { name: '其他城市' });
    expect(within(other).getAllByRole('button')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: '收起', expanded: true }));
    expect(groups()).toHaveLength(1);
  });

  it.each(['kansai', 'kanto'] as const)('opens a hub of another city over %s', async (region) => {
    const user = userEvent.setup();
    const { router } = await renderApp(`/?region=${region}`);
    await user.click(screen.getByRole('button', { name: '全部 13 座' }));
    await user.click(screen.getByRole('button', { name: '打开枢纽预览：博多' }));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ hub: 'hakata' }));
    expect(router.state.location.search.region ?? 'kansai').toBe(region);
    expect(await screen.findByRole('dialog', { name: '博多' })).toBeInTheDocument();
  });

  it('lists every hub once, in the region of the URL contract', () => {
    expect(HUBS.map(({ id }) => id)).toEqual([...APP_HUBS]);
    for (const hub of APP_HUBS) {
      expect(getHub(hub).region).toBe(HUB_REGION[hub]);
    }
  });
});

describe('into a hub from the atlas', () => {
  it('finds Yokohama by its station and the others through their complex', () => {
    expect(hubForStation('sk:station:kanto:jr-east-yokohama', null)).toBe('yokohama');
    expect(hubForStation('sk:station:kanto:toei-otemachi', 'sk:complex:kanto:otemachi')).toBe(
      'tokyo',
    );
    expect(hubForStation('sk:station:kanto:nowhere', null)).toBeNull();
  });

  it('opens Tokyo on Otemachi from its complex and stations, and as usual from Tokyo', async () => {
    const tokyo = await loadHubDataset('tokyo');
    for (const [from, station] of [
      ['sk:complex:kanto:otemachi', 'sk:station:kanto:tokyo-metro-otemachi'],
      ['sk:station:kanto:tokyo-metro-otemachi', 'sk:station:kanto:tokyo-metro-otemachi'],
      ['sk:station:kanto:toei-otemachi', 'sk:station:kanto:toei-otemachi'],
    ] as const) {
      const { level, selection } = hubOpening(from);
      const place = tokyo?.places.find(({ id }) => id === selection);
      expect(place?.stationId, from).toBe(station);
      const floor = tokyo?.levels.find(({ id }) => id === place?.levelId);
      expect(level).toBe('B1F');
      expect(floor?.ordinal).toBe(-1);
    }
    expect(hubOpening('sk:complex:kanto:tokyo')).toEqual({
      level: undefined,
      selection: undefined,
    });
  });
});

it('links a hub line to the atlas exactly when the atlas has an entry for it', async () => {
  const lines = new Set(
    [kansaiAtlasBundle, kantoPreviewAtlasBundle].flatMap(({ trackGraph }) =>
      trackGraph.lines.map(({ id }) => id as string),
    ),
  );
  for (const hub of APP_HUBS) {
    for (const { id } of (await loadHubDataset(hub))?.lines ?? []) {
      const line = atlasLineAtHub(hub, id);
      if (line === null) {
        expect(lines.has(id), `${hub} ${id}`).toBe(false);
      } else {
        expect(lines.has(line), `${hub} ${id}`).toBe(true);
      }
    }
  }
}, 30_000);

it('records how the companies of Shinagawa and Ikebukuro are joined', () => {
  const gate = (pair: string) =>
    kantoPreviewAtlasBundle.trackGraph.interchanges.find(
      ({ id }) => id === `sk:interchange:kanto:${pair}`,
    )?.gateType;
  // JR East and Keikyu have a transfer gate of their own; at Ikebukuro no two companies do.
  expect(gate('jr-east-shinagawa--keikyu-shinagawa')).toBe('in_gate');
  for (const pair of [
    'jr-east-ikebukuro--tokyo-metro-ikebukuro',
    'jr-east-ikebukuro--seibu-ikebukuro',
    'jr-east-ikebukuro--tobu-ikebukuro',
    'tokyo-metro-ikebukuro--seibu-ikebukuro',
    'tokyo-metro-ikebukuro--tobu-ikebukuro',
    'seibu-ikebukuro--tobu-ikebukuro',
  ]) {
    expect(gate(pair), pair).toBe('out_of_gate');
  }
});
