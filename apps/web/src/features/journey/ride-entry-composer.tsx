import {
  type ConfirmJourneyRidesInput,
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type Locale,
  type RouteQuery,
  resolveLocalizedName,
  type TrackGraph,
} from '@senkiro/contracts';
import { formatTemplate, VisuallyHidden } from '@senkiro/ui-kit';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { useShellSlots } from '../../slots/slots.tsx';
import { buildAtlasIndex } from '../atlas/atlas-index.ts';
import { RailLineSymbol } from '../official-symbols/rail-marks.tsx';
import { queryKey } from '../route/route-query.ts';
import { useRoutePlan } from '../route/use-route-plan.ts';
import type { JourneyVehicleSummary } from './JourneyTimeline.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import { analyzeDirectedDraftSegments, isValidIsoDate } from './manual-segment-builder.ts';
import {
  candidateKey,
  findRideEntryCandidates,
  legKey,
  type RideEntryCandidate,
  type RideEntryStageLeg,
  reverseRideEntry,
  rideEntryLegChoices,
} from './ride-entry-candidates.ts';
import { useRideEntryConfirmation } from './ride-entry-confirmation.ts';
import { RIDE_ENTRY_COPY } from './ride-entry-copy.ts';
import { baselineRideEntry, type RideEntryDependencies } from './ride-entry-data.ts';
import { RideEntryEndpoints, type RideEntryStations } from './ride-entry-endpoints.tsx';
import { RideEntryLeg } from './ride-entry-leg.tsx';
import type { LineId, StationId } from './ride-entry-paths.ts';
import {
  buildStationRide,
  type RideEntrySettings,
  startRideEntrySettings,
  useRideEntryReviews,
} from './ride-entry-review.ts';
import { findMappedTrackCandidate } from './ride-entry-track-candidate.ts';

export interface RideEntryStart {
  readonly originStationId: StationId;
  readonly destinationStationId?: StationId | null;
}

interface Props {
  readonly trackGraph: TrackGraph;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly lang: Locale;
  readonly busy: boolean;
  readonly date: string;
  readonly initialLineId: LineId | null;
  readonly initialEndpoints?: RideEntryStart;
  readonly dependencies?: RideEntryDependencies;
  readonly error: string | null;
  readonly onConfirm: (input: ConfirmJourneyRidesInput) => Promise<boolean>;
  readonly onCancel: () => void;
}

const noItineraries = [] as const;

export function RideEntryReviewStage({ children }: { readonly children: ReactNode }) {
  return (
    <div className={styles.entryForm} data-ride-entry-stage="segments">
      {children}
    </div>
  );
}

