import {
  type AppTheme,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type JourneyQuery,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import type {
  JourneyConnectionTicketAccess,
  SaveConnectionTicketInput,
} from '@senkiro/journey-store';
import type { ConnectionTicketCoverage } from '@senkiro/local-db';
import { useEffect, useRef, useState } from 'react';
import styles from './museum.module.css';
import { CONNECTION_MESSAGES, MUSEUM_MESSAGES } from './museum-messages.ts';
import { TicketSpecimen } from './TicketSpecimen.tsx';
import {
  buildCommemorativeTicketFromCandidate,
  buildMuseumTicketFace,
  FARE_PRODUCT_SPECS,
  matchFaceStyle,
  renderTicketFaceSvg,
} from './ticket-museum-api.ts';

interface ConnectionTicketProps {
  readonly access: JourneyConnectionTicketAccess;
  readonly query: JourneyQuery;
  readonly timeline: JourneySnapshot['timeline'];
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly stationLabel?: (id: SkId<'station'>) => string;
  readonly onSaved: (ticket: CommemorativeTicket) => void;
}

export function ConnectionCoverageList({
  coverage,
  lang,
}: {
  readonly coverage: ConnectionTicketCoverage;
  readonly lang: Locale;
}) {
  return (
    <ol className={styles.coveredRides} data-connection-coverage="">
      {coverage.legs.map((leg) => (
        <li key={leg.rideId} data-covered-ride={leg.rideId}>
          {resolveLocalizedName(leg.originNames, lang).text} →{' '}
          {resolveLocalizedName(leg.destinationNames, lang).text}
          {' · '}
          {resolveLocalizedName(leg.operatorNames, lang).text}
        </li>
      ))}
    </ol>
  );
}

export function ConnectionTicket({
  access,
  query,
  timeline,
  lang,
  theme,
  stationLabel,
  onSaved,
}: ConnectionTicketProps) {
  const copy = CONNECTION_MESSAGES[lang];
  const museum = MUSEUM_MESSAGES[lang];
  const [ordered, setOrdered] = useState<readonly SkId<'ride'>[]>([]);
  const [pick, setPick] = useState<SkId<'ride'> | ''>('');
  const [request, setRequest] = useState<SaveConnectionTicketInput | null>(null);
  const [busy, setBusy] = useState<'confirm' | 'save' | null>(null);
  const [error, setError] = useState<'unavailable' | 'changed' | 'storage' | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  function update(ids: readonly SkId<'ride'>[]) {
    setOrdered(ids);
    setRequest(null);
    setError(null);
  }

  function move(index: number, delta: number) {
    const item = ordered[index];
    if (item === undefined) {
      return;
    }
    const reordered = ordered.filter((id) => id !== item);
    reordered.splice(index + delta, 0, item);
    update(reordered);
  }

  function describeRide(id: SkId<'ride'>) {
    const ride = timeline.find((entry) => entry.ride.id === id)?.ride;
    if (ride === undefined) {
      return id;
    }
    const route = stationLabel
      ? `${stationLabel(ride.originStationId)} → ${stationLabel(ride.destinationStationId)}`
      : resolveLocalizedName(ride.names, lang).text;
    return `${ride.travelDate} · ${route}`;
  }

  async function confirm() {
    setBusy('confirm');
    setRequest(null);
    setError(null);
    try {
      const result = await access.readConnectionCoverage(query, ordered);
      if (!alive.current) {
        return;
      }
      const firstRide = timeline.find(({ ride }) => ride.id === ordered[0])?.ride;
      if (!result.ok || firstRide === undefined) {
        setError(!result.ok && result.code === 'STORAGE_FAILURE' ? 'storage' : 'unavailable');
        return;
      }
      const coverage = result.value;
      const [first, second, ...rest] = coverage.legs;
      const last = rest.at(-1) ?? second;
      const kind = first.operatorCategory === 'jr' ? 'jr-fare' : 'private-fare';
      const match = matchFaceStyle({
        kind,
        operatorIds: coverage.legs.map((leg) => leg.operatorId),
      });
      if (match.reason !== 'jr-private-connection') {
        setError('unavailable');
        return;
      }
      const candidate = {
        ride: firstRide,
        originNames: first.originNames,
        destinationNames: last.destinationNames,
      };
      const face = buildMuseumTicketFace({
        kind,
        candidate,
        styleId: match.styleId,
        soleProductForRide: false,
      });
      const ticket = buildCommemorativeTicketFromCandidate({
        ticketId: `sk:ticket:kansai:connection-${crypto.randomUUID()}`,
        templateId: FARE_PRODUCT_SPECS[kind].fallbackTemplateId,
        productKind: kind,
        candidate,
        face,
      });
      setRequest({ query, coverage, ticket: { ...ticket, rideId: null } });
    } catch {
      if (alive.current) {
        setError('storage');
      }
    } finally {
      if (alive.current) {
        setBusy(null);
      }
    }
  }

  async function save() {
    if (request === null) {
      return;
    }
    setBusy('save');
    setError(null);
    try {
      const result = await access.saveConnectionTicket(request);
      if (!alive.current) {
        return;
      }
      if (result.ok) {
        onSaved(result.value);
      } else if (result.code === 'INVALID_INPUT' || result.code === 'CONFLICT') {
        setRequest(null);
        setError('changed');
      } else {
        setError('storage');
      }
    } catch {
      if (alive.current) {
        setError('storage');
      }
    } finally {
      if (alive.current) {
        setBusy(null);
      }
    }
  }

  const available = timeline.filter(({ ride }) => !ordered.includes(ride.id));
  const face = request?.ticket.face;
  return (
    <fieldset className={styles.kindGroup} data-connection-collect="" disabled={busy !== null}>
      <legend className={styles.sectionHeading}>{copy.chooseMode}</legend>
      <p className={styles.subtitle}>{copy.requirements}</p>
      <div className={styles.actionsRow}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{copy.pick}</span>
          <select
            className={styles.select}
            data-connection-select=""
            value={pick}
            onChange={(event) => setPick(event.target.value as SkId<'ride'> | '')}
          >
            <option value="">{copy.pick}</option>
            {available.map(({ ride }) => (
              <option key={ride.id} value={ride.id}>
                {describeRide(ride.id)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.button}
          disabled={pick === ''}
          onClick={() => {
            if (pick !== '') {
              update([...ordered, pick]);
              setPick('');
            }
          }}
        >
          {copy.add}
        </button>
      </div>
      {ordered.length ? (
        <ol className={styles.coveredRides}>
          {ordered.map((id, index) => (
            <li key={id} data-connection-selected={id}>
              <span>{describeRide(id)}</span>
              <div className={styles.actionsRow}>
                <button
                  className={styles.button}
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  {copy.up}
                </button>
                <button
                  className={styles.button}
                  type="button"
                  disabled={index === ordered.length - 1}
                  onClick={() => move(index, 1)}
                >
                  {copy.down}
                </button>
                <button
                  className={styles.button}
                  type="button"
                  onClick={() => update(ordered.filter((item) => item !== id))}
                >
                  {copy.remove}
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {request === null ? (
        <button
          type="button"
          className={styles.primaryButton}
          data-connection-confirm=""
          disabled={ordered.length < 2}
          onClick={() => void confirm()}
        >
          {copy.confirm}
        </button>
      ) : null}
      {request !== null && face !== undefined && face !== null ? (
        <div
          data-connection-preview=""
          data-face-style={face.styleId}
          data-style-reason="jr-private-connection"
        >
          <h4 className={styles.sectionHeading}>{copy.preview}</h4>
          <ConnectionCoverageList coverage={request.coverage} lang={lang} />
          <TicketSpecimen
            artifact={renderTicketFaceSvg(request.ticket, face, {
              locale: lang,
              theme,
              confirmedConnection: true,
            })}
            label={`${copy.preview} — ${COMMEMORATIVE_WATERMARK}`}
            testId="connection-ticket-specimen"
          />
          <button
            type="button"
            className={styles.primaryButton}
            data-connection-save=""
            onClick={() => void save()}
          >
            {busy === 'save' ? museum.collectSaving : museum.collectSave}
          </button>
        </div>
      ) : null}
      {error !== null ? (
        <p className={styles.errorMessage} role="alert">
          {error === 'storage' ? museum.loadError : copy[error]}
        </p>
      ) : null}
    </fieldset>
  );
}
