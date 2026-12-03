/**
 * Itinerary comparison (spec §3.3, §6, §7): four sort tabs, cards side by side on desktop
 * and stacked on phones, the expanded itinerary remembered in `plan`, seat switching that
 * re-prices through `RouteService.fare`, the in-station transfer guide (§7.2) and the jump
 * to the Tickets fare calculator.
 */
import {
  type HubTransferPreview,
  ROUTE_SORT_STRATEGIES,
  type RouteItinerary,
  type RoutePlanResult,
  type RouteSortStrategy,
  type SurchargeType,
} from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useEffect, useId, useRef, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { JOURNEY_WEB } from '../../i18n/journey-web.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { useWebJourneyState } from '../journey/web-journey-state.ts';
import { AreaComparison } from './AreaComparison.tsx';
import { type FareView, ItineraryCard } from './ItineraryCard.tsx';
import { ItineraryDetail } from './ItineraryDetail.tsx';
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
import { errorText } from './use-route-plan.ts';

export interface RouteResultsProps {
  result: RoutePlanResult;
  today: string;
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

  return {
    view: (itinerary: RouteItinerary): FareView =>
      current.overrides[itinerary.id]?.view ?? { status: 'ready', fare: itinerary.fare },
    selection: (itinerary: RouteItinerary): SeatSelection =>
      current.overrides[itinerary.id]?.selection ?? selectionFromFare(itinerary, itinerary.fare),
    change,
  };
}

export function RouteResults({ result }: RouteResultsProps) {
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
  const expanded = result.itineraries.find((itinerary) => itinerary.id === search.plan);
  const rank = (itinerary: RouteItinerary) => result.itineraries.indexOf(itinerary) + 1;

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

  const recordRide = (itinerary: RouteItinerary) => {
    const view = seats.view(itinerary);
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
    update({ sort: next === 'fastest' ? undefined : next });

  return (
    <section className={styles.results} data-route-state="results">
      <div className={styles.resultsHead}>
        <h3 className={styles.heading}>
          {formatTemplate(copy.card.results, { n: String(result.itineraries.length) })}
        </h3>
        <fieldset
          className={styles.sortTabs}
          aria-describedby={sort === 'step_free' ? sortNoteId : undefined}
        >
          <legend className={styles.srOnly}>{copy.sort.label}</legend>
          {ROUTE_SORT_STRATEGIES.map((strategy) => (
            <button
              key={strategy}
              type="button"
              className={styles.sortTab}
              aria-pressed={sort === strategy}
              data-sort={strategy}
              title={strategy === 'step_free' ? copy.sort.stepFreeNote : undefined}
              onClick={() => chooseSort(strategy)}
            >
              {copy.sort.options[strategy]}
            </button>
          ))}
        </fieldset>
        {sort === 'step_free' ? (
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
        {result.itineraries.map((itinerary, position) => (
          <ItineraryCard
            key={itinerary.id}
            itinerary={itinerary}
            rank={position + 1}
            fare={seats.view(itinerary)}
            expanded={expanded?.id === itinerary.id}
            detailId={detailId}
            onToggle={() =>
              update({ plan: expanded?.id === itinerary.id ? undefined : itinerary.id })
            }
            index={places.index}
            lang={search.lang}
            copy={copy}
            pickedOrigin={pickedOrigin}
            pickedDestination={pickedDestination}
          />
        ))}
      </div>
      {expanded === undefined ? null : (
        <ItineraryDetail
          id={detailId}
          itinerary={expanded}
          rank={rank(expanded)}
          fare={seats.view(expanded)}
          selection={seats.selection(expanded)}
          onRequired={(legId, group: readonly SurchargeType[], product) =>
            seats.change(expanded, chooseRequired(seats.selection(expanded), legId, group, product))
          }
          onOptional={(legId, product, on) =>
            seats.change(expanded, toggleOptional(seats.selection(expanded), legId, product, on))
          }
          onOpenTour={openTour}
          recordLabel={JOURNEY_WEB[search.lang].recordRoute}
          onRecordRide={() => recordRide(expanded)}
          onOpenCalculator={() =>
            update({
              module: 'tickets',
              from: expanded.originStationId,
              to: expanded.destinationStationId,
              plan: undefined,
            })
          }
          index={places.index}
          lang={search.lang}
          copy={copy}
        />
      )}
    </section>
  );
}
