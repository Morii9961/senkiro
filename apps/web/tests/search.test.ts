// @vitest-environment node
import { DEFAULT_APP_SEARCH_PARAMS, parseAppSearchParams } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  applySearchPatch,
  isFullPage,
  keepJourneyPane,
  paneOf,
  parseSearchString,
  parseWebSearch,
  stringifySearchRecord,
} from '../src/app/search.ts';

describe('URL search codec', () => {
  it('reads query values as plain strings without JSON coercion', () => {
    expect(parseSearchString('?stepFree=1&lang=ja&from=123')).toEqual({
      stepFree: '1',
      lang: 'ja',
      from: '123',
    });
    expect(parseSearchString('')).toEqual({});
  });

  it('omits defaults so the canonical home URL has no query', () => {
    expect(stringifySearchRecord({ ...DEFAULT_APP_SEARCH_PARAMS })).toBe('');
    expect(
      stringifySearchRecord({ ...DEFAULT_APP_SEARCH_PARAMS, lang: 'en', theme: 'light' }),
    ).toBe('?lang=en&theme=light');
  });

  it('round-trips every field through the URL', () => {
    const params = parseAppSearchParams({
      region: 'kansai',
      module: 'route',
      hub: 'umeda',
      level: 'B1F',
      from: '梅田',
      to: '京都',
      stepFree: true,
      lang: 'ja',
      theme: 'light',
    });
    const url = stringifySearchRecord(params);
    expect(parseAppSearchParams(parseSearchString(url))).toEqual(params);
  });

  it('falls back field by field on hostile input', () => {
    const parsed = parseAppSearchParams(
      parseSearchString('?lang=xx&theme=neon&module=nope&region=mars&station=bad&from=ok'),
    );
    expect(parsed).toEqual({ ...DEFAULT_APP_SEARCH_PARAMS, from: 'ok' });
  });

  it('drops a hub that contradicts the region and lets a hub imply its region', () => {
    expect(parseAppSearchParams(parseSearchString('?region=kanto&hub=umeda')).hub).toBeUndefined();
    expect(parseAppSearchParams(parseSearchString('?hub=shinjuku')).region).toBe('kanto');
  });

  it('clears optional params when a patch sets them to undefined', () => {
    const prev = parseAppSearchParams({ hub: 'kyoto', level: '2F', from: 'A' });
    const next = applySearchPatch(prev, { hub: undefined, level: undefined });
    expect(next.hub).toBeUndefined();
    expect(next.level).toBeUndefined();
    expect(next.from).toBe('A');
    expect(applySearchPatch(prev, { region: 'kanto' }).hub).toBeUndefined();
  });
});

describe('pane (P3.5-W4-S1)', () => {
  const url = (query: string) => parseWebSearch(parseSearchString(query));

  it('opens Atlas, Route, Journey and Profile half and the footprint big map full (D5)', () => {
    expect(paneOf(url(''))).toBe('half');
    expect(paneOf(url('?module=route'))).toBe('half');
    expect(paneOf(url('?module=journey'))).toBe('half');
    expect(paneOf(url('?module=journey&view=museum'))).toBe('half');
    expect(paneOf(url('?module=profile'))).toBe('half');
    expect(paneOf(url('?module=journey&view=footprint'))).toBe('full');
  });

  it('keeps a chosen pane in the URL and ignores anything else', () => {
    expect(stringifySearchRecord(url('?module=route&pane=full'))).toBe('?module=route&pane=full');
    expect(stringifySearchRecord(url('?module=journey&view=footprint&pane=half'))).toBe(
      '?module=journey&view=footprint&pane=half',
    );
    expect(url('?module=route&pane=wide').pane).toBeUndefined();
    expect(stringifySearchRecord(url('?module=route&pane=wide'))).toBe('?module=route');
  });

  it('makes Route, Journey and Profile full a page, but keeps the map for Atlas full', () => {
    expect(isFullPage(url('?module=route&pane=full'))).toBe(true);
    expect(isFullPage(url('?module=journey&view=footprint'))).toBe(true);
    expect(isFullPage(url('?module=profile&pane=full'))).toBe(true);
    expect(isFullPage(url('?pane=full'))).toBe(false);
    expect(isFullPage(url('?module=route'))).toBe(false);
  });

  it('starts a new module in its own default pane but keeps the pane within a module', () => {
    const routeFull = url('?module=route&pane=full');
    expect(applySearchPatch(routeFull, { module: 'journey' }).pane).toBeUndefined();
    expect(applySearchPatch(routeFull, { module: 'journey', pane: 'full' }).pane).toBe('full');
    expect(applySearchPatch(routeFull, { from: '梅田' }).pane).toBe('full');
    const journeyFull = url('?module=journey&pane=full');
    expect(applySearchPatch(journeyFull, { view: 'museum' }).pane).toBe('full');
  });

  it('keeps the current pane across Journey views, opening the footprint full (D5)', () => {
    const footprint = url('?module=journey&view=footprint');
    const record = applySearchPatch(footprint, { view: 'record' });
    expect(record.pane).toBe('full');
    expect(paneOf(record)).toBe('full');
    const log = url('?module=journey');
    expect(applySearchPatch(log, { view: 'museum' }).pane).toBeUndefined();
    const intoFootprint = applySearchPatch(url('?module=journey&pane=half'), {
      view: 'footprint',
    });
    expect(intoFootprint.pane).toBeUndefined();
    expect(paneOf(intoFootprint)).toBe('full');
    const footprintHalf = url('?module=journey&view=footprint&pane=half');
    expect(paneOf(applySearchPatch(footprintHalf, { view: 'museum' }))).toBe('half');
  });

  it('applies the same rule to any navigation that leaves the pane alone (R1)', () => {
    // The footprint's own section links build `{ ...prev, view }` (P3.5-W4-S5).
    const footprint = url('?module=journey&view=footprint');
    const museum = keepJourneyPane(footprint, parseWebSearch({ ...footprint, view: 'museum' }));
    expect(museum.pane).toBe('full');
    expect(isFullPage(museum)).toBe(true);
    const log = keepJourneyPane(footprint, parseWebSearch({ ...footprint, view: undefined }));
    expect(paneOf(log)).toBe('full');
    // A pane chosen on purpose, another module and an unchanged view pass through as built.
    const chosen = parseWebSearch({ ...footprint, view: 'museum', pane: 'half' });
    expect(keepJourneyPane(footprint, chosen)).toBe(chosen);
    const route = parseWebSearch({ ...footprint, module: 'route', view: undefined });
    expect(keepJourneyPane(footprint, route)).toBe(route);
    const same = parseWebSearch({ ...footprint, line: undefined });
    expect(keepJourneyPane(footprint, same)).toBe(same);
    // From the column the next view stays in the column; the footprint still opens full.
    const column = url('?module=journey&view=museum');
    expect(keepJourneyPane(column, parseWebSearch({ ...column, view: 'vehicles' })).pane).toBe(
      undefined,
    );
    const toFootprint = keepJourneyPane(column, parseWebSearch({ ...column, view: 'footprint' }));
    expect(paneOf(toFootprint)).toBe('full');
  });
});
