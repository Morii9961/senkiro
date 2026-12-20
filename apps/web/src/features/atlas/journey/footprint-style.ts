/**
 * MapLibre style for the full-screen footprint map (P3.5-W4-S5). Type-only imports from
 * `maplibre-gl`, so the engine stays in the map's lazy chunk.
 *
 * Layers, bottom to top: canvas, the all-Japan display layer (prefectures without station
 * data filled grey, prefecture outlines, every railway line in Japan in grey: KSJ N03-2026
 * and N02-25, display only), the Kansai and Kanto OSM basemaps (water, coast, major roads),
 * every catalogued segment (dimmed), the selected line, the lit segments (halo + accent),
 * the selected segment, and the area names. Lighting happens only on the catalogued
 * segments. No glyph server: labels are drawn locally from system fonts.
 */
import {
  type AppTheme,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { JAPAN_PREFECTURES, JAPAN_REGIONS, type JapanRegionId } from '@senkiro/data-japan';
import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type { FootprintRegionId } from './footprint-scopes.ts';

export const FOOTPRINT_RAIL_SOURCE = 'fp-rail';
export const FOOTPRINT_LABEL_SOURCE = 'fp-scope-labels';
export const FOOTPRINT_NATIONAL_SOURCE = 'fp-national';
export const FOOTPRINT_PREFECTURE_FILL_LAYER = 'fp-pref-fill';
export const FOOTPRINT_LIT_LAYER = 'fp-rail-lit';
export const FOOTPRINT_LINE_LAYER = 'fp-rail-line';
export const FOOTPRINT_BASE_LAYER = 'fp-rail-base';
/** Hit-test order: a lit segment wins over the selected line, which wins over the rest. */
export const FOOTPRINT_CLICK_LAYERS = [
  FOOTPRINT_LIT_LAYER,
  FOOTPRINT_LINE_LAYER,
  FOOTPRINT_BASE_LAYER,
] as const;

export interface FootprintPalette {
  canvas: string;
  rail: string;
  accent: string;
  halo: string;
  text: string;
  textHalo: string;
  water: string;
  coast: string;
  road: string;
  frame: string;
  /** Fill of prefectures without station data (“not collected”). */
  uncollected: string;
  /** The all-Japan display lines (KSJ N02-25). */
  nationalRail: string;
}

/** Same values as the `@senkiro/ui-kit` washi-light / graphite-dark tokens Atlas uses. */
export const FOOTPRINT_PALETTES: Readonly<Record<AppTheme, FootprintPalette>> = {
  light: {
    canvas: '#eeece4',
    rail: '#9f9b8d',
    accent: '#b23a26',
    halo: '#ffffff',
    text: '#4b4943',
    textHalo: '#eeece4',
    water: '#e1e8ec',
    coast: '#c2d0d8',
    road: '#dfd9ce',
    frame: '#9f9b8d',
    uncollected: '#d9d5ca',
    nationalRail: '#a29e92',
  },
  dark: {
    canvas: '#101216',
    rail: '#4e5562',
    accent: '#ee6852',
    halo: '#101216',
    text: '#a7adb7',
    textHalo: '#101216',
    water: '#1e2530',
    coast: '#303c4c',
    road: '#262d37',
    frame: '#4e5562',
    uncollected: '#1a1e25',
    nationalRail: '#5a6474',
  },
};

export const FOOTPRINT_FONT_STACK = [
  'Segoe UI',
  'Hiragino Sans',
  'Noto Sans JP',
  'Noto Sans SC',
  'Microsoft YaHei',
  'Yu Gothic UI',
  'sans-serif',
];

export interface FootprintRailProperties {
  id: string;
  region: FootprintRegionId;
  lit: boolean;
  onLine: boolean;
  color: string;
}

export interface FootprintFeatureCollection<P> {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    id?: number;
    properties: P;
    geometry:
      | { type: 'LineString'; coordinates: [number, number][] }
      | { type: 'Point'; coordinates: [number, number] }
      | { type: 'Polygon'; coordinates: [number, number][][] };
  }[];
}

