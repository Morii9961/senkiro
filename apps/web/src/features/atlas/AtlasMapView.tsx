/**
 * The MapLibre GL JS v5 engine for SENKIRO Atlas — a lazy chunk (with `maplibre-gl`, its
 * stylesheet and `pmtiles`), never part of the shell entry.
 *
 * Draws the four spec §3.2 layers from the bundle's PMTiles archive through the
 * `pmtiles://` protocol, or from the bundle's `trackGraph` when it has no published tiles.
 * Theme, language, operator filter and URL selection are applied with `setStyle(…, {diff})`;
 * a region switch flies the camera to the new region while the data source is swapped.
 */
import type { AppRegion, AppTheme, Locale } from '@senkiro/contracts';
import kansaiBasemapUrl from '@senkiro/data-kansai/tiles/kansai-basemap.odbl.pmtiles?url';
import kantoBasemapUrl from '@senkiro/data-kansai/tiles/kanto-basemap.odbl.pmtiles?url';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { REGION_PRESETS } from '../../data/regions.ts';
import type { RegionalAtlasBundle } from '../../slots/slots.tsx';
import styles from './atlas.module.css';
import { type AtlasGeoJson, buildAtlasGeoJson, compactKantoComplexNames } from './atlas-geojson.ts';
import { type AtlasIndex, lineBounds } from './atlas-index.ts';
import { ATLAS_EXTRA_MESSAGES } from './atlas-messages.ts';
import { type AtlasHit, type AtlasPick, resolveHits } from './atlas-pick.ts';
import {
  type AtlasCamera,
  type AtlasMapStatus,
  type AtlasPendingChoice,
  normalizeAtlasSelection,
  sameAtlasSelection,
} from './atlas-store.ts';
import {
  ATLAS_BASEMAP_SOURCE,
  ATLAS_CJK_FONT_FAMILIES,
  ATLAS_CLICK_LAYERS,
  type AtlasCoverage,
  type AtlasSelection,
  type AtlasSource,
  absoluteTileUrl,
  BASEMAP_LAYER_IDS,
  buildAtlasStyle,
} from './atlas-style.ts';
import { isOfficialSymbolImage, provideOfficialSymbolImage } from './official-symbol-images.ts';
import { symbolAttributionText } from './official-symbols.ts';

export type { AtlasCamera };

const BASEMAP_URLS: Readonly<Record<AppRegion, string>> = {
  kansai: kansaiBasemapUrl,
  kanto: kantoBasemapUrl,
};

export interface AtlasMapViewProps {
  /** `null` while the region's bundle is loading or unavailable: the map stays, empty. */
  bundle: RegionalAtlasBundle | null;
  index: AtlasIndex | null;
  region: AppRegion;
  theme: AppTheme;
  lang: Locale;
  hiddenOperatorIds: readonly string[];
  selection: AtlasSelection;
  /** What the rail pass on display covers (P4-S4). */
  coverage?: AtlasCoverage | null;
  onStatus: (status: AtlasMapStatus, error?: string) => void;
  onPick: (pick: AtlasPick) => void;
  onChoose?: (choice: AtlasPendingChoice) => void;
  onClearChoice?: () => void;
  initialCamera?: AtlasCamera | null;
  onCameraChange?: (camera: AtlasCamera) => void;
}

const EMPTY_GEOJSON: AtlasGeoJson = {
  rail_segments: { type: 'FeatureCollection', features: [] },
  rail_stations: { type: 'FeatureCollection', features: [] },
  station_complexes: { type: 'FeatureCollection', features: [] },
  through_boundaries: { type: 'FeatureCollection', features: [] },
  rail_line_labels: { type: 'FeatureCollection', features: [] },
};

/** Opt-in flag a test sets before load; the map instance is then put on {@link ATLAS_MAP_GLOBAL}. */
export const ATLAS_DEBUG_GLOBAL = '__SENKIRO_ATLAS_DEBUG__';
export const ATLAS_MAP_GLOBAL = '__SENKIRO_ATLAS_MAP__';

let pmtilesProtocol: Protocol | null = null;

/** Registers `pmtiles://` once per page (MapLibre keeps protocols globally). */
function ensurePmtilesProtocol(): void {
  if (pmtilesProtocol === null) {
    pmtilesProtocol = new Protocol();
    maplibregl.addProtocol('pmtiles', pmtilesProtocol.tile);
  }
}

