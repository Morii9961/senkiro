import type { AppModule } from '@senkiro/contracts';
import { DrawerPanel, SignCode } from '@senkiro/ui-kit';
import {
  type ComponentType,
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { useLegacyArrival } from '../app/legacy-arrival.ts';
import { isFullPage, paneOf } from '../app/search.ts';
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
import { PaneToggle, useFocusAfterPaneSwitch } from './PaneToggle.tsx';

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
 * One module instance for both panes (P3.5-W4-S1). The half pane shows the module in a
 * drawer, the full pane in a page; React would remount it when its parent changes and lose
 * what the user typed or picked. Instead the module renders, through a portal, into one
 * element of its own, and that element moves into whichever slot the current pane offers.
 * The slot and the element are `display: contents`, so the module lays out exactly as a
 * direct child of the drawer body or the page body.
 */
function useModuleHost() {
  const [host] = useState<HTMLDivElement | null>(() => {
    if (typeof document === 'undefined') {
      return null;
    }
    const element = document.createElement('div');
    element.style.display = 'contents';
    element.dataset.moduleHost = '';
    return element;
  });
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (host === null || slot === null) {
      return undefined;
    }
    slot.appendChild(host);
    return () => {
      if (host.parentNode === slot) {
        slot.removeChild(host);
      }
    };
  }, [host, slot]);
  return { host, setSlot };
}

interface ColumnToggleProps {
  shown: boolean;
  onToggle: () => void;
}

/** Atlas full (option A): folds the label column away over the map, or brings it back. */
function ColumnToggle({ shown, onToggle }: ColumnToggleProps) {
  const m = useMessages();
  const button = useRef<HTMLButtonElement>(null);
  // Arriving in Atlas full from the pane switch, this is where focus belongs.
  useFocusAfterPaneSwitch(button);
  return (
    <button
      ref={button}
      type="button"
      className={styles.columnToggle}
      data-column-toggle={shown ? 'hide' : 'show'}
      aria-expanded={shown}
      onClick={onToggle}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        <path
          d={shown ? 'M10 3.5L5.5 8l4.5 4.5' : 'M6 3.5l4.5 4.5L6 12.5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
      <span>{shown ? m.shell.columnHide : m.shell.columnShow}</span>
    </button>
  );
}

/**
 * The SENKIRO home shell (decision D-02, revised by P3.5-W2 and P3.5-W4-S1).
 *
 * Every module has two panes, chosen by the URL's `pane` (defaults in `paneOf`).
 * - Half: the railway map fills the screen behind the label column: the command dock on
 *   top-left and the module drawer below it, wide for Route and Journey. Hub quick entry
 *   and the hub preview sit on the map. On a phone the drawer is a bottom sheet.
 * - Full, for Route, Journey and Profile: a page. The dock becomes the page's side rail and
 *   the map is not mounted.
 * - Full, for Atlas (Morii's ruling, option A): the map stays and the label column folds
 *   away; a button by the column brings it back over the map.
 * The module keeps one instance across a pane switch (see `useModuleHost`).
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
  const { host, setSlot } = useModuleHost();
  useShellBooted();
  // Leaving Route ends an old fare link's hand-over; a later visit starts from Route's state.
  const clearLegacyFares = useLegacyArrival((state) => state.setFares);
  useEffect(() => {
    if (search.module !== 'route') {
      clearLegacyFares(null);
    }
  }, [search.module, clearLegacyFares]);
  const pane = paneOf(search);
  const fullPage = isFullPage(search);
  const atlasFull = pane === 'full' && search.module === 'atlas';
  // Atlas full opens with the column folded away; showing it again lasts until the user
  // leaves Atlas full, so every later entry starts folded.
  const [columnShown, setColumnShown] = useState(false);
  useEffect(() => {
    if (!atlasFull) {
      setColumnShown(false);
    }
  }, [atlasFull]);
  const folded = atlasFull && !columnShown;
  // Automatic: Atlas opens its drawer once the URL names an entity (a shared link to a
  // station, complex or line opens its entry).
  const atlasEntity =
    search.station !== undefined || search.complex !== undefined || search.line !== undefined;
  const panelOpen = panelOpenState ?? (search.module !== 'atlas' || atlasEntity);
  // The module is mounted whenever this render shows it: the full page always, the column
  // while its drawer is open. While Atlas full has the column folded away it stays mounted
  // too, so unfolding finds the entry as the user left it. This is decided from the render,
  // not from `slot`, which is set one commit later: in between, the module would unmount.
  const moduleMounted = fullPage || panelOpen;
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
      data-pane={pane}
      data-layout={fullPage ? 'page' : 'map'}
      data-column={atlasFull ? (folded ? 'folded' : 'shown') : undefined}
      data-journey-view={search.view}
      data-route-guide={
        search.module === 'route' && search.hub && search.hubFrom && search.hubTo
          ? 'open'
          : undefined
      }
      data-hub-entry={hubEntryHeight > 0 ? 'visible' : 'hidden'}
      style={
        {
          // With the column folded away there is no top bar, so what is measured from its
          // bottom edge (the map controls on a phone) moves up to the screen edge.
          '--sk-dock-bottom': folded ? '0px' : `${dockBottom}px`,
          '--sk-hub-entry-height': `${hubEntryHeight}px`,
        } as CSSProperties
      }
    >
      {fullPage ? null : <MapCanvas region={search.region} />}
      <CommandDock ref={setDock} folded={folded} />
      {atlasFull ? (
        <ColumnToggle shown={columnShown} onToggle={() => setColumnShown((shown) => !shown)} />
      ) : null}
      {fullPage ? (
        <ModulePage footer={footer}>
          <div ref={setSlot} className={styles.slot} />
        </ModulePage>
      ) : null}
      {!fullPage && !folded && layer !== null && panelOpen && (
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
          <PaneToggle className={styles.panelPaneToggle} />
          <div ref={setSlot} className={styles.slot} />
        </DrawerPanel>
      )}
      {!fullPage && !folded && !panelOpen && <HubQuickEntry onHeightChange={setHubEntryHeight} />}
      {layer !== null && <HubPanel container={layer} />}
      {host !== null && moduleMounted ? createPortal(<ModuleView />, host) : null}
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
