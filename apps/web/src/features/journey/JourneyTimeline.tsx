import {
  type JourneyRideInput,
  type Locale,
  type LocalizedNames,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { UnknownValue } from '@senkiro/ui-kit';
import { type KeyboardEvent, useRef, useState } from 'react';
import {
  RailLineSymbol,
  StationNumberMarks,
  stationNumbersFor,
} from '../official-symbols/rail-marks.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';

export interface JourneyVehicleSummary {
  readonly id: SkId<'vehicle'>;
  readonly names: LocalizedNames;
  readonly seriesCode: string;
}

export interface JourneyTimelineProps {
  readonly entries: readonly JourneyRideInput[];
  readonly trackGraph: TrackGraph;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly lang: Locale;
  readonly busy: boolean;
  readonly selectedRideId?: SkId<'ride'> | null;
  readonly onSelectRide?: (entry: JourneyRideInput) => void;
  readonly onEditRide: (entry: JourneyRideInput) => void;
  readonly onUndoRide: (rideId: SkId<'ride'>) => void;
  readonly onDeleteRide: (rideId: SkId<'ride'>) => void;
  readonly onInspectVehicle?: (vehicleSeriesId: SkId<'vehicle'>) => void;
}

function stationText(graph: TrackGraph, stationId: SkId<'station'>, lang: Locale): string {
  const station = graph.stations.find((s) => s.id === stationId);
  if (!station) {
    return stationId;
  }
  return resolveLocalizedName(station.names, lang).text;
}

export function JourneyTimeline({
  entries,
  trackGraph,
  vehicles,
  lang,
  busy,
  selectedRideId = null,
  onSelectRide,
  onEditRide,
  onUndoRide,
  onDeleteRide,
  onInspectVehicle,
}: JourneyTimelineProps) {
  const m = JOURNEY_MESSAGES[lang].timeline;
  const [confirmDeleteId, setConfirmDeleteId] = useState<SkId<'ride'> | null>(null);
  const [focusedIdx, setFocusedIdx] = useState(0);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  const lineById = new Map(trackGraph.lines.map((line) => [line.id, line]));
  const segmentSet = new Set(trackGraph.segments.map((seg) => seg.id));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));

  if (entries.length === 0) {
    return (
      <section className={styles.emptyBox} data-journey-empty="">
        <h3 className={styles.emptyTitle}>{m.emptyTitle}</h3>
        <p className={styles.emptyBody}>{m.emptyBody}</p>
      </section>
    );
  }

  // Group entries by travelDate (preserving descending snapshot order)
  const dateGroups: { date: string; items: { entry: JourneyRideInput; flatIndex: number }[] }[] =
    [];
  for (const [idx, entry] of entries.entries()) {
    const lastGroup = dateGroups[dateGroups.length - 1];
    if (lastGroup && lastGroup.date === entry.ride.travelDate) {
      lastGroup.items.push({ entry, flatIndex: idx });
    } else {
      dateGroups.push({ date: entry.ride.travelDate, items: [{ entry, flatIndex: idx }] });
    }
  }

  const moveFocus = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(entries.length - 1, nextIdx));
    setFocusedIdx(clamped);
    itemRefs.current[clamped]?.focus();
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLLIElement>,
    idx: number,
    entry: JourneyRideInput,
  ) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(idx + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(idx - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveFocus(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      moveFocus(entries.length - 1);
    } else if (event.key === 'Enter' && event.target === event.currentTarget) {
      event.preventDefault();
      onSelectRide?.(entry);
    }
  };

  return (
    <section className={styles.timelineSection} aria-label={m.heading}>
      <div className={styles.timelineHeader}>
        <h3 className={styles.sectionHeading}>{m.heading}</h3>
        <span className={styles.hintText}>{m.keyboardHint}</span>
      </div>

      <div className={styles.timelineList}>
        {dateGroups.map((group) => (
          <div key={group.date} className={styles.dateGroup}>
            <div className={styles.dateStamp}>{group.date}</div>
            <ol className={styles.dateItems}>
              {group.items.map(({ entry, flatIndex }) => {
                const { ride, segments } = entry;
                const line = ride.lineId ? lineById.get(ride.lineId) : undefined;
                const vehicle = ride.vehicleSeriesId
                  ? vehicleById.get(ride.vehicleSeriesId)
                  : undefined;
                const originLabel = stationText(trackGraph, ride.originStationId, lang);
                const destLabel = stationText(trackGraph, ride.destinationStationId, lang);
                const numbersAt = (stationId: SkId<'station'>) => {
                  const station = trackGraph.stations.find((item) => item.id === stationId);
                  return station === undefined || line === undefined
                    ? []
                    : stationNumbersFor(station, [line], [line.id]);
                };
                const knownKm = segments.reduce((acc, s) => acc + (s.operatingKm ?? 0), 0);
                const hasUnmappedHistorical = ride.segmentIds.some((id) => !segmentSet.has(id));
                const isSelected = selectedRideId === ride.id;
                const deletingThis = confirmDeleteId === ride.id;

                return (
                  <li
                    key={ride.id}
                    ref={(el) => {
                      itemRefs.current[flatIndex] = el;
                    }}
                    tabIndex={flatIndex === focusedIdx ? 0 : -1}
                    className={`${styles.rideCard} ${isSelected ? styles.rideCardSelected : ''}`}
                    data-ride-id={ride.id}
                    onKeyDown={(e) => handleKeyDown(e, flatIndex, entry)}
                  >
                    <div className={styles.rideCardTop}>
                      <div className={styles.routeTitle}>
                        <span className={styles.stationWrap}>
                          {originLabel}
                          <StationNumberMarks
                            numbers={numbersAt(ride.originStationId)}
                            lang={lang}
                            className={styles.stationMarks}
                          />
                        </span>
                        <span className={styles.arrow} aria-hidden="true">
                          →
                        </span>
                        <span className={styles.stationWrap}>
                          {destLabel}
                          <StationNumberMarks
                            numbers={numbersAt(ride.destinationStationId)}
                            lang={lang}
                            className={styles.stationMarks}
                          />
                        </span>
                      </div>
                      <div className={styles.fareChip}>
                        {ride.farePaidYen === null ? (
                          <UnknownValue lang={lang} label={m.fareUnknown} />
                        ) : ride.farePaidYen === 0 ? (
                          <span className={styles.freeFareBadge}>{m.freeFare}</span>
                        ) : (
                          <span className={styles.yenText}>
                            ¥{ride.farePaidYen.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.rideMetaRow}>
                      {line ? <RailLineSymbol line={line} lang={lang} /> : null}

                      <span className={styles.metaPill}>
                        {ride.segmentIds.length} {m.segmentsUnit} · {knownKm.toFixed(1)} {m.kmUnit}
                      </span>

                      {vehicle ? (
                        <button
                          type="button"
                          className={styles.vehiclePill}
                          onClick={() => onInspectVehicle?.(vehicle.id)}
                        >
                          {m.confirmedVehicle}: {resolveLocalizedName(vehicle.names, lang).text}
                        </button>
                      ) : (
                        <span className={styles.unconfirmedPill}>{m.noVehicleConfirmed}</span>
                      )}
                    </div>

                    {hasUnmappedHistorical ? (
                      <p className={styles.historicalNote}>{m.historicalUnmapped}</p>
                    ) : null}

                    {ride.notes ? <p className={styles.rideNotes}>{ride.notes}</p> : null}

                    <div className={styles.rideActions}>
                      {onSelectRide ? (
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => onSelectRide(entry)}
                        >
                          {m.focusOnMap}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={styles.actionBtn}
                        disabled={busy}
                        onClick={() => onEditRide(entry)}
                      >
                        {m.edit}
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        disabled={busy}
                        onClick={() => onUndoRide(ride.id)}
                      >
                        {m.undo}
                      </button>

                      {deletingThis ? (
                        <>
                          <button
                            type="button"
                            className={styles.dangerBtn}
                            disabled={busy}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteRide(ride.id);
                            }}
                          >
                            {m.confirmDelete}
                          </button>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            {m.cancelDelete}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.actionBtn}
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(ride.id)}
                        >
                          {m.delete}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
