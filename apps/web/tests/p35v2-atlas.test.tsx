/**
 * P3.5-W4-S2 stage 1 (Morii round 2, items 1 and 2):
 *
 * 1. Atlas entries leave out rows and sections that have no data ("unrecorded", "standalone",
 *    "unverified", unknown distance, no live status) instead of filling them with a notice,
 *    while rows that do have data still render.
 * 2. The map style thins labels by zoom tier: the overview shows the lines, the hubs and the
 *    major complexes by name only; minor complexes, line labels, secondary station names and
 *    operator chips come in as the map zooms in. The label expressions are evaluated here by a
 *    small interpreter for the expression operators the style uses.
 */
import { screen, waitFor, within } from '@testing-library/react';
import type { StyleSpecification } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import {
  ATLAS_LABEL_TIERS,
  type AtlasLabelKind,
  atlasLabelsAt,
  buildAtlasStyle,
} from '../src/features/atlas/atlas-style.ts';
import { MESSAGES } from '../src/i18n/messages.ts';
import type { ShellSlots } from '../src/slots/slots.tsx';
import { KANSAI_FIXTURE_PROVIDER } from './fixtures/atlas-bundle.ts';
import { renderApp } from './render-app.tsx';

const en = MESSAGES.en;
const zh = MESSAGES['zh-CN'];
const SLOTS: ShellSlots = { atlasDataSource: KANSAI_FIXTURE_PROVIDER };

const KARASUMA = 'sk:line:kansai:kyoto-subway-karasuma';
const SHINKANSEN = 'sk:line:kansai:jr-central-tokaido-shinkansen';
const TAKEDA = 'sk:station:kansai:kyoto-subway-takeda';
const JR_KYOTO = 'sk:station:kansai:jr-west-kyoto';
const KAWARAMACHI = 'sk:station:kansai:hankyu-kyoto-kawaramachi';
const KYOTO = 'sk:complex:kansai:kyoto';

/** Accessible names an `<UnknownValue />` placeholder would carry, in any UI language. */
const EMPTY_NOTICE = /unknown|unverified|unrecorded|未知|未核实|未收录|不明|未確認|未収録/i;

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

