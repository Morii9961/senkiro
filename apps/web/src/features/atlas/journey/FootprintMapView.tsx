/**
 * The full-screen footprint map (P3.5-W4-S5) — a lazy chunk with `maplibre-gl` and
 * `pmtiles`. Over the all-Japan display layer (`@senkiro/data-japan`) it draws both
 * catalogued regions at once, lights ridden segments strictly by
 * segment ID, and flies to whichever area or line the panel asks for.
 */
import type { AppTheme, Locale, SkId, TrackGraph } from '@senkiro/contracts';
import { JAPAN_NATIONAL_SOURCES } from '@senkiro/data-japan';
import japanNationalUrl from '@senkiro/data-japan/tiles/japan-national.pmtiles?url';
import kansaiBasemapUrl from '@senkiro/data-kansai/tiles/kansai-basemap.odbl.pmtiles?url';
import kantoBasemapUrl from '@senkiro/data-kansai/tiles/kanto-basemap.odbl.pmtiles?url';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { useEffect, useMemo, useRef } from 'react';
import styles from './footprint.module.css';
import { FOOTPRINT_DEBUG_GLOBAL, FOOTPRINT_MAP_GLOBAL } from './footprint-debug.ts';
import type { FootprintRegionId } from './footprint-scopes.ts';
import {
  buildFootprintLabelGeoJson,
  buildFootprintRailGeoJson,
  buildFootprintStyle,
  FOOTPRINT_CLICK_LAYERS,
  FOOTPRINT_PREFECTURE_FILL_LAYER,
} from './footprint-style.ts';

const BASEMAPS: readonly { id: string; region: FootprintRegionId; url: string }[] = [
  { id: 'fp-basemap-kansai', region: 'kansai', url: kansaiBasemapUrl },
  { id: 'fp-basemap-kanto', region: 'kanto', url: kantoBasemapUrl },
];

/** `pmtiles://` is registered once per page; Atlas registers its own the same way. */
let protocolRegistered = false;
function ensurePmtilesProtocol(): void {
  if (!protocolRegistered) {
    try {
      maplibregl.addProtocol('pmtiles', new Protocol().tile);
    } catch {
      // Already registered by the Atlas map in this page.
    }
    protocolRegistered = true;
  }
}

export interface FootprintCameraTarget {
  /** Changes whenever the panel asks for a jump, even to the same frame. */
  readonly key: number;
  readonly bounds: [[number, number], [number, number]];
}

export interface FootprintMapViewProps {
  readonly graphs: readonly { region: FootprintRegionId; graph: TrackGraph }[];
  readonly litSegmentIds: ReadonlySet<SkId<'segment'>>;
  readonly selectedLineId: SkId<'line'> | null;
  readonly selectedSegmentId: SkId<'segment'> | null;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly camera: FootprintCameraTarget;
  /** Room the floating panel takes, so a jump frames the area beside it. */
  readonly padding: { top: number; right: number; bottom: number; left: number };
  readonly label: string;
  /** Prefectures whose region has station data (no grey “not collected” fill). */
  readonly collectedPrefectureCodes: readonly string[];
  readonly onSelectSegment: (segmentId: SkId<'segment'> | null) => void;
  /** A click that hit no catalogued segment: the prefecture under it, if any. */
  readonly onSelectArea: (prefectureCode: string | null) => void;
  readonly onStatus: (status: 'loading' | 'ready' | 'error') => void;
}

const CJK_FONTS: Readonly<Record<Locale, string>> = {
  ja: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP", sans-serif',
  en: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP", sans-serif',
  'zh-CN': '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Hiragino Sans GB", sans-serif',
};

