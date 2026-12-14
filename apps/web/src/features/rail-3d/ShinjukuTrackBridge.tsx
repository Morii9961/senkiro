import { formatTemplate } from '@senkiro/ui-kit';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import {
  getVerifiedShinjukuExit,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
  SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
  SHINJUKU_1F_LEVEL_ID,
  SHINJUKU_B1F_NORTH_CONCOURSE_ID,
  SHINJUKU_PLATFORM_13_14_ID,
} from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import { useRail3dStore } from './rail-3d-store.ts';
import { restoreAtlasSnapshot } from './return-snapshot.ts';
import styles from './ShinjukuTrackBridge.module.css';

const DEFAULT_STOPPED_DWELL_MS = 62_000;

/**
 * Bidirectional Shinjuku Track 14 context strip mounted inside `HubPanel` when `hub === 'shinjuku'`.
 *
 * - Preserves `trackNumber=14` explicitly separately from Track 13 on the 13/14 island.
 * - Triggers the existing `StationExplorer` route to `sk:place:shinjuku:jr-b1f-north-concourse`
 *   without mutating `stepFree`.
 * - Provides reverse-jump back to the exact stopped script moment in `platform_side` view.
 * - Offers street-level return ONLY for W0-S2 verified street exit anchors (honoring `stepFree`,
 *   excluding `west-exit-underground-plaza` and `subnade-underground-mall`).
 */
export function ShinjukuTrackBridge() {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const returnSnapshot = useRail3dStore((state) => state.returnSnapshot);
  const savedPlayback = useRail3dStore((state) => state.savedPlayback);

  if (search.hub !== 'shinjuku') {
    return null;
  }

  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang].shinjukuBridge;
  const isTrack14Anchor =
    search.trackNumber === '14' || search.selection === SHINJUKU_PLATFORM_13_14_ID;
  const verifiedExit = getVerifiedShinjukuExit(search.selection);
  const hasSnapshot = returnSnapshot !== null;

  if (!isTrack14Anchor && verifiedExit === null && !hasSnapshot) {
    return null;
  }

  const returnToPlatformTrain = () => {
    const store = useRail3dStore.getState();
    store.setSavedPlayback({
      corridorId: SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
      scriptTimeMs: savedPlayback?.scriptTimeMs ?? DEFAULT_STOPPED_DWELL_MS,
      camera: 'platform_side',
      sideWindowSide: savedPlayback?.sideWindowSide ?? 'left',
      lightingPreset: savedPlayback?.lightingPreset ?? 'noon',
      qualityTier: savedPlayback?.qualityTier ?? 'default',
      paused: true,
    });
    update({
      region: 'kanto',
      module: 'atlas',
      corridor: SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
      sceneVersion: SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
      camera: 'platform_side',
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    });
  };

  const openNorthConcourseRoute = () => {
    update({
      region: 'kanto',
      module: 'atlas',
      hub: 'shinjuku',
      level: SHINJUKU_1F_LEVEL_ID,
      selection: SHINJUKU_PLATFORM_13_14_ID,
      trackNumber: '14',
      hubFrom: SHINJUKU_PLATFORM_13_14_ID,
      hubTo: SHINJUKU_B1F_NORTH_CONCOURSE_ID,
      stepFree: search.stepFree,
    });
  };

  const exitBlockedByStepFree =
    verifiedExit !== null && search.stepFree === true && !verifiedExit.eligibleForStepFreeMode;

  return (
    <section
      className={styles.bridge}
      data-shinjuku-rail-bridge=""
      data-track-number={isTrack14Anchor ? '14' : undefined}
      aria-label={isTrack14Anchor ? copy.track14Title : copy.streetExitTitle}
    >
      {isTrack14Anchor ? (
        <>
          <p className={styles.title}>{copy.track14Title}</p>
          <p className={styles.note}>{copy.track14Note}</p>
        </>
      ) : null}

      {verifiedExit !== null ? (
        exitBlockedByStepFree ? (
          <p className={styles.note} data-shinjuku-exit-blocked={verifiedExit.placeId}>
            {formatTemplate(copy.streetExitStepFreeBlocked, {
              exit: verifiedExit.label[search.lang],
            })}
          </p>
        ) : (
          <p className={styles.note} data-shinjuku-exit-ready={verifiedExit.placeId}>
            {copy.streetExitTitle} · {verifiedExit.label[search.lang]}
          </p>
        )
      ) : null}

      <div className={styles.actions}>
        {isTrack14Anchor ? (
          <>
            <button
              type="button"
              className={styles.primary}
              data-shinjuku-route-north-concourse=""
              onClick={openNorthConcourseRoute}
            >
              {copy.routeToNorthConcourse}
            </button>
            <button
              type="button"
              className={styles.secondary}
              data-shinjuku-return-train="platform_side"
              onClick={returnToPlatformTrain}
            >
              {copy.returnToPlatformTrain}
            </button>
          </>
        ) : null}

        {verifiedExit !== null && !exitBlockedByStepFree ? (
          <button
            type="button"
            className={styles.secondary}
            data-shinjuku-street-exit={verifiedExit.placeId}
            onClick={returnToPlatformTrain}
          >
            {formatTemplate(copy.streetExitAction, { exit: verifiedExit.label[search.lang] })}
          </button>
        ) : null}

        {hasSnapshot ? (
          <button
            type="button"
            className={styles.secondary}
            data-shinjuku-return-atlas=""
            onClick={() => restoreAtlasSnapshot(update, { bumpMapRemount: true })}
          >
            {copy.returnToAtlas}
          </button>
        ) : null}
      </div>
    </section>
  );
}
