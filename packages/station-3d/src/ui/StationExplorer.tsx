import type {
  Locale,
  PlatformSide,
  SkId,
  StationHubDataset,
  StationPlace,
  StationRouteFound,
  StationRouteQuery,
  StationRouteStep,
} from '@senkiro/contracts';
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { buildIndoorGraph } from '../graph/build.ts';
import { langTag, nameText, t } from '../i18n.ts';
import { floorForLevelParam, floorsTopDown, levelParamForFloor } from '../plan2d/layout.ts';
import { StationPlan2D, type StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { findConfirmedAlternative, findStationRoute } from '../route/search.ts';
import { platformTransfers } from '../route/transfers.ts';
import { floorDisplayName, presentationOf } from '../scene/presentation.ts';
import { StationSceneController } from '../scene/StationSceneController.ts';
import type { StationTheme } from '../theme.ts';
import { CanvasOverlay } from './CanvasOverlay.tsx';
import { RoutePanel } from './RoutePanel.tsx';
import { canRouteFrom, RoutePicker } from './RoutePicker.tsx';
import { StationDetails } from './StationDetails.tsx';
import styles from './StationExplorer.module.css';
import { StepBar } from './StepBar.tsx';
import { Toolbar } from './Toolbar.tsx';

/**
 * Every view-state prop pair is optional and works either way: leave the value `undefined`
 * for internal state, or pass it (with its `on…Change` callback) to drive the view from the
 * outside, e.g. from URL search params.
 */
export interface StationExplorerProps {
  dataset: StationHubDataset;
  /** Overrides `dataset.planNorth`. */
  planNorth?: PlatformSide;
  locale?: Locale;
  theme?: StationTheme;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /**
   * Active floor as a level ID or a floor label (`'B1F'`); `null` = all floors. Unknown or
   * ambiguous values fall back to all floors.
   */
  level?: string | null;
  /** Called with the floor label (or a level ID when the label is ambiguous), or `null`. */
  onLevelChange?: (level: string | null) => void;
  stepFree?: boolean;
  onStepFreeChange?: (stepFree: boolean) => void;
  onSceneFrame?: SceneFrameListener;
  onNavigateExternalLine?: (lineId: SkId<'line'>) => void;
  /** Lines the host can open; the others show their name only. Default: every line. */
  isExternalLine?: ((lineId: SkId<'line'>) => boolean) | undefined;
  /**
   * Prefilled route (e.g. a Route-module transfer preview). When both IDs are routable
   * places of this dataset the explorer opens with that route and its steps; `stepFree`
   * picks the routing mode. Anything else is ignored (and says so). The picker stays free:
   * a new pair of IDs replaces the user's choice, the same pair does not.
   */
  routeFromId?: string | null;
  routeToId?: string | null;
  /** Opens directly into fullscreen modal mode on mount while preserving all-floors view. */
  defaultFullscreen?: boolean;
  /** Notifies host when fullscreen modal state changes. */
  onFullscreenChange?: (fullscreen: boolean) => void;
  /**
   * Optional callback to jump from a supported station platform/place directly into the 1:1 3D
   * real-world scene; surfaced natively in the fullscreen header and platform details card.
   */
  onEnterPlatform3d?: (placeId: string) => void;
  /** Optional predicate selecting which places expose the 3D real-world action (defaults to any platform). */
  canEnterPlatform3d?: (place: StationPlace) => boolean;
  /** Default place ID used by the fullscreen header 3D-platform button when nothing eligible is selected. */
  platform3dDefaultPlaceId?: string;
}

type SceneFrameListener = NonNullable<
  ConstructorParameters<typeof StationSceneController>[1]
>['onFrame'];

interface ViewportProps {
  onSceneFrame: SceneFrameListener;
  dataset: StationHubDataset;
  locale: Locale;
  theme: StationTheme;
  floor: number | null;
  exploded: boolean;
  selected: StationSelectionId | null;
  route: StationRouteFound | null;
  focusRequest: { id: StationSelectionId; floor: number | null } | null;
  focusedStep: number | null;
  onSelect: (id: StationSelectionId | null) => void;
  onUnavailable: () => void;
  sceneRef: { current: StationSceneController | null };
}

function StationViewport({
  dataset,
  onSceneFrame,
  locale,
  theme,
  floor,
  exploded,
  selected,
  route,
  focusRequest,
  focusedStep,
  onSelect,
  onUnavailable,
  sceneRef,
}: ViewportProps) {
  const host = useRef<HTMLDivElement>(null);
  const select = useEffectEvent(onSelect);
  const unavailable = useEffectEvent(onUnavailable);
  const reportFrame = useEffectEvent(onSceneFrame ?? (() => {}));
  const inspectFrames = onSceneFrame !== undefined;
  useEffect(() => {
    if (!host.current) {
      return;
    }
    const scene = new StationSceneController(host.current, {
      onSelect: (id) => select(id),
      ...(inspectFrames ? { onFrame: (stats) => reportFrame(stats) } : {}),
    });
    if (!scene.getState().webglAvailable) {
      scene.dispose();
      unavailable();
      return;
    }
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, [sceneRef, inspectFrames]);
  useEffect(() => {
    sceneRef.current?.setDataset(dataset);
    sceneRef.current?.setActiveLevel(floor);
    sceneRef.current?.setSelection(selected);
    sceneRef.current?.setRoute(route);
    sceneRef.current?.focusStep(focusedStep);
  }, [dataset, floor, selected, route, focusedStep, sceneRef]);
  useEffect(() => sceneRef.current?.setExploded(exploded), [exploded, sceneRef]);
  useEffect(() => sceneRef.current?.setTheme(theme), [theme, sceneRef]);
  useEffect(() => sceneRef.current?.setLocale(locale), [locale, sceneRef]);
  useEffect(() => {
    if (focusRequest && (focusRequest.floor === null || focusRequest.floor === floor)) {
      sceneRef.current?.focusPlace(focusRequest.id);
    }
  }, [focusRequest, floor, sceneRef]);
  return <div ref={host} data-station-viewport="" className={styles.viewport} />;
}

/** Both IDs must be routable places of this dataset (the same rule as the route picker). */
export function routePrefill(
  dataset: StationHubDataset,
  fromId: string | null | undefined,
  toId: string | null | undefined,
): { from: string; to: string; key: string } | null {
  if (!fromId || !toId || fromId === toId) {
    return null;
  }
  const routable = (id: string) => {
    const place = dataset.places.find((item) => item.id === id);
    return place !== undefined && canRouteFrom(place);
  };
  return routable(fromId) && routable(toId)
    ? { from: fromId, to: toId, key: `${fromId}>${toId}` }
    : null;
}

/** Render on the web or inside an Expo DOM entry component. */
export function StationExplorer(props: StationExplorerProps) {
  return <HubExplorer key={props.dataset.complex.id} {...props} />;
}

function HubExplorer({
  dataset,
  planNorth,
  locale = 'ja',
  theme = 'light',
  selectedId,
  onSelect,
  level,
  onLevelChange,
  stepFree: stepFreeProp,
  onStepFreeChange,
  onNavigateExternalLine,
  isExternalLine,
  onSceneFrame,
  routeFromId,
  routeToId,
  defaultFullscreen = false,
  onFullscreenChange,
  onEnterPlatform3d,
  canEnterPlatform3d,
  platform3dDefaultPlaceId,
}: StationExplorerProps) {
  const sceneRef = useRef<StationSceneController>(null);
  const prefill = routePrefill(dataset, routeFromId, routeToId);
  const guideId = useId();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const restoreEntryFocus = useRef(false);
  const autoFullscreenDone = useRef(false);
  const [cameraToRestore, setCameraToRestore] =
    useState<ReturnType<StationSceneController['captureView']>>(null);
  const [fullView, setFullView] = useState<{
    floor: number | null;
    selection: StationSelectionId | null;
    exploded: boolean;
    view: '3d' | '2d';
    from: string;
    to: string;
    stepFree: boolean;
  } | null>(null);
  const fullscreen = fullView !== null;
  const [guideCollapsed, setGuideCollapsed] = useState(false);
  const [guideTab, setGuideTab] = useState<'route' | 'details'>('route');
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [unavailable, setUnavailable] = useState(false);
  const [internalOrdinal, setOrdinal] = useState<number | null>(null);
  // Whether «all floors» opens spread apart is a per-complex view setting.
  const presentation = presentationOf(dataset);
  const explodedByDefault = presentation.explodedByDefault;
  const [explodedState, setExploded] = useState(explodedByDefault);
  const [shownComplex, setShownComplex] = useState(dataset.complex.id);
  if (shownComplex !== dataset.complex.id) {
    setShownComplex(dataset.complex.id);
    setExploded(explodedByDefault);
  }
  const [internalSelection, setInternalSelection] = useState<StationSelectionId | null>(null);
  const [previewFrom, setPreviewFrom] = useState(prefill?.from ?? '');
  const [previewTo, setPreviewTo] = useState(prefill?.to ?? '');
  const [routeFocus, setRouteFocus] = useState<{
    routeKey: string;
    step: Pick<StationRouteStep, 'index' | 'linkId' | 'fromPlaceId' | 'toPlaceId'>;
    floor: number | null;
  } | null>(null);
  const [appliedPrefill, setAppliedPrefill] = useState(prefill?.key ?? null);
  if (prefill !== null && appliedPrefill !== prefill.key) {
    // A new pair of IDs from the outside (another transfer preview) replaces the route.
    setAppliedPrefill(prefill.key);
    setPreviewFrom(prefill.from);
    setPreviewTo(prefill.to);
    setRouteFocus(null);
    setGuideTab('route');
    setGuideCollapsed(false);
  }
  const from = fullView?.from ?? previewFrom;
  const to = fullView?.to ?? previewTo;
  const prefillState =
    prefill !== null
      ? from === prefill.from && to === prefill.to
        ? 'applied'
        : 'edited'
      : routeFromId || routeToId
        ? 'ignored'
        : '';
  const [internalStepFree, setStepFree] = useState(false);
  const stepFree = fullView?.stepFree ?? stepFreeProp ?? internalStepFree;
  const [focusRequest, setFocusRequest] = useState<ViewportProps['focusRequest']>(null);
  const planFloor =
    floorForLevelParam(dataset.levels, '1F') ?? floorsTopDown(dataset.levels)[0] ?? 0;
  const sceneVisible = (fullView?.view ?? view) === '3d' && !unavailable;
  const graph = useMemo(() => buildIndoorGraph(dataset), [dataset]);
  const floors = useMemo(() => floorsTopDown(dataset.levels), [dataset.levels]);
  const controlledFloor = floorForLevelParam(dataset.levels, level);
  const ordinal = fullView
    ? fullView.floor
    : level !== undefined
      ? controlledFloor
      : internalOrdinal;
  const floor = ordinal !== null && floors.includes(ordinal) ? ordinal : null;
  useEffect(() => {
    if (controlledFloor !== null) {
      setExploded(explodedByDefault);
    }
  }, [controlledFloor, explodedByDefault]);
  const exploded = (fullView?.exploded ?? explodedState) && floor === null;
  const facilities = useMemo(
    () => new Map([...dataset.places, ...dataset.links].map((item) => [item.id as string, item])),
    [dataset],
  );
  const selected = facilities.get(
    (fullView ? fullView.selection : selectedId !== undefined ? selectedId : internalSelection) ??
      '',
  );
  const [usual, confirmed] = useMemo(() => {
    if (!from || !to) {
      return [null, null];
    }
    const query: StationRouteQuery = {
      complexId: dataset.complex.id,
      fromPlaceId: from as SkId<'place'>,
      toPlaceId: to as SkId<'place'>,
      mode: stepFree ? 'step_free' : 'standard',
    };
    const result = findStationRoute(graph, query);
    return [
      result,
      stepFree && result.reachable && result.unconfirmedStepFreeCount > 0
        ? findConfirmedAlternative(graph, query)
        : null,
    ];
  }, [dataset.complex.id, from, to, stepFree, graph]);
  // The pair whose fully confirmed way the user asked to see; another pair starts afresh.
  const pair = JSON.stringify([from, to]);
  const [confirmedPair, setConfirmedPair] = useState<string | null>(null);
  const showsConfirmed = confirmed !== null && confirmedPair === pair;
  const route = showsConfirmed ? confirmed : usual;
  const found = route?.reachable ? route : null;
  // A round trip through another route can recompute the same preview path.
  const routeKey = JSON.stringify([from, to, stepFree, showsConfirmed]);
  const focused =
    routeFocus?.routeKey === routeKey && routeFocus.floor === floor
      ? found?.steps[routeFocus.step.index]
      : undefined;
  const activeStep =
    focused &&
    focused.linkId === routeFocus?.step.linkId &&
    focused.fromPlaceId === routeFocus.step.fromPlaceId &&
    focused.toPlaceId === routeFocus.step.toPlaceId
      ? focused
      : undefined;
  const stepTarget = activeStep && graph.nodes.get(activeStep.toPlaceId);
  const origin = useRef<{
    camera: ReturnType<StationSceneController['captureView']>;
    place: typeof focusRequest;
    step: typeof routeFocus;
    guideTab: typeof guideTab;
    guideCollapsed: boolean;
  } | null>(null);

  const enterFullscreen = () => {
    if (!dialog.current || fullscreen) {
      return;
    }
    const camera = sceneRef.current?.captureView() ?? null;
    origin.current = { camera, place: focusRequest, step: routeFocus, guideTab, guideCollapsed };
    setCameraToRestore(camera && { ...camera, atHome: false });
    if (typeof dialog.current.showModal === 'function') {
      if (!dialog.current.open) {
        dialog.current.showModal();
      }
    } else {
      dialog.current.setAttribute('open', '');
    }
    dialog.current.scrollTop = 0;
    setFullView({ floor, selection: selected?.id ?? null, exploded, view, from, to, stepFree });
  };
  const exitFullscreen = () => {
    const previous = origin.current;
    if (!previous) {
      return;
    }
    origin.current = null;
    setCameraToRestore(previous.camera);
    setFocusRequest(previous.place);
    setRouteFocus(previous.step);
    setGuideTab(previous.guideTab);
    setGuideCollapsed(previous.guideCollapsed);
    if (typeof dialog.current?.close === 'function') {
      if (dialog.current.open) {
        dialog.current.close();
      }
    } else {
      dialog.current?.removeAttribute('open');
    }
    setFullView(null);
    restoreEntryFocus.current = true;
  };
  const notifyFullscreenChange = useEffectEvent((active: boolean) => {
    onFullscreenChange?.(active);
  });
  // Before paint: the host swaps its own controls for the ones in here, never showing both.
  useLayoutEffect(() => {
    notifyFullscreenChange(fullscreen);
  }, [fullscreen]);
  useEffect(() => {
    if (defaultFullscreen && !autoFullscreenDone.current && !fullscreen && dialog.current) {
      autoFullscreenDone.current = true;
      enterFullscreen();
    }
  });
  useLayoutEffect(() => {
    if (fullscreen) {
      exit.current?.focus();
    } else if (restoreEntryFocus.current) {
      restoreEntryFocus.current = false;
      entry.current?.focus({ preventScroll: true });
    }
  }, [fullscreen]);
  // Apply after StationViewport has received the restored floor and focused step.
  useEffect(() => {
    if (cameraToRestore) {
      sceneRef.current?.restoreView(cameraToRestore);
    }
  }, [cameraToRestore]);
  const closeOnEscape = useEffectEvent(exitFullscreen);
  useEffect(() => {
    if (!fullscreen) {
      return;
    }
    const owner = dialog.current?.ownerDocument.defaultView;
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      // Keep the host drawer open. Let the browser cancel a nested sources dialog first.
      event.stopImmediatePropagation();
      const top = owner?.document.activeElement?.closest('dialog[open]');
      if (top && top !== dialog.current) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        closeOnEscape();
      }
    };
    owner?.addEventListener('keydown', keydown, true);
    return () => owner?.removeEventListener('keydown', keydown, true);
  }, [fullscreen]);

  const chooseView = (next: '3d' | '2d') => {
    if (fullView) {
      setFullView((current) => current && { ...current, view: next });
    } else {
      setView(next);
    }
  };
  const choose = (id: StationSelectionId | null) => {
    if (fullView) {
      setFullView((current) => current && { ...current, selection: id });
      return;
    }
    if (selectedId === undefined) {
      setInternalSelection(id);
    }
    onSelect?.(id);
  };
  const chooseFloor = (next: number | null, unfold: boolean) => {
    setFocusRequest(null);
    setRouteFocus(null);
    const nextExploded = next === null ? unfold : explodedByDefault;
    if (fullView) {
      setFullView((current) => current && { ...current, floor: next, exploded: nextExploded });
      return;
    }
    if (level === undefined) {
      setOrdinal(next);
    }
    setExploded(nextExploded);
    if (next !== floor) {
      onLevelChange?.(levelParamForFloor(dataset.levels, next));
    }
  };
  const chooseEndpoint = (end: 'from' | 'to', id: string) => {
    if (id !== (end === 'from' ? from : to)) {
      setRouteFocus(null);
    }
    if (fullView) {
      setFullView((current) => current && { ...current, [end]: id });
    } else {
      (end === 'from' ? setPreviewFrom : setPreviewTo)(id);
    }
  };
  const chooseStepFree = (next: boolean) => {
    if (next !== stepFree) {
      setRouteFocus(null);
    }
    if (fullView) {
      setFullView((current) => current && { ...current, stepFree: next });
      return;
    }
    if (stepFreeProp === undefined) {
      setStepFree(next);
    }
    onStepFreeChange?.(next);
  };
  const navigateToStep = (step: StationRouteStep) => {
    if (sceneVisible && found) {
      setFocusRequest(null);
      setRouteFocus({ routeKey, step, floor });
    } else {
      chooseFloor(graph.nodes.get(step.toPlaceId)?.level.ordinal ?? null, false);
    }
    choose(step.linkId);
  };
  const focus =
    selected && sceneVisible
      ? () => {
          const levelId =
            'levelId' in selected
              ? selected.levelId
              : graph.nodes.get(selected.fromPlaceId)?.level.id;
          const target =
            floor === null
              ? null
              : (dataset.levels.find((item) => item.id === levelId)?.ordinal ?? floor);
          if (target !== floor) {
            chooseFloor(target, false);
          }
          setRouteFocus(null);
          setFocusRequest({ id: selected.id, floor: target });
        }
      : undefined;
  const shownFloor = sceneVisible ? floor : (floor ?? planFloor);
  const floorName = (ordinal: number | null) =>
    ordinal === null ? t(locale, 'allFloors') : floorDisplayName(dataset, ordinal, locale);
  const routeFloors = new Set(
    found?.levelSequence.flatMap((id) => graph.levels.get(id)?.ordinal ?? []),
  );
  const floorChoices = [
    ...(sceneVisible ? [{ value: null, label: t(locale, 'allFloors'), onRoute: false }] : []),
    ...floors.map((ordinal) => ({
      value: ordinal,
      label: floorName(ordinal),
      onRoute: routeFloors.has(ordinal),
    })),
  ];
  const selectFacility = (id: StationSelectionId | null) => {
    choose(id);
    if (id && presentation.detailsOnSelect) {
      setGuideCollapsed(false);
      setGuideTab('details');
    }
  };
  const setEndpoint = (place: StationPlace, end: 'from' | 'to') => {
    chooseEndpoint(end, place.id);
    setGuideTab('route');
  };
  const place = selected && 'levelId' in selected ? selected : null;
  const isPlace3dEligible = (candidate: StationPlace | null): candidate is StationPlace =>
    candidate !== null &&
    (canEnterPlatform3d ? canEnterPlatform3d(candidate) : candidate.kind === 'platform');
  const headerPlatform3dId = onEnterPlatform3d
    ? isPlace3dEligible(place)
      ? place.id
      : (platform3dDefaultPlaceId ?? null)
    : null;
  const launchPlatform3d = (placeId: string) => {
    if (!onEnterPlatform3d) {
      return;
    }
    if (fullscreen) {
      exitFullscreen();
    }
    onEnterPlatform3d(placeId);
  };
  const transfers = useMemo(
    () => (place?.kind === 'platform' ? platformTransfers(graph, dataset, place.id) : []),
    [graph, dataset, place],
  );
  const facilityFloor = place
    ? graph.levels.get(place.levelId)?.ordinal
    : selected && 'fromPlaceId' in selected
      ? graph.nodes.get(selected.fromPlaceId)?.level.ordinal
      : undefined;
  const reset = () => {
    setRouteFocus(null);
    sceneRef.current?.focusStep(null);
    sceneRef.current?.resetView();
  };
  const activePlanStep =
    !sceneVisible && found?.steps.find(({ linkId }) => linkId === selected?.id);
  const viewTitle = activeStep
    ? [
        graph.levels.get(activeStep.fromLevelId)?.label,
        graph.levels.get(activeStep.toLevelId)?.label,
      ]
        .filter((label, index, names) => label && names.indexOf(label) === index)
        .join(' → ')
    : floorName(floor) + (exploded ? ` (${t(locale, 'explodedState')})` : '');

  const explorer = (
    <section
      data-station-explorer=""
      data-view={sceneVisible ? '3d' : '2d'}
      data-active-level={levelParamForFloor(dataset.levels, floor) ?? ''}
      data-theme={theme}
      data-station-theme={theme}
      data-route-prefill={prefillState}
      lang={langTag(locale)}
      aria-label={nameText(dataset.complex.names, locale) ?? t(locale, 'station')}
      className={styles.explorer}
    >
      <header className={styles.header}>
        <h1 id={titleId}>{nameText(dataset.complex.names, locale) ?? t(locale, 'station')}</h1>
        <div className={styles.headerActions}>
          {fullscreen && headerPlatform3dId ? (
            <button
              type="button"
              className={styles.enterWorldAction}
              data-station-enter-world={headerPlatform3dId}
              onClick={() => launchPlatform3d(headerPlatform3dId)}
            >
              {t(locale, 'enterPlatform3d')}
            </button>
          ) : null}
          <button
            ref={entry}
            type="button"
            data-station-enter-fullscreen=""
            hidden={fullscreen}
            onClick={enterFullscreen}
          >
            {t(locale, 'enterFullscreen')}
          </button>
          {fullscreen ? (
            <button
              ref={exit}
              type="button"
              data-station-exit-fullscreen=""
              onClick={exitFullscreen}
            >
              {t(locale, 'exitFullscreen')}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.guideCollapse}
            aria-expanded={!guideCollapsed}
            aria-controls={guideId}
            onClick={() => setGuideCollapsed((collapsed) => !collapsed)}
          >
            {t(locale, guideCollapsed ? 'showGuide' : 'hideGuide')}
          </button>
          {/*
           * Fullscreen is a modal dialog, so nothing outside it can be pressed, the host panel's
           * close button included. The host renders its close button in here (`HubPanel`).
           */}
          {fullscreen ? <span className={styles.hostClose} data-station-host-close="" /> : null}
        </div>
      </header>
      <p className={styles.note}>
        {nameText(dataset.disclaimer, locale) ?? t(locale, 'schematicNote')}
      </p>
      <div className={styles.body} data-guide-collapsed={guideCollapsed}>
        <div className={styles.main}>
          <Toolbar
            locale={locale}
            options={floorChoices}
            selected={shownFloor}
            sceneVisible={sceneVisible}
            unavailable={unavailable}
            exploded={exploded}
            compactFloors={presentation.compactFloors}
            onFloor={(next) => chooseFloor(next, next === null && explodedByDefault)}
            onView={chooseView}
            onExplode={() => chooseFloor(null, !exploded)}
          />
          {unavailable ? (
            <p role="status" className={styles.note}>
              {t(locale, 'webglUnavailable')}
            </p>
          ) : null}
          {sceneVisible ? (
            <div className={styles.viewportFrame}>
              <StationViewport
                onSceneFrame={onSceneFrame}
                dataset={dataset}
                locale={locale}
                theme={theme}
                floor={floor}
                exploded={exploded}
                selected={selected?.id ?? null}
                route={found}
                focusRequest={focusRequest}
                focusedStep={activeStep?.index ?? null}
                onSelect={selectFacility}
                onUnavailable={() => setUnavailable(true)}
                sceneRef={sceneRef}
              />
              <CanvasOverlay
                dataset={dataset}
                locale={locale}
                theme={theme}
                title={`${t(locale, 'axon')} · ${viewTitle}`}
                onZoom={(factor) => sceneRef.current?.zoomBy(factor)}
                onReset={reset}
              />
              {found?.steps.length ? (
                <StepBar
                  step={activeStep}
                  count={found.steps.length}
                  locale={locale}
                  destination={stepTarget ? nameText(stepTarget.place.names, locale) : null}
                  onStep={(index) => {
                    const step = found.steps[index];
                    if (step) {
                      navigateToStep(step);
                    }
                  }}
                />
              ) : null}
            </div>
          ) : (
            <StationPlan2D
              dataset={dataset}
              locale={locale}
              theme={theme}
              activeFloor={floor}
              planNorth={planNorth ?? dataset.planNorth ?? null}
              selectedId={selected?.id ?? null}
              onSelect={selectFacility}
              route={found}
              hideFloorPicker
            />
          )}
        </div>
        <aside id={guideId} className={styles.guide} data-guide-tab={guideTab}>
          <div className={styles.guideTabs}>
            <button
              type="button"
              aria-pressed={guideTab === 'route'}
              onClick={() => setGuideTab('route')}
            >
              {t(locale, 'routeLine')}
            </button>
            <button
              type="button"
              aria-pressed={guideTab === 'details'}
              onClick={() => setGuideTab('details')}
            >
              {t(locale, 'details')}
            </button>
          </div>
          <fieldset className={styles.routeSection}>
            <legend>{t(locale, 'route')}</legend>
            {prefillState === 'ignored' ? (
              <p role="status" className={styles.note} data-route-prefill-note="">
                {t(locale, 'routePrefillIgnored')}
              </p>
            ) : null}
            <RoutePicker
              dataset={dataset}
              locale={locale}
              from={from}
              to={to}
              stepFree={stepFree}
              onFrom={(id) => chooseEndpoint('from', id)}
              onTo={(id) => chooseEndpoint('to', id)}
              onMode={chooseStepFree}
            />
            <RoutePanel
              route={route}
              graph={graph}
              operators={dataset.operators}
              sources={dataset.sources}
              locale={locale}
              active={activeStep?.index ?? (activePlanStep ? activePlanStep.index : null)}
              stepFree={stepFree}
              confirmedWay={
                usual?.reachable && confirmed
                  ? {
                      usual,
                      confirmed,
                      showing: showsConfirmed,
                      onToggle: () => {
                        setRouteFocus(null);
                        setConfirmedPair(showsConfirmed ? null : pair);
                      },
                    }
                  : undefined
              }
              onStep={navigateToStep}
            />
          </fieldset>
          <StationDetails
            dataset={dataset}
            locale={locale}
            facility={selected}
            onFocus={focus}
            onFloor={
              facilityFloor === undefined ? undefined : () => chooseFloor(facilityFloor, false)
            }
            onFrom={place && canRouteFrom(place) ? () => setEndpoint(place, 'from') : undefined}
            onTo={place && canRouteFrom(place) ? () => setEndpoint(place, 'to') : undefined}
            onEnterPlatform3d={
              onEnterPlatform3d && isPlace3dEligible(place)
                ? () => launchPlatform3d(place.id)
                : undefined
            }
            onNavigateExternalLine={onNavigateExternalLine}
            isExternalLine={isExternalLine}
            transfers={transfers}
            onSelectFacility={selectFacility}
          />
        </aside>
      </div>
    </section>
  );
  return (
    <dialog
      ref={dialog}
      className={styles.fullscreen}
      role={fullscreen ? undefined : 'presentation'}
      aria-labelledby={fullscreen ? titleId : undefined}
      style={fullscreen ? undefined : { display: 'contents' }}
      onCancel={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
          exitFullscreen();
        }
      }}
    >
      {explorer}
    </dialog>
  );
}
