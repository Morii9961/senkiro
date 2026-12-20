import type { AppRegion, SkId } from '@senkiro/contracts';
import type { CSSProperties } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import type { AtlasIndex } from '../atlas/atlas-index.ts';
import styles from './CorridorEntryCard.module.css';
import { type CorridorCoverageSpec, getCorridorForStation } from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import { captureAtlasReturnSnapshot } from './return-snapshot.ts';

export interface CorridorEntryCardProps {
  readonly spec: CorridorCoverageSpec;
  readonly index: AtlasIndex;
}

/**
 * Exhibition Timetable 3D corridor entry card shown ONLY on covered 2D Atlas stations
 * (currently Shin-Okubo JY16 → Shinjuku JY17 Track 14).
 *
 * Imports zero 3D runtime modules; clicking enters the lazy-loaded 3D viewport after
 * capturing an exact Atlas return snapshot.
 */
export function CorridorEntryCard({ spec, index }: CorridorEntryCardProps) {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang].card;
  const focusId = `entry-${spec.corridorId}`;

  const handleEnter = () => {
    captureAtlasReturnSnapshot(search, {
      allOperatorIds: [...index.operators.values()].map((op) => op.id),
      focusId,
    });
    update({
      region: spec.region,
      module: 'atlas',
      corridor: spec.corridorId,
      sceneVersion: spec.sceneVersion,
      camera: 'forward',
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    });
  };

  return (
    <section
      className={styles.card}
      style={{ '--sk-rail-line-color': spec.lineColor } as CSSProperties}
      data-rail-3d-entry={spec.corridorId}
      data-arrival-fidelity={spec.arrivalFidelity}
      aria-label={copy.sectionTitle}
    >
      <div className={styles.head}>
        <span className={styles.eyebrow}>{copy.sectionTitle}</span>
        <span className={styles.stamp} data-honesty-stamp={spec.arrivalFidelity}>
          {copy.stamp}
        </span>
      </div>
      <h4 className={styles.title}>{copy.routeTitle}</h4>
      <dl className={styles.facts}>
        <dt>{copy.vehicleLabel}</dt>
        <dd>{copy.vehicleValue}</dd>
        <dt>{copy.fidelityLabel}</dt>
        <dd>{copy.fidelityValue}</dd>
        <dt>{copy.sourcesLabel}</dt>
        <dd>{copy.sourcesValue}</dd>
      </dl>
      <p className={styles.disclaimer}>{copy.disclaimer}</p>
      <button
        type="button"
        className={styles.enterButton}
        data-enter-rail-3d={spec.corridorId}
        data-rail-3d-focus={focusId}
        onClick={handleEnter}
      >
        <span className={styles.badge3d} aria-hidden="true">
          3D
        </span>
        {copy.enterAction}
      </button>
    </section>
  );
}

export interface CorridorEntryCardForStationProps {
  readonly stationId: SkId<'station'>;
  readonly region: AppRegion;
  readonly index: AtlasIndex;
}

/**
 * The card for a station, looked up here so the coverage table loads with the card rather
 * than in the Atlas entry chunk (P3.5-3D-V2-W0-S2, CR-1). Renders nothing for an uncovered
 * station.
 */
export function CorridorEntryCardForStation({
  stationId,
  region,
  index,
}: CorridorEntryCardForStationProps) {
  const spec = getCorridorForStation(stationId, region);
  return spec === null ? null : <CorridorEntryCard spec={spec} index={index} />;
}
