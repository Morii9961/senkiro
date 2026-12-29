import type { SkId } from '@senkiro/contracts';
import { applySearchPatch, type SearchPatch, type WebSearchParams } from '../../app/search.ts';
import { presetCenter, REGION_PRESETS } from '../../data/regions.ts';
import { useShellUi } from '../../state/ui-store.ts';
import { normalizeAtlasSelection, useAtlasUi } from '../atlas/atlas-store.ts';
import {
  buildHubWorldSearchPatch,
  type HubWorldBridgeTarget,
  isTokyoSandboxCorridor,
  SHIN_OKUBO_STATION_ID,
} from './coverage.ts';
import { type StoredAtlasSnapshot, useRail3dStore } from './rail-3d-store.ts';
import { getWorldCorridor } from './world-corridors.ts';

const ATLAS_MAP_GLOBAL = '__SENKIRO_ATLAS_MAP__';

interface LiveMapLike {
  getCenter?: () => { lng: number; lat: number };
  getZoom?: () => number;
}

function readLiveMapCamera(): { center: readonly [number, number]; zoom: number } | null {
  const map = Reflect.get(globalThis, ATLAS_MAP_GLOBAL) as LiveMapLike | undefined;
  if (!map || typeof map.getCenter !== 'function' || typeof map.getZoom !== 'function') {
    return null;
  }
  const center = map.getCenter();
  const zoom = map.getZoom();
  if (Number.isFinite(center.lng) && Number.isFinite(center.lat) && Number.isFinite(zoom)) {
    return { center: [center.lng, center.lat], zoom };
  }
  return null;
}

/**
 * Capture the exact 2D Atlas state before entering the 3D corridor so Back / Esc / Close /
 * Error recovery can restore URL, map center (<= 1 CSS px), zoom (<= 0.01), operator filter,
 * parent complex, and DOM focus through one unified channel.
 */
export function captureAtlasReturnSnapshot(
  search: WebSearchParams,
  options: {
    readonly allOperatorIds?: readonly SkId<'operator'>[];
    readonly focusId?: string | null;
  } = {},
): StoredAtlasSnapshot {
  const atlasUi = useAtlasUi.getState();
  const shellUi = useShellUi.getState();
  const live = readLiveMapCamera();
  const storedCam = atlasUi.cameras[search.region];
  const preset = presetCenter(REGION_PRESETS[search.region]);
  const center: readonly [number, number] = live?.center ??
    storedCam?.center ?? [preset.lon, preset.lat];
  const zoom = live?.zoom ?? storedCam?.zoom ?? 12;
  const hiddenOperators = [...atlasUi.hiddenOperators[search.region]];
  const operatorIds = (options.allOperatorIds ?? []).filter((id) => !hiddenOperators.includes(id));
  const url =
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

  const snapshot: StoredAtlasSnapshot = {
    url,
    region: search.region,
    search: applySearchPatch(search, {
      corridor: undefined,
      sceneVersion: undefined,
      camera: undefined,
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    }),
    center,
    zoom,
    operatorIds,
    hiddenOperators,
    stationId: search.station ?? null,
    complexId: search.complex ?? null,
    parentComplexId: atlasUi.parentComplexId,
    panelOpen: shellUi.panelOpen,
    focusId: options.focusId ?? null,
  };

  useRail3dStore.getState().setReturnSnapshot(snapshot);
  return snapshot;
}

/** Leaves a station view for the same platform, or the street at an exit, in the 3D world. */
export function enterWorldFromHub(
  target: HubWorldBridgeTarget,
  search: WebSearchParams,
  update: (patch: SearchPatch) => void,
): void {
  const store = useRail3dStore.getState();
  // Opened from a link, there is no map to go back to yet: leaving 3D should end at this one.
  if (store.returnSnapshot === null) {
    captureAtlasReturnSnapshot(search);
  }
  store.setStationFullscreenActive(false);
  store.setStartAnchorId(target.kind === 'platform' ? target.place.anchorId : null);
  update(buildHubWorldSearchPatch(target));
}

/**
 * Unified restoration channel for Esc, Close, Back, HubPanel exit, and Degradation fallback.
 * Restores stored Atlas camera, operator filter, parent complex, URL search state, and focus.
 * When opened from a direct deep link with no snapshot, returns safely to Shin-Okubo station, or
 * to the map of the region that the linked `corridor` is in.
 */
export function restoreAtlasSnapshot(
  update: (patch: SearchPatch, options?: { replace?: boolean }) => void,
  options: {
    readonly bumpMapRemount?: boolean;
    readonly replace?: boolean;
    readonly corridor?: string | undefined;
  } = {},
): void {
  const railStore = useRail3dStore.getState();
  const snapshot = railStore.returnSnapshot;
  const atlasUi = useAtlasUi.getState();
  const shellUi = useShellUi.getState();

  if (snapshot === null) {
    // Deep link with no in-memory snapshot: fall back cleanly to the legal departure station.
    railStore.setSavedPlayback(null);
    shellUi.setPanelOpen(true);
    const linked = isTokyoSandboxCorridor(options.corridor)
      ? null
      : getWorldCorridor(options.corridor);
    update(
      {
        ...(linked === null
          ? { region: 'kanto' as const, station: SHIN_OKUBO_STATION_ID }
          : { ...(linked.region === null ? {} : { region: linked.region }), station: undefined }),
        module: 'atlas',
        complex: undefined,
        line: undefined,
        corridor: undefined,
        sceneVersion: undefined,
        camera: undefined,
        hub: undefined,
        level: undefined,
        selection: undefined,
        hubFrom: undefined,
        hubTo: undefined,
        trackNumber: undefined,
      },
      { replace: options.replace ?? false },
    );
    return;
  }

  // Restore exact operator filter, parent complex, and camera before navigation.
  useAtlasUi.setState((state) => ({
    hiddenOperators: {
      ...state.hiddenOperators,
      [snapshot.region]: [...snapshot.hiddenOperators],
    },
    parentComplexId: snapshot.parentComplexId,
    cameras: {
      ...state.cameras,
      [snapshot.region]: {
        center: snapshot.center,
        zoom: snapshot.zoom,
        selection: normalizeAtlasSelection({
          ...(snapshot.search.line === undefined ? {} : { lineId: snapshot.search.line }),
          ...(snapshot.search.station === undefined ? {} : { stationId: snapshot.search.station }),
          ...(snapshot.search.complex === undefined ? {} : { complexId: snapshot.search.complex }),
        }),
      },
    },
  }));

  if (snapshot.panelOpen !== null) {
    shellUi.setPanelOpen(snapshot.panelOpen);
  }
  if (options.bumpMapRemount) {
    railStore.bumpMapRestoreVersion();
  }

  const focusId = snapshot.focusId;
  railStore.setReturnSnapshot(null);
  railStore.setSavedPlayback(null);

  update(
    {
      region: snapshot.region,
      module: 'atlas',
      station: snapshot.search.station,
      complex: snapshot.search.complex,
      line: snapshot.search.line,
      corridor: undefined,
      sceneVersion: undefined,
      camera: undefined,
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    },
    { replace: options.replace ?? false },
  );

  // Restore DOM focus asynchronously after Atlas entry remounts.
  if (focusId && typeof document !== 'undefined') {
    const restoreFocus = () => {
      const target = document.querySelector<HTMLElement>(
        `[data-rail-3d-focus="${CSS.escape(focusId)}"]`,
      );
      target?.focus({ preventScroll: true });
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(restoreFocus));
    } else {
      setTimeout(restoreFocus, 0);
    }
  }
  void atlasUi;
}