function regionBounds(region: AppRegion): [[number, number], [number, number]] {
  const { west, south, east, north } = REGION_PRESETS[region].bounds;
  return [
    [west, south],
    [east, north],
  ];
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Keep an automatically framed station clear of the Atlas bottom sheet as its size changes. */
function followStationSheet(
  map: maplibregl.Map,
  host: HTMLElement,
  target: [number, number],
): (() => void) | undefined {
  const shell = host.closest<HTMLElement>('[data-pane][data-module="atlas"]');
  if (shell === null || typeof ResizeObserver === 'undefined') {
    return undefined;
  }
  const layer = shell.querySelector(':scope > main');
  if (layer === null) {
    return undefined;
  }
  const dock = shell.querySelector(':scope > section[data-layout="map"]');
  let sheet: Element | null = null;
  let frame: number | undefined;
  let pending = false;
  let userMoved = false;

  const frameStation = (initial: boolean) => {
    const canvas = host.getBoundingClientRect();
    const panel = sheet?.getBoundingClientRect();
    const bottom = panel?.top ?? canvas.bottom;
    const top = Math.max(canvas.top, dock?.getBoundingClientRect().bottom ?? 0);
    // The mobile sheet spans the map. A desktop side panel keeps the existing camera behavior.
    const hasSheet =
      shell.dataset.module === 'atlas' &&
      panel !== undefined &&
      panel.left <= canvas.left + 1 &&
      panel.right >= canvas.right - 1 &&
      bottom < canvas.bottom &&
      bottom > top;
    const zoom = map.getZoom();
    const inMap = zoom >= 13 && map.getBounds().contains(target);
    if (!hasSheet) {
      if (initial && !inMap) {
        map.easeTo({ center: target, zoom: Math.max(zoom, 13), duration: 800 });
      }
      return;
    }
    const point = map.project(target);
    const margin = Math.min(40, (bottom - top) / 3);
    const y = canvas.top + point.y;
    if (!inMap || y < top + margin || y > bottom - margin) {
      map.easeTo({
        center: target,
        zoom: Math.max(zoom, 13),
        duration: 800,
        // Unlike camera padding, the offset belongs only to this animation.
        offset: [0, (top + bottom - canvas.top - canvas.bottom) / 2],
      });
    }
  };
  const checkWhenStill = () => {
    if (pending && !userMoved && frame === undefined) {
      frame = requestAnimationFrame(() => {
        frame = undefined;
        if (!userMoved && !map.isMoving()) {
          pending = false;
          frameStation(false);
        }
      });
    }
  };
  const schedule = () => {
    pending = true;
    checkWhenStill();
  };
  const stopFollowing = (event: maplibregl.MapEventType['movestart']) => {
    if (event.originalEvent !== undefined) {
      userMoved = true;
    }
  };
  const sizes = new ResizeObserver(schedule);
  const readSheet = () => {
    const current = layer.querySelector(':scope > [role="dialog"][data-side="left"]');
    if (current !== sheet) {
      if (sheet !== null) {
        sizes.unobserve(sheet);
      }
      sheet = current;
      if (sheet !== null) {
        sizes.observe(sheet);
      }
    }
  };
  readSheet();
  frameStation(true);
  if (dock !== null) {
    sizes.observe(dock);
  }
  const drawers = new MutationObserver(() => {
    readSheet();
    schedule();
  });
  drawers.observe(layer, { childList: true });
  map.on('movestart', stopFollowing);
  map.on('moveend', checkWhenStill);
  map.on('resize', schedule);
  return () => {
    map.off('movestart', stopFollowing);
    map.off('moveend', checkWhenStill);
    map.off('resize', schedule);
    drawers.disconnect();
    sizes.disconnect();
    if (frame !== undefined) {
      cancelAnimationFrame(frame);
    }
  };
}

export default function AtlasMapView({
  bundle,
  index,
  region,
  theme,
  lang,
  hiddenOperatorIds,
  selection,
  coverage = null,
  onStatus,
  onPick,
  onChoose,
  onClearChoice,
  initialCamera,
  onCameraChange,
}: AtlasMapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loaded = useRef(false);
  const indexRef = useRef(index);
  indexRef.current = index;
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const lastPointerDownRef = useRef(false);
  const callbacks = useRef({ onStatus, onPick, onChoose, onClearChoice, onCameraChange });
  callbacks.current = { onStatus, onPick, onChoose, onClearChoice, onCameraChange };
  const initialCameraRef = useRef(initialCamera ?? null);
  const skipInitialSelectionRef = useRef(initialCameraRef.current !== null);
  const suppressCameraReportRef = useRef(false);
  const { lineId, stationId, complexId } = selection;
  const selectionRef = useRef<AtlasSelection>({});
  selectionRef.current = normalizeAtlasSelection({
    ...(lineId === undefined ? {} : { lineId }),
    ...(stationId === undefined ? {} : { stationId }),
    ...(complexId === undefined ? {} : { complexId }),
  });

  const source = useMemo<AtlasSource>(() => {
    if (bundle !== null && index !== null && bundle.pmtilesUrl !== '') {
      return { kind: 'pmtiles', url: absoluteTileUrl(bundle.pmtilesUrl, document.baseURI) };
    }
    return {
      kind: 'geojson',
      data: bundle !== null && index !== null ? buildAtlasGeoJson(index) : EMPTY_GEOJSON,
    };
  }, [bundle, index]);

  const attribution = useMemo(
    () =>
      (bundle?.trackGraph.sources ?? [])
        .map((record) => record.attributionText)
        .concat(symbolAttributionText())
        .filter((text) => text.trim() !== '')
        .join(' | '),
    [bundle],
  );

  const basemap = useMemo(
    () =>
      source.kind === 'pmtiles'
        ? {
            url: absoluteTileUrl(BASEMAP_URLS[region], document.baseURI),
            attribution: '© OpenStreetMap contributors',
          }
        : null,
    [source.kind, region],
  );

  const kantoNames = useMemo(
    () =>
      region === 'kanto' && index !== null ? compactKantoComplexNames(index, lang) : undefined,
    [region, index, lang],
  );

  const style = useMemo(
    () =>
      buildAtlasStyle({
        theme,
        lang,
        source,
        hiddenOperatorIds,
        selection: {
          ...(lineId === undefined ? {} : { lineId }),
          ...(stationId === undefined ? {} : { stationId }),
          ...(complexId === undefined ? {} : { complexId }),
        },
        attribution,
        basemap,
        ...(kantoNames === undefined ? {} : { kantoNames }),
        coverage,
      }),
    [
      theme,
      lang,
      source,
      hiddenOperatorIds,
      lineId,
      stationId,
      complexId,
      attribution,
      basemap,
      kantoNames,
      coverage,
    ],
  );
  const latestStyle = useRef(style);
  latestStyle.current = style;
  const initialRegion = useRef(region);
  const initialLang = useRef(lang);

  // Create the map once; everything else is applied to the live instance.
  useEffect(() => {
    const element = container.current;
    if (element === null) {
      return undefined;
    }
    ensurePmtilesProtocol();
    callbacks.current.onStatus('loading');
    const startCamera = initialCameraRef.current;
    skipInitialSelectionRef.current = startCamera !== null;
    const initialView: Pick<
      maplibregl.MapOptions,
      'center' | 'zoom' | 'bounds' | 'fitBoundsOptions'
    > =
      startCamera !== null
        ? {
            center: [startCamera.center[0], startCamera.center[1]],
            zoom: startCamera.zoom,
          }
        : {
            bounds: regionBounds(initialRegion.current),
            fitBoundsOptions: { padding: 32 },
          };
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: element,
        style: latestStyle.current,
        ...initialView,
        minZoom: 5,
        maxZoom: 17,
        maxPitch: 0,
        dragRotate: false,
        pitchWithRotate: false,
        // Bottom-left: the shell's status line owns the bottom-right corner.
        attributionControl: false,
        localIdeographFontFamily: ATLAS_CJK_FONT_FAMILIES[initialLang.current],
      });
    } catch (error) {
      callbacks.current.onStatus('error', errorText(error));
      return undefined;
    }
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
    let userExpandedAttribution = false;
    const attribButton = element.querySelector<HTMLButtonElement>('.maplibregl-ctrl-attrib-button');
    const onAttribClick = () => {
      userExpandedAttribution = true;
    };
    attribButton?.addEventListener('click', onAttribClick);
    const collapseAttribution = () => {
      if (userExpandedAttribution) {
        return;
      }
      const ctrl = element.querySelector('.maplibregl-ctrl-attrib');
      if (ctrl !== null) {
        ctrl.classList.remove('maplibregl-compact-show');
      }
      const btn = element.querySelector('.maplibregl-ctrl-attrib-button');
      if (btn !== null) {
        btn.setAttribute('aria-expanded', 'false');
      }
    };
    collapseAttribution();
    mapRef.current = map;
    // E2E seam: only when a test opted in before the page loaded (Playwright
    // `addInitScript`) is the live map exposed, so it can be queried by geography
    // (`project`, `querySourceFeatures`) instead of hard-coded pixels.
    if (Reflect.get(globalThis, ATLAS_DEBUG_GLOBAL) === true) {
      Reflect.set(globalThis, ATLAS_MAP_GLOBAL, map);
    }
    map.on('load', () => {
      loaded.current = true;
      collapseAttribution();
      callbacks.current.onStatus('ready');
    });
    map.on('styledata', collapseAttribution);
    // Official line symbols (P3.5-W4-S2): registered on demand, so every style the map
    // switches to (theme, language) gets them again.
    map.on('styleimagemissing', (event) => {
      if (isOfficialSymbolImage(event.id)) {
        provideOfficialSymbolImage(map, event.id, () => mapRef.current === map);
      }
    });
    // A listener also stops MapLibre from logging the error to the console itself.
    map.on('error', (event) => {
      const sourceId = (event as { sourceId?: string }).sourceId;
      const msg = errorText(event.error);
      if (sourceId === ATLAS_BASEMAP_SOURCE || msg.includes('basemap.odbl.pmtiles')) {
        // Isolate basemap errors: drop optional basemap layers/source without breaking rail.
        for (const layerId of BASEMAP_LAYER_IDS) {
          if (map.getLayer(layerId) !== undefined) {
            map.removeLayer(layerId);
          }
        }
        if (map.getSource(ATLAS_BASEMAP_SOURCE) !== undefined) {
          map.removeSource(ATLAS_BASEMAP_SOURCE);
        }
        return;
      }
      callbacks.current.onStatus('error', msg);
    });
    const layersAt = (point: maplibregl.Point) => {
      const pad = 6;
      const layers = ATLAS_CLICK_LAYERS.filter((id) => map.getLayer(id) !== undefined);
      return map.queryRenderedFeatures(
        [
          [point.x - pad, point.y - pad],
          [point.x + pad, point.y + pad],
        ],
        { layers: [...layers] },
      );
    };
    const pickAtPoint = (point: maplibregl.Point) => {
      const features = layersAt(point);
      const hits: AtlasHit[] = features.map((feature) => ({
        layerId: feature.layer.id,
        properties: (feature.properties ?? {}) as Record<string, unknown>,
      }));
      const currentIndex = indexRef.current;
      const resolution = resolveHits(hits, {
        zoom: map.getZoom(),
        complexOf: (stationId) => currentIndex?.stations.get(stationId)?.stationComplexId ?? null,
      });
      if (resolution.kind === 'pick') {
        callbacks.current.onClearChoice?.();
        callbacks.current.onPick(resolution.pick);
      } else if (resolution.kind === 'choose') {
        callbacks.current.onChoose?.({
          reason: resolution.reason,
          candidates: resolution.candidates,
        });
      } else {
        callbacks.current.onClearChoice?.();
      }
    };
    map.on('click', (event) => {
      pickAtPoint(event.point);
    });
    map.on('mousemove', (event) => {
      map.getCanvas().style.cursor = layersAt(event.point).length > 0 ? 'pointer' : '';
    });
    const reportCamera = () => {
      if (suppressCameraReportRef.current) {
        return;
      }
      const center = map.getCenter();
      const zoom = map.getZoom();
      if (Number.isFinite(center.lng) && Number.isFinite(center.lat) && Number.isFinite(zoom)) {
        callbacks.current.onCameraChange?.({
          center: [center.lng, center.lat],
          zoom,
          selection: normalizeAtlasSelection(selectionRef.current),
        });
      }
    };
    map.on('moveend', reportCamera);
    return () => {
      if (loaded.current) {
        reportCamera();
      }
      attribButton?.removeEventListener('click', onAttribClick);
      loaded.current = false;
      mapRef.current = null;
      if (Reflect.get(globalThis, ATLAS_MAP_GLOBAL) === map) {
        Reflect.deleteProperty(globalThis, ATLAS_MAP_GLOBAL);
      }
      map.remove();
    };
  }, []);

  // A language switch also swaps the CJK font (Japanese vs Simplified Chinese glyph forms).
  const styledLang = useRef(lang);
  useEffect(() => {
    const map = mapRef.current;
    if (map === null) {
      return;
    }
    if (styledLang.current === lang) {
      map.setStyle(style, { diff: true });
    } else {
      styledLang.current = lang;
      map.setStyle(style, { diff: true, localIdeographFontFamily: ATLAS_CJK_FONT_FAMILIES[lang] });
    }
  }, [style, lang]);

  // Region switch: fly to the region preset while the new source loads.
  const lastRegion = useRef(region);
  useEffect(() => {
    if (lastRegion.current === region) {
      return;
    }
    lastRegion.current = region;
    const map = mapRef.current;
    if (map === null) {
      return;
    }
    if (map.isMoving?.() === true) {
      suppressCameraReportRef.current = true;
      map.stop?.();
      suppressCameraReportRef.current = false;
    }
    map.fitBounds(regionBounds(region), { padding: 32, duration: 1200 });
  }, [region]);

  // Bring a URL selection into view (also restores the view from a shared link).
  useEffect(() => {
    const map = mapRef.current;
    if (map === null || index === null) {
      return undefined;
    }
    if (skipInitialSelectionRef.current) {
      skipInitialSelectionRef.current = false;
      const currentSelection = normalizeAtlasSelection({
        ...(lineId === undefined ? {} : { lineId }),
        ...(stationId === undefined ? {} : { stationId }),
        ...(complexId === undefined ? {} : { complexId }),
      });
      if (sameAtlasSelection(initialCameraRef.current?.selection, currentSelection)) {
        return undefined;
      }
    }
    const target =
      stationId === undefined
        ? complexId === undefined
          ? null
          : (index.complexes.get(complexId)?.coordinates ?? null)
        : (index.stations.get(stationId)?.coordinates ?? null);
    if (target !== null) {
      const host = container.current;
      if (stationId !== undefined && host !== null) {
        const stopFollowing = followStationSheet(map, host, target);
        if (stopFollowing !== undefined) {
          return stopFollowing;
        }
      }
      const bounds = map.getBounds();
      const inView = bounds.contains(target) && map.getZoom() >= 13;
      if (!inView) {
        map.easeTo({ center: target, zoom: Math.max(map.getZoom(), 13), duration: 800 });
      }
      return undefined;
    }
    if (lineId !== undefined) {
      const bounds = lineBounds(index, lineId);
      if (bounds !== null) {
        map.fitBounds(
          [
            [bounds[0], bounds[1]],
            [bounds[2], bounds[3]],
          ],
          { padding: 64, maxZoom: 14, duration: 900 },
        );
      }
    }
    return undefined;
  }, [index, stationId, complexId, lineId]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const map = mapRef.current;
    if (event.key === 'Escape') {
      callbacks.current.onClearChoice?.();
      return;
    }
    if (event.key === 'Tab' || event.key.startsWith('Arrow')) {
      lastPointerDownRef.current = false;
      setKeyboardFocused(true);
    }
    if (event.key !== 'Enter' || map === null) {
      return;
    }
    // Only pick center when focus is on the map wrapper or MapLibre canvas itself.
    const target = event.target as HTMLElement | null;
    if (
      target !== event.currentTarget &&
      target?.classList.contains('maplibregl-canvas') !== true
    ) {
      return;
    }
    event.preventDefault();
    const canvas = map.getCanvas();
    const center = new maplibregl.Point(canvas.clientWidth / 2, canvas.clientHeight / 2);
    const pad = 8;
    const layers = ATLAS_CLICK_LAYERS.filter((id) => map.getLayer(id) !== undefined);
    const features = map.queryRenderedFeatures(
      [
        [center.x - pad, center.y - pad],
        [center.x + pad, center.y + pad],
      ],
      { layers: [...layers] },
    );
    const hits: AtlasHit[] = features.map((feature) => ({
      layerId: feature.layer.id,
      properties: (feature.properties ?? {}) as Record<string, unknown>,
    }));
    const resolution = resolveHits(hits, {
      zoom: map.getZoom(),
      complexOf: (stationId) => indexRef.current?.stations.get(stationId)?.stationComplexId ?? null,
    });
    if (resolution.kind === 'pick') {
      callbacks.current.onClearChoice?.();
      callbacks.current.onPick(resolution.pick);
    } else if (resolution.kind === 'choose') {
      callbacks.current.onChoose?.({
        reason: resolution.reason,
        candidates: resolution.candidates,
      });
    }
  };

  return (
    <div
      className={styles.mapView}
      role="application"
      data-atlas-map=""
      data-atlas-source={source.kind}
      data-atlas-region={region}
      aria-label={ATLAS_EXTRA_MESSAGES[lang].chooser.reticleLabel}
      onPointerDown={() => {
        lastPointerDownRef.current = true;
        setKeyboardFocused(false);
      }}
      onFocus={() => {
        if (!lastPointerDownRef.current) {
          setKeyboardFocused(true);
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setKeyboardFocused(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <div ref={container} className={styles.mapCanvasHost} />
      {keyboardFocused ? (
        <div className={styles.reticle} data-atlas-reticle="" aria-hidden="true" />
      ) : null}
    </div>
  );
}
