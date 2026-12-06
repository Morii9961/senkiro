/**
 * SENKIRO Route planner (spec §7.1): origin / destination pickers that only ever write
 * place `SkId`s, the §2.8 time, sort and ticket parameters, and the plan results. The URL is
 * the single source of truth: a refresh or a shared link re-plans the same query.
 */
import { type AppRegion, isSkId, type RoutePlanResult, type SkId } from '@senkiro/contracts';
import { formatTemplate, SegmentedControl } from '@senkiro/ui-kit';
import {
  type ComponentType,
  type FormEvent,
  type MouseEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../../app/hooks.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { useShellUi } from '../../state/ui-store.ts';
import { type CalculatorInputs, TicketsCalculator } from '../tickets-calc/TicketsCalculator.tsx';
import {
  AtlasRouteMap,
  MapEndpointPicker,
  type RouteEndpoint,
  type RouteMapSurfaceProps,
} from './MapEndpointPicker.tsx';
import { PlacePicker } from './PlacePicker.tsx';
import { RouteResults } from './RouteResults.tsx';
import styles from './route.module.css';
import { ENDPOINT_COPY } from './route-endpoint-copy.ts';
import { ROUTE_COPY, type RouteCopy } from './route-messages.ts';
import { useRoutePlaces } from './route-places.ts';
import {
  queryKey,
  routeQueryOf,
  timeModeOf,
  todayInJapan,
  type UrlTimeMode,
} from './route-query.ts';
import { useRoutePlan } from './use-route-plan.ts';

const DEFAULT_TIME = '09:00';

interface MapSession {
  endpoint: RouteEndpoint;
  region: AppRegion;
  trigger: HTMLButtonElement;
}

export function RoutePlanner({
  MapSurface = AtlasRouteMap,
}: {
  MapSurface?: ComponentType<RouteMapSurfaceProps>;
} = {}) {
  const search = useAppSearch();
  const m = useMessages();
  const copy = ROUTE_COPY[search.lang];
  const update = useUpdateSearch();
  const { routeService } = useShellSlots();
  const places = useRoutePlaces(search.region);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const mapHeading = useId();
  const activeMap = useRef<MapSession | null>(null);
  const [map, setMap] = useState<MapSession | null>(null);
  const [draftReset, setDraftReset] = useState({ from: 0, to: 0 });
  const endpointCopy = ENDPOINT_COPY[search.lang];
  const mapSession = map?.region === search.region ? map : null;
  const focusRequested = useShellUi((state) => state.routeFocusRequested);
  const requestRouteFocus = useShellUi((state) => state.requestRouteFocus);
  const calcHeading = useId();
  const calcTrigger = useRef<HTMLButtonElement>(null);
  const [calculator, setCalculator] = useState<{ seed: CalculatorInputs } | null>(null);
  useLayoutEffect(() => {
    if (calculator !== null) {
      document.getElementById(calcHeading)?.focus();
    }
  }, [calculator, calcHeading]);
  const openCalculator = (seed: CalculatorInputs) => setCalculator({ seed });
  const closeCalculator = () => {
    setCalculator(null);
    calcTrigger.current?.focus();
  };
  const [nonce, setNonce] = useState(0);
  const today = useMemo(() => todayInJapan(), []);
  const connected = routeService?.regions.includes(search.region) === true;
  const query = useMemo(() => routeQueryOf(search, today), [search, today]);
  const plan = useRoutePlan(connected ? routeService : undefined, query, nonce);
  const timeMode = timeModeOf(search);

  useEffect(() => {
    if (focusRequested) {
      fromRef.current?.focus();
      requestRouteFocus(false);
    }
  }, [focusRequested, requestRouteFocus]);

  useLayoutEffect(() => {
    if (mapSession !== null) {
      document.getElementById(mapHeading)?.focus();
    }
  }, [mapSession, mapHeading]);

  useEffect(() => {
    if (map === null) {
      return undefined;
    }
    if (mapSession === null) {
      activeMap.current = null;
      setMap(null);
      return undefined;
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      activeMap.current = null;
      setMap(null);
      map.trigger.focus();
    };
    window.addEventListener('keydown', onEscape, true);
    return () => window.removeEventListener('keydown', onEscape, true);
  }, [map, mapSession]);

  const finishMap = (session: MapSession, station?: SkId<'station'>) => {
    if (activeMap.current !== session) {
      return;
    }
    activeMap.current = null;
    setMap(null);
    if (station === undefined) {
      session.trigger.focus();
      return;
    }
    const { endpoint } = session;
    setDraftReset((current) => ({ ...current, [endpoint]: current[endpoint] + 1 }));
    if (search[endpoint] !== station) {
      update({ [endpoint]: station, plan: undefined });
    }
    (endpoint === 'from' ? fromRef : toRef).current?.focus();
  };

  const mapAction = (endpoint: RouteEndpoint) => (
    <button
      type="button"
      className={styles.linkButton}
      data-map-start={endpoint}
      aria-expanded={mapSession?.endpoint === endpoint}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (mapSession?.endpoint === endpoint) {
          finishMap(mapSession);
          return;
        }
        const session = { endpoint, region: search.region, trigger: event.currentTarget };
        activeMap.current = session;
        setMap(session);
      }}
    >
      {endpointCopy[endpoint]}
    </button>
  );

  const near =
    mapSession?.endpoint === 'to' ? (search.to ?? search.from) : (search.from ?? search.to);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNonce((value) => value + 1);
  };

  const setTimeMode = (mode: UrlTimeMode) => {
    if (mode === 'any') {
      update({ timeMode: 'any', time: undefined, plan: undefined });
    } else {
      update({ timeMode: mode, time: search.time ?? DEFAULT_TIME, plan: undefined });
    }
  };

  return (
    <div className={styles.planner} data-route-planner="">
      {routeService?.preview === true ? (
        <p className={styles.demoBanner} role="note" data-demo-data="">
          {copy.state.demoBanner}
        </p>
      ) : null}
      <form className={styles.form} onSubmit={submit} aria-label={m.route.heading}>
        <div className={styles.ends}>
          <PlacePicker
            end="from"
            label={m.search.from}
            placeholder={m.search.fromPlaceholder}
            value={search.from}
            onChange={(id) => update({ from: id, plan: undefined })}
            places={places}
            lang={search.lang}
            copy={copy}
            inputRef={fromRef}
            resetDraft={draftReset.from}
            mapAction={mapAction('from')}
          />
          <button
            type="button"
            className={styles.swap}
            aria-label={m.search.swap}
            title={m.search.swap}
            disabled={search.from === undefined && search.to === undefined}
            onClick={() => {
              activeMap.current = null;
              setMap(null);
              update({ from: search.to, to: search.from, plan: undefined });
            }}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path
                d="M5 2v11m0 0-3-3m3 3 3-3M11 14V3m0 0 3 3m-3-3-3 3"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <PlacePicker
            end="to"
            label={m.search.to}
            placeholder={m.search.toPlaceholder}
            value={search.to}
            onChange={(id) => update({ to: id, plan: undefined })}
            places={places}
            lang={search.lang}
            copy={copy}
            inputRef={toRef}
            resetDraft={draftReset.to}
            mapAction={mapAction('to')}
          />
        </div>
        {mapSession === null ? null : (
          <MapEndpointPicker
            key={mapSession.endpoint}
            Surface={MapSurface}
            surface={{
              endpoint: mapSession.endpoint,
              region: search.region,
              theme: search.theme,
              lang: search.lang,
              near: isSkId(near, 'station') ? near : undefined,
              label: endpointCopy[mapSession.endpoint],
              loadingLabel: endpointCopy.loading,
              unavailableLabel: endpointCopy.unavailable,
              onCancel: () => finishMap(mapSession),
            }}
            places={places}
            copy={copy}
            endpointCopy={endpointCopy}
            onConfirm={(station) => finishMap(mapSession, station)}
            headingId={mapHeading}
          />
        )}
        <div className={styles.when}>
          <label className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.date}</span>
            <input
              type="date"
              className={styles.input}
              value={search.date ?? today}
              onChange={(event) =>
                update({
                  date: event.target.value === '' ? undefined : event.target.value,
                  plan: undefined,
                })
              }
            />
          </label>
          <div className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.timeMode}</span>
            <SegmentedControl
              label={copy.form.timeMode}
              size="sm"
              value={timeMode}
              options={(['depart', 'arrive', 'any'] as const).map((value) => ({
                value,
                label: copy.form.modes[value],
              }))}
              onValueChange={setTimeMode}
            />
          </div>
          <label className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.time}</span>
            <input
              type="time"
              className={styles.input}
              value={search.time ?? ''}
              disabled={timeMode === 'any'}
              onChange={(event) =>
                update({
                  time: event.target.value === '' ? undefined : event.target.value,
                  plan: undefined,
                })
              }
            />
          </label>
        </div>
        <div className={styles.formActions}>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!connected || query === null}
          >
            {copy.form.replan}
          </button>
        </div>
      </form>
      <button
        ref={calcTrigger}
        type="button"
        className={styles.button}
        aria-expanded={calculator !== null}
        onClick={() => {
          if (calculator !== null) {
            closeCalculator();
          } else {
            openCalculator({ from: search.from, to: search.to, date: search.date });
          }
        }}
      >
        {copy.tickets.heading}
      </button>
      {calculator === null ? null : (
        <section className={styles.pickPane} data-route-calculator="" aria-labelledby={calcHeading}>
          <h3 id={calcHeading} tabIndex={-1} className={styles.srOnly}>
            {copy.tickets.heading}
          </h3>
          <TicketsCalculator key={JSON.stringify(calculator.seed)} seed={calculator.seed} />
          <button type="button" className={styles.button} onClick={closeCalculator}>
            {copy.state.dismiss}
          </button>
        </section>
      )}
      <PlannerBody
        copy={copy}
        connected={connected}
        regionName={m.regions[search.region].name}
        hasQuery={query !== null}
        samePlace={query !== null && search.from === search.to}
        plan={plan}
        planKey={queryKey(query)}
        onOpenCalculator={openCalculator}
      />
    </div>
  );
}

