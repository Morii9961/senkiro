import { useEffect } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { SlotBoundary, useShellSlots } from '../../slots/slots.tsx';
import { getCorridorById, isTokyoSandboxCorridor, SHINJUKU_PLATFORM_13_14_ID } from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import styles from './Rail3dOverlay.module.css';
import { useRail3dStore } from './rail-3d-store.ts';
import { restoreAtlasSnapshot } from './return-snapshot.ts';
import { getWorldCorridor } from './world-corridors.ts';

/**
 * Shell-level full-viewport host for the lazy `rail3d` slot.
 * Renders an honest Exhibition Timetable loading / error / unconnected panel so any
 * import or runtime failure is isolated and can exit back to Atlas immediately.
 */
export function Rail3dOverlay() {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const { rail3d: Rail3d } = useShellSlots();
  const corridor = search.corridor;

  const exitToAtlas = () => {
    restoreAtlasSnapshot(update, { corridor });
  };

  const openShinjukuFallback = () => {
    update({
      region: 'kanto',
      module: 'atlas',
      corridor: undefined,
      sceneVersion: undefined,
      camera: undefined,
      hub: 'shinjuku',
      level: undefined,
      selection: SHINJUKU_PLATFORM_13_14_ID,
      trackNumber: '14',
    });
  };

  useEffect(() => {
    if (corridor === undefined) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        restoreAtlasSnapshot(update, { corridor });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [corridor, update]);

  if (corridor === undefined) {
    return null;
  }

  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang];
  const spec = getCorridorById(corridor);
  const sandboxMode = isTokyoSandboxCorridor(corridor);
  const world = sandboxMode ? null : getWorldCorridor(corridor);
  const overlayTitle = world
    ? `${world.city[search.lang]} · ${world.route[search.lang]}`
    : sandboxMode
      ? copy.sandboxEntry.title
      : copy.card.routeTitle;
  const overlayBody = world
    ? world.line[search.lang]
    : sandboxMode
      ? copy.sandboxEntry.subtitle
      : copy.card.fidelityValue;

  const fallbackUi = (
    <div className={styles.fallbackHost} data-rail-3d-fallback="slot-error" role="alert">
      <div className={styles.fallbackCard}>
        <p className={styles.fallbackEyebrow}>3D · {corridor}</p>
        <h2 className={styles.fallbackTitle}>{overlayTitle}</h2>
        <p className={styles.fallbackBody}>{copy.card.disclaimer}</p>
        <div className={styles.fallbackActions}>
          <button
            type="button"
            className={styles.primaryAction}
            data-rail-3d-exit="atlas"
            onClick={exitToAtlas}
          >
            {copy.shinjukuBridge.returnToAtlas}
          </button>
          <button
            type="button"
            className={styles.secondaryAction}
            data-rail-3d-fallback-station="shinjuku"
            onClick={openShinjukuFallback}
          >
            {copy.shinjukuBridge.track14Title}
          </button>
        </div>
      </div>
    </div>
  );

  const loadingUi = (
    <div className={styles.fallbackHost} data-rail-3d-loading="" role="status">
      <div className={styles.fallbackCard}>
        <p className={styles.fallbackEyebrow}>3D · {spec?.corridorId ?? corridor}</p>
        <h2 className={styles.fallbackTitle}>{overlayTitle}</h2>
        <p className={styles.fallbackBody}>{overlayBody}</p>
        <div className={styles.fallbackActions}>
          <button
            type="button"
            className={styles.secondaryAction}
            data-rail-3d-exit="atlas"
            onClick={exitToAtlas}
          >
            {copy.shinjukuBridge.returnToAtlas}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={styles.overlay}
      data-rail-3d-overlay=""
      data-theme={search.theme}
      data-corridor={corridor}
    >
      {Rail3d === undefined ? (
        fallbackUi
      ) : (
        <SlotBoundary
          key={`${corridor}:${search.sceneVersion ?? ''}`}
          fallback={fallbackUi}
          loading={loadingUi}
        >
          <Rail3d
            corridor={corridor}
            {...(search.sceneVersion === undefined ? {} : { sceneVersion: search.sceneVersion })}
            {...(search.camera === undefined ? {} : { camera: search.camera })}
            lang={search.lang}
            theme={search.theme}
            stepFree={search.stepFree === true}
            onCameraChange={(camera) => update({ camera }, { replace: true })}
            onExitToAtlas={exitToAtlas}
            onEnterShinjukuStation={({ selection, trackNumber }) => {
              useRail3dStore.getState().setOpenStationFullscreen(true);
              update({
                region: 'kanto',
                module: 'atlas',
                corridor: undefined,
                sceneVersion: undefined,
                camera: undefined,
                hub: 'shinjuku',
                // All floors, with the platform highlighted. One floor alone hides where it is.
                level: undefined,
                selection,
                trackNumber,
                stepFree: search.stepFree,
              });
            }}
            onOpenShinjukuFallback={openShinjukuFallback}
          />
        </SlotBoundary>
      )}
    </div>
  );
}
