/**
 * Offline MapLibre style for SENKIRO Atlas (spec §3.2 layers).
 *
 * - Pure vector, no basemap tiles, no glyph server and no sprite: with no `glyphs` URL
 *   MapLibre v5 draws every label locally (TinySDF) from system fonts, so the map renders
 *   completely offline in zh-CN / ja / en.
 * - Colours mirror `@senkiro/ui-kit` tokens for the washi-light and graphite-dark themes
 *   (kept in sync by a unit test). Line identity colours colour the line strokes only.
 * - Parallel lines are offset by `corridor_slot`; shinkansen draws as a double line with a
 *   dashed core; complexes with an in-station model get a 3D hub badge.
 * - Labels are thinned by zoom tier ({@link ATLAS_LABEL_TIERS}, P3.5-W4-S2): the overview
 *   shows the lines, the hubs and the major complexes (three or more member stations) by
 *   name only; minor complexes, line labels and secondary station names come in as you zoom
 *   in, and operator chips under a complex name only once the map is close enough to read
 *   them. Only properties already in the published tiles are used.
 *
 * Only `import type` from `maplibre-gl` here, so this module never pulls the engine into
 * the shell chunk.
 */
import type { AppTheme, Locale } from '@senkiro/contracts';
import type {
  DataDrivenPropertyValueSpecification,
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  LineLayerSpecification,
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import { type AtlasGeoJson, MAX_COMPLEX_OPERATOR_SLOTS } from './atlas-geojson.ts';
import { MEMBER_ZOOM } from './atlas-pick.ts';
import { lineSymbolImagePairs } from './official-symbols.ts';

export interface AtlasPalette {
  canvas: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  hairlineStrong: string;
  accent: string;
  accentInk: string;
  verified: string;
}

/** Same values as `packages/ui-kit/src/styles/tokens.css` (asserted in tests). */
export const ATLAS_PALETTES: Readonly<Record<AppTheme, AtlasPalette>> = {
  dark: {
    canvas: '#101216',
    surface: '#171a20',
    surfaceRaised: '#20242b',
    text: '#f2f0eb',
    textMuted: '#a7adb7',
    textSubtle: '#89909b',
    hairlineStrong: '#4e5562',
    accent: '#ee6852',
    accentInk: '#101216',
    verified: '#a9c4b2',
  },
  light: {
    canvas: '#eeece4',
    surface: '#fffef8',
    surfaceRaised: '#ffffff',
    text: '#141414',
    textMuted: '#4b4943',
    textSubtle: '#66635b',
    hairlineStrong: '#9f9b8d',
    accent: '#b23a26',
    accentInk: '#ffffff',
    verified: '#2f4d3d',
  },
};

/**
 * System font stacks for TinySDF (mirrors `--sk-font-sans`). MapLibre reads the weight
 * from the first family name, so the bold stack starts with a "… Bold" alias that no
 * system has and falls through to the same real families.
 */
export const ATLAS_FONT_STACK = [
  'Segoe UI',
  'Hiragino Sans',
  'Noto Sans JP',
  'Noto Sans SC',
  'Microsoft YaHei',
  'Yu Gothic UI',
  'sans-serif',
];
export const ATLAS_BOLD_FONT_STACK = ['SENKIRO Sans Bold', ...ATLAS_FONT_STACK];
/**
 * `localIdeographFontFamily` for CJK glyphs, by UI language: Japanese glyph forms for ja
 * and en (station names are Japanese), Simplified Chinese forms for zh-CN.
 */
export const ATLAS_CJK_FONT_FAMILIES: Readonly<Record<Locale, string>> = {
  ja: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP", sans-serif',
  en: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP", sans-serif',
  'zh-CN': '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Hiragino Sans GB", sans-serif',
};

export const ATLAS_LAYERS = [
  'rail_segments',
  'rail_stations',
  'station_complexes',
  'through_boundaries',
  'rail_line_labels',
] as const;
export type AtlasLayerName = (typeof ATLAS_LAYERS)[number];

export type AtlasSource =
  | { kind: 'pmtiles'; url: string }
  | { kind: 'geojson'; data: AtlasGeoJson };

export interface AtlasSelection {
  lineId?: string;
  stationId?: string;
  complexId?: string;
}

export interface AtlasBasemapOptions {
  url: string;
  attribution: string;
}

/** How a rail pass treats a section of track; everything not listed needs a separate ticket. */
export const ATLAS_COVERAGE_CLASSES = [
  'covered',
  'supplement',
  'conditional',
  'unverified',
] as const;
export type AtlasCoverageClass = (typeof ATLAS_COVERAGE_CLASSES)[number];
export type AtlasCoverage = Readonly<Record<AtlasCoverageClass, readonly string[]>>;

/**
 * Colour and dash of each class, in line widths. The dash alone tells them apart, so the map
 * also reads without colour; the legend draws the same marks.
 */
export const ATLAS_COVERAGE_MARKS: Readonly<
  Record<AtlasCoverageClass, Readonly<Record<AppTheme, string>> & { dash: readonly number[] }>
> = {
  covered: { light: '#1d6b4f', dark: '#7fd1a8', dash: [] },
  supplement: { light: '#a65b00', dark: '#f2b35c', dash: [3, 1] },
  conditional: { light: '#2a5f9e', dark: '#8fb9ec', dash: [1.2, 1.2] },
  unverified: { light: '#7a3f8f', dark: '#cf9fe0', dash: [0.4, 1.4] },
};

export interface AtlasStyleOptions {
  theme: AppTheme;
  lang: Locale;
  source: AtlasSource;
  hiddenOperatorIds: readonly string[];
  selection: AtlasSelection;
  /** Compact map labels in Kanto, matched on the stable tile or GeoJSON feature ID. */
  kantoNames?: ReadonlyMap<string, string>;
  /** Attribution text from the bundle's source records. */
  attribution: string;
  /** Optional isolated ODbL vector basemap archive (`*-basemap.odbl.pmtiles`). */
  basemap?: AtlasBasemapOptions | null;
  /** Colours the lines by what a rail pass covers instead of by their own colour (P4-S4). */
  coverage?: AtlasCoverage | null;
}

/** Vector source ID (PMTiles); GeoJSON mode uses one source per layer name. */
export const ATLAS_VECTOR_SOURCE = 'sk-rail';
export const ATLAS_BASEMAP_SOURCE = 'sk-basemap';

export function absoluteTileUrl(url: string, base: string): string {
  return new URL(url, base).href;
}

function sources(
  source: AtlasSource,
  attribution: string,
  basemap?: AtlasBasemapOptions | null,
): Record<string, SourceSpecification> {
  if (source.kind === 'pmtiles') {
    const out: Record<string, SourceSpecification> = {
      [ATLAS_VECTOR_SOURCE]: { type: 'vector', url: `pmtiles://${source.url}`, attribution },
    };
    if (basemap !== undefined && basemap !== null) {
      out[ATLAS_BASEMAP_SOURCE] = {
        type: 'vector',
        url: `pmtiles://${basemap.url}`,
        attribution: basemap.attribution,
      };
    }
    return out;
  }
  const out: Record<string, SourceSpecification> = {};
  for (const [i, layer] of ATLAS_LAYERS.entries()) {
    out[`sk-${layer}`] = {
      type: 'geojson',
      data: source.data[layer] as unknown as GeoJSONSourceSpecification['data'],
      ...(i === 0 ? { attribution } : {}),
    };
  }
  return out;
}

function sourceRef(source: AtlasSource, layer: AtlasLayerName) {
  return source.kind === 'pmtiles'
    ? { source: ATLAS_VECTOR_SOURCE, 'source-layer': layer }
    : { source: `sk-${layer}` };
}

const LABEL_KEYS: Readonly<Record<Locale, readonly string[]>> = {
  'zh-CN': ['label_zh_cn', 'label_ja', 'label_en'],
  ja: ['label_ja', 'label_en', 'label_zh_cn'],
  en: ['label_en', 'label_ja', 'label_zh_cn'],
};

/** Replaces the first `from` in `text` with `to` (MapLibre has no string-replace expression). */
function replaceFirst(
  text: ExpressionSpecification,
  from: string,
  to: string,
): ExpressionSpecification {
  return [
    'let',
    'skText',
    text,
    [
      'let',
      'skAt',
      ['index-of', from, ['var', 'skText']],
      [
        'case',
        ['<', ['var', 'skAt'], 0],
        ['var', 'skText'],
        [
          'concat',
          ['slice', ['var', 'skText'], 0, ['var', 'skAt']],
          to,
          ['slice', ['var', 'skText'], ['+', ['var', 'skAt'], 1]],
        ],
      ],
    ],
  ];
}

/**
 * Contract §2 fallback order on the tile label fields; empty strings are skipped.
 *
 * Full-width brackets are shown half-width (`京都站（JR西日本）` → `京都站 (JR西日本)`): with no
 * glyph server MapLibre draws labels locally with TinySDF, which clips the ink of `（` (it sits
 * in the right half of its em box) down to a thin tick. Display only; the data keep `（）`.
 */
export function labelExpression(lang: Locale): ExpressionSpecification {
  const [first, second, third] = LABEL_KEYS[lang] as [string, string, string];
  const label: ExpressionSpecification = [
    'case',
    ['!=', ['get', first], ''],
    ['get', first],
    ['!=', ['get', second], ''],
    ['get', second],
    ['get', third],
  ];
  return replaceFirst(replaceFirst(label, '（', ' ('), '）', ')');
}

function operatorVisible(hidden: readonly string[]): ExpressionSpecification {
  return hidden.length === 0
    ? ['literal', true]
    : ['!', ['in', ['get', 'operator_id'], ['literal', [...hidden]]]];
}

/** Matches segments of a line by primary line or the shared-track list. */
export function onLineExpression(lineId: string): ExpressionSpecification {
  return [
    'any',
    ['==', ['get', 'primary_line_id'], lineId],
    ['in', JSON.stringify(lineId), ['get', 'line_ids_json']],
  ];
}

/** `corridor_slot` centred on the corridor (even counts sit half a slot either side). */
const CORRIDOR_OFFSET: ExpressionSpecification = [
  '-',
  ['to-number', ['get', 'corridor_slot'], 0],
  ['case', ['==', ['%', ['to-number', ['get', 'corridor_count'], 1], 2], 0], 0.5, 0],
];

function byZoom(stops: readonly (readonly [number, number])[]): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as ExpressionSpecification;
}