/** Every segment of the supplied graphs as a line feature, flagged lit / on the selected line. */
export function buildFootprintRailGeoJson(
  graphs: readonly { region: FootprintRegionId; graph: TrackGraph }[],
  litSegmentIds: ReadonlySet<SkId<'segment'>>,
  selectedLineId: SkId<'line'> | null,
): FootprintFeatureCollection<FootprintRailProperties> {
  const features: FootprintFeatureCollection<FootprintRailProperties>['features'] = [];
  for (const { region, graph } of graphs) {
    const colorByLine = new Map(graph.lines.map((line) => [line.id, line.color]));
    for (const segment of graph.segments) {
      if (segment.geometry.length < 2) {
        continue;
      }
      const onLine = selectedLineId !== null && segment.railLineIds.includes(selectedLineId);
      const lineColor =
        (onLine && selectedLineId !== null ? colorByLine.get(selectedLineId) : undefined) ??
        colorByLine.get(segment.railLineIds[0] as SkId<'line'>) ??
        '#4f5662';
      features.push({
        type: 'Feature',
        properties: {
          id: segment.id,
          region,
          lit: litSegmentIds.has(segment.id),
          onLine,
          color: lineColor,
        },
        geometry: {
          type: 'LineString',
          coordinates: segment.geometry.map(([lon, lat]) => [lon, lat] as [number, number]),
        },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Full-width brackets drawn half-width on the map (TinySDF clips `（`, as in atlas-style). */
const mapLabel = (text: string): string => text.replace('（', ' (').replace('）', ')');

/** Where each region's name sits at low zoom: inside a central prefecture of the region. */
const REGION_LABEL_PREFECTURE: Readonly<Record<JapanRegionId, string>> = {
  hokkaido: '01',
  tohoku: '03',
  kanto: '11',
  chubu: '20',
  kinki: '29',
  chugoku: '34',
  shikoku: '39',
  kyushu: '43',
};

/** Region names below z5.5, prefecture names z5.5–9, at points measured from N03 outlines. */
export function buildFootprintLabelGeoJson(
  lang: Locale,
): FootprintFeatureCollection<{ name: string; level: string }> {
  const point = (code: string): [number, number] => {
    const found = JAPAN_PREFECTURES.find((item) => item.code === code);
    return found ? [found.labelPoint[0], found.labelPoint[1]] : [137, 36];
  };
  return {
    type: 'FeatureCollection',
    features: [
      ...JAPAN_REGIONS.map((region) => ({
        type: 'Feature' as const,
        properties: {
          name: mapLabel(resolveLocalizedName(region.names, lang).text),
          level: 'region',
        },
        geometry: {
          type: 'Point' as const,
          coordinates: point(REGION_LABEL_PREFECTURE[region.id]),
        },
      })),
      ...JAPAN_PREFECTURES.map((item) => ({
        type: 'Feature' as const,
        properties: { name: resolveLocalizedName(item.names, lang).text, level: 'prefecture' },
        geometry: { type: 'Point' as const, coordinates: point(item.code) },
      })),
    ],
  };
}

function byZoom(stops: readonly (readonly [number, number])[]): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as ExpressionSpecification;
}

function basemapLayers(id: string, palette: FootprintPalette): LayerSpecification[] {
  return [
    {
      id: `${id}-water`,
      type: 'fill',
      source: id,
      'source-layer': 'water_polygons',
      minzoom: 8,
      paint: { 'fill-color': palette.water, 'fill-opacity': 0.85 },
    },
    {
      id: `${id}-coast`,
      type: 'line',
      source: id,
      'source-layer': 'coastline',
      minzoom: 5,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.coast,
        'line-width': byZoom([
          [5, 0.6],
          [12, 1.4],
        ]),
      },
    },
    {
      id: `${id}-road`,
      type: 'line',
      source: id,
      'source-layer': 'roads',
      minzoom: 8,
      filter: ['in', ['get', 'road_class'], ['literal', ['motorway', 'trunk']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.road,
        'line-width': byZoom([
          [8, 0.6],
          [14, 2.6],
        ]),
      },
    },
  ];
}

function nationalLayers(
  palette: FootprintPalette,
  collected: readonly string[],
): LayerSpecification[] {
  return [
    {
      id: FOOTPRINT_PREFECTURE_FILL_LAYER,
      type: 'fill',
      source: FOOTPRINT_NATIONAL_SOURCE,
      'source-layer': 'prefectures',
      paint: {
        'fill-color': palette.uncollected,
        'fill-opacity': ['case', ['in', ['get', 'code'], ['literal', [...collected]]], 0, 0.85],
      },
    },
    {
      id: 'fp-pref-line',
      type: 'line',
      source: FOOTPRINT_NATIONAL_SOURCE,
      'source-layer': 'prefectures',
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': palette.frame,
        'line-width': byZoom([
          [4, 0.4],
          [9, 0.9],
        ]),
        'line-dasharray': [3, 2],
        'line-opacity': 0.55,
      },
    },
    {
      id: 'fp-national-rail',
      type: 'line',
      source: FOOTPRINT_NATIONAL_SOURCE,
      'source-layer': 'rail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.nationalRail,
        'line-width': byZoom([
          [4, 0.4],
          [8, 0.9],
          [12, 1.6],
        ]),
      },
    },
  ];
}

export interface FootprintStyleOptions {
  theme: AppTheme;
  rail: FootprintFeatureCollection<FootprintRailProperties>;
  labels: FootprintFeatureCollection<{ name: string; level: string }>;
  /** The all-Japan PMTiles archive; `null` leaves the national layer out. */
  national: { url: string; attribution: string } | null;
  /** Prefectures whose region has station data: drawn without the grey fill. */
  collectedPrefectureCodes: readonly string[];
  selectedSegmentId: SkId<'segment'> | null;
  lineSelected: boolean;
  basemaps: readonly { id: string; url: string }[];
  railAttribution: string;
}

export function buildFootprintStyle(options: FootprintStyleOptions): StyleSpecification {
  const palette = FOOTPRINT_PALETTES[options.theme];
  const sources: StyleSpecification['sources'] = {
    [FOOTPRINT_RAIL_SOURCE]: {
      type: 'geojson',
      data: options.rail as unknown as GeoJSONSourceSpecification['data'],
      attribution: options.railAttribution,
    },
    [FOOTPRINT_LABEL_SOURCE]: {
      type: 'geojson',
      data: options.labels as unknown as GeoJSONSourceSpecification['data'],
    },
  };
  if (options.national !== null) {
    sources[FOOTPRINT_NATIONAL_SOURCE] = {
      type: 'vector',
      url: `pmtiles://${options.national.url}`,
      attribution: options.national.attribution,
    };
  }
  for (const basemap of options.basemaps) {
    sources[basemap.id] = {
      type: 'vector',
      url: `pmtiles://${basemap.url}`,
      attribution: '© OpenStreetMap contributors',
    };
  }
  const width = (scale: number) =>
    byZoom([
      [4, 0.6 * scale],
      [8, 1.2 * scale],
      [12, 2.4 * scale],
      [15, 4 * scale],
    ]);
  const layers: LayerSpecification[] = [
    { id: 'fp-canvas', type: 'background', paint: { 'background-color': palette.canvas } },
    ...(options.national === null ? [] : nationalLayers(palette, options.collectedPrefectureCodes)),
    ...options.basemaps.flatMap((basemap) => basemapLayers(basemap.id, palette)),
    {
      id: FOOTPRINT_BASE_LAYER,
      type: 'line',
      source: FOOTPRINT_RAIL_SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.rail,
        'line-width': width(1),
        'line-opacity': options.lineSelected ? 0.35 : 0.75,
      },
    },
    {
      id: FOOTPRINT_LINE_LAYER,
      type: 'line',
      source: FOOTPRINT_RAIL_SOURCE,
      filter: ['==', ['get', 'onLine'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': width(1.6), 'line-opacity': 0.9 },
    },
    {
      id: 'fp-rail-lit-halo',
      type: 'line',
      source: FOOTPRINT_RAIL_SOURCE,
      filter: ['==', ['get', 'lit'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': palette.halo, 'line-width': width(3.4) },
    },
    {
      id: FOOTPRINT_LIT_LAYER,
      type: 'line',
      source: FOOTPRINT_RAIL_SOURCE,
      filter: ['==', ['get', 'lit'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': palette.accent, 'line-width': width(2.2) },
    },
    {
      id: 'fp-rail-selected',
      type: 'line',
      source: FOOTPRINT_RAIL_SOURCE,
      filter: ['==', ['get', 'id'], options.selectedSegmentId ?? '\u0000'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': palette.text, 'line-width': width(4.2), 'line-opacity': 0.55 },
    },
    {
      id: 'fp-scope-label',
      type: 'symbol',
      source: FOOTPRINT_LABEL_SOURCE,
      filter: [
        'any',
        ['all', ['==', ['get', 'level'], 'region'], ['<', ['zoom'], 5.5]],
        ['all', ['==', ['get', 'level'], 'prefecture'], ['>=', ['zoom'], 5.5], ['<', ['zoom'], 9]],
      ],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FOOTPRINT_FONT_STACK,
        'text-size': ['match', ['get', 'level'], 'region', 14, 12],
        'text-letter-spacing': 0.1,
        'text-max-width': 20,
        'text-optional': true,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': palette.text,
        'text-halo-color': palette.textHalo,
        'text-halo-width': 1.4,
      },
    },
  ];
  return { version: 8, sources, layers };
}