export default function FootprintMapView({
  graphs,
  litSegmentIds,
  selectedLineId,
  selectedSegmentId,
  theme,
  lang,
  camera,
  padding,
  label,
  collectedPrefectureCodes,
  onSelectSegment,
  onSelectArea,
  onStatus,
}: FootprintMapViewProps) {
  const container = useRef<HTMLElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const callbacks = useRef({ onSelectSegment, onSelectArea, onStatus });
  callbacks.current = { onSelectSegment, onSelectArea, onStatus };
  const paddingRef = useRef(padding);
  paddingRef.current = padding;
  const initialCamera = useRef(camera);
  const initialLang = useRef(lang);

  const regions = useMemo(() => graphs.map(({ region }) => region), [graphs]);
  const style = useMemo(
    () =>
      buildFootprintStyle({
        theme,
        rail: buildFootprintRailGeoJson(graphs, litSegmentIds, selectedLineId),
        labels: buildFootprintLabelGeoJson(lang),
        national: {
          url: new URL(japanNationalUrl, document.baseURI).href,
          attribution: JAPAN_NATIONAL_SOURCES.map((record) => record.attributionText).join(' | '),
        },
        collectedPrefectureCodes,
        selectedSegmentId,
        lineSelected: selectedLineId !== null,
        basemaps: BASEMAPS.filter(({ region }) => regions.includes(region)).map(({ id, url }) => ({
          id,
          url: new URL(url, document.baseURI).href,
        })),
        railAttribution: [
          ...new Set(
            graphs.flatMap(({ graph }) =>
              graph.sources.map((record) => record.attributionText.trim()),
            ),
          ),
        ]
          .filter((text) => text !== '')
          .join(' | '),
      }),
    [
      theme,
      graphs,
      litSegmentIds,
      selectedLineId,
      selectedSegmentId,
      lang,
      regions,
      collectedPrefectureCodes,
    ],
  );
  const latestStyle = useRef(style);
  latestStyle.current = style;

  useEffect(() => {
    const element = container.current;
    if (element === null) {
      return undefined;
    }
    ensurePmtilesProtocol();
    callbacks.current.onStatus('loading');
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: element,
        style: latestStyle.current,
        bounds: initialCamera.current.bounds,
        fitBoundsOptions: { padding: paddingRef.current },
        minZoom: 3,
        maxZoom: 16,
        maxPitch: 0,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: false,
        localIdeographFontFamily: CJK_FONTS[initialLang.current],
      });
    } catch {
      callbacks.current.onStatus('error');
      return undefined;
    }
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    // The long source list starts folded (as on the Atlas map) until the reader opens it.
    let attributionOpened = false;
    element.querySelector('.maplibregl-ctrl-attrib-button')?.addEventListener('click', () => {
      attributionOpened = true;
    });
    const foldAttribution = () => {
      if (!attributionOpened) {
        element
          .querySelector('.maplibregl-ctrl-attrib')
          ?.classList.remove('maplibregl-compact-show');
      }
    };
    foldAttribution();
    map.on('styledata', foldAttribution);
    mapRef.current = map;
    if (Reflect.get(globalThis, FOOTPRINT_DEBUG_GLOBAL) === true) {
      Reflect.set(globalThis, FOOTPRINT_MAP_GLOBAL, map);
    }
    map.on('load', () => {
      foldAttribution();
      callbacks.current.onStatus('ready');
    });
    map.on('error', (event) => {
      const sourceId = (event as { sourceId?: string }).sourceId ?? '';
      const message = event.error instanceof Error ? event.error.message : String(event.error);
      const optional =
        sourceId.startsWith('fp-basemap') ||
        sourceId === 'fp-national' ||
        message.includes('basemap.odbl.pmtiles') ||
        message.includes('japan-national');
      if (optional) {
        // The OSM basemaps and the all-Japan display layer are optional: drop the failing
        // source's layers and keep the catalogued track.
        for (const layer of map.getStyle().layers) {
          const from = 'source' in layer ? layer.source : undefined;
          if (sourceId === '' ? from !== 'fp-rail' && from !== undefined : from === sourceId) {
            if (from !== 'fp-scope-labels') {
              map.removeLayer(layer.id);
            }
          }
        }
        return;
      }
      callbacks.current.onStatus('error');
    });
    const hitAt = (point: maplibregl.Point) => {
      const layers = FOOTPRINT_CLICK_LAYERS.filter((id) => map.getLayer(id) !== undefined);
      const features = map.queryRenderedFeatures(
        [
          [point.x - 6, point.y - 6],
          [point.x + 6, point.y + 6],
        ],
        { layers: [...layers] },
      );
      const ranked = [...features].sort(
        (a, b) =>
          FOOTPRINT_CLICK_LAYERS.indexOf(a.layer.id as (typeof FOOTPRINT_CLICK_LAYERS)[number]) -
          FOOTPRINT_CLICK_LAYERS.indexOf(b.layer.id as (typeof FOOTPRINT_CLICK_LAYERS)[number]),
      );
      const id = ranked[0]?.properties?.id;
      return typeof id === 'string' ? (id as SkId<'segment'>) : null;
    };
    const areaAt = (point: maplibregl.Point): string | null => {
      if (map.getLayer(FOOTPRINT_PREFECTURE_FILL_LAYER) === undefined) {
        return null;
      }
      const code = map.queryRenderedFeatures(point, {
        layers: [FOOTPRINT_PREFECTURE_FILL_LAYER],
      })[0]?.properties?.code;
      return typeof code === 'string' ? code : null;
    };
    map.on('click', (event) => {
      const segment = hitAt(event.point);
      if (segment !== null) {
        callbacks.current.onSelectSegment(segment);
        return;
      }
      callbacks.current.onSelectSegment(null);
      callbacks.current.onSelectArea(areaAt(event.point));
    });
    map.on('mousemove', (event) => {
      map.getCanvas().style.cursor = hitAt(event.point) === null ? '' : 'pointer';
    });
    return () => {
      mapRef.current = null;
      if (Reflect.get(globalThis, FOOTPRINT_MAP_GLOBAL) === map) {
        Reflect.deleteProperty(globalThis, FOOTPRINT_MAP_GLOBAL);
      }
      map.remove();
    };
  }, []);

  useEffect(() => {
    mapRef.current?.setStyle(style, { diff: true, localIdeographFontFamily: CJK_FONTS[lang] });
  }, [style, lang]);

  const firstCamera = useRef(true);
  useEffect(() => {
    if (firstCamera.current) {
      firstCamera.current = false;
      return;
    }
    mapRef.current?.fitBounds(camera.bounds, {
      padding: paddingRef.current,
      duration: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 700,
    });
  }, [camera]);

  return (
    <section ref={container} className={styles.map} aria-label={label} data-footprint-map="" />
  );
}
