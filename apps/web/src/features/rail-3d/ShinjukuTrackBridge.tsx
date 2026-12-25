import { formatTemplate } from '@senkiro/ui-kit';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import {
  getVerifiedShinjukuExit,
  SHINJUKU_PLATFORM_13_14_ID,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
  TOKYO_CORE_SANDBOX_SCENE_VERSION,
} from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import { useRail3dStore } from './rail-3d-store.ts';
import { captureAtlasReturnSnapshot } from './return-snapshot.ts';
import styles from './ShinjukuTrackBridge.module.css';

/**
 * The way from a place inside Shinjuku Station into the 3D world, shown by `HubPanel` right above
 * the station explorer while a place the world also has is selected:
 *
 * - the 13/14 platform, where the world's train stops at track 14;
 * - the street exits verified in W0-S2, following the step-free rule. Underground malls have none.
 */
export function ShinjukuTrackBridge() {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const stationFullscreenActive = useRail3dStore((state) => state.stationFullscreenActive);
  if (search.hub !== 'shinjuku' || stationFullscreenActive) {
    return null;
  }
  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang].shinjukuBridge;
  const onPlatform = search.selection === SHINJUKU_PLATFORM_13_14_ID;
  const exit = getVerifiedShinjukuExit(search.selection);
  if (!onPlatform && exit === null) {
    return null;
  }

  const enterWorld = (camera: 'platform_side' | undefined) => {
    // Opened from a link, there is no map to go back to yet: leaving 3D should end at this one.
    if (useRail3dStore.getState().returnSnapshot === null) {
      captureAtlasReturnSnapshot(search);
    }
    update({
      region: 'kanto',
      module: 'atlas',
      corridor: TOKYO_CORE_SANDBOX_CORRIDOR_ID,
      sceneVersion: TOKYO_CORE_SANDBOX_SCENE_VERSION,
      camera,
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    });
  };

  if (exit !== null) {
    const label = exit.label[search.lang];
    return search.stepFree === true && !exit.eligibleForStepFreeMode ? (
      <p className={styles.note} data-shinjuku-exit-blocked={exit.placeId}>
        {formatTemplate(copy.streetExitStepFreeBlocked, { exit: label })}
      </p>
    ) : (
      <div className={styles.row}>
        <span className={styles.place}>{label}</span>
        <button
          type="button"
          className={styles.enter}
          data-shinjuku-street-exit={exit.placeId}
          onClick={() => enterWorld(undefined)}
        >
          {copy.enterStreet}
        </button>
      </div>
    );
  }
  return (
    <div className={styles.row}>
      <span className={styles.place}>{copy.platformLabel}</span>
      <button
        type="button"
        className={styles.enter}
        data-station-enter-world={SHINJUKU_PLATFORM_13_14_ID}
        onClick={() => enterWorld('platform_side')}
      >
        {copy.enterPlatform}
      </button>
    </div>
  );
}
