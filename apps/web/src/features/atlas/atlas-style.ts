/**
 * Offline MapLibre style for SENKIRO Atlas (spec §3.2 layers).
 *
 * - Pure vector, no basemap tiles, no glyph server and no sprite: with no `glyphs` URL
 *   MapLibre v5 draws every label locally (TinySDF) from system fonts, so the map renders
 *   completely offline in zh-CN / ja / en.
 * - Colours mirror `@senkiro/ui-kit` tokens for the washi-light and graphite-dark themes
 *   (kept in sync by a unit test). Line identity colours colour the line strokes only.
 * - Parallel lines are offset by `corridor_slot`; shinkansen draws as a double line with a
 *   dashed core; station labels appear by `importance_rank` (z8 / z10 / z12); complexes
 *   with an in-station model get a 3D hub badge.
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
  SourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import { type AtlasGeoJson, MAX_COMPLEX_OPERATOR_SLOTS } from './atlas-geojson.ts';
import { MEMBER_ZOOM } from './atlas-pick.ts';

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
    canvas: '#181c22',
    surface: '#262b33',
    surfaceRaised: '#2e343d',
    text: '#eef1f5',
    textMuted: '#b4bcc8',
    textSubtle: '#8c95a3',
    hairlineStrong: 'rgb(238 241 245 / 0.3)',
    accent: '#ff8a65',
    accentInk: '#15181d',
    verified: '#7fd6a8',
  },
  light: {
    canvas: '#f4f1ea',
    surface: '#fbfaf6',
    surfaceRaised: '#ffffff',
    text: '#23272e',
    textMuted: '#4f5662',
    textSubtle: '#6b7280',
    hairlineStrong: 'rgb(35 39 46 / 0.32)',
    accent: '#b8432a',
    accentInk: '#ffffff',
    verified: '#1f7a4d',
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

export interface AtlasStyleOptions {
  theme: AppTheme;
  lang: Locale;
  source: AtlasSource;
  hiddenOperatorIds: readonly string[];
  selection: AtlasSelection;
  /** Attribution text from the bundle's source records. */
  attribution: string;
  /** Optional isolated ODbL vector basemap archive (`*-basemap.odbl.pmtiles`). */
  basemap?: AtlasBasemapOptions | null;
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
 * Station label that stays hidden for members of any station complex below
 * {@link MEMBER_ZOOM} (15), unless that specific station is selected. At z >= 15 every
 * member station reveals its own name and code.
 */
function complexAwareStationLabel(
  lang: Locale,
  palette: AtlasPalette,
  selectedStationOnly: ExpressionSpecification,
): ExpressionSpecification {
  const label = stationLabel(lang, palette);
  return [
    'step',
    ['zoom'],
    [
      'case',
      ['all', ['!=', ['get', 'complex_id'], ''], ['!', selectedStationOnly]],
      ['format', '', {}],
      label,
    ],
    MEMBER_ZOOM,
    label,
  ];
}

function lineLabelField(lang: Locale): ExpressionSpecification {
  const full = labelExpression(lang);
  const prefixed: ExpressionSpecification = [
    'case',
    ['all', ['!=', ['get', 'line_code'], ''], ['==', ['index-of', ['get', 'line_code'], full], -1]],
    ['concat', ['get', 'line_code'], ' ', full],
    full,
  ];
  return [
    'step',
    ['zoom'],
    ['case', ['!=', ['get', 'line_code'], ''], ['get', 'line_code'], full],
    11.5,
    prefixed,
  ];
}

function complexLabel(lang: Locale, palette: AtlasPalette): ExpressionSpecification {
  const opField = lang === 'zh-CN' ? 'zh_cn' : lang === 'ja' ? 'ja' : 'en';
  const parts: unknown[] = [labelExpression(lang), {}];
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
        'text-field': labelExpression(lang),
        'text-font': ATLAS_FONT_STACK,
        'text-size': ['match', ['get', 'place_class'], 'city', 12, 'town', 10.5, 9.5],
        'text-optional': true,
        'text-padding': 8,
      },
      paint: {
        'text-color': bm.placeText,
        'text-halo-color': palette.canvas,
        'text-halo-width': 1.2,
      },
    },
  ];
}

export function buildAtlasStyle(options: AtlasStyleOptions): StyleSpecification {
  const { theme, lang, source, hiddenOperatorIds, selection, attribution, basemap } = options;
  const palette = ATLAS_PALETTES[theme];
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
        'line-color': lineColor(palette),
        'line-width': width,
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
        'line-color': lineColor(palette),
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
    {
      id: 'sk-rail-line-label',
      type: 'symbol',
      ...lineLabels,
      minzoom: 10,
      filter: all(visible),
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 320,
        'text-max-angle': 35,
        'text-keep-upright': true,
        'text-field': lineLabelField(lang),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': byZoom([
          [10, 10],
          [13, 11.5],
          [15, 12.5],
        ]),
        'text-allow-overlap': false,
        'text-optional': true,
        'text-padding': 6,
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
      minzoom: 10,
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
        minzoom: rank === 1 ? 8 : rank === 2 ? 10 : 12,
        filter: all(visible, ['==', ['to-number', ['get', 'importance_rank'], 3], rank]),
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
        minzoom: rank === 1 ? 9 : rank === 2 ? 11 : 13,
        filter: all(visible, ['==', ['to-number', ['get', 'importance_rank'], 3], rank]),
        layout: {
          'text-field': complexAwareStationLabel(lang, palette, selectedStationOnly),
          'text-font': rank === 1 ? ATLAS_BOLD_FONT_STACK : ATLAS_FONT_STACK,
          'text-size': rank === 1 ? 12.5 : rank === 2 ? 11.5 : 10.5,
          // Prefer the right-hand side, but move instead of colliding with a hub label
          // or a neighbour (Phase 1 follow-up §5.8-4).
          'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
          'text-radial-offset': 0.8,
          'text-justify': 'auto',
          'text-line-height': 1.15,
          'text-optional': true,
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
      minzoom: 10,
      filter: ['==', ['get', 'hub_key'], ''],
      layout: {
        'text-field': complexLabel(lang, palette),
        'text-font': ATLAS_BOLD_FONT_STACK,
        'text-size': 12,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 0.9,
        'text-justify': 'auto',
        'text-max-width': 15,
        'text-line-height': 1.2,
        'text-padding': 4,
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
        'text-field': complexLabel(lang, palette),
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
