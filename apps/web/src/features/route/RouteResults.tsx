/**
 * Itinerary comparison (spec §3.3, §6, §7): four sort tabs, cards side by side on desktop
 * and stacked on phones, the expanded itinerary remembered in `plan`, seat switching that
 * re-prices through `RouteService.fare`, the in-station transfer guide (§7.2) and the jump
 * to ordinary fares for the itinerary stations.
 */
import {
  type HubTransferPreview,
  ROUTE_SORT_STRATEGIES,
  type RouteItinerary,
  type RoutePlanResult,
  type RouteSortStrategy,
  type SurchargeType,
  type TicketType,
} from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { JOURNEY_WEB } from '../../i18n/journey-web.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { useWebJourneyState } from '../journey/web-journey-state.ts';
import type { PassPlan } from '../passes/pass-engine.ts';
import type { OrdinaryFareInputs } from '../tickets-calc/OrdinaryFareResults.tsx';
import { AreaComparison } from './AreaComparison.tsx';
import { type FareView, ItineraryCard } from './ItineraryCard.tsx';
import { ItineraryDetail } from './ItineraryDetail.tsx';
import { AddToTrip, PreferenceBar, PreferenceNote } from './RoutePreference.tsx';
import { itineraryToRideDrafts } from './ride-draft.ts';
import styles from './route.module.css';
import { isRouteServiceError } from './route-errors.ts';
import { ROUTE_COPY } from './route-messages.ts';
import { useRoutePlaces } from './route-places.ts';
import {
  chooseRequired,
  fareRequestOf,
  rideLegs,
  type SeatSelection,
  sameSelection,
  selectionFromFare,
  sortOf,
  toggleOptional,
} from './route-query.ts';
import { otherTicket } from './ticket-fare-comparison.tsx';
import { errorText } from './use-route-plan.ts';

export interface RouteResultsProps {
  result: RoutePlanResult;
  /** Set when the itineraries are in the order of a preference instead of `sort`. */
  preferred?: PassPlan | undefined;
  onOpenOrdinaryFare: (seed: OrdinaryFareInputs) => void;
}

interface Override {
  selection: SeatSelection;
  view: FareView;
}

/** Per-itinerary seat choices and re-priced fares; reset whenever a new plan arrives. */
function useSeatFares(result: RoutePlanResult) {
  const { routeService } = useShellSlots();
  const [state, setState] = useState<{
    result: RoutePlanResult;
    overrides: Readonly<Record<string, Override>>;
  }>({ result, overrides: {} });
  const calls = useRef(new Map<string, string>());
  let current = state;
  if (state.result !== result) {
    current = { result, overrides: {} };
    setState(current);
  }

  useEffect(() => {
    const pending = calls.current;
    return () => {
      for (const id of pending.values()) {
        routeService?.cancel(id);
      }
      pending.clear();
    };
  }, [routeService]);

  const set = (itineraryId: string, override: Override) =>
    setState((prev) =>
      prev.result === result
        ? { result, overrides: { ...prev.overrides, [itineraryId]: override } }
        : prev,
    );

  const change = (itinerary: RouteItinerary, selection: SeatSelection) => {
    const previous = calls.current.get(itinerary.id);
    if (previous !== undefined) {
      routeService?.cancel(previous);
      calls.current.delete(itinerary.id);
    }
    if (sameSelection(selection, selectionFromFare(itinerary, itinerary.fare))) {
      set(itinerary.id, { selection, view: { status: 'ready', fare: itinerary.fare } });
      return;
    }
    if (routeService === undefined) {
      return;
    }
    set(itinerary.id, { selection, view: { status: 'repricing' } });
    const call = routeService.fare(
      fareRequestOf(itinerary, selection, result.query.time.date, result.query.ticketType),
    );
    calls.current.set(itinerary.id, call.id);
    call.result.then(
      (fare) => {
        if (calls.current.get(itinerary.id) === call.id) {
          calls.current.delete(itinerary.id);
          set(itinerary.id, { selection, view: { status: 'ready', fare } });
        }
      },
      (error: unknown) => {
        if (
          calls.current.get(itinerary.id) === call.id &&
          !isRouteServiceError(error, 'cancelled')
        ) {
          calls.current.delete(itinerary.id);
          set(itinerary.id, { selection, view: { status: 'error', error: errorText(error) } });
        }
      },
    );
  };

  const defaults = useMemo(
    () =>
      new Map(
        result.itineraries.map((itinerary) => [
          itinerary.id,
          selectionFromFare(itinerary, itinerary.fare),
        ]),
      ),
    [result],
  );
  return {
    view: (itinerary: RouteItinerary): FareView =>
      current.overrides[itinerary.id]?.view ?? { status: 'ready', fare: itinerary.fare },
    selection: (itinerary: RouteItinerary): SeatSelection =>
      current.overrides[itinerary.id]?.selection ?? defaults.get(itinerary.id) ?? {},
    change,
  };
}

