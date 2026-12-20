import {
  type JourneySnapshot,
  type Locale,
  type RideRecord,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { kansaiThroughServices } from '@senkiro/data-kansai';
import { useMemo, useState } from 'react';
import { isValidIsoDate } from '../journey/manual-segment-builder.ts';
import { inDateRange } from '../journey/ride-entry-paths.ts';
import type { VehicleCatalogItem } from './types.ts';
import styles from './vehicles.module.css';
import { VEHICLES_MESSAGES } from './vehicles-messages.ts';

type RideEligibility = 'candidate' | 'uncertain' | 'confirmed' | 'excluded';

interface RideVehicleConfirmationProps {
  readonly series: VehicleCatalogItem;
  readonly snapshot: JourneySnapshot;
  readonly trackGraph: TrackGraph;
  readonly lang: Locale;
  readonly busy: boolean;
  readonly onAssignVehicle: (
    rideId: SkId<'ride'>,
    seriesId: SkId<'vehicle'> | null,
  ) => void | Promise<void>;
}

function rideEligibility(
  ride: RideRecord,
  series: VehicleCatalogItem,
  lines: ReadonlyMap<SkId<'line'>, TrackGraph['lines'][number]>,
  segments: ReadonlyMap<SkId<'segment'>, TrackGraph['segments'][number]>,
): RideEligibility {
  if (ride.vehicleSeriesId !== null) {
    return ride.vehicleSeriesId === series.id ? 'confirmed' : 'excluded';
  }
  const { travelDate } = ride;
  if (!isValidIsoDate(travelDate)) {
    return 'uncertain';
  }
  if (!inDateRange(travelDate, series.validFrom, series.validTo)) {
    return 'excluded';
  }

  const line = ride.lineId ? lines.get(ride.lineId) : undefined;
  const spans = ride.segmentIds.map((id) => segments.get(id));
  if (
    spans.some((span) => !span || span.provenance.dataNature === 'synthetic') ||
    (ride.lineId &&
      (!line || (spans.length > 0 && !spans.some((span) => span?.railLineIds.includes(line.id)))))
  ) {
    return 'uncertain';
  }

  const sections =
    spans.length > 0
      ? spans
      : line?.stationIds.includes(ride.originStationId) &&
          line.stationIds.includes(ride.destinationStationId)
        ? [{ ...line, railLineIds: [line.id] }]
        : [];
  if (sections.length === 0) {
    return 'uncertain';
  }

  let hasUncertainSection = false;
  for (const section of sections) {
    if (
      !section ||
      section.railLineIds.length === 0 ||
      section.provenance.dataNature === 'synthetic' ||
      !inDateRange(travelDate, section.validFrom, section.validTo)
    ) {
      hasUncertainSection = true;
      continue;
    }
    if (section.railLineIds.some((id) => series.assignedLineIds.includes(id))) {
      continue;
    }

    if (section.operatorId !== series.operatorId) {
      // The two lines may carry through trains. This does not establish which series ran.
      const couldRunThrough = kansaiThroughServices.some((through) => {
        if (
          !through.operatorIds.includes(series.operatorId) ||
          !through.operatorIds.includes(section.operatorId) ||
          !inDateRange(travelDate, through.validFrom, through.validTo)
        ) {
          return false;
        }
        const matchesOtherSide = (riddenLine: SkId<'line'>, otherLine: SkId<'line'>) =>
          section.railLineIds.includes(riddenLine) &&
          (series.assignedLineIds.length === 0 || series.assignedLineIds.includes(otherLine));
        return (
          matchesOtherSide(through.fromRailLineId, through.toRailLineId) ||
          matchesOtherSide(through.toRailLineId, through.fromRailLineId)
        );
      });
      if (!couldRunThrough) {
        return 'excluded';
      }
    }
    hasUncertainSection = true;
  }
  return hasUncertainSection ? 'uncertain' : 'candidate';
}

export function RideVehicleConfirmation({
  series,
  snapshot,
  trackGraph,
  lang,
  busy,
  onAssignVehicle,
}: RideVehicleConfirmationProps) {
  const m = VEHICLES_MESSAGES[lang];
  const [selectedId, setSelectedId] = useState('');
  const options = useMemo(() => {
    const lines = new Map(trackGraph.lines.map((line) => [line.id, line]));
    const segments = new Map(trackGraph.segments.map((segment) => [segment.id, segment]));
    return snapshot.timeline
      .map(({ ride }) => ({ ride, eligibility: rideEligibility(ride, series, lines, segments) }))
      .filter(({ eligibility }) => eligibility !== 'excluded');
  }, [snapshot.timeline, series, trackGraph]);
  const selected = options.find(({ ride }) => ride.id === selectedId);
  const confirmed = selected?.eligibility === 'confirmed';
  const groups = [
    { eligibility: 'candidate', label: m.eligibleRides },
    { eligibility: 'uncertain', label: m.uncertainRides },
    { eligibility: 'confirmed', label: m.confirmedRides },
  ] as const;

  function stationText(id: SkId<'station'>) {
    const station = trackGraph.stations.find((item) => item.id === id);
    return station ? resolveLocalizedName(station.names, lang).text : id;
  }

  return (
    <section className={styles.confirmBox} data-vehicle-confirm-box="">
      <h4 className={styles.confirmTitle}>{m.confirmSectionTitle}</h4>
      {options.length === 0 ? (
        <p className={styles.mutedNote}>
          {snapshot.timeline.length === 0 ? m.noRidesAvailable : m.noEligibleRides}
        </p>
      ) : (
        <>
          <label className={styles.field}>
            <span>{m.selectRideLabel}</span>
            <select
              className={styles.select}
              value={selected?.ride.id ?? ''}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              <option value="">{m.selectRidePlaceholder}</option>
              {groups.map(({ eligibility, label }) => {
                const rides = options.filter((option) => option.eligibility === eligibility);
                return rides.length > 0 ? (
                  <optgroup key={eligibility} label={label}>
                    {rides.map(({ ride }) => (
                      <option key={ride.id} value={ride.id}>
                        {`${ride.travelDate} · ${stationText(ride.originStationId)} → ${stationText(ride.destinationStationId)}`}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
          </label>
          {confirmed ? <p className={styles.hintNote}>{m.alreadyAssignedHint}</p> : null}
          {selected?.eligibility === 'uncertain' ? (
            <p className={styles.hintNote}>{m.uncertainRideHint}</p>
          ) : null}
          <div className={styles.confirmActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy || !selected || confirmed}
              onClick={() => {
                if (selected && !confirmed) {
                  void onAssignVehicle(selected.ride.id, series.id);
                }
              }}
            >
              {m.confirmRiddenBtn}
            </button>
            {confirmed && selected ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={busy}
                onClick={() => {
                  void onAssignVehicle(selected.ride.id, null);
                }}
              >
                {m.clearRiddenBtn}
              </button>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