async function entry(kind: 'line' | 'station' | 'complex'): Promise<HTMLElement> {
  return waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-atlas-entry="${kind}"]`);
    if (found === null) {
      throw new Error(`no ${kind} entry yet`);
    }
    return found;
  });
}

function emptyNotices(view: HTMLElement): string[] {
  return within(view)
    .queryAllByRole('note')
    .map((note) => note.getAttribute('aria-label') ?? note.textContent ?? '')
    .filter((name) => EMPTY_NOTICE.test(name));
}

describe('P3.5-W4-S2 · empty rows are not rendered', () => {
  it('station without code, services or complex shows only the rows it has', async () => {
    await renderApp(`/?lang=en&station=${TAKEDA}`, SLOTS);
    const view = await entry('station');
    for (const section of ['services', 'complex']) {
      expect(view.querySelector(`[data-entry-section="${section}"]`)).toBeNull();
    }
    expect(view.querySelector('[data-station-standalone]')).toBeNull();
    expect(view.querySelector('[data-services-unrecorded]')).toBeNull();
    expect(view).not.toHaveTextContent(en.atlas.entry.standalone);
    expect(view).not.toHaveTextContent('Unrecorded');
    expect(emptyNotices(view)).toEqual([]);
    // Rows with data stay: the operator and the through service.
    expect(view).toHaveTextContent(en.atlas.entry.operator);
    expect(view.querySelector('[data-entry-section="through"]')).not.toBeNull();
  });

  it('station number row appears only when a number is verified', async () => {
    await renderApp(`/?lang=en&station=${JR_KYOTO}`, SLOTS);
    const unverified = await entry('station');
    expect(unverified.querySelector('[data-station-code]')).toBeNull();
    expect(unverified).not.toHaveTextContent(en.atlas.entry.stationCode);
    expect(emptyNotices(unverified)).toEqual([]);
    // A member of a complex keeps its complex row.
    expect(unverified.querySelector('[data-complex-link]')).toHaveTextContent('Kyoto');
  });

  it('a station with data keeps its code and complex rows (zh-CN)', async () => {
    await renderApp(`/?station=${KAWARAMACHI}`, SLOTS);
    const view = await entry('station');
    expect(view.querySelector('[data-station-code]')).toHaveAttribute('data-station-code', 'HK-86');
    expect(view).toHaveTextContent(zh.atlas.entry.stationCode);
    expect(view.querySelector('[data-entry-section="complex"]')).not.toBeNull();
    expect(view).not.toHaveTextContent(zh.atlas.entry.standalone);
  });

  it('line entry leaves out unknown distance and the empty live-status section', async () => {
    await renderApp(`/?lang=en&line=${KARASUMA}`, SLOTS);
    const view = await entry('line');
    expect(view.querySelector('[data-operating-km]')).toBeNull();
    expect(view.querySelector('[data-operational-status]')).toBeNull();
    expect(view.querySelector('[data-entry-section="status"]')).toBeNull();
    expect(view).not.toHaveTextContent(en.atlas.entry.operatingKm);
    expect(view).not.toHaveTextContent(en.atlas.entry.operationalStatus);
    expect(emptyNotices(view)).toEqual([]);
    expect(view.querySelector('[data-entry-section="sequence"]')).not.toBeNull();
  });

  it('line entry keeps a known distance', async () => {
    await renderApp(`/?lang=en&line=${SHINKANSEN}`, SLOTS);
    const view = await entry('line');
    expect(view.querySelector('[data-operating-km]')).toHaveAttribute('data-operating-km', '39');
    expect(view).toHaveTextContent(en.atlas.entry.operatingKm);
  });

  it('complex interchanges drop unverified gate, walking and step-free values', async () => {
    await renderApp(`/?lang=en&complex=${KYOTO}`, SLOTS);
    const view = await entry('complex');
    const rows = [...view.querySelectorAll<HTMLElement>('[data-gate-type]')];
    expect(rows.map((row) => row.dataset.gateType)).toEqual(['in_gate', 'out_of_gate', 'unknown']);
    const unknownRow = rows[2] as HTMLElement;
    expect(unknownRow.querySelector('[data-gate]')).toBeNull();
    expect(unknownRow).not.toHaveTextContent(en.atlas.entry.gate.unknown);
    // The fixture records neither walking time nor step-free access for any transfer.
    for (const row of rows) {
      expect(row).not.toHaveTextContent(en.atlas.entry.walking);
      expect(row).not.toHaveTextContent(en.atlas.entry.stepFree);
    }
    expect(rows[0]?.querySelector('[data-gate="in_gate"]')).not.toBeNull();
    expect(emptyNotices(view)).toEqual([]);
    // The honest exclusion list is not an empty row and stays.
    expect(within(view).getByRole('note', { name: en.atlas.entry.excluded })).toBeInTheDocument();
    expect(screen.queryByText(en.atlas.entry.standalone)).toBeNull();
  });
});

// ── Expression interpreter for the label checks ────────────────────────────────────────

type Props = Record<string, string | number | boolean>;
type Value = string | number | boolean | null | Value[];

/** Evaluates the MapLibre expression operators the Atlas style uses; throws on others. */
function evaluate(
  expr: unknown,
  zoom: number,
  props: Props,
  vars: Record<string, Value> = {},
): Value {
  if (!Array.isArray(expr)) {
    if (expr !== null && typeof expr === 'object') {
      return null; // format options
    }
    return expr as Value;
  }
  const [op, ...args] = expr as [string, ...unknown[]];
  const ev = (value: unknown) => evaluate(value, zoom, props, vars);
  switch (op) {
    case 'zoom':
      return zoom;
    case 'get':
      return props[args[0] as string] ?? null;
    case 'literal':
      return args[0] as Value;
    case 'to-number': {
      const n = Number(ev(args[0]));
      return Number.isFinite(n) ? n : (ev(args[1]) as number);
    }
    case 'to-string':
      return String(ev(args[0]) ?? '');
    case 'to-boolean':
      return Boolean(ev(args[0]));
    case 'step': {
      const input = ev(args[0]) as number;
      let out = args[1];
      for (let i = 2; i < args.length; i += 2) {
        if (input >= (args[i] as number)) {
          out = args[i + 1];
        }
      }
      return ev(out);
    }
    case 'case': {
      for (let i = 0; i + 1 < args.length; i += 2) {
        if (ev(args[i])) {
          return ev(args[i + 1]);
        }
      }
      return ev(args[args.length - 1]);
    }
    case 'match': {
      const input = ev(args[0]);
      for (let i = 1; i + 1 < args.length; i += 2) {
        const labels = Array.isArray(args[i]) ? (args[i] as Value[]) : [args[i] as Value];
        if (labels.includes(input)) {
          return ev(args[i + 1]);
        }
      }
      return ev(args[args.length - 1]);
    }
    case 'all':
      return args.every((a) => ev(a));
    case 'any':
      return args.some((a) => ev(a));
    case '!':
      return !ev(args[0]);
    case '==':
      return ev(args[0]) === ev(args[1]);
    case '!=':
      return ev(args[0]) !== ev(args[1]);
    case '>=':
      return (ev(args[0]) as number) >= (ev(args[1]) as number);
    case '<':
      return (ev(args[0]) as number) < (ev(args[1]) as number);
    case '+':
      return (ev(args[0]) as number) + (ev(args[1]) as number);
    case 'in': {
      const needle = ev(args[0]);
      const haystack = ev(args[1]);
      return typeof haystack === 'string'
        ? haystack.includes(String(needle))
        : Array.isArray(haystack) && haystack.includes(needle);
    }
    case 'index-of':
      return String(ev(args[1])).indexOf(String(ev(args[0])));
    case 'slice': {
      const text = String(ev(args[0]));
      return args.length > 2
        ? text.slice(ev(args[1]) as number, ev(args[2]) as number)
        : text.slice(ev(args[1]) as number);
    }
    case 'concat':
      return args.map((a) => String(ev(a) ?? '')).join('');
    case 'let': {
      const scoped = { ...vars };
      for (let i = 0; i + 1 < args.length - 1; i += 2) {
        scoped[args[i] as string] = evaluate(args[i + 1], zoom, props, scoped);
      }
      return evaluate(args[args.length - 1], zoom, props, scoped);
    }
    case 'var':
      return vars[args[0] as string] ?? null;
    case 'format':
      // Text sections alternate with option objects; keep the text only.
      return args
        .filter((a) => a === null || typeof a !== 'object' || Array.isArray(a))
        .map((a) => String(ev(a) ?? ''))
        .join('');
    default:
      throw new Error(`unsupported expression operator in test: ${op}`);
  }
}

const style: StyleSpecification = buildAtlasStyle({
  theme: 'light',
  lang: 'zh-CN',
  source: { kind: 'pmtiles', url: 'http://127.0.0.1/tiles/kansai-rail.pmtiles' },
  hiddenOperatorIds: [],
  selection: {},
  attribution: 'x',
  basemap: { url: 'http://127.0.0.1/assets/kansai-basemap.odbl.pmtiles', attribution: 'OSM' },
});

function layer(id: string) {
  const found = style.layers.find((l) => l.id === id) as
    | { minzoom?: number; layout?: Record<string, unknown> }
    | undefined;
  if (found === undefined) {
    throw new Error(`no layer ${id}`);
  }
  return found;
}

/** Text a symbol layer draws for `props` at `zoom`; '' when the layer is off or the text is empty. */
function textAt(id: string, zoom: number, props: Props): string {
  const l = layer(id);
  if (zoom < (l.minzoom ?? 0)) {
    return '';
  }
  return String(evaluate(l.layout?.['text-field'], zoom, props) ?? '');
}

function complexProps(name: string, stations: number, operators: string[]): Props {
  const props: Props = {
    label_zh_cn: name,
    label_ja: name,
    label_en: name,
    hub_key: '',
    station_count: stations,
  };
  for (let i = 0; i < 6; i++) {
    props[`op${i}_color`] = operators[i] === undefined ? '' : '#0072bc';
    props[`op${i}_zh_cn`] = operators[i] ?? '';
  }
  return props;
}

const MAJOR = complexProps('京桥', 3, ['JR西日本', '京阪']);
const MINOR = complexProps('淀屋桥', 2, ['Osaka Metro', '京阪']);
const HUB = { ...complexProps('大阪·梅田', 7, ['JR西日本', '阪急']), hub_key: 'umeda' };
const LINE = { label_zh_cn: '京都线', label_ja: '京都線', label_en: 'Kyoto Line', line_code: 'HK' };
const place = (placeClass: string): Props => ({
  label_zh_cn: placeClass,
  label_ja: placeClass,
  label_en: placeClass,
  place_class: placeClass,
});
const station = (rank: number): Props => ({
  label_zh_cn: `站${rank}`,
  label_ja: `駅${rank}`,
  label_en: `S${rank}`,
  station_code: '',
  complex_id: '',
  importance_rank: rank,
  id: `s${rank}`,
});

/** What the style itself draws at `zoom`, in the vocabulary of {@link atlasLabelsAt}. */
function drawnAt(zoom: number): Set<AtlasLabelKind> {
  const drawn = new Set<AtlasLabelKind>();
  const hub = textAt('sk-hub-label', zoom, HUB);
  if (hub.startsWith('大阪·梅田')) {
    drawn.add('hub-name');
  }
  if (hub.includes('■') && textAt('sk-complex-label', zoom, MAJOR).includes('■')) {
    drawn.add('operator-chips');
  }
  if (textAt('sk-complex-label', zoom, MAJOR).startsWith('京桥')) {
    drawn.add('major-complex-name');
  }
  if (textAt('sk-complex-label', zoom, MINOR).startsWith('淀屋桥')) {
    drawn.add('minor-complex-name');
  }
  const line = textAt('sk-rail-line-label', zoom, LINE);
  if (line === 'HK') {
    drawn.add('line-code');
  } else if (line === 'HK 京都线') {
    drawn.add('line-full-name');
  }
  for (const rank of [1, 2, 3] as const) {
    if (textAt(`sk-station-label-r${rank}`, zoom, station(rank)) === `站${rank}`) {
      drawn.add(`station-name-r${rank}`);
    }
  }
  const placeLayer = layer('sk-basemap-place-label');
  for (const [cls, kind] of [
    ['city', 'place-city'],
    ['town', 'place-town'],
    ['village', 'place-other'],
  ] as const) {
    if (zoom >= (placeLayer.minzoom ?? 0) && textAt('sk-basemap-place-label', zoom, place(cls))) {
      drawn.add(kind);
    }
  }
  return drawn;
}

describe('P3.5-W4-S2 · label density by zoom tier', () => {
  it('overview (default region cameras, z9.4 Kansai / z10.6 Kanto) shows only hubs and major complexes', () => {
    const kansai = drawnAt(9.4);
    expect([...kansai]).toEqual(['hub-name']);
    // No station circles either: only the lines and the 3D hub badges.
    for (const rank of [1, 2, 3] as const) {
      expect(ATLAS_LABEL_TIERS.stationDot[rank]).toBeGreaterThan(9.4);
    }
    expect(textAt('sk-hub-label', 9.4, HUB)).toBe('大阪·梅田');

    const kanto = drawnAt(10.6);
    expect(kanto.has('major-complex-name')).toBe(true);
    expect(kanto.has('place-city')).toBe(true);
    for (const hidden of [
      'operator-chips',
      'minor-complex-name',
      'line-code',
      'line-full-name',
      'station-name-r2',
      'station-name-r3',
      'place-town',
      'place-other',
    ] as const) {
      expect(kanto.has(hidden)).toBe(false);
    }
    expect(textAt('sk-complex-label', 10.6, MAJOR)).toBe('京桥');
    expect(textAt('sk-complex-label', 10.6, MINOR)).toBe('');
  });

  it('district tier adds minor complexes, line codes and multi-line station names, still no chips', () => {
    const z = 12.2;
    const drawn = drawnAt(z);
    for (const shown of [
      'minor-complex-name',
      'line-code',
      'station-name-r2',
      'place-town',
    ] as const) {
      expect(drawn.has(shown)).toBe(true);
    }
    expect(drawn.has('operator-chips')).toBe(false);
    expect(drawn.has('station-name-r3')).toBe(false);
    expect(textAt('sk-rail-line-label', z, LINE)).toBe('HK');
  });

  it('detail tier adds operator chips, every station name and full line names', () => {
    const z = 13.6;
    const drawn = drawnAt(z);
    for (const shown of [
      'operator-chips',
      'station-name-r3',
      'line-full-name',
      'place-other',
    ] as const) {
      expect(drawn.has(shown)).toBe(true);
    }
    expect(textAt('sk-complex-label', z, MAJOR)).toBe('京桥\n■ JR西日本  ■ 京阪');
    expect(textAt('sk-hub-label', z, HUB)).toBe('大阪·梅田\n■ JR西日本  ■ 阪急');
  });

  it('the style draws exactly what atlasLabelsAt describes at every zoom step', () => {
    for (let z = 8; z <= 16; z += 0.25) {
      expect([...drawnAt(z)].sort(), `z${z}`).toEqual([...atlasLabelsAt(z)].sort());
    }
  });

  it('tiers grow monotonically and layers use the tier thresholds', () => {
    const t = ATLAS_LABEL_TIERS;
    expect(t.majorComplexLabel).toBeLessThan(t.minorComplexLabel);
    expect(t.minorComplexLabel).toBeLessThan(t.operatorChips);
    expect(t.lineLabel).toBeLessThan(t.lineFullName);
    expect(t.stationLabel[1]).toBeLessThan(t.stationLabel[2]);
    expect(t.stationLabel[2]).toBeLessThan(t.stationLabel[3]);
    expect(layer('sk-complex-label').minzoom).toBe(t.majorComplexLabel);
    expect(layer('sk-rail-line-label').minzoom).toBe(t.lineLabel);
    expect(layer('sk-through').minzoom).toBe(t.throughMarker);
    for (const rank of [1, 2, 3] as const) {
      expect(layer(`sk-station-r${rank}`).minzoom).toBe(t.stationDot[rank]);
      expect(layer(`sk-station-label-r${rank}`).minzoom).toBe(t.stationLabel[rank]);
    }
    // Line labels are spaced wider when zoomed out and keep clear of station names.
    const spacing = layer('sk-rail-line-label').layout?.['symbol-spacing'];
    expect(JSON.stringify(spacing)).toContain('interpolate');
    expect(layer('sk-rail-line-label').layout?.['text-padding']).toBeGreaterThanOrEqual(12);
    // The hub label is always drawn (forced placement), never thinned away.
    expect(layer('sk-hub-label').layout?.['text-allow-overlap']).toBe(true);
  });
});
