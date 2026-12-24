import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type Locale,
  parseRoutePlaceRef,
  type RouteItinerary,
  type RouteQuery,
  type TicketType,
} from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { type FormEvent, useState } from 'react';
import { useShellSlots } from '../../slots/slots.tsx';
import { FareSummary } from '../route/ItineraryCard.tsx';
import { PlacePicker } from '../route/PlacePicker.tsx';
import { ROUTE_COPY } from '../route/route-messages.ts';
import { stationName, useRoutePlaces } from '../route/route-places.ts';
import {
  fareRequestOf,
  headlineMinutes,
  rideLegs,
  selectionFromFare,
  todayInJapan,
} from '../route/route-query.ts';
import { useRoutePlan } from '../route/use-route-plan.ts';
import { TicketTypeSelect } from './PassParts.tsx';
import type { PassCopy } from './pass-messages.ts';
import styles from './passes.module.css';
import { useTrip } from './trip-store.ts';

/** Finds a route on the page itself, so that a trip of several days needs no trips to Route. */
export function AddRoute({ copy, lang }: { copy: PassCopy; lang: Locale }) {
  const { trip } = copy;
  const routeCopy = ROUTE_COPY[lang];
  const { routeService } = useShellSlots();
  const places = useRoutePlaces('kansai');
  const add = useTrip((state) => state.add);
  const [from, setFrom] = useState<string>();
  const [to, setTo] = useState<string>();
  const [date, setDate] = useState(todayInJapan);
  const [time, setTime] = useState('');
  const [ticketType, setTicketType] = useState<TicketType>('ic_card');
  const [query, setQuery] = useState<RouteQuery | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const plan = useRoutePlan(routeService, query, 0);

  const origin = from === undefined ? null : parseRoutePlaceRef(from);
  const destination = to === undefined ? null : parseRoutePlaceRef(to);
  const find = (event: FormEvent) => {
    event.preventDefault();
    if (origin === null || destination === null) {
      return;
    }
    setAdded(null);
    setQuery({
      ...DEFAULT_ROUTE_QUERY_OPTIONS,
      region: 'kansai',
      origin,
      destination,
      ticketType,
      time: time === '' ? { kind: 'any_time', date } : { kind: 'depart_at', date, time },
    });
  };
  const addRoute = (itinerary: RouteItinerary, asked: RouteQuery) => {
    const { time: when } = asked;
    add([
      {
        date: when.date,
        time: when.kind === 'any_time' ? null : when.time,
        ticketType: asked.ticketType,
        source: 'route',
        rides: fareRequestOf(
          itinerary,
          selectionFromFare(itinerary, itinerary.fare),
          when.date,
          asked.ticketType,
        ).rides,
      },
    ]);
    setAdded(itinerary.id);
  };
  const itineraries =
    plan.status === 'done'
      ? plan.result.itineraries.filter((itinerary) => rideLegs(itinerary).length > 0).slice(0, 4)
      : [];
  return (
    <div className={styles.panel} data-add-route="">
      <form className={styles.block} onSubmit={find}>
        <div className={styles.ends}>
          <PlacePicker
            end="from"
            label={trip.from}
            placeholder={trip.fromPlaceholder}
            value={from}
            onChange={setFrom}
            places={places}
            lang={lang}
            copy={routeCopy}
          />
          <PlacePicker
            end="to"
            label={trip.to}
            placeholder={trip.toPlaceholder}
            value={to}
            onChange={setTo}
            places={places}
            lang={lang}
            copy={routeCopy}
          />
        </div>
        <div className={styles.fields}>
          <label className={styles.field}>
            {trip.date}
            <input
              type="date"
              required
              className={styles.input}
              value={date}
              onChange={({ target }) => setDate(target.value)}
            />
          </label>
          <label className={styles.field}>
            {trip.time}
            <input
              type="time"
              className={styles.input}
              value={time}
              onChange={({ target }) => setTime(target.value)}
            />
          </label>
          <TicketTypeSelect value={ticketType} onChange={setTicketType} lang={lang} />
          <button
            type="submit"
            className={styles.action}
            disabled={origin === null || destination === null || from === to}
          >
            {trip.find}
          </button>
        </div>
        <p className={styles.small}>{trip.timeHint}</p>
      </form>
      {plan.status === 'loading' ? (
        <p className={styles.text} role="status">
          {trip.finding}
        </p>
      ) : plan.status === 'error' ? (
        <p className={styles.text} role="alert">
          {formatTemplate(routeCopy.state.error, { error: plan.error })}
        </p>
      ) : plan.status === 'done' && itineraries.length === 0 ? (
        <p className={styles.text} role="status">
          {plan.result.status === 'OK' ? trip.noRoute : routeCopy.state.status[plan.result.status]}
        </p>
      ) : null}
      {plan.status !== 'done' || itineraries.length === 0 ? null : (
        <ul className={styles.rows}>
          {itineraries.map((itinerary) => (
            <li key={itinerary.id} data-found-route={itinerary.id}>
              <div className={styles.itemText}>
                <p className={styles.entryTitle}>
                  {rideLegs(itinerary).map(({ id, serviceCategory, boardStationId }, position) => (
                    <span key={id}>
                      {position === 0 ? '' : ' → '}
                      {stationName(places.index, boardStationId, lang)}{' '}
                      <span className={styles.small} lang="ja">
                        {serviceCategory}
                      </span>
                    </span>
                  ))}
                  {' → '}
                  {stationName(places.index, itinerary.destinationStationId, lang)}
                </p>
                <p className={styles.small}>
                  {formatTemplate(trip.minutes, {
                    min: String(Math.round(headlineMinutes(itinerary))),
                  })}
                </p>
                <FareSummary
                  view={{ status: 'ready', fare: itinerary.fare }}
                  lang={lang}
                  copy={routeCopy}
                />
              </div>
              <button
                type="button"
                className={styles.action}
                onClick={() => addRoute(itinerary, plan.result.query)}
              >
                {trip.add}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.text} role="status">
        {added === null ? '' : trip.added}
      </p>
    </div>
  );
}
