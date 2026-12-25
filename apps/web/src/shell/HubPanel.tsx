import { resolveLocalizedName } from '@senkiro/contracts';
import { DrawerPanel } from '@senkiro/ui-kit';
import { type ReactNode, Suspense } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { atlasLineAtHub } from '../data/hub-lines.ts';
import { getHub } from '../data/hubs.ts';
import { SHINJUKU_PLATFORM_13_14_ID } from '../features/rail-3d/coverage-ids.ts';
import { lazyWithPreload } from '../features/rail-3d/lazy-preload.ts';
import { useRail3dStore } from '../features/rail-3d/rail-3d-store.ts';
import { SlotBoundary, useShellSlots } from '../slots/slots.tsx';
import { useShellUi } from '../state/ui-store.ts';
import styles from './HubPanel.module.css';

/**
 * The Shinjuku Track 14 bridge and the Atlas return snapshot are separate chunks, fetched
 * right after the entry chunk (P3.5-3D-V2-W0-S2, CR-1: the merged entry must stay under
 * 200 KiB gzip). Once fetched, the bridge renders on the first pass.
 */
const shinjukuTrackBridge = lazyWithPreload(() =>
  import('../features/rail-3d/ShinjukuTrackBridge.tsx').then(
    (module) => module.ShinjukuTrackBridge,
  ),
);
void shinjukuTrackBridge.preload();
const ShinjukuTrackBridge = shinjukuTrackBridge.Component;
const loadReturnSnapshot = () => import('../features/rail-3d/return-snapshot.ts');

export interface HubPanelProps {
  container: HTMLElement | null;
}

/**
 * Right-side hub preview (bottom sheet on phones). Umeda/Shinjuku mount the
 * `stationExplorer` slot once the coordinator connects `@senkiro/station-3d`; Kyoto stays
 * an honest Phase 1 placeholder even when the slot exists, because it has no data yet.
 *
 * The slot boundary is keyed by hub, so an error in one hub never sticks to the next one.
 * An external line picked inside the hub opens the Atlas line entry (spec §5.2.3) and keeps
 * this preview open, so the user can come back to the same level and selection.
 */
export function HubPanel({ container }: HubPanelProps) {
  const search = useAppSearch();
  const m = useMessages();
  const update = useUpdateSearch();
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const { stationExplorer: StationExplorer } = useShellSlots();
  if (search.hub === undefined) {
    return null;
  }
  const hub = getHub(search.hub);
  const name = resolveLocalizedName(hub.names, search.lang);
  const connected = hub.status !== 'phase-1-placeholder' && StationExplorer !== undefined;
  const statusText =
    hub.status === 'phase-1-placeholder'
      ? m.hubs.status.phase1
      : connected
        ? m.hubs.status.connected
        : m.hubs.status.slotPending;

  let body: ReactNode;
  if (hub.status === 'phase-1-placeholder') {
    body = <p className={styles.placeholder}>{m.hubs.phase1Body}</p>;
  } else if (StationExplorer === undefined) {
    body = <p className={styles.placeholder}>{m.hubs.slotPendingBody}</p>;
  } else {
    body = (
      <SlotBoundary
        key={hub.id}
        fallback={<p className={styles.placeholder}>{m.hubs.slotError}</p>}
        loading={<p className={styles.placeholder}>{m.hubs.loading}</p>}
      >
        <StationExplorer
          hub={hub.id}
          lang={search.lang}
          theme={search.theme}
          level={search.level ?? null}
          selection={search.selection ?? null}
          stepFree={search.stepFree === true}
          routeFromId={search.hubFrom ?? null}
          routeToId={search.hubTo ?? null}
          onLevelChange={(level) => update({ level: level ?? undefined })}
          onSelectionChange={(selection) =>
            update({
              selection: selection ?? undefined,
              trackNumber:
                selection === SHINJUKU_PLATFORM_13_14_ID ? search.trackNumber : undefined,
            })
          }
          onStepFreeChange={(stepFree) => update({ stepFree: stepFree ? true : undefined })}
          isExternalLine={(lineId) => atlasLineAtHub(hub.id, lineId) !== null}
          onNavigateExternalLine={(lineId) => {
            const line = atlasLineAtHub(hub.id, lineId);
            if (line === null) {
              return;
            }
            setPanelOpen(true);
            // Platform service names (e.g. 埼京線) resolve to the registered atlas line.
            update({
              module: 'atlas',
              line,
              station: undefined,
              complex: undefined,
            });
          }}
        />
      </SlotBoundary>
    );
  }

  return (
    <DrawerPanel
      open
      onOpenChange={(open) => {
        if (!open) {
          if (hub.id === 'shinjuku' && useRail3dStore.getState().returnSnapshot !== null) {
            // A stored snapshot means the corridor or the bridge ran, so this chunk is
            // normally in already and the restore follows within the same task's microtasks.
            void loadReturnSnapshot().then(({ restoreAtlasSnapshot }) =>
              restoreAtlasSnapshot(update, { bumpMapRemount: true }),
            );
            return;
          }
          // Spec §7.2: closing a transfer guide returns to the itinerary; `plan` stays.
          update({
            hub: undefined,
            hubFrom: undefined,
            hubTo: undefined,
            level: undefined,
            selection: undefined,
            trackNumber: undefined,
          });
        }
      }}
      side="right"
      lang={search.lang}
      container={container}
      className={connected ? `${styles.panel} ${styles.panelWide}` : styles.panel}
      eyebrow={
        <span className={styles.eyebrow}>
          HUB · {hub.region === null ? m.hubs.otherCities : m.regions[hub.region].name}
        </span>
      }
      title={name.text}
      description={m.hubs.panelDescription}
      footer={m.brand.notOfficial}
    >
      <p className={styles.status} data-status={hub.status} data-connected={connected}>
        {statusText}
      </p>
      {hub.id === 'shinjuku' ? (
        <Suspense fallback={null}>
          <ShinjukuTrackBridge />
        </Suspense>
      ) : null}
      <div
        className={connected ? styles.stageMounted : styles.stage}
        data-slot="station-explorer"
        data-hub={hub.id}
      >
        {body}
      </div>
    </DrawerPanel>
  );
}
