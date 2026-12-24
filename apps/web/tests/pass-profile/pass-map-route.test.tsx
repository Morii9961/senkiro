import { act, configure, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applySearchPatch, parseWebSearch, stringifySearchRecord } from '../../src/app/search.ts';
import {
  ATLAS_COVERAGE_CLASSES,
  ATLAS_COVERAGE_MARKS,
  type AtlasStyleOptions,
  buildAtlasStyle,
} from '../../src/features/atlas/atlas-style.ts';
import type { PassService } from '../../src/features/passes/pass-engine.ts';
import { setPassService } from '../../src/features/passes/pass-service.ts';
import { useTrip } from '../../src/features/passes/trip-store.ts';
import type { RouteService } from '../../src/slots/slots.tsx';
import { renderApp } from '../render-app.tsx';
import { passEngine } from './engine.ts';
import { routeQuery } from './pass-trips.ts';

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });
afterAll(() => configure({ asyncUtilTimeout: 1_000 }));

const LITE = 'sk:pass:jp:kansai-railway-pass-lite-2';
const WIDE = 'sk:pass:jp:kansai-wide-area-pass-5';
const OSAKA_NARA =
  '/?module=route&lang=zh-CN&date=2026-12-24&from=sk:station:kansai:jr-west-osaka&to=sk:station:kansai:kintetsu-kintetsu-nara';

const by = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (found === null) {
    throw new Error(`nothing matches ${selector}`);
  }
  return found;
};

beforeEach(() => {
  localStorage.clear();
  setPassService(passEngine);
  useTrip.getState().clear();
});
afterEach(() => setPassService(undefined));

describe('URLs of the pass views', () => {
  const roundTrip = (query: string) =>
    stringifySearchRecord({
      ...parseWebSearch(Object.fromEntries(new URLSearchParams(query))),
    } as Record<string, unknown>);

  it.each([
    'module=journey&view=payback',
    `module=journey&view=passes&pass=${encodeURIComponent(LITE)}`,
    `module=journey&region=kanto&view=passes&pass=${encodeURIComponent(LITE)}`,
    'module=route&prefer=luggage',
    `module=route&prefer=pass&pass=${encodeURIComponent(LITE)}`,
  ])('keeps %s', (query) => {
    const kept = new URLSearchParams(roundTrip(query));
    for (const [key, value] of new URLSearchParams(query)) {
      expect(kept.get(key)).toBe(value);
    }
  });

  it('drops what does not belong to the page', () => {
    expect(parseWebSearch({ module: 'journey', view: 'passes', pass: 'nonsense' }).pass).toBe(
      undefined,
    );
    expect(parseWebSearch({ module: 'route', pass: LITE }).pass).toBeUndefined();
    expect(parseWebSearch({ module: 'journey', region: 'kanto', view: 'museum' }).view).toBe(
      undefined,
    );
    const map = parseWebSearch({ module: 'atlas', view: 'pass-map', pass: LITE });
    expect(map).toMatchObject({ view: 'pass-map', pass: LITE });
    const route = applySearchPatch(map, { module: 'route' });
    expect(route.view).toBeUndefined();
    expect(route.pass).toBeUndefined();
  });
});

describe('coverage on the map', () => {
  const options: AtlasStyleOptions = {
    theme: 'light',
    lang: 'zh-CN',
    source: { kind: 'pmtiles', url: 'http://localhost/tiles/kansai.pmtiles' },
    hiddenOperatorIds: [],
    selection: {},
    attribution: '',
  };

  it('draws one layer per class and leaves the ordinary map as it was', () => {
    const plain = buildAtlasStyle(options).layers;
    expect(plain.some(({ id }) => id.startsWith('sk-pass-'))).toBe(false);
    const { layers } = buildAtlasStyle({
      ...options,
      coverage: { covered: ['a'], supplement: ['b'], conditional: [], unverified: ['c'] },
    });
    const added = layers.filter(({ id }) => id.startsWith('sk-pass-'));
    expect(added.map(({ id }) => id)).toEqual(
      ATLAS_COVERAGE_CLASSES.map((name) => `sk-pass-${name}`),
    );
    expect(layers).toHaveLength(plain.length + added.length);
    expect(JSON.stringify(added[1])).toContain('["literal",["b"]]');
  });

  it('tells the classes apart without colour', () => {
    const dashes = ATLAS_COVERAGE_CLASSES.map((name) => ATLAS_COVERAGE_MARKS[name].dash.join());
    expect(new Set(dashes).size).toBe(dashes.length);
  });

  it('has a legend in words, another pass and a way out', async () => {
    const app = await renderApp(`/?view=pass-map&pass=${WIDE}&lang=zh-CN`);
    await waitFor(() => expect(by('[data-pass-map]').dataset.passMap).toBe('ready'));
    const count = (name: string) => Number(by(`[data-coverage="${name}"]`).dataset.count);
    expect(count('covered')).toBeGreaterThan(300);
    expect(count('unverified')).toBeGreaterThan(0);
    expect(by('[data-coverage="unverified"]').textContent).toContain('未核实');
    // There is no section of this kind for the pass, and the legend says so.
    expect(by('[data-coverage="supplement"]').textContent).toContain('这个地区没有');

    fireEvent.change(by('[data-pass-select]'), { target: { value: LITE } });
    await waitFor(() => expect(app.searchStr()).toContain('kansai-railway-pass-lite-2'));
    await waitFor(() => expect(count('supplement')).toBeGreaterThan(0));
    await userEvent.click(screen.getByRole('button', { name: '关闭覆盖地图' }));
    await waitFor(() => expect(app.searchStr()).not.toContain('pass'));
    expect(document.querySelector('[data-pass-map]')).toBeNull();
  });
});

