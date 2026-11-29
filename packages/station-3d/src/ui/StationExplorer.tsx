import type {
  Locale,
  PlatformSide,
  SkId,
  StationHubDataset,
  StationRouteFound,
  StationRouteStep,
} from '@senkiro/contracts';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { buildIndoorGraph } from '../graph/build.ts';
import { langTag, linkKindLabel, nameText, placeKindLabel, t } from '../i18n.ts';
import {
  floorForLevelParam,
  floorLabel,
  floorsTopDown,
  levelParamForFloor,
} from '../plan2d/layout.ts';
import { StationPlan2D, type StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { findStationRoute } from '../route/search.ts';
import { StationSceneController } from '../scene/StationSceneController.ts';
import type { StationTheme } from '../theme.ts';
import { StationDetails } from './StationDetails.tsx';
import styles from './StationExplorer.module.css';
import { StepBar } from './StepBar.tsx';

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
  }, [dataset, floor, selected, route, sceneRef]);
  useEffect(() => sceneRef.current?.setExploded(exploded), [exploded, sceneRef]);
  useEffect(() => sceneRef.current?.setTheme(theme), [theme, sceneRef]);
  useEffect(() => sceneRef.current?.setLocale(locale), [locale, sceneRef]);
  useEffect(() => sceneRef.current?.focusStep(focusedStep), [focusedStep, sceneRef]);
  useEffect(() => {
    if (focusRequest && (focusRequest.floor === null || focusRequest.floor === floor)) {
      sceneRef.current?.focusPlace(focusRequest.id);
    }
  }, [focusRequest, floor, sceneRef]);
  return <div ref={host} data-station-viewport="" className={styles.viewport} />;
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
  onSceneFrame,
}: StationExplorerProps) {
  const sceneRef = useRef<StationSceneController>(null);
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [unavailable, setUnavailable] = useState(false);
  const [internalOrdinal, setOrdinal] = useState<number | null>(null);
  const [explodedState, setExploded] = useState(true);
  const [internalSelection, setInternalSelection] = useState<StationSelectionId | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [internalStepFree, setStepFree] = useState(false);
  const stepFree = stepFreeProp ?? internalStepFree;
  const [focusRequest, setFocusRequest] = useState<ViewportProps['focusRequest']>(null);
  const [routeFocus, setRouteFocus] = useState<{
    route: StationRouteFound;
    index: number;
    floor: number | null;
  } | null>(null);
  const planFloor =
    floorForLevelParam(dataset.levels, '1F') ?? floorsTopDown(dataset.levels)[0] ?? 0;
  const sceneVisible = view === '3d' && !unavailable;
  const graph = useMemo(() => buildIndoorGraph(dataset), [dataset]);
  const floors = useMemo(() => floorsTopDown(dataset.levels), [dataset.levels]);
  const controlledFloor = floorForLevelParam(dataset.levels, level);
  const ordinal = level !== undefined ? controlledFloor : internalOrdinal;
  const floor = ordinal !== null && floors.includes(ordinal) ? ordinal : null;
  useEffect(() => {
    if (controlledFloor !== null) {
      setExploded(true);
    }
  }, [controlledFloor]);
  const exploded = explodedState && floor === null;
  const facilities = useMemo(
    () => new Map([...dataset.places, ...dataset.links].map((item) => [item.id as string, item])),
    [dataset],
  );
  const selected = facilities.get(
    (selectedId !== undefined ? selectedId : internalSelection) ?? '',
  );
  const route = useMemo(() => {
    if (!from || !to) {
      return null;
    }
    return findStationRoute(graph, {
      complexId: dataset.complex.id,
      fromPlaceId: from as SkId<'place'>,
      toPlaceId: to as SkId<'place'>,
      mode: stepFree ? 'step_free' : 'standard',
    });
  }, [dataset.complex.id, from, to, stepFree, graph]);
  const found = route?.reachable ? route : null;
  const activeStep =
    found && routeFocus?.route === found && routeFocus.floor === floor
      ? found.steps[routeFocus.index]
      : undefined;
  const stepTarget = activeStep && graph.nodes.get(activeStep.toPlaceId);
  const choose = (id: StationSelectionId | null) => {
    if (selectedId === undefined) {
      setInternalSelection(id);
    }
    onSelect?.(id);
  };
  const chooseFloor = (next: number | null, unfold: boolean) => {
    if (level === undefined) {
      setOrdinal(next);
    }
    setFocusRequest(null);
    setRouteFocus(null);
    setExploded(next !== null || unfold);
    if (next !== floor) {
      onLevelChange?.(levelParamForFloor(dataset.levels, next));
    }
  };
  const chooseStepFree = (next: boolean) => {
    if (stepFreeProp === undefined) {
      setStepFree(next);
    }
    onStepFreeChange?.(next);
  };
  const navigateToStep = (step: StationRouteStep) => {
    if (sceneVisible && found) {
      setFocusRequest(null);
      setRouteFocus({ route: found, index: step.index, floor });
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
  const options = useMemo(() => {
    const lines = new Map(dataset.lines.map((line) => [line.id, nameText(line.names, locale)]));
    return dataset.places
      .filter((place) => place.fareZone !== 'roadway')
      .map((place) => {
        const names = new Set(
          place.tracks?.flatMap((track) =>
            track.services.flatMap(({ railLineId }) => lines.get(railLineId) ?? []),
          ),
        );
        const parts = [
          nameText(place.names, locale) ?? placeKindLabel(locale, place.kind),
          graph.nodes.get(place.id)?.level.label,
          ...names,
        ];
        return (
          <option key={place.id} value={place.id}>
            {parts.filter(Boolean).join(' · ')}
          </option>
        );
      });
  }, [dataset, graph, locale]);

  return (
    <section
      data-station-explorer=""
      data-view={sceneVisible ? '3d' : '2d'}
      data-active-level={levelParamForFloor(dataset.levels, floor) ?? ''}
      data-theme={theme}
      data-station-theme={theme}
      lang={langTag(locale)}
      aria-label={nameText(dataset.complex.names, locale) ?? t(locale, 'station')}
      className={styles.explorer}
    >
      <header className={styles.header}>
        <h1>{nameText(dataset.complex.names, locale) ?? t(locale, 'station')}</h1>
        <fieldset aria-label={t(locale, 'viewMode')}>
          <div className={styles.segmented}>
            <button
              type="button"
              aria-pressed={sceneVisible}
              disabled={unavailable}
              onClick={() => setView('3d')}
            >
              {t(locale, 'view3d')}
            </button>
            <button type="button" aria-pressed={!sceneVisible} onClick={() => setView('2d')}>
              {t(locale, 'view2d')}
            </button>
          </div>
        </fieldset>
      </header>
      <p className={styles.note}>
        {nameText(dataset.disclaimer, locale) ?? t(locale, 'schematicNote')}
      </p>
      <div className={styles.body}>
        <div className={styles.main}>
          <div className={styles.tools}>
            <fieldset aria-label={t(locale, 'floors')} className={styles.floorButtons}>
              {sceneVisible ? (
                <button
                  type="button"
                  aria-pressed={floor === null}
                  onClick={() => chooseFloor(null, true)}
                >
                  {t(locale, 'allFloors')}
                </button>
              ) : null}
              {floors.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={item === (sceneVisible ? floor : (floor ?? planFloor))}
                  onClick={() => chooseFloor(item, false)}
                >
                  {floorLabel(dataset.levels, item)}
                </button>
              ))}
            </fieldset>
            {sceneVisible ? (
              <div className={styles.viewActions}>
                <button
                  type="button"
                  aria-pressed={exploded}
                  disabled={floor !== null}
                  onClick={() => chooseFloor(null, !exploded)}
                >
                  {t(locale, 'exploded')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRouteFocus(null);
                    sceneRef.current?.focusStep(null);
                    sceneRef.current?.resetView();
                  }}
                >
                  {t(locale, 'resetView')}
                </button>
              </div>
            ) : null}
          </div>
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
                onSelect={choose}
                onUnavailable={() => setUnavailable(true)}
                sceneRef={sceneRef}
              />
              {activeStep && found ? (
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
              onSelect={choose}
              route={found}
              hideFloorPicker
            />
          )}
        </div>
        <aside className={styles.guide}>
          <fieldset>
            <legend>{t(locale, 'route')}</legend>
            <div className={styles.routeInputs}>
              <label className={styles.field}>
                {t(locale, 'from')}
                <select value={from} onChange={(event) => setFrom(event.currentTarget.value)}>
                  <option value="">{t(locale, 'choosePlace')}</option>
                  {options}
                </select>
              </label>
              <label className={styles.field}>
                {t(locale, 'to')}
                <select value={to} onChange={(event) => setTo(event.currentTarget.value)}>
                  <option value="">{t(locale, 'choosePlace')}</option>
                  {options}
                </select>
              </label>
            </div>
            <label className={styles.stepFree}>
              <input
                type="checkbox"
                checked={stepFree}
                onChange={(event) => chooseStepFree(event.currentTarget.checked)}
              />
              {t(locale, 'stepFreeMode')}
            </label>
            <div
              aria-live="polite"
              data-station-route-mode={route?.mode}
              data-reachable={route?.reachable}
            >
              {found ? (
                <>
                  <p className={styles.routeSummary}>
                    <span>
                      {t(locale, 'gatePasses')} {found.gatePasses}
                    </span>
                    <span>
                      {t(locale, 'levelChanges')} {found.levelChanges}
                    </span>
                  </p>
                  {found.inferredLinkCount ? (
                    <p className={styles.routeNotice}>
                      {t(locale, 'inferredLinks')} {found.inferredLinkCount}
                    </p>
                  ) : null}
                  {stepFree && found.unconfirmedStepFreeCount ? (
                    <p className={styles.routeNotice}>
                      {t(locale, 'unconfirmedStepFree')} {found.unconfirmedStepFreeCount}
                    </p>
                  ) : null}
                  <ol className={styles.steps}>
                    {found.steps.map((step) => {
                      const node = graph.nodes.get(step.toPlaceId);
                      const fromFloor = graph.nodes.get(step.fromPlaceId)?.level.label;
                      const toFloor = node?.level.label;
                      const facility = facilities.get(step.linkId);
                      const target = node
                        ? (nameText(node.place.names, locale) ??
                          placeKindLabel(locale, node.place.kind))
                        : t(locale, 'unknown');
                      return (
                        <li key={step.index}>
                          <button
                            type="button"
                            data-route-step={step.index}
                            aria-pressed={
                              sceneVisible
                                ? activeStep?.index === step.index
                                : selected?.id === step.linkId
                            }
                            onClick={() => navigateToStep(step)}
                          >
                            <span className={styles.stepMeta}>
                              <span className={styles.badge}>
                                {fromFloor !== toFloor && fromFloor
                                  ? `${fromFloor} → ${toFloor}`
                                  : toFloor}
                              </span>
                              <span className={styles.badge}>
                                {linkKindLabel(locale, step.kind)}
                              </span>
                              {stepFree && step.stepFree === null ? (
                                <span className={styles.badge}>{t(locale, 'unverified')}</span>
                              ) : null}
                            </span>
                            {step.kind === 'passage'
                              ? target
                              : ((facility && nameText(facility.names, locale)) ?? target)}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : route && !route.reachable ? (
                <p className={styles.routeNotice}>{t(locale, `reason.${route.reason}`)}</p>
              ) : null}
            </div>
          </fieldset>
          <StationDetails
            dataset={dataset}
            locale={locale}
            facility={selected}
            onFocus={focus}
            onNavigateExternalLine={onNavigateExternalLine}
          />
        </aside>
      </div>
    </section>
  );
}