function useAlternativeFare(
  itinerary: RouteItinerary | undefined,
  selection: SeatSelection | undefined,
  date: string,
  primary: TicketType,
): FareView {
  const { routeService } = useShellSlots();
  const request = useMemo(
    () =>
      itinerary === undefined || selection === undefined
        ? null
        : fareRequestOf(itinerary, selection, date, otherTicket(primary)),
    [itinerary, selection, date, primary],
  );
  const [answer, setAnswer] = useState<{ request: typeof request; fare: FareView } | null>(null);
  useEffect(() => {
    if (routeService === undefined || request === null) {
      return undefined;
    }
    let live = true;
    const call = routeService.fare(request);
    call.result.then(
      (fare) => {
        if (live) {
          setAnswer({ request, fare: { status: 'ready', fare } });
        }
      },
      (error: unknown) => {
        if (live && !isRouteServiceError(error, 'cancelled')) {
          setAnswer({ request, fare: { status: 'error', error: errorText(error) } });
        }
      },
    );
    return () => {
      live = false;
      routeService.cancel(call.id);
    };
  }, [routeService, request]);
  if (answer !== null && answer.request === request) {
    return answer.fare;
  }
  return routeService === undefined ? { status: 'ready', fare: null } : { status: 'repricing' };
}

export function RouteResults({ result, preferred, onOpenOrdinaryFare }: RouteResultsProps) {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const copy = ROUTE_COPY[search.lang];
  const setRouteDrafts = useWebJourneyState((state) => state.setRouteDrafts);
  const places = useRoutePlaces(search.region);
  const detailId = useId();
  const sortNoteId = useId();
  const seats = useSeatFares(result);
  const [planChanged, setPlanChanged] = useState(false);
  const sort = sortOf(search);
  const showsSortNote = search.prefer === undefined && sort === 'step_free';
  const expanded = result.itineraries.find((itinerary) => itinerary.id === search.plan);
  const initialTicket = result.query.ticketType;
  const [ticketChoices, setTicketChoices] = useState<{
    result: RoutePlanResult;
    byItinerary: Record<string, TicketType>;
  }>({ result, byItinerary: {} });
  if (ticketChoices.result !== result) {
    setTicketChoices({ result, byItinerary: {} });
  }
  const alternativeFare = useAlternativeFare(
    expanded,
    expanded === undefined ? undefined : seats.selection(expanded),
    result.query.time.date,
    initialTicket,
  );
  const focusRequest = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (expanded === undefined || focusRequest.current !== expanded.id) {
      return;
    }
    focusRequest.current = null;
    const heading = document.getElementById(`${detailId}-${expanded.id}-heading`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: 'nearest' });
  }, [detailId, expanded]);

  const toggle = (itinerary: RouteItinerary) => {
    const open = expanded?.id !== itinerary.id;
    focusRequest.current = open ? itinerary.id : null;
    if (!open) {
      document.getElementById(`${detailId}-${itinerary.id}-toggle`)?.focus();
    }
    update({ plan: open ? itinerary.id : undefined });
  };

  // Spec §7.1: a remembered itinerary that the re-planned result no longer contains is
  // cleared, and the user is told why.
  useEffect(() => {
    if (search.plan !== undefined && expanded === undefined) {
      setPlanChanged(true);
      update({ plan: undefined }, { replace: true });
    }
  }, [search.plan, expanded, update]);

  const pickedOrigin =
    result.query.origin.kind === 'station' ? result.query.origin.stationId : null;
  const pickedDestination =
    result.query.destination.kind === 'station' ? result.query.destination.stationId : null;

  const openTour = (preview: HubTransferPreview) =>
    update({
      hub: preview.hub,
      hubFrom: preview.fromPlaceId,
      hubTo: preview.toPlaceId,
      stepFree: preview.stepFree || undefined,
      level: undefined,
      selection: undefined,
    });

  const recordRide = (itinerary: RouteItinerary, view: FareView) => {
    const travelDate = result.query.time.date;
    setRouteDrafts({
      ...itineraryToRideDrafts(
        { ...itinerary, fare: view.status === 'ready' ? view.fare : null },
        travelDate,
      ),
      travelDate,
      routeLegs: rideLegs(itinerary),
    });
    update({ module: 'journey', view: 'record', date: travelDate, hub: undefined });
  };

  const chooseSort = (next: RouteSortStrategy) =>
    update({ sort: next === 'fastest' ? undefined : next, prefer: undefined, pass: undefined });

  return (
    <section className={styles.results} data-route-state="results">
      <div className={styles.resultsHead}>
        <h3 className={styles.heading}>
          {formatTemplate(copy.card.results, { n: String(result.itineraries.length) })}
        </h3>
        <fieldset
          className={styles.sortTabs}
          aria-describedby={showsSortNote ? sortNoteId : undefined}
        >
          <legend className={styles.srOnly}>{copy.sort.label}</legend>
          {ROUTE_SORT_STRATEGIES.map((strategy) => (
            <button
              key={strategy}
              type="button"
              className={styles.sortTab}
              aria-pressed={search.prefer === undefined && sort === strategy}
              data-sort={strategy}
              title={strategy === 'step_free' ? copy.sort.stepFreeNote : undefined}
              onClick={() => chooseSort(strategy)}
            >
              {copy.sort.options[strategy]}
            </button>
          ))}
        </fieldset>
        <PreferenceBar />
        {showsSortNote ? (
          <p id={sortNoteId} className={styles.sortNote} data-sort-note="step_free">
            {copy.sort.stepFreeNote}
          </p>
        ) : null}
      </div>
      {planChanged ? (
        <p className={styles.notice} role="status" data-plan-changed="">
          {copy.state.planChanged}{' '}
          <button type="button" className={styles.linkButton} onClick={() => setPlanChanged(false)}>
            {copy.state.dismiss}
          </button>
        </p>
      ) : null}
      {result.query.origin.kind === 'area' &&
      result.query.destination.kind === 'area' &&
      places.index !== null ? (
        <AreaComparison
          itineraries={result.itineraries}
          index={places.index}
          lang={search.lang}
          copy={copy}
          fareFor={seats.view}
        />
      ) : null}
      <div className={styles.cards}>
        {result.itineraries.map((itinerary, position) => {
          const id = `${detailId}-${itinerary.id}`;
          const isOpen = expanded?.id === itinerary.id;
          return (
            <Fragment key={itinerary.id}>
              <ItineraryCard
                itinerary={itinerary}
                rank={position + 1}
                fare={seats.view(itinerary)}
                ticket={initialTicket}
                expanded={isOpen}
                detailId={id}
                onToggle={() => toggle(itinerary)}
                index={places.index}
                lang={search.lang}
                copy={copy}
                pickedOrigin={pickedOrigin}
                pickedDestination={pickedDestination}
                preference={
                  preferred === undefined ? null : (
                    <PreferenceNote plan={preferred} position={position} lang={search.lang} />
                  )
                }
              />
              {isOpen ? (
                <ItineraryDetail
                  id={id}
                  itinerary={itinerary}
                  rank={position + 1}
                  fare={seats.view(itinerary)}
                  alternativeFare={alternativeFare}
                  travelDate={result.query.time.date}
                  initialTicket={initialTicket}
                  ticket={ticketChoices.byItinerary[itinerary.id] ?? initialTicket}
                  onTicketChange={(ticket) =>
                    setTicketChoices((current) => ({
                      result,
                      byItinerary: { ...current.byItinerary, [itinerary.id]: ticket },
                    }))
                  }
                  selection={seats.selection(itinerary)}
                  onRequired={(legId, group: readonly SurchargeType[], product) =>
                    seats.change(
                      itinerary,
                      chooseRequired(seats.selection(itinerary), legId, group, product),
                    )
                  }
                  onOptional={(legId, product, on) =>
                    seats.change(
                      itinerary,
                      toggleOptional(seats.selection(itinerary), legId, product, on),
                    )
                  }
                  onClose={() => toggle(itinerary)}
                  onOpenTour={openTour}
                  recordLabel={JOURNEY_WEB[search.lang].recordRoute}
                  onRecordRide={(view) => recordRide(itinerary, view)}
                  actions={
                    <AddToTrip
                      itinerary={itinerary}
                      selection={seats.selection(itinerary)}
                      query={result.query}
                      lang={search.lang}
                    />
                  }
                  onOpenOrdinaryFare={() =>
                    onOpenOrdinaryFare({
                      from: itinerary.originStationId,
                      to: itinerary.destinationStationId,
                      date: result.query.time.date,
                    })
                  }
                  index={places.index}
                  lang={search.lang}
                  copy={copy}
                />
              ) : null}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}