/** Line width by zoom, also used as the offset step so parallel lines touch, not overlap. */
const RAIL_WIDTH: readonly (readonly [number, number])[] = [
  [6, 1],
  [9, 1.8],
  [12, 3],
  [15, 5],
];

function scaled(
  stops: readonly (readonly [number, number])[],
  scale: (width: number) => number,
): (readonly [number, number])[] {
  return stops.map(([zoom, width]) => [zoom, scale(width)] as const);
}

function offsetByZoom(): DataDrivenPropertyValueSpecification<number> {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    ...RAIL_WIDTH.flatMap(([zoom, width]) => [zoom, ['*', CORRIDOR_OFFSET, width + 0.6]]),
  ] as DataDrivenPropertyValueSpecification<number>;
}

const IS_SHINKANSEN: ExpressionSpecification = ['to-boolean', ['get', 'is_shinkansen']];

function lineColor(palette: AtlasPalette): ExpressionSpecification {
  return [
    'case',
    ['!=', ['to-string', ['get', 'color']], ''],
    ['to-color', ['get', 'color'], palette.textSubtle],
    palette.textSubtle,
  ];
}

function all(...filters: ExpressionSpecification[]): FilterSpecification {
  return ['all', ...filters] as FilterSpecification;
}

function stationLabel(lang: Locale, palette: AtlasPalette): ExpressionSpecification {
  const name = labelExpression(lang);
  return [
    'case',
    ['!=', ['get', 'station_code'], ''],
    [
      'format',
      name,
      {},
      '\n',
      {},
      ['get', 'station_code'],
      { 'font-scale': 0.78, 'text-color': palette.textSubtle },
    ],
    ['format', name, {}],
  ];
}

