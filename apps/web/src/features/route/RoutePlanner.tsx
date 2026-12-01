/**
 * SENKIRO Route planner (spec §7.1): origin / destination pickers that only ever write
 * place `SkId`s, the §2.8 time, sort and ticket parameters, and the plan results. The URL is
 * the single source of truth: a refresh or a shared link re-plans the same query.
 */
import type { RoutePlanResult } from '@senkiro/contracts';
import { formatTemplate, SegmentedControl } from '@senkiro/ui-kit';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../../app/hooks.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { useShellUi } from '../../state/ui-store.ts';
import { PlacePicker } from './PlacePicker.tsx';
import { RouteResults } from './RouteResults.tsx';
import styles from './route.module.css';
import { ROUTE_COPY, type RouteCopy } from './route-messages.ts';
import { useRoutePlaces } from './route-places.ts';
import {
  queryKey,
  routeQueryOf,
  ticketTypeOf,
  timeModeOf,
  todayInJapan,
  type UrlTimeMode,
  urlTicketOf,
} from './route-query.ts';
import { useRoutePlan } from './use-route-plan.ts';

const DEFAULT_TIME = '09:00';

export function RoutePlanner() {
  const search = useAppSearch();
  const m = useMessages();
  const copy = ROUTE_COPY[search.lang];
  const update = useUpdateSearch();
  const { routeService } = useShellSlots();
  const places = useRoutePlaces(search.region);
  const fromRef = useRef<HTMLInputElement>(null);
  const focusRequested = useShellUi((state) => state.routeFocusRequested);
  const requestRouteFocus = useShellUi((state) => state.requestRouteFocus);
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
          />
          <button
            type="button"
            className={styles.swap}
            aria-label={m.search.swap}
            title={m.search.swap}
            disabled={search.from === undefined && search.to === undefined}
            onClick={() => update({ from: search.to, to: search.from, plan: undefined })}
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
          />
        </div>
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
          <div className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.ticket}</span>
            <SegmentedControl
              label={copy.form.ticket}
              size="sm"
              value={ticketTypeOf(search.ticket)}
              options={[
                { value: 'ic_card', label: copy.form.tickets.ic },
                { value: 'ordinary_paper', label: copy.form.tickets.paper },
              ]}
              onValueChange={(ticketType) =>
                update({ ticket: urlTicketOf(ticketType), plan: undefined })
              }
            />
          </div>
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
      <PlannerBody
        copy={copy}
        connected={connected}
        regionName={m.regions[search.region].name}
        hasQuery={query !== null}
        samePlace={query !== null && search.from === search.to}
        plan={plan}
        planKey={queryKey(query)}
        today={today}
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
  today: string;
}

function PlannerBody({
  copy,
  connected,
  regionName,
  hasQuery,
  samePlace,
  plan,
  planKey,
  today,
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
  return <PlanOutcome result={plan.result} copy={copy} today={today} />;
}

function PlanOutcome({
  result,
  copy,
  today,
}: {
  result: RoutePlanResult;
  copy: RouteCopy;
  today: string;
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
  return <RouteResults result={result} today={today} />;
}