export function RideEntryComposer({
  trackGraph,
  vehicles,
  lang,
  busy,
  date,
  initialLineId,
  initialEndpoints,
  dependencies = baselineRideEntry,
  error,
  onConfirm,
  onCancel,
}: Props) {
  const m = RIDE_ENTRY_COPY[lang];
  const existing = JOURNEY_MESSAGES[lang].composer;
  const { routeService } = useShellSlots();
  const service = routeService?.regions.includes('kansai') ? routeService : undefined;
  const index = useMemo(
    () => buildAtlasIndex({ region: 'kansai', trackGraph, throughServices: [], pmtilesUrl: '' }),
    [trackGraph],
  );
  const [stations, setStations] = useState<RideEntryStations>(() => ({
    from: initialEndpoints?.originStationId ?? null,
    to: initialEndpoints?.destinationStationId ?? null,
    via: null,
  }));
  const [departureDate, setDepartureDate] = useState(date);
  const [time, setTime] = useState('');
  const [selected, setSelected] = useState<RideEntryCandidate | null>(null);
  const [roundTrip, setRoundTrip] = useState(false);
  const [overrides, setOverrides] = useState<Readonly<Record<string, RideEntryStageLeg>>>({});
  const [settings, setSettings] = useState<Readonly<Record<string, Partial<RideEntrySettings>>>>(
    {},
  );
  const confirm = useRideEntryConfirmation(onConfirm);

  const { from, to, via } = stations;
  const validDate = isValidIsoDate(departureDate);
  const query: RouteQuery | null =
    from && to && from !== to && validDate
      ? {
          ...DEFAULT_ROUTE_QUERY_OPTIONS,
          region: 'kansai',
          origin: { kind: 'station', stationId: from },
          destination: { kind: 'station', stationId: to },
          time: time
            ? { kind: 'depart_at', date: departureDate, time }
            : { kind: 'any_time', date: departureDate },
          sort: 'fewest_transfers',
        }
      : null;
  const plan = useRoutePlan(service, query, 0);
  const key = queryKey(query);
  const checkedPlan = plan.status !== 'idle' && plan.key === key ? plan : null;
  const itineraries =
    checkedPlan?.status === 'done' && checkedPlan.result.status === 'OK'
      ? checkedPlan.result.itineraries
      : noItineraries;
  const planning = Boolean(service && query && (!checkedPlan || checkedPlan.status === 'loading'));
  const candidates = useMemo(() => {
    if (!from || !to || !validDate) {
      return [];
    }
    const planned = findRideEntryCandidates(
      index,
      dependencies.services,
      itineraries,
      from,
      to,
      via,
      departureDate,
      initialLineId,
    );
    if (
      planned.length ||
      checkedPlan?.status !== 'done' ||
      !['OK', 'NO_ROUTE', 'MISSING_DATA'].includes(checkedPlan.result.status)
    ) {
      return planned;
    }
    const mapped = findMappedTrackCandidate(
      trackGraph,
      from,
      to,
      via,
      DEFAULT_ROUTE_QUERY_OPTIONS.maxTransfers,
    );
    return mapped ? [mapped] : [];
  }, [
    index,
    dependencies.services,
    itineraries,
    checkedPlan,
    from,
    to,
    via,
    departureDate,
    initialLineId,
    validDate,
    trackGraph,
  ]);
  const candidate = selected ?? (!planning && candidates.length === 1 ? candidates[0] : null);
  const outbound = useMemo(
    () => candidate?.legs.map((leg, position) => overrides[`go-${position}`] ?? leg) ?? [],
    [candidate, overrides],
  );
  const inbound = useMemo(
    () =>
      roundTrip && outbound.length
        ? reverseRideEntry(trackGraph, dependencies.services, outbound)
        : [],
    [trackGraph, dependencies.services, outbound, roundTrip],
  );
  const entries = useMemo(() => {
    const build = (direction: 'go' | 'back', legs: readonly RideEntryStageLeg[]) =>
      legs.map((base, position) => {
        const slot = `${direction}-${position}`;
        const leg = overrides[slot] ?? base;
        const id = `${slot}-${legKey(leg)}`;
        return {
          id,
          slot,
          position,
          direction,
          leg,
          path: leg.path,
          lineId: leg.lineIds[0] ?? null,
          settings: { ...startRideEntrySettings(departureDate), ...settings[id] },
        };
      });
    return [...build('go', outbound), ...build('back', inbound ?? [])];
  }, [outbound, inbound, overrides, settings, departureDate]);
  const reviews = useRideEntryReviews(trackGraph, dependencies, entries);
  const inputs = entries.flatMap((entry, position) => {
    const review = reviews[position];
    const input = review && buildStationRide(trackGraph, entry.path, entry.settings, review);
    return input ? [input] : [];
  });
  const invalidDate = !validDate || entries.some(({ settings }) => !isValidIsoDate(settings.date));
  const mixedDates =
    !dependencies.supportsMixedDates &&
    entries.some((item) => item.settings.date !== entries[0]?.settings.date);
  const canConfirm =
    !invalidDate &&
    !mixedDates &&
    inbound !== null &&
    inputs.length > 0 &&
    inputs.length === entries.length;

  const stationLabel = (id: StationId) => {
    const station = index.stations.get(id);
    return station ? resolveLocalizedName(station.names, lang).text : id;
  };
  const lineLabel = ({ lineIds }: RideEntryStageLeg) =>
    lineIds
      .map((id) => {
        const line = index.lines.get(id);
        return line ? resolveLocalizedName(line.names, lang).text : id;
      })
      .join(' / ');
  /** The leg's lines as symbols (P3.5-W5-S1); the text label stays the accessible name. */
  const lineSymbols = ({ lineIds }: RideEntryStageLeg) =>
    lineIds.map((id) => {
      const line = index.lines.get(id);
      return line ? (
        <RailLineSymbol key={id} line={line} lang={lang} />
      ) : (
        <span key={id}>{id}</span>
      );
    });
  const pathLabel = ({ path }: RideEntryStageLeg) => path.stationIds.map(stationLabel).join(' → ');
  const transferLabel = (transfer: RideEntryCandidate['transfers'][number]) =>
    transfer.fromStationId === transfer.toStationId
      ? stationLabel(transfer.fromStationId)
      : [transfer.fromStationId, transfer.toStationId].map(stationLabel).join(' → ');

  function select(candidate: RideEntryCandidate | null) {
    setSelected(candidate);
    setOverrides({});
    setSettings({});
  }

  function updateStation(endpoint: keyof RideEntryStations, id: StationId | null) {
    if (id !== stations[endpoint]) {
      setStations({ ...stations, [endpoint]: id });
      select(null);
    }
  }

  async function submit() {
    const first = inputs[0];
    if (!busy && canConfirm && first) {
      await confirm(first.ride.travelDate, inputs);
    }
  }

  return (
    <section className={styles.composerCard} data-manual-composer="" data-ride-entry="">
      <div className={styles.composerHeader}>
        <h3 className={styles.sectionHeading}>{m.title}</h3>
        <span className={styles.provenanceBadge}>{existing.selfReportedNotice}</span>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className={`${styles.fieldsetReset} ${styles.entryForm}`} disabled={busy}>
          <div className={styles.entryForm} data-ride-entry-stage="endpoints">
            <RideEntryEndpoints
              index={index}
              lang={lang}
              stations={stations}
              aliases={dependencies.stationSearchTerms}
              onChange={updateStation}
            />
            <div className={styles.entryFields}>
              <label className={styles.field}>
                <span>{m.departureDate}</span>
                <input
                  type="date"
                  className={styles.input}
                  value={departureDate}
                  onChange={(event) => setDepartureDate(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span>{m.departureTime}</span>
                <input
                  type="time"
                  className={styles.input}
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                />
              </label>
            </div>
          </div>
          {planning ? <p role="status">{m.planning}</p> : null}
          {from && to && validDate && !planning && !candidates.length && !candidate ? (
            <p role="status" className={styles.entryWarning}>
              {from === to && (!via || via === from) ? m.same : m.disconnected}
            </p>
          ) : null}

          {!planning && candidates.length ? (
            <fieldset
              className={`${styles.fieldsetReset} ${styles.entryPaths}`}
              data-ride-entry-paths=""
              data-ride-entry-stage="candidates"
            >
              <legend>{m.choosePath}</legend>
              {candidates.map((item) => {
                const id = candidateKey(item);
                const lines = item.legs.map(lineLabel).join(' → ');
                const sameLine = candidates.some(
                  (other) => other !== item && lines === other.legs.map(lineLabel).join(' → '),
                );
                return (
                  <label
                    key={id}
                    className={styles.entryPathChoice}
                    data-entry-line-ids={item.legs.flatMap(({ lineIds }) => lineIds).join(' ')}
                  >
                    <input
                      name="ride-entry-path"
                      type="radio"
                      checked={Boolean(candidate && id === candidateKey(candidate))}
                      onChange={() => select(item)}
                    />
                    <span>
                      <strong>
                        <VisuallyHidden>{lines}</VisuallyHidden>
                        <span className={styles.entryLineSymbols} aria-hidden="true">
                          {item.legs.map((leg, position) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: legs of one fixed candidate
                            <Fragment key={position}>
                              {position > 0 ? (
                                <span className={styles.entryLineArrow}>→</span>
                              ) : null}
                              {lineSymbols(leg)}
                            </Fragment>
                          ))}
                        </span>
                      </strong>
                      <small>
                        {item.transfers.length
                          ? formatTemplate(m.transfers, { n: String(item.transfers.length) })
                          : m.direct}
                        {item.transfers.length
                          ? ` · ${item.transfers.map(transferLabel).join(' · ')}`
                          : ''}
                        {item.minutes === null ? ` · ${m.trackOnly}` : ''}
                        {sameLine ? ` · ${item.legs.map(pathLabel).join(' · ')}` : ''}
                      </small>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          {candidate ? (
            <RideEntryReviewStage>
              <details className={styles.entryRoute} data-ride-entry-route="">
                <summary>
                  <strong>{m.stationOrder}</strong>{' '}
                  {outbound
                    .map((leg) => {
                      if (outbound.length === 1) {
                        return pathLabel(leg);
                      }
                      const first = leg.path.stationIds[0];
                      const last = leg.path.stationIds.at(-1);
                      return first && last ? `${stationLabel(first)} → ${stationLabel(last)}` : '';
                    })
                    .join(' · ')}
                </summary>
                <ol>
                  {outbound.flatMap((leg) => {
                    const { path } = leg;
                    const first = path.stationIds[0];
                    const last = path.stationIds.at(-1);
                    if (!first || !last) {
                      return [];
                    }
                    const directed = analyzeDirectedDraftSegments(
                      trackGraph,
                      path.segmentIds,
                      first,
                      last,
                      path.through,
                    );
                    return directed.ok
                      ? directed.analysis.segments.map((segment, segmentIndex) => {
                          const direction = directed.analysis.segmentDirections[segmentIndex];
                          const endpoints =
                            direction === 'reverse'
                              ? [segment.toStationId, segment.fromStationId]
                              : [segment.fromStationId, segment.toStationId];
                          return (
                            <li key={`${legKey(leg)}-${segment.id}`} data-direction={direction}>
                              {endpoints.map(stationLabel).join(' → ')}{' '}
                              <small>{segment.provenance.sourceIds.join(' · ')}</small>
                            </li>
                          );
                        })
                      : [];
                  })}
                </ol>
              </details>
              <div className={styles.entryChoices}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  aria-pressed={!roundTrip}
                  onClick={() => setRoundTrip(false)}
                >
                  {m.oneWay}
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  aria-pressed={roundTrip}
                  onClick={() => setRoundTrip(true)}
                >
                  {m.roundTrip}
                </button>
              </div>
              <div className={styles.entryReview}>
                {entries.map((entry, position) => {
                  const { id, slot, leg, direction, settings: legSettings } = entry;
                  const review = reviews[position];
                  if (!review) {
                    return null;
                  }
                  const reversed = direction === 'back';
                  const count = reversed ? (inbound?.length ?? 0) : outbound.length;
                  const directionName = roundTrip ? (reversed ? m.inbound : m.outbound) : m.oneWay;
                  const title =
                    count > 1
                      ? formatTemplate(m.leg, {
                          n: String(entry.position + 1),
                          direction: directionName,
                        })
                      : directionName;
                  const choices = rideEntryLegChoices(
                    index,
                    dependencies.services,
                    candidates,
                    leg,
                    legSettings.date,
                    via,
                  );
                  const transfer = reversed
                    ? candidate.transfers.at(-1 - entry.position)
                    : candidate.transfers[entry.position];
                  const first = leg.path.stationIds[0];
                  const last = leg.path.stationIds.at(-1);
                  const transferName = transfer
                    ? transferLabel(
                        reversed
                          ? {
                              fromStationId: transfer.toStationId,
                              toStationId: transfer.fromStationId,
                            }
                          : transfer,
                      )
                    : null;
                  return (
                    <RideEntryLeg
                      key={id}
                      title={title}
                      endpoints={
                        first && last ? `${stationLabel(first)} → ${stationLabel(last)}` : ''
                      }
                      line={lineLabel(leg)}
                      lineSymbols={lineSymbols(leg)}
                      transfer={transferName}
                      lineControl={
                        choices.length > 1 ? (
                          <details className={styles.entryRoute}>
                            <summary>{m.changePath}</summary>
                            <label className={styles.field}>
                              <span>{m.segmentLine}</span>
                              <select
                                className={styles.input}
                                value={legKey(leg)}
                                onChange={(event) => {
                                  const choice = choices.find(
                                    (item) => legKey(item) === event.target.value,
                                  );
                                  if (choice) {
                                    setSelected(candidate);
                                    setOverrides((current) => {
                                      const next = { ...current, [slot]: choice };
                                      if (!reversed) {
                                        delete next[`back-${outbound.length - 1 - entry.position}`];
                                      }
                                      return next;
                                    });
                                  }
                                }}
                              >
                                {choices.map((item) => (
                                  <option key={legKey(item)} value={legKey(item)}>
                                    {lineLabel(item)} · {pathLabel(item)}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </details>
                        ) : null
                      }
                      lang={lang}
                      settings={legSettings}
                      review={review}
                      vehicles={vehicles}
                      onChange={(change) => {
                        setSelected(candidate);
                        setSettings((current) => ({
                          ...current,
                          [id]: { ...current[id], ...change },
                        }));
                      }}
                    />
                  );
                })}
              </div>
              {inbound === null ? (
                <p role="status" className={styles.entryWarning}>
                  {m.reversePathMissing}
                </p>
              ) : null}
              {mixedDates ? (
                <p role="status" className={styles.entryWarning}>
                  {m.mixedDates}
                </p>
              ) : null}
            </RideEntryReviewStage>
          ) : null}
          {invalidDate ? (
            <p role="status" className={styles.entryWarning}>
              {existing.invalidDateError}
            </p>
          ) : null}

          <div className={styles.entryActions}>
            {error ? (
              <div className={styles.errorBanner} role="alert" data-journey-error="">
                {error}
              </div>
            ) : null}
            <button type="submit" className={styles.primaryBtn} disabled={!canConfirm}>
              {roundTrip && outbound.length === 1 ? m.confirmTwo : m.confirmOne}
            </button>
            <button type="button" className={styles.secondaryBtn} onClick={onCancel}>
              {existing.cancel}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