describe('route preferences', () => {
  /** The ordinary order comes from the route service; the preferences do not. */
  const routeService = (): RouteService => ({
    preview: false,
    regions: ['kansai'],
    loadAreas: () => Promise.resolve([]),
    plan: () => ({
      id: 'plan',
      result: passEngine
        .plan(routeQuery('jr-west-osaka', 'kintetsu-kintetsu-nara', '2026-12-24'), {
          kind: 'luggage',
        })
        .then(({ result }) => result),
    }),
    fare: () => ({ id: 'fare', result: new Promise(() => {}) }),
    quote: () => ({ id: 'quote', result: new Promise(() => {}) }),
    cancel: () => {},
  });
  const open = async (url: string, service: Partial<PassService> = {}) => {
    setPassService({ ...passEngine, ...service });
    const app = await renderApp(url, { routeService: routeService() });
    await waitFor(() => expect(document.querySelector('[data-itinerary-id]')).not.toBeNull());
    return app;
  };

  it('orders by luggage and says what is not known', async () => {
    const app = await open(OSAKA_NARA);
    await userEvent.click(by('[data-prefer="luggage"]'));
    await waitFor(() => expect(app.searchStr()).toContain('prefer=luggage'));
    await waitFor(() => expect(document.querySelector('[data-luggage]')).not.toBeNull());
    const transfers = [...document.querySelectorAll<HTMLElement>('[data-luggage]')].map((note) =>
      Number(note.dataset.luggage),
    );
    expect(transfers).toEqual([...transfers].sort((a, b) => a - b));
    expect(by('[data-luggage]').textContent).toContain('换乘步行时间未知');
    expect(by('[data-prefer="luggage"]').getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-sort][aria-pressed="true"]')).toBeNull();
    // An ordinary order ends the preference.
    await userEvent.click(by('[data-sort="cheapest"]'));
    await waitFor(() => expect(app.searchStr()).not.toContain('prefer'));
  });

  it('asks for the pass first, then orders by what is paid on top of it', async () => {
    const app = await open(OSAKA_NARA);
    await userEvent.click(by('[data-prefer="pass"]'));
    await waitFor(() =>
      expect(by('[data-sort-note="pass"]').textContent).toContain('先选一张通票'),
    );
    expect(document.querySelector('[data-pass-verdict]')).toBeNull();
    await waitFor(() => expect(document.querySelector('[data-pass-select]')).not.toBeNull());
    fireEvent.change(by('[data-pass-select]'), { target: { value: LITE } });
    await waitFor(() => expect(app.searchStr()).toContain('kansai-railway-pass-lite-2'));
    await waitFor(() => expect(document.querySelector('[data-pass-verdict]')).not.toBeNull());
    const extra = [...document.querySelectorAll<HTMLElement>('[data-pass-verdict]')].map(
      ({ dataset }) =>
        dataset.extraYen === '' ? Number.POSITIVE_INFINITY : Number(dataset.extraYen),
    );
    expect(extra).toEqual([...extra].sort((a, b) => a - b));
    expect(by('[data-pass-verdict]').textContent).toMatch(/另付|全部包含/);
  });

  it('takes an itinerary into the comparison', async () => {
    const app = await open(OSAKA_NARA);
    const card = by('[data-itinerary-id]');
    const toggle = card.querySelector<HTMLElement>('button[id$="-toggle"]');
    if (toggle?.getAttribute('aria-expanded') === 'false') {
      await userEvent.click(toggle);
    }
    await userEvent.click(await screen.findByRole('button', { name: '加入回本对比' }));
    expect(useTrip.getState().entries).toHaveLength(1);
    expect(useTrip.getState().entries[0]).toMatchObject({ date: '2026-12-24', time: null });
    await act(async () => screen.getByRole('link', { name: '查看对比' }).click());
    await waitFor(() => expect(app.searchStr()).toContain('view=payback'));
    await waitFor(() => expect(document.querySelector('[data-comparison]')).not.toBeNull());
  });
});
