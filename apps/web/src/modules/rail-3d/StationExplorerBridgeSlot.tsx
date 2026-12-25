/**
 * Lazy-loaded `<StationExplorer />` slot bridge:
 * - Opens `<StationExplorer />` directly in fullscreen mode (preserving all-floors expanded)
 *   whenever the user arrives from the 3D real-world scene (via button or platform stairs).
 * - Surfaces the native "进入该站台 3D 实景" return action inside fullscreen header & platform details.
 */
import type { StationHubDataset, StationPlace } from '@senkiro/contracts';
import { StationExplorer } from '@senkiro/station-3d';
import { use, useCallback, useEffect, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import {
  buildHubWorldSearchPatch,
  getHubWorldBridge,
  isHubPlaceEligibleForWorld,
  resolveHubWorldBridgeTarget,
} from '../../features/rail-3d/coverage.ts';
import { useRail3dStore } from '../../features/rail-3d/rail-3d-store.ts';
import { captureAtlasReturnSnapshot } from '../../features/rail-3d/return-snapshot.ts';
import { loadHubDataset, type TrackedPromise } from '../../slots/adapters/station-explorer.tsx';
import type { StationExplorerSlotProps } from '../../slots/slots.tsx';

export function StationExplorerBridgeSlot(props: StationExplorerSlotProps) {
  const pending = loadHubDataset(props.hub);
  if (pending === null) {
    throw new Error(`No in-station dataset is published for hub "${props.hub}".`);
  }
  return <HubStationExplorerBridge {...props} pending={pending} />;
}

function HubStationExplorerBridge({
  pending,
  hub,
  lang,
  theme,
  level,
  selection,
  stepFree,
  onLevelChange,
  onSelectionChange,
  onStepFreeChange,
  onNavigateExternalLine,
  routeFromId,
  routeToId,
}: StationExplorerSlotProps & { pending: TrackedPromise<StationHubDataset> }) {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const bridge = getHubWorldBridge(hub);
  const [startFullscreen] = useState(
    () => bridge !== null && useRail3dStore.getState().openStationFullscreen,
  );

  useEffect(() => {
    if (startFullscreen) {
      useRail3dStore.getState().setOpenStationFullscreen(false);
    }
    return () => {
      useRail3dStore.getState().setStationFullscreenActive(false);
    };
  }, [startFullscreen]);

  const canEnterPlatform3d = useCallback(
    (place: StationPlace): boolean => isHubPlaceEligibleForWorld(hub, place.id, stepFree),
    [hub, stepFree],
  );

  const onEnterPlatform3d = useCallback(
    (placeId: string) => {
      const target = resolveHubWorldBridgeTarget(hub, placeId);
      if (target === null) {
        return;
      }
      if (useRail3dStore.getState().returnSnapshot === null) {
        captureAtlasReturnSnapshot(search);
      }
      useRail3dStore.getState().setStationFullscreenActive(false);
      update(buildHubWorldSearchPatch(target));
    },
    [hub, search, update],
  );

  const dataset =
    pending.status === 'fulfilled' && pending.value !== undefined
      ? pending.value
      : use<StationHubDataset>(pending as Promise<StationHubDataset>);

  return (
    <StationExplorer
      dataset={dataset}
      locale={lang}
      theme={theme}
      level={level}
      onLevelChange={onLevelChange}
      selectedId={selection}
      onSelect={onSelectionChange}
      stepFree={stepFree}
      onStepFreeChange={onStepFreeChange}
      {...(onNavigateExternalLine === undefined ? {} : { onNavigateExternalLine })}
      routeFromId={routeFromId ?? null}
      routeToId={routeToId ?? null}
      defaultFullscreen={startFullscreen}
      onFullscreenChange={(active) => useRail3dStore.getState().setStationFullscreenActive(active)}
      {...(bridge !== null
        ? {
            onEnterPlatform3d,
            canEnterPlatform3d,
            platform3dDefaultPlaceId: bridge.defaultPlatformPlaceId,
          }
        : {})}
    />
  );
}
