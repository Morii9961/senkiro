import type { Locale, RideRecord, TrackGraph } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useEffect, useState } from 'react';
import { stationName, useRoutePlaces } from '../route/route-places.ts';
import type { RideService } from './pass-engine.ts';
import type { PassCopy } from './pass-messages.ts';
import { getPassService } from './pass-service.ts';
import styles from './passes.module.css';
import { type TripEntry, useTrip } from './trip-store.ts';

type Log = 'loading' | 'failed' | { rides: RideRecord[]; graph: TrackGraph };

const unique = <T,>(items: readonly T[]) => [...new Set(items)];

/**
 * A log entry as a journey of the trip. The log says where the passenger went, not on which kind
 * of train; `null` when no published service fits.
 */
export function entryOfRide(
  ride: RideRecord,
  trains: readonly RideService[],
  graph: Pick<TrackGraph, 'segments'>,
): Omit<TripEntry, 'id'> | null {
  const [first] = trains;
  const segments = ride.segmentIds.map((id) => graph.segments.find((item) => item.id === id));
  if (first === undefined || segments.length === 0 || segments.includes(undefined)) {
    return null;
  }
  const known = segments.filter((segment) => segment !== undefined);
  return {
    date: ride.travelDate,
    time: null,
    ticketType: 'ic_card',
    source: 'record',
    trains: [...trains],
    rides: [
      {
        legId: ride.id,
        operatorIds: unique(known.map(({ operatorId }) => operatorId)),
        railLineIds:
          ride.lineId === null
            ? unique(known.flatMap(({ railLineIds }) => railLineIds))
            : [ride.lineId],
        segmentIds: [...ride.segmentIds],
        boardStationId: ride.originStationId,
        alightStationId: ride.destinationStationId,
        ...first,
        ...(trains.length > 1 ? { serviceCategory: '', surcharges: [] } : {}),
      },
    ],
  };
}

export function AddRecords({
  copy,
  lang,
  onDone,
}: {
  copy: PassCopy;
  lang: Locale;
  onDone: () => void;
}) {
  const { trip } = copy;
  const { index } = useRoutePlaces('kansai');
  const add = useTrip((state) => state.add);
  const [log, setLog] = useState<Log>('loading');
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [left, setLeft] = useState<readonly RideRecord[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    import('../journey/web-journey-session.ts')
      .then(async ({ getWebJourneySession }) => {
        const { access, query, graph } = await getWebJourneySession();
        const journey = await access.readJourney(query);
        if (!journey.ok) {
          throw new Error(journey.code);
        }
        return { rides: journey.value.timeline.map(({ ride }) => ride), graph };
      })
      .then(
        (value) => live && setLog(value),
        () => live && setLog('failed'),
      );
    return () => {
      live = false;
    };
  }, []);

  if (typeof log === 'string' || log.rides.length === 0) {
    return (
      <p className={styles.text} role={log === 'failed' ? 'alert' : 'status'}>
        {log === 'loading'
          ? trip.recordsLoading
          : log === 'failed'
            ? trip.recordsFailed
            : trip.recordsEmpty}
      </p>
    );
  }
  const text = (ride: RideRecord) =>
    formatTemplate(copy.result.journey, {
      date: ride.travelDate,
      from: stationName(index, ride.originStationId, lang),
      to: stationName(index, ride.destinationStationId, lang),
    });
  const bringIn = async () => {
    setBusy(true);
    setError(false);
    const rides = log.rides.filter(({ id }) => picked.includes(id));
    try {
      const service = getPassService();
      const found = await Promise.all(
        rides.map(async (ride) => {
          const path = {
            boardStationId: ride.originStationId,
            alightStationId: ride.destinationStationId,
            segmentIds: ride.segmentIds,
          };
          const [trains = []] = await service.rideServices([path], ride.travelDate);
          return { ride, entry: entryOfRide(ride, trains, log.graph) };
        }),
      );
      add(found.flatMap(({ entry }) => entry ?? []));
      const missing = found.flatMap(({ ride, entry }) => (entry === null ? [ride] : []));
      setLeft(missing);
      setPicked([]);
      if (missing.length === 0) {
        onDone();
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={styles.panel} data-add-records="">
      <fieldset className={styles.fieldset}>
        <legend className={styles.subtitle}>{trip.recordsPick}</legend>
        <ul className={`${styles.rows} ${styles.scroll}`}>
          {log.rides.map((ride) => (
            <li key={ride.id}>
              <label className={styles.pick}>
                <input
                  type="checkbox"
                  checked={picked.includes(ride.id)}
                  onChange={({ target }) =>
                    setPicked(
                      target.checked ? [...picked, ride.id] : picked.filter((id) => id !== ride.id),
                    )
                  }
                />
                {text(ride)}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          disabled={busy || picked.length === 0}
          onClick={() => void bringIn()}
        >
          {formatTemplate(trip.addPicked, { n: String(picked.length) })}
        </button>
      </div>
      {left.length === 0 ? null : (
        <p className={styles.text} role="alert">
          {formatTemplate(trip.noTrain, { list: left.map(text).join(' / ') })}
        </p>
      )}
      {error ? (
        <p className={styles.text} role="alert">
          {trip.recordsFailed}
        </p>
      ) : null}
    </div>
  );
}
