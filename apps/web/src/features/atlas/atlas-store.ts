/**
 * Ephemeral Atlas view state (zustand). The URL (`useAppSearch()`) owns what a link must
 * restore — region, station, complex, line, hub. The operator filter and the map engine
 * status are view chrome that is fine to lose on refresh, so they live here.
 */
import type { AppRegion, SkId } from '@senkiro/contracts';
import { create } from 'zustand';
import type { AtlasPick } from './atlas-pick.ts';
import type { AtlasSelection } from './atlas-style.ts';

/** `idle`: nothing to draw (no data source / no bundle for the region). */
export type AtlasMapStatus = 'idle' | 'loading' | 'ready' | 'no-webgl' | 'error';

export interface AtlasCamera {
  center: readonly [number, number];
  zoom: number;
  /** Selection active when this camera was recorded (omitted or `{}` = nothing selected). */
  selection?: AtlasSelection;
}

/** Return a clean `AtlasSelection` containing only defined IDs (empty `{}` when none). */
export function normalizeAtlasSelection(selection?: AtlasSelection): AtlasSelection {
  return {
    ...(selection?.lineId === undefined ? {} : { lineId: selection.lineId }),
    ...(selection?.stationId === undefined ? {} : { stationId: selection.stationId }),
    ...(selection?.complexId === undefined ? {} : { complexId: selection.complexId }),
  };
}

/** Whether two Atlas selections refer to the exact same object (including both empty). */
export function sameAtlasSelection(
  a: AtlasSelection | undefined,
  b: AtlasSelection | undefined,
): boolean {
  return (
    (a?.stationId ?? undefined) === (b?.stationId ?? undefined) &&
    (a?.complexId ?? undefined) === (b?.complexId ?? undefined) &&
    (a?.lineId ?? undefined) === (b?.lineId ?? undefined)
  );
}

export interface AtlasPendingChoice {
  reason: 'overlap' | 'crossing';
  candidates: readonly AtlasPick[];
}

export interface AtlasUiState {
  /** Operator IDs hidden by the filter, per region. Empty = every operator shown. */
  hiddenOperators: Readonly<Record<AppRegion, readonly string[]>>;
  mapStatus: AtlasMapStatus;
  /** Engine error text when `mapStatus === 'error'`. */
  mapError: string | null;
  /** Parent complex remembered when drilling down into a member station. */
  parentComplexId: SkId<'complex'> | null;
  /** Disambiguation candidate list when multiple hits sit under the pointer. */
  pendingChoice: AtlasPendingChoice | null;
  /** Ephemeral camera and leaving selection per region (in memory only) so back-navigation restores zoom/center when returning to the same entity. */
  cameras: Readonly<Record<AppRegion, AtlasCamera | null>>;
  toggleOperator: (region: AppRegion, operatorId: string) => void;
  showOnly: (region: AppRegion, operatorIds: readonly string[], keep: string) => void;
  showAll: (region: AppRegion) => void;
  setMapStatus: (status: AtlasMapStatus, error?: string) => void;
  setParentComplexId: (complexId: SkId<'complex'> | null) => void;
  setPendingChoice: (choice: AtlasPendingChoice | null) => void;
  setCamera: (region: AppRegion, camera: AtlasCamera | null) => void;
  reset: () => void;
}

const INITIAL = {
  hiddenOperators: { kansai: [], kanto: [] },
  mapStatus: 'idle',
  mapError: null,
  parentComplexId: null,
  pendingChoice: null,
  cameras: { kansai: null, kanto: null },
} satisfies Partial<AtlasUiState>;

export const useAtlasUi = create<AtlasUiState>()((set) => ({
  ...INITIAL,
  toggleOperator: (region, operatorId) =>
    set((state) => {
      const hidden = state.hiddenOperators[region];
      const next = hidden.includes(operatorId)
        ? hidden.filter((id) => id !== operatorId)
        : [...hidden, operatorId];
      return { hiddenOperators: { ...state.hiddenOperators, [region]: next } };
    }),
  showOnly: (region, operatorIds, keep) =>
    set((state) => ({
      hiddenOperators: {
        ...state.hiddenOperators,
        [region]: operatorIds.filter((id) => id !== keep),
      },
    })),
  showAll: (region) =>
    set((state) => ({ hiddenOperators: { ...state.hiddenOperators, [region]: [] } })),
  setMapStatus: (mapStatus, error) => set({ mapStatus, mapError: error ?? null }),
  setParentComplexId: (parentComplexId) => set({ parentComplexId }),
  setPendingChoice: (pendingChoice) => set({ pendingChoice }),
  setCamera: (region, camera) =>
    set((state) => ({
      cameras: { ...state.cameras, [region]: camera },
    })),
  reset: () => set(INITIAL),
}));

const EMPTY: ReadonlySet<string> = new Set();

/** Hidden operator IDs for a region as a set (stable while the list is unchanged). */
export function hiddenSet(hidden: readonly string[]): ReadonlySet<string> {
  return hidden.length === 0 ? EMPTY : new Set(hidden);
}