/** Below this zoom a complex member station is not labelled (the complex label names the place). */
export const HUB_MEMBER_LABEL_MINZOOM = MEMBER_ZOOM;

/**
 * Zoom tiers for label density (P3.5-W4-S2). The default region cameras land at about
 * z9.4 (Kansai) and z10.6 (Kanto) on a 1440×900 screen, z7.9 / z9.2 on a phone.
 *
 * - overview: lines, hub badges and hub names, major complex names (no operator chips),
 *   city names from z10;
 * - district: minor complex names, line codes along the lines, multi-line station names;
 * - detail: operator chips under complex and hub names, every station name, full line names.
 */
export const ATLAS_LABEL_TIERS = {
  /** A complex with at least this many member stations counts as a major hub. */
  majorComplexStations: 3,
  /** Major (3+ station) complex names. */
  majorComplexLabel: 10,
  /** Minor (2 station) complex names. */
  minorComplexLabel: 12,
  /** Operator chips (■ JR西日本 …) under complex and hub names. */
  operatorChips: 12.5,
  /** Line labels along the lines (code only below {@link lineFullName}). */
  lineLabel: 11,
  /** Line labels switch from the code (`HK`) to code + name (`HK 京都線`). */
  lineFullName: 13,
  /** Station circles by `importance_rank`. */
  stationDot: { 1: 10, 2: 11, 3: 12.5 },
  /** Station names by `importance_rank` (complex members wait for {@link MEMBER_ZOOM}). */
  stationLabel: { 1: 10, 2: 12, 3: 13.5 },
  /** Through-service boundary markers. */
  throughMarker: 11,
  /** Basemap place names: cities from `placeCity`, towns from `placeTown`, the rest from `placeAll`. */
  placeCity: 10,
  placeTown: 11,
  placeAll: 12.5,
} as const;

export type AtlasLabelKind =
  | 'hub-name'
  | 'operator-chips'
  | 'major-complex-name'
  | 'minor-complex-name'
  | 'line-code'
  | 'line-full-name'
  | 'station-name-r1'
  | 'station-name-r2'
  | 'station-name-r3'
  | 'place-city'
  | 'place-town'
  | 'place-other';

