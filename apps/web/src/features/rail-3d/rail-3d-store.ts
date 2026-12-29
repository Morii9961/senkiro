import type { AppRegion, AtlasReturnSnapshot, RailSceneCamera, SkId } from '@senkiro/contracts';
import { create } from 'zustand';
import type { WebSearchParams } from '../../app/search.ts';

export type Rail3dLightingPreset = 'noon' | 'sunset' | 'blue_hour' | 'night';
export type Rail3dQualityTier = 'compat' | 'default' | 'high';
export type Rail3dSideWindowSide = 'left' | 'right';
export type Rail3dFaultInjection =
  | 'webgl2_unavailable'
  | 'context_lost'
  | 'version_incompatible'
  | 'bad_tile'
  | 'missing_model'
  | 'runtime_error';

export interface StoredAtlasSnapshot extends AtlasReturnSnapshot {
  readonly region: AppRegion;
  readonly search: WebSearchParams;
  readonly hiddenOperators: readonly string[];
  readonly parentComplexId: SkId<'complex'> | null;
  readonly panelOpen: boolean | null;
}

export interface SavedCorridorPlayback {
  readonly corridorId: string;
  readonly scriptTimeMs: number;
  readonly camera: RailSceneCamera;
  readonly sideWindowSide: Rail3dSideWindowSide;
  readonly lightingPreset: Rail3dLightingPreset;
  readonly qualityTier: Rail3dQualityTier;
  readonly paused: boolean;
}

export interface Rail3dStoreState {
  readonly returnSnapshot: StoredAtlasSnapshot | null;
  readonly savedPlayback: SavedCorridorPlayback | null;
  /** Incremented when restoring Atlas over a mounted MapCanvas so MapLibre jumps cleanly. */
  readonly mapRestoreVersion: number;
  /** Optional fault injection for deterministic isolation tests. */
  readonly injectedFault: Rail3dFaultInjection | null;
  /** One-shot flag: open `<StationExplorer />` directly in fullscreen when arriving from 3D world. */
  readonly openStationFullscreen: boolean;
  /** True while `<StationExplorer />` is currently showing its top-layer fullscreen modal. */
  readonly stationFullscreenActive: boolean;
  /** One-shot: station of the 3D world to arrive at, coming from its platform in a station view. */
  readonly startAnchorId: string | null;
  setReturnSnapshot: (snapshot: StoredAtlasSnapshot | null) => void;
  setSavedPlayback: (playback: SavedCorridorPlayback | null) => void;
  bumpMapRestoreVersion: () => void;
  setInjectedFault: (fault: Rail3dFaultInjection | null) => void;
  setOpenStationFullscreen: (open: boolean) => void;
  setStationFullscreenActive: (active: boolean) => void;
  setStartAnchorId: (anchorId: string | null) => void;
  reset: () => void;
}

const INITIAL = {
  returnSnapshot: null,
  savedPlayback: null,
  mapRestoreVersion: 0,
  injectedFault: null,
  openStationFullscreen: false,
  stationFullscreenActive: false,
  startAnchorId: null,
} as const;

export const useRail3dStore = create<Rail3dStoreState>()((set) => ({
  ...INITIAL,
  setReturnSnapshot: (returnSnapshot) => set({ returnSnapshot }),
  setSavedPlayback: (savedPlayback) => set({ savedPlayback }),
  bumpMapRestoreVersion: () => set((state) => ({ mapRestoreVersion: state.mapRestoreVersion + 1 })),
  setInjectedFault: (injectedFault) => set({ injectedFault }),
  setOpenStationFullscreen: (openStationFullscreen) => set({ openStationFullscreen }),
  setStationFullscreenActive: (stationFullscreenActive) => set({ stationFullscreenActive }),
  setStartAnchorId: (startAnchorId) => set({ startAnchorId }),
  reset: () => set({ ...INITIAL }),
}));
