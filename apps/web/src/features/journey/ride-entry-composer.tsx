import {
  type ConfirmJourneyRidesInput,
  type Locale,
  resolveLocalizedName,
  type TrackGraph,
} from '@senkiro/contracts';
import { useMemo, useState } from 'react';
import { MESSAGES } from '../../i18n/messages.ts';
import { buildAtlasIndex } from '../atlas/atlas-index.ts';
import type { JourneyVehicleSummary } from './JourneyTimeline.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import { analyzeDirectedDraftSegments, isValidIsoDate } from './manual-segment-builder.ts';
import { useRideEntryConfirmation } from './ride-entry-confirmation.ts';
import { RIDE_ENTRY_COPY } from './ride-entry-copy.ts';
import { baselineRideEntry, type RideEntryDependencies } from './ride-entry-data.ts';
import { RideEntryLeg } from './ride-entry-leg.tsx';
import {
  findLinePaths,
  findServicePaths,
  type LineId,
  pathKey,
  type RideEntryPath,
  type StationId,
} from './ride-entry-paths.ts';
import {
  buildStationRide,
  paidAmount,
  startRideEntrySettings,
  useRideEntryBasis,
} from './ride-entry-review.ts';
import { RideEntrySearch } from './ride-entry-search.tsx';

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

function returnPath(
  graph: TrackGraph,
  path: RideEntryPath,
  dependencies: RideEntryDependencies,
): RideEntryPath | null {
  const stationIds = [...path.stationIds].reverse();
  const segmentIds = [...path.segmentIds].reverse();
  if (!path.through) {
    return { stationIds, segmentIds, operatorIds: [...path.operatorIds].reverse() };
  }
  const origin = stationIds[0];
  const destination = stationIds.at(-1);
  if (!origin || !destination) {
    return null;
  }
  // A through handoff is directional. Only use a reverse handoff supplied by a service.
  for (const service of dependencies.services) {
    const matched = findServicePaths(graph, service, origin, destination, null).find(
      ({ path: candidate }) =>
        pathKey(candidate) === segmentIds.join('|') &&
        candidate.stationIds.join('|') === stationIds.join('|'),
    );
    if (matched) {
      return matched.path;
    }
  }
  return null;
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
  const index = useMemo(
    () => buildAtlasIndex({ region: 'kansai', trackGraph, throughServices: [], pmtilesUrl: '' }),
    [trackGraph],
  );
  const [scope, setScope] = useState<string | null>(
    initialLineId && index.lines.has(initialLineId) ? initialLineId : null,
  );
  const [origin, setOrigin] = useState<StationId | null>(initialEndpoints?.originStationId ?? null);
  const [destination, setDestination] = useState<StationId | null>(
    initialEndpoints?.destinationStationId ?? null,
  );
  const [via, setVia] = useState<StationId | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [roundTrip, setRoundTrip] = useState(false);
  const [outbound, setOutbound] = useState(() => startRideEntrySettings(date));
  const [inbound, setInbound] = useState(() => startRideEntrySettings(date));
  const [returnStarted, setReturnStarted] = useState(false);
  const confirm = useRideEntryConfirmation(onConfirm);

  const line = index.lines.get(scope ?? '');
  const service = dependencies.services.find(({ id }) => id === scope);
  const stationLabel = (id: StationId) => {
    const station = index.stations.get(id);
    return station ? resolveLocalizedName(station.names, lang).text : id;
  };
  const scopeOptions = useMemo(() => {
    const companyNames = (ids: readonly string[]) =>
      [...new Set(ids)]
        .flatMap((id) => {
          const operator = index.operators.get(id);
          return operator ? [resolveLocalizedName(operator.names, lang).text] : [];
        })
        .join(' / ');
    return [
      ...trackGraph.lines.map((item) => ({
        id: item.id,
        title: resolveLocalizedName(item.names, lang).text,
        meta: companyNames([item.operatorId]),
        terms: [...Object.values(item.names), item.stationCodePrefix, item.id],
      })),
      ...dependencies.services.map((item) => ({
        id: item.id,
        title: resolveLocalizedName(item.names, lang).text,
        meta: companyNames(item.lineIds.flatMap((id) => index.lines.get(id)?.operatorId ?? [])),
        terms: [...Object.values(item.names), item.id],
      })),
    ];
  }, [index, dependencies.services, lang, trackGraph.lines]);

  const stationOptions = useMemo(() => {
    const lineMembers = (line ? (index.segmentsByLine.get(line.id) ?? []) : []).flatMap(
      ({ fromStationId, toStationId }) => [fromStationId, toStationId],
    );
    const stopIds = new Set(
      service ? service.patterns.flatMap(({ stopStationIds }) => stopStationIds) : lineMembers,
    );
    const viaIds = service
      ? new Set(service.patterns.flatMap(({ stationIds }) => stationIds))
      : stopIds;
    const members = trackGraph.stations
      .filter(({ id }) => viaIds.has(id))
      .map((station) => {
        const operator = index.operators.get(station.operatorId);
        const names = (index.linesByStation.get(station.id) ?? []).map(
          (item) => resolveLocalizedName(item.names, lang).text,
        );
        const meta = [
          operator ? resolveLocalizedName(operator.names, lang).text : station.operatorId,
          ...names,
          station.stationCode,
        ]
          .filter(Boolean)
          .join(' · ');
        return {
          id: station.id,
          title: resolveLocalizedName(station.names, lang).text,
          meta,
          terms: [
            ...Object.values(station.names),
            station.stationCode,
            station.id,
            ...names,
            ...(dependencies.stationSearchTerms?.[station.id] ?? []),
          ],
        };
      });
    return { stops: members.filter(({ id }) => stopIds.has(id)), vias: members };
  }, [index, lang, line, service, trackGraph.stations, dependencies.stationSearchTerms]);

  const paths = useMemo(() => {
    if (!origin || !destination) {
      return [];
    }
    if (service) {
      return [
        ...new Map(
          findServicePaths(trackGraph, service, origin, destination, via).map(({ path }) => [
            pathKey(path),
            path,
          ]),
        ).values(),
      ];
    }
    return line
      ? findLinePaths(index.segmentsByLine.get(line.id) ?? [], origin, destination, via)
      : [];
  }, [trackGraph, index, line, service, origin, destination, via]);
  const path =
    paths.length === 1
      ? (paths[0] ?? null)
      : (paths.find((item) => pathKey(item) === selectedPath) ?? null);
  const reverse = useMemo(
    () => (path && roundTrip ? returnPath(trackGraph, path, dependencies) : null),
    [trackGraph, path, roundTrip, dependencies],
  );
  const primaryLine = line?.id ?? null;
  const goReview = useRideEntryBasis(
    trackGraph,
    dependencies,
    path,
    primaryLine,
    outbound.date,
    outbound.serviceId === undefined ? (service?.id ?? null) : outbound.serviceId,
    outbound.productId,
  );
  const backReview = useRideEntryBasis(
    trackGraph,
    dependencies,
    reverse,
    primaryLine,
    inbound.date,
    inbound.serviceId === undefined ? (service?.id ?? null) : inbound.serviceId,
    inbound.productId,
  );

  const mixedDates =
    roundTrip && outbound.date !== inbound.date && !dependencies.supportsMixedDates;
  const invalidDate =
    !isValidIsoDate(outbound.date) || (roundTrip && !isValidIsoDate(inbound.date));
  const canConfirm =
    path &&
    !invalidDate &&
    !mixedDates &&
    !(roundTrip && !reverse) &&
    !goReview.basis?.invalidService &&
    !backReview.basis?.invalidService &&
    paidAmount(outbound, goReview) !== undefined &&
    (!roundTrip || paidAmount(inbound, backReview) !== undefined);
  const [invalidPath, setInvalidPath] = useState(false);

  const setEnd = (setter: (value: StationId | null) => void, value: StationId | null) => {
    setter(value);
    setSelectedPath(null);
    setInvalidPath(false);
  };
  const describeEndpoints = (item: RideEntryPath) => {
    const first = item.stationIds[0];
    const last = item.stationIds.at(-1);
    return first && last ? `${stationLabel(first)} → ${stationLabel(last)}` : '';
  };

  async function submit() {
    if (busy || !canConfirm || !path) {
      return;
    }
    setInvalidPath(false);
    const go = buildStationRide(trackGraph, path, outbound, goReview);
    const back = reverse ? buildStationRide(trackGraph, reverse, inbound, backReview) : null;
    if (!go || (reverse && !back)) {
      setInvalidPath(true);
      return;
    }
    await confirm(outbound.date, back ? [go, back] : [go]);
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
          <RideEntrySearch
            label={m.scope}
            placeholder={existing.lineLabel}
            options={scopeOptions}
            selected={scope}
            noMatch={m.noMatch}
            clearLabel={m.clear}
            onSelect={(id) => {
              if (id === scope) {
                return;
              }
              setScope(id);
              setOrigin(null);
              setDestination(null);
              setVia(null);
              setSelectedPath(null);
              setInvalidPath(false);
              setOutbound((current) => ({ ...current, serviceId: undefined }));
              setInbound((current) => ({ ...current, serviceId: undefined }));
            }}
          />
          {line || service ? (
            <div className={styles.entryStops}>
              <RideEntrySearch
                label={m.board}
                placeholder={MESSAGES[lang].atlas.search.placeholder}
                options={stationOptions.stops}
                selected={origin}
                onSelect={(id) => setEnd(setOrigin, id)}
                noMatch={m.noMatch}
                clearLabel={m.clear}
              />
              <RideEntrySearch
                label={m.alight}
                placeholder={MESSAGES[lang].atlas.search.placeholder}
                options={stationOptions.stops}
                selected={destination}
                onSelect={(id) => setEnd(setDestination, id)}
                noMatch={m.noMatch}
                clearLabel={m.clear}
              />
              <RideEntrySearch
                label={m.via}
                placeholder={MESSAGES[lang].atlas.search.placeholder}
                options={stationOptions.vias}
                selected={via}
                onSelect={(id) => setEnd(setVia, id)}
                noMatch={m.noMatch}
                clearLabel={m.clear}
              />
            </div>
          ) : null}
          {origin && destination && !paths.length ? (
            <p role="status" className={styles.entryWarning}>
              {origin === destination && (!via || via === origin) ? m.same : m.disconnected}
            </p>
          ) : null}

          {paths.length > 1 ? (
            <fieldset
              className={`${styles.fieldsetReset} ${styles.entryPaths}`}
              data-ride-entry-paths=""
            >
              <legend>{m.choosePath}</legend>
              {paths.map((item) => {
                const key = pathKey(item);
                const operators = item.operatorIds.map((id) => {
                  const operator = index.operators.get(id);
                  return operator ? resolveLocalizedName(operator.names, lang).text : id;
                });
                return (
                  <label key={key} className={styles.entryPathChoice}>
                    <input
                      name="ride-entry-path"
                      type="radio"
                      checked={path !== null && key === pathKey(path)}
                      onChange={() => {
                        setSelectedPath(key);
                        setInvalidPath(false);
                      }}
                    />
                    <span>
                      <strong>
                        {item.stationIds.slice(1, -1).map(stationLabel).join(' → ') ||
                          describeEndpoints(item)}
                      </strong>
                      <small>
                        {operators.join(' → ')} · {item.segmentIds.length} {m.segments}
                      </small>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          {path ? (
            <>
              <PathSummary path={path} graph={trackGraph} stationLabel={stationLabel} lang={lang} />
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
                  onClick={() => {
                    if (!returnStarted) {
                      setInbound((current) => ({ ...current, date: outbound.date }));
                      setReturnStarted(true);
                    }
                    setRoundTrip(true);
                  }}
                >
                  {m.roundTrip}
                </button>
              </div>
              <div className={styles.entryReview}>
                <RideEntryLeg
                  title={roundTrip ? m.outbound : m.oneWay}
                  endpoints={describeEndpoints(path)}
                  lang={lang}
                  settings={outbound}
                  review={goReview}
                  vehicles={vehicles}
                  onChange={(change) => setOutbound((current) => ({ ...current, ...change }))}
                />
                {reverse ? (
                  <RideEntryLeg
                    title={m.inbound}
                    endpoints={describeEndpoints(reverse)}
                    lang={lang}
                    settings={inbound}
                    review={backReview}
                    vehicles={vehicles}
                    onChange={(change) => setInbound((current) => ({ ...current, ...change }))}
                  />
                ) : null}
              </div>
              {roundTrip && !reverse ? (
                <p role="status" className={styles.entryWarning}>
                  {m.reversePathMissing}
                </p>
              ) : null}
              {mixedDates ? (
                <p role="status" className={styles.entryWarning}>
                  {m.mixedDates}
                </p>
              ) : null}
              {invalidDate ? (
                <p role="status" className={styles.entryWarning}>
                  {existing.invalidDateError}
                </p>
              ) : null}
            </>
          ) : null}

          <div className={styles.entryActions}>
            {error || invalidPath ? (
              <div className={styles.errorBanner} role="alert" data-journey-error="">
                {error ?? m.disconnected}
              </div>
            ) : null}
            <button type="submit" className={styles.primaryBtn} disabled={!canConfirm}>
              {roundTrip ? m.confirmTwo : m.confirmOne}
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

function PathSummary({
  path,
  graph,
  stationLabel,
  lang,
}: {
  path: RideEntryPath;
  graph: TrackGraph;
  stationLabel: (id: StationId) => string;
  lang: Locale;
}) {
  const m = RIDE_ENTRY_COPY[lang];
  const first = path.stationIds[0];
  const last = path.stationIds.at(-1);
  if (!first || !last) {
    return null;
  }
  const ordered = analyzeDirectedDraftSegments(graph, path.segmentIds, first, last, path.through);
  const companies = path.operatorIds.map((id) => {
    const operator = graph.operators.find((item) => item.id === id);
    return operator ? resolveLocalizedName(operator.names, lang).text : id;
  });
  return (
    <details className={styles.entryRoute} data-ride-entry-route="">
      <summary>
        <strong>{m.stationOrder}</strong> {path.stationIds.map(stationLabel).join(' → ')}
        <small className={styles.entryRouteMeta}>
          {companies.join(' → ')} · {path.segmentIds.length} {m.segments}
        </small>
      </summary>
      {ordered.ok ? (
        <ol>
          {ordered.analysis.segments.map((segment, index) => {
            const direction = ordered.analysis.segmentDirections[index];
            const endpoints =
              direction === 'reverse'
                ? [segment.toStationId, segment.fromStationId]
                : [segment.fromStationId, segment.toStationId];
            return (
              <li key={segment.id} data-direction={direction}>
                {endpoints.map(stationLabel).join(' → ')}{' '}
                <small>{segment.provenance.sourceIds.join(' · ')}</small>
              </li>
            );
          })}
        </ol>
      ) : null}
    </details>
  );
}