/** Which label kinds the style draws at `zoom` (the same thresholds the layers use). */
export function atlasLabelsAt(zoom: number): ReadonlySet<AtlasLabelKind> {
  const t = ATLAS_LABEL_TIERS;
  const shown = new Set<AtlasLabelKind>(['hub-name']);
  const add = (kind: AtlasLabelKind, from: number) => {
    if (zoom >= from) {
      shown.add(kind);
    }
  };
  add('operator-chips', t.operatorChips);
  add('major-complex-name', t.majorComplexLabel);
  add('minor-complex-name', t.minorComplexLabel);
  if (zoom >= t.lineLabel) {
    shown.add(zoom >= t.lineFullName ? 'line-full-name' : 'line-code');
  }
  add('station-name-r1', t.stationLabel[1]);
  add('station-name-r2', t.stationLabel[2]);
  add('station-name-r3', t.stationLabel[3]);
  add('place-city', t.placeCity);
  add('place-town', t.placeTown);
  add('place-other', t.placeAll);
  return shown;
}

/**
 * Station label that stays hidden for members of any station complex below
 * {@link MEMBER_ZOOM} (15). The selected station has its own label at every zoom.
 */
function complexAwareStationLabel(lang: Locale, palette: AtlasPalette): ExpressionSpecification {
  const label = stationLabel(lang, palette);
  return [
    'step',
    ['zoom'],
    ['case', ['!=', ['get', 'complex_id'], ''], ['format', '', {}], label],
    MEMBER_ZOOM,
    label,
  ];
}

/** Lines that have an official symbol file in the source table (`official-symbols.ts`). */
function hasOfficialSymbol(): ExpressionSpecification {
  const ids = lineSymbolImagePairs().map(([lineId]) => lineId);
  return ['in', ['get', 'primary_line_id'], ['literal', ids]];
}

/**
 * MapLibre image for a line label: the operator's official symbol (registered by the map view
 * under the same ID), or '' for no icon.
 */
export function lineSymbolIconExpression(): ExpressionSpecification {
  const pairs = lineSymbolImagePairs();
  if (pairs.length === 0) {
    return ['literal', ''];
  }
  return [
    'match',
    ['get', 'primary_line_id'],
    ...pairs.flat(),
    '',
  ] as unknown as ExpressionSpecification;
}

/** Device pixels per CSS pixel of the rasterised symbol images. */
export const SYMBOL_IMAGE_PIXEL_RATIO = 2;
/** Raster size of a symbol image in device pixels (22 CSS px at icon-size 1). */
export const SYMBOL_IMAGE_SIZE = 44;

function lineLabelField(lang: Locale): ExpressionSpecification {
  const full = labelExpression(lang);
  const official = hasOfficialSymbol();
  const prefixed: ExpressionSpecification = [
    'case',
    ['all', ['!=', ['get', 'line_code'], ''], ['==', ['index-of', ['get', 'line_code'], full], -1]],
    ['concat', ['get', 'line_code'], ' ', full],
    full,
  ];
  // A line with an official symbol shows the symbol instead of its code: no text in the code
  // tier, the name alone (beside the symbol) once full names appear.
  return [
    'step',
    ['zoom'],
    ['case', official, '', ['!=', ['get', 'line_code'], ''], ['get', 'line_code'], full],
    ATLAS_LABEL_TIERS.lineFullName,
    ['case', official, full, prefixed],
  ];
}

const IS_MAJOR_COMPLEX: ExpressionSpecification = [
  '>=',
  ['to-number', ['get', 'station_count'], 0],
  ATLAS_LABEL_TIERS.majorComplexStations,
];

/**
 * Complex / hub label by zoom tier: the name alone until {@link ATLAS_LABEL_TIERS}
 * `operatorChips`, then the name with its operator chips. With `minorFrom`, a minor complex
 * (fewer than three stations) gets no text at all below that zoom, so it is neither drawn
 * nor collides with anything.
 */
function tieredComplexLabel(
  lang: Locale,
  palette: AtlasPalette,
  minorFrom: number | null,
  name: ExpressionSpecification,
): ExpressionSpecification {
  const nameOnly: ExpressionSpecification = ['format', name, {}];
  const withChips = complexLabel(lang, palette, name);
  const t = ATLAS_LABEL_TIERS;
  if (minorFrom === null) {
    return ['step', ['zoom'], nameOnly, t.operatorChips, withChips];
  }
  const hidden: ExpressionSpecification = ['format', '', {}];
  const at = (zoom: number): ExpressionSpecification => {
    const field = zoom >= t.operatorChips ? withChips : nameOnly;
    return zoom >= minorFrom ? field : ['case', IS_MAJOR_COMPLEX, field, hidden];
  };
  const stops: unknown[] = [at(-1)];
  for (const zoom of [...new Set([minorFrom, t.operatorChips])].sort((a, b) => a - b)) {
    stops.push(zoom, at(zoom));
  }
  return ['step', ['zoom'], ...stops] as ExpressionSpecification;
}

/**
 * Basemap place names by tier: none in the zoomed-out overview (the lines and hubs are
 * the map), cities from `placeCity`, towns from `placeTown`, every place from `placeAll`.
 */
