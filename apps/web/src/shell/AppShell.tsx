import type { AppModule } from '@senkiro/contracts';
import { DrawerPanel, SignCode } from '@senkiro/ui-kit';
import { type ComponentType, type CSSProperties, useEffect, useRef, useState } from 'react';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { useLegacyArrival } from '../app/legacy-arrival.ts';
import { isFullPageModule } from '../app/search.ts';
import { normalizeAtlasSelection, useAtlasUi } from '../features/atlas/atlas-store.ts';
import { Rail3dOverlay } from '../features/rail-3d/Rail3dOverlay.tsx';
import { useRail3dStore } from '../features/rail-3d/rail-3d-store.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import { AtlasModule } from '../modules/AtlasModule.tsx';
import { JourneyModule } from '../modules/JourneyModule.tsx';
import { ProfileModule } from '../modules/ProfileModule.tsx';
import { RouteModule } from '../modules/RouteModule.tsx';
import { TicketsModule } from '../modules/TicketsModule.tsx';
import { useShellUi } from '../state/ui-store.ts';
import styles from './AppShell.module.css';
import { CommandDock, MODULE_CODES } from './CommandDock.tsx';
import { HubPanel } from './HubPanel.tsx';
import { HubQuickEntry } from './HubQuickEntry.tsx';
import { MapCanvas } from './MapCanvas.tsx';
import { ModulePage, useShellBooted } from './ModulePage.tsx';

const MODULE_VIEWS: Readonly<Record<AppModule, ComponentType>> = {
  atlas: AtlasModule,
  route: RouteModule,
  tickets: TicketsModule,
  journey: JourneyModule,
  profile: ProfileModule,
};

/** Fallback before the first measurement (dock height incl. top inset). */
const DEFAULT_DOCK_BOTTOM = 232;

/** Tracks the dock's bottom edge so the module panel always sits just below it. */
function useDockBottom(dock: HTMLElement | null): number {
  const [bottom, setBottom] = useState(DEFAULT_DOCK_BOTTOM);
  useEffect(() => {
    if (dock === null) {
      return undefined;
    }
    const measure = () => {
      const rect = dock.getBoundingClientRect();
      if (rect.height > 0) {
        setBottom(Math.round(rect.bottom));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [dock]);
  return bottom;
}

/**
 * The SENKIRO home shell (decision D-02, revised by P3.5-W2).
 *
 * Atlas keeps the full-screen railway map with the floating command dock top-left, the
 * module drawer below it, hub quick entry and the hub preview on the right. Route and
 * Journey (and Profile) are full pages: the dock becomes the page's side rail, the map is
 * not mounted, and the module owns the viewport. Map picking and the in-station 3D open
 * on demand inside those pages; leaving them returns to the map with its URL state.
 */
export function AppShell() {
  const search = useAppSearch();
  const m = useMessages();
  const panelOpenState = useShellUi((state) => state.panelOpen);
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [hubEntryHeight, setHubEntryHeight] = useState(0);
  const dockBottom = useDockBottom(dock);
  useShellBooted();
  // Leaving Route ends an old fare link's hand-over; a later visit starts from Route's state.
  const clearLegacyFares = useLegacyArrival((state) => state.setFares);
  useEffect(() => {
    if (search.module !== 'route') {
      clearLegacyFares(null);
    }
  }, [search.module, clearLegacyFares]);
  const fullPage = isFullPageModule(search.module);
  const rail3dActive =
    search.region === 'kanto' && search.module === 'atlas' && search.corridor !== undefined;
  const mapRestoreVersion = useRail3dStore((state) => state.mapRestoreVersion);
  const prevRail3dActive = useRef(rail3dActive);
  useEffect(() => {
    const leftRail3d = prevRail3dActive.current && !rail3dActive;
    prevRail3dActive.current = rail3dActive;
    if (leftRail3d && search.hub === undefined) {
      const railStore = useRail3dStore.getState();
      const snapshot = railStore.returnSnapshot;
      if (snapshot !== null && snapshot.region === search.region) {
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
                ...(snapshot.search.station === undefined
                  ? {}
                  : { stationId: snapshot.search.station }),
                ...(snapshot.search.complex === undefined
                  ? {}
                  : { complexId: snapshot.search.complex }),
              }),
            },
          },
        }));
        if (snapshot.panelOpen !== null) {
          setPanelOpen(snapshot.panelOpen);
        }
        const focusId = snapshot.focusId;
        railStore.setReturnSnapshot(null);
        railStore.setSavedPlayback(null);
        if (focusId && typeof document !== 'undefined') {
          requestAnimationFrame(() => {
            document
              .querySelector<HTMLElement>(`[data-rail-3d-focus="${CSS.escape(focusId)}"]`)
              ?.focus({ preventScroll: true });
          });
        }
      }
    }
  }, [rail3dActive, search.hub, search.region, setPanelOpen]);
  // Automatic: Atlas opens its drawer once the URL names an entity (a shared link to a
  // station, complex or line opens its entry).
  const atlasEntity =
    search.station !== undefined || search.complex !== undefined || search.line !== undefined;
  const panelOpen = panelOpenState ?? (search.module !== 'atlas' || atlasEntity);
  const ModuleView = MODULE_VIEWS[search.module];
  const copy = m.modules[search.module];
  const footer =
    search.module === 'journey' && search.region === 'kansai'
      ? JOURNEY_WEB[search.lang].localNotice
      : m.shell.phaseNotice;

  return (
    <div
      className={styles.shell}
      data-theme={search.theme}
      data-module={search.module}
      data-layout={fullPage ? 'page' : 'map'}
      data-journey-view={search.view}
      data-route-guide={
        search.module === 'route' && search.hub && search.hubFrom && search.hubTo
          ? 'open'
          : undefined
      }
      data-hub-entry={hubEntryHeight > 0 ? 'visible' : 'hidden'}
      style={
        {
          '--sk-dock-bottom': `${dockBottom}px`,
          '--sk-hub-entry-height': `${hubEntryHeight}px`,
        } as CSSProperties
      }
    >
      {fullPage || rail3dActive ? null : (
        <MapCanvas key={mapRestoreVersion} region={search.region} />
      )}
      {rail3dActive ? null : <CommandDock ref={setDock} />}
      {fullPage ? (
        <ModulePage footer={footer}>
          <ModuleView />
        </ModulePage>
      ) : null}
      {!fullPage && !rail3dActive && layer !== null && panelOpen && (
        <DrawerPanel
          open
          onOpenChange={setPanelOpen}
          side="left"
          lang={search.lang}
          container={layer}
          className={styles.modulePanel}
          eyebrow={
            <span className={styles.eyebrow}>
              <SignCode code={MODULE_CODES[search.module]} active />
              {copy.subtitle}
            </span>
          }
          title={copy.title}
          description={copy.description}
          footer={footer}
        >
          <ModuleView />
        </DrawerPanel>
      )}
      {!fullPage && !rail3dActive && !panelOpen && (
        <HubQuickEntry onHeightChange={setHubEntryHeight} />
      )}
      {!rail3dActive && layer !== null && <HubPanel container={layer} />}
      {rail3dActive ? <Rail3dOverlay /> : null}
      {/* Portal target for the drawers, so they inherit the shell's theme and layout
          variables. On the map it is the main landmark; on a full page the page is. */}
      {fullPage ? (
        <div ref={setLayer} className={styles.layer} />
      ) : (
        <main ref={setLayer} className={styles.layer} aria-label={copy.title} />
      )}
    </div>
  );
}
