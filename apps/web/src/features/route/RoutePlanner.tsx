/**
 * SENKIRO Route planner (spec §7.1): origin / destination pickers that only ever write
 * place `SkId`s, the §2.8 time, sort and ticket parameters, and the plan results. The URL is
 * the single source of truth: a refresh or a shared link re-plans the same query.
 */
import {
  APP_REGIONS,
  type AppRegion,
  isSkId,
  parseRoutePlaceRef,
  parseSkId,
  type RoutePlanResult,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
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
import type { LegacyFareArrival } from '../../app/legacy-arrival.ts';
import { ROUTE_TIMETABLE, TIMETABLE_CATALOG } from '../../modules/timetables/catalog.ts';
import { TimetableLookup } from '../../modules/timetables/TimetableLookup.tsx';
import { catalogName } from '../../modules/timetables/TimetableParts.tsx';
import { TIMETABLE_COPY } from '../../modules/timetables/timetable-messages.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { useShellUi } from '../../state/ui-store.ts';
import type { PassPlan } from '../passes/pass-engine.ts';
import {
  canQuoteOrdinaryFare,
  type OrdinaryFareInputs,
  OrdinaryFareResults,
} from '../tickets-calc/OrdinaryFareResults.tsx';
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
import { routeQueryOf, timeModeOf, todayInJapan, type UrlTimeMode } from './route-query.ts';
import {
  type PreferredPlanState,
  preferenceOf,
  preferredKey,
  usePreferredPlan,
} from './use-preferred-plan.ts';
import { useRoutePlan } from './use-route-plan.ts';

type LookupMode = 'plan' | 'ordinary' | 'timetable';
const STATION_ONLY = ['station'] as const;

function isOutsideRegion(id: string | undefined, region: AppRegion): boolean {
  if (id === undefined || parseRoutePlaceRef(id) === null) {
    return false;
  }
  const { scope } = parseSkId(id);
  return scope !== region && APP_REGIONS.some((candidate) => candidate === scope);
}

/** Kobe subway stations are in the timetable only, so a link to one can mean nothing else. */
function startsInTimetable(from: string | undefined, to: string | undefined): boolean {
  const { stations } = TIMETABLE_CATALOG.kobe;
  return [from, to].some((id) => id !== undefined && stations[id] !== undefined);
}

const DEFAULT_TIME = '09:00';

interface MapSession {
  endpoint: RouteEndpoint;
  region: AppRegion;
  trigger: HTMLButtonElement;
}

export function RoutePlanner({
  MapSurface = AtlasRouteMap,
  legacyArrival = null,
}: {
  MapSurface?: ComponentType<RouteMapSurfaceProps>;
  legacyArrival?: LegacyFareArrival | null;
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
  const [lookup, setLookup] = useState<{ arrival: typeof legacyArrival; mode: LookupMode }>(() => ({
    arrival: legacyArrival,
    mode:
      legacyArrival !== null
        ? 'ordinary'
        : startsInTimetable(search.from, search.to)
          ? 'timetable'
          : 'plan',
  }));
  // An itinerary may use particular member stations of an area. Show them in the same
  // fields while the ordinary fare is active, then restore the plan and its shared URL.
  const [itineraryInputs, setItineraryInputs] = useState<{
    region: AppRegion;
    inputs: OrdinaryFareInputs;
  } | null>(null);
  if (lookup.arrival !== legacyArrival) {
    setLookup({ arrival: legacyArrival, mode: legacyArrival === null ? 'plan' : 'ordinary' });
    setItineraryInputs(null);
  } else if (itineraryInputs !== null && itineraryInputs.region !== search.region) {
    setItineraryInputs(null);
  }
  const ordinary = lookup.mode === 'ordinary';
  const timetable = lookup.mode === 'timetable';
  const seed =
    ordinary && itineraryInputs?.region === search.region ? itineraryInputs.inputs : null;
  const input = seed ?? search;
  const clearFrom = isOutsideRegion(search.from, search.region);
  const clearTo = isOutsideRegion(search.to, search.region);
  const [clearedRegion, setClearedRegion] = useState<AppRegion | null>(null);
  const from = isOutsideRegion(input.from, search.region) ? undefined : input.from;
  const to = isOutsideRegion(input.to, search.region) ? undefined : input.to;
  const patchInputs = (patch: Partial<OrdinaryFareInputs>) => {
    if (seed === null) {
      update({ ...patch, plan: undefined });
    } else {
      setItineraryInputs({ region: search.region, inputs: { ...seed, ...patch } });
    }
  };
  const chooseLookup = (mode: LookupMode) => {
    setItineraryInputs(null);
    setLookup({ arrival: legacyArrival, mode });
  };
  const openOrdinaryFare = (inputs: OrdinaryFareInputs) => {
    setItineraryInputs({ region: search.region, inputs });
    setLookup({ arrival: legacyArrival, mode: 'ordinary' });
    fromRef.current?.focus();
  };
  const [nonce, setNonce] = useState(0);
  const today = useMemo(() => todayInJapan(), []);
  const connected = routeService?.regions.includes(search.region) === true;
  const query = useMemo(
    () => (ordinary || timetable || clearFrom || clearTo ? null : routeQueryOf(search, today)),
    [search, today, ordinary, timetable, clearFrom, clearTo],
  );
  const fareInputs = { from, to, date: input.date ?? today };
  const preference = preferenceOf(search);
  const ordinaryPlan = useRoutePlan(
    connected && preference === null ? routeService : undefined,
    query,
    nonce,
  );
  const preferredPlan = usePreferredPlan(connected ? preference : null, query, nonce);
  const plan = preference === null ? ordinaryPlan : preferredPlan;
  const timeMode = timeModeOf(search);

  useEffect(() => {
    if (clearFrom || clearTo) {
      setClearedRegion(search.region);
      update(
        {
          ...(clearFrom ? { from: undefined } : {}),
          ...(clearTo ? { to: undefined } : {}),
          plan: undefined,
        },
        { replace: true },
      );
    } else {
      setClearedRegion((current) => (current === search.region ? current : null));
    }
  }, [clearFrom, clearTo, search.region, update]);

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
    if ((endpoint === 'from' ? from : to) !== station) {
      patchInputs({ [endpoint]: station });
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

  const near = mapSession?.endpoint === 'to' ? (to ?? from) : (from ?? to);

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
        <div className={styles.smallField}>
          <span className={styles.fieldLabel}>{copy.form.lookup}</span>
          <SegmentedControl
            label={copy.form.lookup}
            size="sm"
            value={lookup.mode}
            options={[
              { value: 'plan', label: copy.form.plan },
              { value: 'ordinary', label: copy.tickets.heading },
              { value: 'timetable', label: copy.form.timetable },
            ]}
            onValueChange={chooseLookup}
          />
        </div>
        {clearedRegion === search.region && (from === undefined || to === undefined) ? (
          <p className={styles.notice} role="status">
            {copy.picker.regionCleared}
          </p>
        ) : null}
        {timetable ? null : (
          <>
            <div key={search.region} className={styles.ends}>
              <PlacePicker
                end="from"
                label={m.search.from}
                placeholder={m.search.fromPlaceholder}
                value={from}
                onChange={(id) => patchInputs({ from: id })}
                kinds={ordinary ? STATION_ONLY : undefined}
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
                disabled={from === undefined && to === undefined}
                onClick={() => {
                  activeMap.current = null;
                  setMap(null);
                  patchInputs({ from: to, to: from });
                }}
              >
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  aria-hidden="true"
                  focusable="false"
                >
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
                value={to}
                onChange={(id) => patchInputs({ to: id })}
                kinds={ordinary ? STATION_ONLY : undefined}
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
                  value={fareInputs.date}
                  onChange={(event) => patchInputs({ date: event.target.value || undefined })}
                />
              </label>
              {ordinary ? null : (
                <>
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
                </>
              )}
            </div>
            <div className={styles.formActions}>
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={
                  !connected || (ordinary ? !canQuoteOrdinaryFare(fareInputs) : query === null)
                }
              >
                {ordinary ? copy.tickets.submit : copy.form.replan}
              </button>
            </div>
          </>
        )}
      </form>
      {timetable ? (
        <TimetableLookup
          region={search.region}
          from={from}
          to={to}
          date={search.date}
          time={search.time}
          copy={TIMETABLE_COPY[search.lang]}
          nameOf={(id) => {
            const names = places.index?.stations.get(id)?.names;
            const name = names === undefined ? null : resolveLocalizedName(names, search.lang);
            return name === null || name.resolvedLocale === 'unknown'
              ? catalogName(ROUTE_TIMETABLE[search.region])(id)
              : { text: name.text, lang: name.resolvedLocale };
          }}
          onChange={(patch) => update({ ...patch, plan: undefined })}
        />
      ) : ordinary ? (
        <OrdinaryFareResults {...fareInputs} refresh={nonce} legacy={legacyArrival !== null} />
      ) : (
        <PlannerBody
          copy={copy}
          connected={connected}
          regionName={m.regions[search.region].name}
          hasQuery={query !== null}
          samePlace={query !== null && search.from === search.to}
          plan={plan}
          planKey={preferredKey(preference, query)}
          onOpenOrdinaryFare={openOrdinaryFare}
          onOpenTimetable={() => chooseLookup('timetable')}
        />
      )}
    </div>
  );
}

interface PlannerBodyProps {
  copy: RouteCopy;
  connected: boolean;
  regionName: string;
  hasQuery: boolean;
  samePlace: boolean;
  plan: PreferredPlanState;
  /** Key of the query on screen; a result for an older query is never shown. */
  planKey: string;
  onOpenOrdinaryFare: (seed: OrdinaryFareInputs) => void;
  onOpenTimetable: () => void;
}

function PlannerBody({
  copy,
  connected,
  regionName,
  hasQuery,
  samePlace,
  plan,
  planKey,
  onOpenOrdinaryFare,
  onOpenTimetable,
}: PlannerBodyProps) {
  const { routeService } = useShellSlots();
  if (!connected) {
    return (
      <div className={styles.notice} data-route-state="engine-missing">
        {routeService === undefined
          ? copy.state.engineMissing
          : formatTemplate(copy.state.regionUnsupported, { region: regionName })}
        <p className={styles.reason}>
          <button
            type="button"
            className={styles.linkButton}
            data-open-timetable=""
            onClick={onOpenTimetable}
          >
            {copy.state.openTimetable}
          </button>
        </p>
      </div>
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
  return (
    <PlanOutcome
      result={plan.result}
      preferred={plan.preferred}
      copy={copy}
      onOpenOrdinaryFare={onOpenOrdinaryFare}
    />
  );
}

function PlanOutcome({
  result,
  preferred,
  copy,
  onOpenOrdinaryFare,
}: {
  result: RoutePlanResult;
  preferred: PassPlan | undefined;
  copy: RouteCopy;
  onOpenOrdinaryFare: (seed: OrdinaryFareInputs) => void;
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
  return (
    <RouteResults result={result} preferred={preferred} onOpenOrdinaryFare={onOpenOrdinaryFare} />
  );
}