function tieredPlaceLabel(lang: Locale): ExpressionSpecification {
  const name = labelExpression(lang);
  const placeClass: ExpressionSpecification = ['get', 'place_class'];
  return [
    'step',
    ['zoom'],
    '',
    ATLAS_LABEL_TIERS.placeCity,
    ['case', ['==', placeClass, 'city'], name, ''],
    ATLAS_LABEL_TIERS.placeTown,
    ['case', ['in', placeClass, ['literal', ['city', 'town']]], name, ''],
    ATLAS_LABEL_TIERS.placeAll,
    name,
  ];
}

function complexLabel(
  lang: Locale,
  palette: AtlasPalette,
  name: ExpressionSpecification,
): ExpressionSpecification {
  const opField = lang === 'zh-CN' ? 'zh_cn' : lang === 'ja' ? 'ja' : 'en';
  const parts: unknown[] = [name, {}];
  for (let i = 0; i < MAX_COMPLEX_OPERATOR_SLOTS; i++) {
    const colorKey = `op${i}_color`;
    const nameKey = `op${i}_${opField}`;
    const hasOp: ExpressionSpecification = ['!=', ['get', colorKey], ''];
    parts.push(
      ['case', hasOp, i === 0 ? '\n■' : '  ■', ''],
      {
        'font-scale': 0.78,
        'text-color': [
          'case',
          hasOp,
          ['to-color', ['get', colorKey], palette.textSubtle],
          palette.textSubtle,
        ],
      },
      ['case', hasOp, ['concat', ' ', ['get', nameKey]], ''],
      { 'font-scale': 0.78, 'text-color': palette.textMuted },
    );
  }
  return ['format', ...parts] as ExpressionSpecification;
}

interface BasemapPalette {
  waterFill: string;
  waterLine: string;
  coastline: string;
  roadMajor: string;
  roadPrimary: string;
  roadSecondary: string;
  placeText: string;
}

const BASEMAP_PALETTES: Readonly<Record<AppTheme, BasemapPalette>> = {
  light: {
    waterFill: '#e1e8ec',
    waterLine: '#cfdde4',
    coastline: '#c2d0d8',
    roadMajor: '#dfd9ce',
    roadPrimary: '#e6e1d7',
    roadSecondary: '#ece8df',
    placeText: '#7a828e',
  },
  dark: {
    waterFill: '#1e2530',
    waterLine: '#26303d',
    coastline: '#303c4c',
    roadMajor: '#262d37',
    roadPrimary: '#222831',
    roadSecondary: '#1e242c',
    placeText: '#6f7886',
  },
};

export const BASEMAP_LAYER_IDS = [
  'sk-basemap-water-poly',
  'sk-basemap-waterway',
  'sk-basemap-coastline',
  'sk-basemap-road-secondary',
  'sk-basemap-road-primary',
  'sk-basemap-road-major',
  'sk-basemap-place-label',
] as const;

function basemapLayers(theme: AppTheme, lang: Locale, palette: AtlasPalette): LayerSpecification[] {
  const bm = BASEMAP_PALETTES[theme];
  return [
    {
      id: 'sk-basemap-water-poly',
      type: 'fill',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'water_polygons',
      minzoom: 8,
      paint: { 'fill-color': bm.waterFill, 'fill-opacity': 0.85 },
    },
    {
      id: 'sk-basemap-waterway',
      type: 'line',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'waterways',
      minzoom: 9,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': bm.waterLine,
        'line-width': byZoom([
          [9, 0.8],
          [12, 1.8],
          [15, 3],
        ]),
      },
    },
    {
      id: 'sk-basemap-coastline',
      type: 'line',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'coastline',
      minzoom: 6,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': bm.coastline,
        'line-width': byZoom([
          [6, 0.8],
          [12, 1.4],
        ]),
      },
    },
    {
      id: 'sk-basemap-road-secondary',
      type: 'line',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'roads',
      minzoom: 12,
      filter: ['==', ['get', 'road_class'], 'secondary'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': bm.roadSecondary,
        'line-width': byZoom([
          [12, 0.8],
          [15, 2.2],
        ]),
      },
    },
    {
      id: 'sk-basemap-road-primary',
      type: 'line',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'roads',
      minzoom: 9,
      filter: ['==', ['get', 'road_class'], 'primary'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': bm.roadPrimary,
        'line-width': byZoom([
          [9, 0.7],
          [12, 1.4],
          [15, 3],
        ]),
      },
    },
    {
      id: 'sk-basemap-road-major',
      type: 'line',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'roads',
      minzoom: 7,
      filter: ['in', ['get', 'road_class'], ['literal', ['motorway', 'trunk']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': bm.roadMajor,
        'line-width': byZoom([
          [7, 0.8],
          [10, 1.5],
          [14, 3.4],
        ]),
      },
    },
    {
      id: 'sk-basemap-place-label',
      type: 'symbol',
      source: ATLAS_BASEMAP_SOURCE,
      'source-layer': 'places',
      minzoom: 8,
      layout: {
        'text-field': tieredPlaceLabel(lang),
        'text-font': ATLAS_FONT_STACK,
        'text-size': ['match', ['get', 'place_class'], 'city', 12, 'town', 10.5, 9.5],
        'text-optional': true,
        'text-padding': 12,
      },
      paint: {
        'text-color': bm.placeText,
        'text-halo-color': palette.canvas,
        'text-halo-width': 1.2,
      },
    },
  ];
}

