import type { JourneySnapshot, Locale } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';

export interface JourneyMetricsBarProps {
  readonly snapshot: JourneySnapshot;
  readonly lang: Locale;
}

function formatPct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function JourneyMetricsBar({ snapshot, lang }: JourneyMetricsBarProps) {
  const m = JOURNEY_MESSAGES[lang].metrics;
  const { coverage, counts } = snapshot;

  return (
    <section className={styles.metricsSection} aria-label={m.segmentCoverage}>
      <div className={styles.metricsGrid}>
        <div className={styles.metricCard} data-metric="segments">
          <span className={styles.metricLabel}>{m.segmentCoverage}</span>
          <strong className={styles.metricValue}>
            {coverage.riddenSegments} / {coverage.totalSegments}
          </strong>
          <span className={styles.metricSub}>
            {formatPct(coverage.segmentRatio)} · {coverage.isComplete ? m.complete : m.incomplete}
          </span>
        </div>

        <div className={styles.metricCard} data-metric="known-km">
          <span className={styles.metricLabel}>{m.knownKmCoverage}</span>
          {coverage.knownKmRatio === null ? (
            <strong className={styles.metricValue} data-zero-km="true">
              {m.noKnownKm}
            </strong>
          ) : (
            <strong className={styles.metricValue}>
              {coverage.knownRiddenKm.toFixed(1)} / {coverage.knownTotalKm.toFixed(1)} km
            </strong>
          )}
          <span className={styles.metricSub}>
            {coverage.knownKmRatio === null ? '—' : formatPct(coverage.knownKmRatio)}
            {coverage.unknownKmSegments > 0
              ? ` · ${formatTemplate(m.unknownKmCount, { count: String(coverage.unknownKmSegments) })}`
              : ''}
          </span>
        </div>

        <div className={styles.metricCard} data-metric="stations">
          <span className={styles.metricLabel}>{m.visitedStations}</span>
          <strong className={styles.metricValue}>{counts.visitedStations}</strong>
        </div>

        <div className={styles.metricCard} data-metric="municipalities">
          <span className={styles.metricLabel}>
            {m.municipalities} / {m.prefectures}
          </span>
          <strong className={styles.metricValue}>
            {counts.municipalities} / {counts.prefectures}
          </strong>
        </div>

        <div className={styles.metricCard} data-metric="vehicles">
          <span className={styles.metricLabel}>{m.vehicleSeries}</span>
          <strong className={styles.metricValue}>{counts.vehicleSeries}</strong>
        </div>
      </div>

      <p className={styles.disclosure} data-unknown-km-disclosure="">
        {m.unknownKmDisclosure}
      </p>
    </section>
  );
}
