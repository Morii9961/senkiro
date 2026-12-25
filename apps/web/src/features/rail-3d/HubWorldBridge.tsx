import { formatTemplate } from '@senkiro/ui-kit';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import {
  buildHubWorldSearchPatch,
  type HubWorldBridgeTarget,
  resolveHubWorldBridgeTarget,
} from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import styles from './HubWorldBridge.module.css';
import { useRail3dStore } from './rail-3d-store.ts';
import { captureAtlasReturnSnapshot } from './return-snapshot.ts';

/**
 * Data-driven bridge from any registered in-station platform or verified street exit into the
 * 3D real-world scene, rendered by `HubPanel` above the station explorer.
 * Unregistered hubs and unlisted places stay completely silent (no placeholder button).
 */
export function HubWorldBridge() {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const stationFullscreenActive = useRail3dStore((state) => state.stationFullscreenActive);
  if (stationFullscreenActive) {
    return null;
  }
  const target = resolveHubWorldBridgeTarget(search.hub, search.selection);
  if (target === null) {
    return null;
  }
  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang].shinjukuBridge;

  const enterWorld = (resolved: HubWorldBridgeTarget) => {
    // Opened from a link, there is no map to go back to yet: leaving 3D should end at this one.
    if (useRail3dStore.getState().returnSnapshot === null) {
      captureAtlasReturnSnapshot(search);
    }
    update(buildHubWorldSearchPatch(resolved));
  };

  if (target.kind === 'exit') {
    const label = target.exit.label[search.lang];
    return search.stepFree === true && !target.exit.eligibleForStepFreeMode ? (
      <p className={styles.note} data-hub-exit-blocked={target.exit.placeId}>
        {formatTemplate(copy.streetExitStepFreeBlocked, { exit: label })}
      </p>
    ) : (
      <div className={styles.row}>
        <span className={styles.place}>{label}</span>
        <button
          type="button"
          className={styles.enter}
          data-hub-street-exit={target.exit.placeId}
          onClick={() => enterWorld(target)}
        >
          {copy.enterStreet}
        </button>
      </div>
    );
  }
  return (
    <div className={styles.row}>
      <span className={styles.place}>{target.place.label[search.lang]}</span>
      <button
        type="button"
        className={styles.enter}
        data-station-enter-world={target.place.placeId}
        onClick={() => enterWorld(target)}
      >
        {copy.enterPlatform}
      </button>
    </div>
  );
}