/** One layer per class, since a dash cannot depend on the feature. */
function coverageLayers(
  coverage: AtlasCoverage,
  theme: AppTheme,
  base: Pick<LineLayerSpecification, 'source'> & { 'source-layer'?: string },
  visible: ExpressionSpecification,
  opacity: DataDrivenPropertyValueSpecification<number>,
): LayerSpecification[] {
  return ATLAS_COVERAGE_CLASSES.map((name): LayerSpecification => {
    const { dash, [theme]: color } = ATLAS_COVERAGE_MARKS[name];
    return {
      id: `sk-pass-${name}`,
      type: 'line',
      ...base,
      filter: all(visible, ['in', ['get', 'id'], ['literal', [...coverage[name]]]]),
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': color,
        'line-width': byZoom(scaled(RAIL_WIDTH, (w) => w * 1.7)),
        'line-offset': offsetByZoom(),
        'line-opacity': opacity,
        ...(dash.length === 0 ? {} : { 'line-dasharray': [...dash] }),
      },
    };
  });
}

export function buildAtlasStyle(options: AtlasStyleOptions): StyleSpecification {
  const { theme, lang, source, hiddenOperatorIds, selection, attribution, basemap, kantoNames } =
    options;
  const palette = ATLAS_PALETTES[theme];
  const coverage = options.coverage ?? null;
  // Under a pass, the sections without coverage recede to one plain thin line.
  const railColor = coverage === null ? lineColor(palette) : palette.hairlineStrong;
  const visible = operatorVisible(hiddenOperatorIds);
  const lineSelected = selection.lineId === undefined ? null : onLineExpression(selection.lineId);
  const dim = lineSelected === null ? 0.92 : ['case', lineSelected, 1, 0.22];
  const seg = sourceRef(source, 'rail_segments');
  const sta = sourceRef(source, 'rail_stations');
  const cpx = sourceRef(source, 'station_complexes');
  const thr = sourceRef(source, 'through_boundaries');
  const lineLabels = sourceRef(source, 'rail_line_labels');
  const width = byZoom(RAIL_WIDTH);
  const offset = offsetByZoom();
  const selectedStationOnly: ExpressionSpecification = [
    '==',
    ['get', 'id'],
    selection.stationId ?? '\u0000',
  ];
  const stationRankFilter = (rank: number, ...extra: ExpressionSpecification[]) =>
    all(visible, ['==', ['to-number', ['get', 'importance_rank'], 3], rank], ...extra);
  const originalName = labelExpression(lang);
  const [firstName, ...otherNames] = [...(kantoNames ?? [])];
  const complexName: ExpressionSpecification =
    firstName === undefined
      ? originalName
      : ['match', ['get', 'id'], ...firstName, ...otherNames.flat(), originalName];
  const selectedStation: ExpressionSpecification = [
    'any',
    selectedStationOnly,
    ['==', ['get', 'complex_id'], selection.complexId ?? '\u0000'],
  ];

  const layers: LayerSpecification[] = [
    { id: 'sk-background', type: 'background', paint: { 'background-color': palette.canvas } },
    ...(source.kind === 'pmtiles' && basemap !== undefined && basemap !== null
      ? basemapLayers(theme, lang, palette)
      : []),
    {
      id: 'sk-rail-selected-halo',
      type: 'line',
      ...seg,
      filter: all(visible, lineSelected ?? ['literal', false]),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.accent,
        'line-opacity': 0.35,
        'line-width': byZoom(scaled(RAIL_WIDTH, (w) => w * 3.2)),
        'line-offset': offset,
      },
    },
    {
      id: 'sk-rail-casing',
      type: 'line',
      ...seg,
      filter: all(visible),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': palette.canvas,
        'line-width': byZoom(scaled(RAIL_WIDTH, (w) => w + 1.6)),
        'line-offset': offset,
      },
    },
    {
      id: 'sk-rail',
      type: 'line',
      ...seg,
      filter: all(visible, ['!', IS_SHINKANSEN]),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': railColor,
        'line-width': coverage === null ? width : byZoom(scaled(RAIL_WIDTH, (w) => w * 0.6)),
        'line-offset': offset,
        'line-opacity': dim as DataDrivenPropertyValueSpecification<number>,
      },
    },
    {
      id: 'sk-shinkansen',
      type: 'line',
      ...seg,
      filter: all(visible, IS_SHINKANSEN),
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': railColor,
        'line-width': byZoom(scaled(RAIL_WIDTH, (w) => w * 1.7)),
        'line-offset': offset,
        'line-opacity': dim as DataDrivenPropertyValueSpecification<number>,
      },
    },
    {
      // The core turns the wide stroke into a double line with dashed ties.
      id: 'sk-shinkansen-core',
      type: 'line',
      ...seg,
      filter: all(visible, IS_SHINKANSEN),
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        'line-color': palette.canvas,
        'line-width': byZoom(scaled(RAIL_WIDTH, (w) => w * 0.7)),
        'line-offset': offset,
        'line-dasharray': [2.4, 1.2],
      },
    },
    ...(coverage === null
      ? []
      : coverageLayers(
          coverage,
          theme,
          seg,
          visible,
          dim as DataDrivenPropertyValueSpecification<number>,
        )),
    {
      id: 'sk-rail-line-label',
      type: 'symbol',
      ...lineLabels,
      minzoom: ATLAS_LABEL_TIERS.lineLabel,
      filter: all(visible),
      layout: {
        'symbol-placement': 'line',
        // Sparse along the line, so a code never sits next to a station name every few
        // stations; closer once the map is zoomed in and there is room.
        'symbol-spacing': byZoom([
          [ATLAS_LABEL_TIERS.lineLabel, 560],
          [ATLAS_LABEL_TIERS.lineFullName, 440],
          [15, 340],
        ]),
        'text-max-angle': 35,
        'text-keep-upright': true,
        'icon-image': lineSymbolIconExpression(),
        'icon-size': byZoom([
          [ATLAS_LABEL_TIERS.lineLabel, 0.8],
          [14, 1],
        ]),
        'icon-rotation-alignment': 'viewport',
        'icon-allow-overlap': false,
        'icon-padding': 6,
        // The name sits just off the line, clear of the symbol on it.
        'text-offset': ['case', hasOfficialSymbol(), ['literal', [0, 1.3]], ['literal', [0, 0]]],
        'text-field': lineLabelField(lang),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': byZoom([
          [10, 10],
          [13, 11.5],
          [15, 12.5],
        ]),
        'text-allow-overlap': false,
        'text-optional': true,
        // Keeps clear of station and complex names (those layers are placed first).
        'text-padding': 14,
      },
      paint: {
        'text-color': palette.text,
        'text-halo-color': palette.canvas,
        'text-halo-width': 2,
        'text-opacity': dim as DataDrivenPropertyValueSpecification<number>,
      },
    },
    {
      id: 'sk-complex-ring',
      type: 'circle',
      ...cpx,
      minzoom: 10,
      filter: ['==', ['get', 'hub_key'], ''],
      paint: {
        'circle-color': 'rgba(0,0,0,0)',
        'circle-radius': byZoom([
          [10, 7],
          [14, 14],
        ]),
        'circle-stroke-color': palette.hairlineStrong,
        'circle-stroke-width': 1.2,
      },
    },
    {
      id: 'sk-through',
      type: 'circle',
      ...thr,
      minzoom: ATLAS_LABEL_TIERS.throughMarker,
      paint: {
        'circle-color': palette.canvas,
        'circle-radius': 6,
        'circle-stroke-color': palette.verified,
        'circle-stroke-width': 2,
      },
    },
    ...([1, 2, 3] as const).map(
      (rank): LayerSpecification => ({
        id: `sk-station-r${rank}`,
        type: 'circle',
        ...sta,
        minzoom: ATLAS_LABEL_TIERS.stationDot[rank],
        filter: stationRankFilter(rank),
        paint: {
          'circle-color': palette.surfaceRaised,
          'circle-radius': byZoom([
            [8, rank === 1 ? 3.2 : 2.4],
            [14, rank === 1 ? 6 : 4.6],
          ]),
          'circle-stroke-color': palette.text,
          'circle-stroke-width': rank === 1 ? 1.6 : 1.2,
        },
      }),
    ),
    {
      id: 'sk-station-selected',
      type: 'circle',
      ...sta,
      filter: all(visible, selectedStation),
      paint: {
        'circle-color': palette.accent,
        'circle-radius': byZoom([
          [8, 5],
          [14, 8],
        ]),
        'circle-stroke-color': palette.canvas,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'sk-hub-badge',
      type: 'circle',
      ...cpx,
      filter: ['!=', ['get', 'hub_key'], ''],
      paint: {
        'circle-color': palette.accent,
        'circle-radius': byZoom([
          [6, 9],
          [14, 13],
        ]),
        'circle-stroke-color': palette.canvas,
        'circle-stroke-width': 2.5,
      },
    },
    ...([1, 2, 3] as const).map(
      (rank): LayerSpecification => ({
        id: `sk-station-label-r${rank}`,
        type: 'symbol',
        ...sta,
        minzoom: ATLAS_LABEL_TIERS.stationLabel[rank],
        filter: stationRankFilter(rank, ['!', selectedStationOnly]),
        layout: {
          'text-field': complexAwareStationLabel(lang, palette),
          'text-font': rank === 1 ? ATLAS_BOLD_FONT_STACK : ATLAS_FONT_STACK,
          'text-size': rank === 1 ? 12.5 : rank === 2 ? 11.5 : 10.5,
          // Prefer the right-hand side, but move instead of colliding with a hub label
          // or a neighbour (Phase 1 follow-up §5.8-4).
          'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
          'text-radial-offset': 0.8,
          'text-justify': 'auto',
          'text-line-height': 1.15,
          'text-optional': true,
          'text-padding': 3,
        },
        paint: {
          'text-color': rank === 3 ? palette.textMuted : palette.text,
          'text-halo-color': palette.canvas,
          'text-halo-width': 1.4,
        },
      }),
    ),
    {
      id: 'sk-complex-label',
      type: 'symbol',
      ...cpx,
      minzoom: ATLAS_LABEL_TIERS.majorComplexLabel,
      filter: ['==', ['get', 'hub_key'], ''],
      layout: {
        'text-field': tieredComplexLabel(
          lang,
          palette,
          ATLAS_LABEL_TIERS.minorComplexLabel,
          complexName,
        ),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': 12,
        'text-variable-anchor':
          kantoNames === undefined
            ? ['top', 'bottom', 'left', 'right']
            : [
                'top',
                'bottom',
                'left',
                'right',
                'top-left',
                'top-right',
                'bottom-left',
                'bottom-right',
              ],
        'text-radial-offset': kantoNames === undefined ? 0.9 : 1.55,
        'text-justify': 'auto',
        'text-max-width': 15,
        'text-line-height': 1.2,
        'text-padding': kantoNames === undefined ? 6 : 4,
        'text-optional': true,
      },
      paint: {
        'text-color': palette.text,
        'text-halo-color': palette.canvas,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'sk-hub-badge-text',
      type: 'symbol',
      ...cpx,
      filter: ['!=', ['get', 'hub_key'], ''],
      layout: {
        'text-field': '3D',
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': 10,
        'text-allow-overlap': true,
        // Reserves the badge area, so neighbouring station labels move off the badge.
        'text-padding': 8,
      },
      paint: { 'text-color': palette.accentInk },
    },
    // Hub labels sit above the station labels so they are placed first: station labels
    // then avoid them instead of the other way round (Phase 1 follow-up §5.8-4).
    {
      id: 'sk-hub-label',
      type: 'symbol',
      ...cpx,
      filter: ['!=', ['get', 'hub_key'], ''],
      layout: {
        'text-field': tieredComplexLabel(lang, palette, null, complexName),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': 13,
        'text-anchor': 'top',
        'text-offset': [0, 1.2],
        'text-max-width': 16,
        'text-line-height': 1.2,
        'text-allow-overlap': true,
        'text-padding': 6,
      },
      paint: {
        'text-color': palette.text,
        'text-halo-color': palette.canvas,
        'text-halo-width': 1.6,
      },
    },
    {
      id: 'sk-station-selected-label',
      type: 'symbol',
      ...sta,
      filter: all(visible, selectedStationOnly),
      layout: {
        'text-field': stationLabel(lang, palette),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': 13,
        'text-anchor': 'bottom',
        'text-offset': [0, -1.05],
        'text-allow-overlap': true,
        'text-line-height': 1.15,
      },
      paint: {
        'text-color': palette.text,
        'text-halo-color': palette.canvas,
        'text-halo-width': 1.6,
      },
    },
    // Overview labels must collide with visible station dots as well as each other.
    ...(kantoNames === undefined
      ? []
      : ([1, 2] as const).map(
          (rank): LayerSpecification => ({
            id: `sk-station-dot-space-r${rank}`,
            type: 'symbol',
            ...sta,
            minzoom: ATLAS_LABEL_TIERS.stationDot[rank],
            maxzoom: ATLAS_LABEL_TIERS.operatorChips,
            filter: stationRankFilter(rank),
            layout: {
              'text-field': '●',
              'text-font': ATLAS_FONT_STACK,
              'text-size': rank === 1 ? 12 : 10,
              'text-padding': 1,
              'text-allow-overlap': true,
            },
            paint: { 'text-opacity': 0 },
          }),
        )),
  ];

  return {
    version: 8,
    name: 'SENKIRO Atlas',
    sources: sources(source, attribution, basemap),
    layers,
  };
}

/** Layers a click can hit, highest priority first. */
export const ATLAS_CLICK_LAYERS = [
  'sk-hub-badge',
  'sk-hub-label',
  'sk-complex-label',
  'sk-station-selected',
  'sk-station-r1',
  'sk-station-r2',
  'sk-station-r3',
  'sk-through',
  'sk-complex-ring',
  'sk-rail',
  'sk-shinkansen',
] as const;