interface PlannerBodyProps {
  copy: RouteCopy;
  connected: boolean;
  regionName: string;
  hasQuery: boolean;
  samePlace: boolean;
  plan: ReturnType<typeof useRoutePlan>;
  /** Key of the query on screen; a result for an older query is never shown. */
  planKey: string;
  onOpenCalculator: (seed: CalculatorInputs) => void;
}

function PlannerBody({
  copy,
  connected,
  regionName,
  hasQuery,
  samePlace,
  plan,
  planKey,
  onOpenCalculator,
}: PlannerBodyProps) {
  const { routeService } = useShellSlots();
  if (!connected) {
    return (
      <p className={styles.notice} data-route-state="engine-missing">
        {routeService === undefined
          ? copy.state.engineMissing
          : formatTemplate(copy.state.regionUnsupported, { region: regionName })}
      </p>
    );
  }
  if (!hasQuery) {
    return (
      <p className={styles.notice} data-route-state="need-places">
        {copy.state.needPlaces}
      </p>
    );
  }
  if (samePlace) {
    return (
      <p className={styles.notice} data-route-state="same-place">
        {copy.state.samePlace}
      </p>
    );
  }
  if (plan.status === 'loading' || plan.status === 'idle' || plan.key !== planKey) {
    return (
      <p className={styles.notice} role="status" data-route-state="planning">
        {copy.state.planning}
      </p>
    );
  }
  if (plan.status === 'error') {
    return (
      <p className={styles.errorNotice} role="alert" data-route-state="error">
        {formatTemplate(copy.state.error, { error: plan.error })}
      </p>
    );
  }
  return <PlanOutcome result={plan.result} copy={copy} onOpenCalculator={onOpenCalculator} />;
}

function PlanOutcome({
  result,
  copy,
  onOpenCalculator,
}: {
  result: RoutePlanResult;
  copy: RouteCopy;
  onOpenCalculator: (seed: CalculatorInputs) => void;
}) {
  if (result.status !== 'OK' || result.itineraries.length === 0) {
    const status = result.status === 'OK' ? 'NO_ROUTE' : result.status;
    return (
      <div className={styles.notice} data-route-state="no-route" data-plan-status={status}>
        <strong>{copy.state.status[status]}</strong>
        <p className={styles.reason}>
          {formatTemplate(copy.state.reason, { reason: result.statusReason })}
        </p>
      </div>
    );
  }
  return <RouteResults result={result} onOpenCalculator={onOpenCalculator} />;
}
