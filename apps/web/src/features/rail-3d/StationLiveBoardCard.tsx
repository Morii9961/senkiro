import type { Locale } from '@senkiro/contracts';
import type { StationLiveBoardSnapshot } from '@senkiro/rail-3d-core/v2';
import styles from './Rail3dViewport.module.css';
import { RAIL_3D_HUD_MESSAGES } from './runtime/hud-messages.ts';

export interface StationLiveBoardCardProps {
  readonly snapshot: StationLiveBoardSnapshot | null;
  readonly lang: Locale;
  readonly compact?: boolean;
}

/**
 * Exhibition Timetable zero-radius live platform board placard consuming `StationLiveBoardSnapshot`.
 * Always discloses `frequency_simulation`, unknown rail-top height, and `doorSyncAllowed: false`.
 */
export function StationLiveBoardCard({
  snapshot,
  lang,
  compact = false,
}: StationLiveBoardCardProps) {
  if (!snapshot) {
    return null;
  }
  const copy = RAIL_3D_HUD_MESSAGES[lang].v2.liveBoard;
  const phaseLabel =
    snapshot.boardPhase === 'approaching'
      ? copy.phaseApproaching
      : snapshot.boardPhase === 'stopped'
        ? copy.phaseStopped
        : snapshot.boardPhase === 'departing'
          ? copy.phaseDeparting
          : copy.phaseIdle;

  const trackLabel = snapshot.trackNumber !== null ? `${snapshot.trackNumber}` : copy.noTrackNumber;
  const signalText = snapshot.departureSignal === 'green' ? copy.signalGreen : copy.signalRed;

  return (
    <section
      className={
        compact ? `${styles.liveBoardCard} ${styles.liveBoardCompact}` : styles.liveBoardCard
      }
      data-rail-3d-live-board={snapshot.platformId}
      data-board-phase={snapshot.boardPhase}
      data-schedule-mode={snapshot.scheduleMode}
      data-door-sync="false"
      aria-label={copy.heading}
    >
      <div className={styles.liveBoardHead}>
        <span className={styles.liveBoardHeading}>
          {copy.heading} · {trackLabel}
        </span>
        <span
          className={
            snapshot.approach.active
              ? `${styles.liveBoardPhase} ${styles.liveBoardApproaching}`
              : styles.liveBoardPhase
          }
          data-board-approach={snapshot.approach.active ? 'true' : 'false'}
        >
          {phaseLabel}
        </span>
      </div>

      <div className={styles.liveBoardRows}>
        {snapshot.next ? (
          <div className={styles.liveBoardRow}>
            <span className={styles.liveBoardSlot}>{copy.nextLabel}</span>
            <span className={styles.liveBoardSeries}>
              {snapshot.next.vehicleSeriesLabel} · {snapshot.next.carCount}
            </span>
            <span className={styles.liveBoardEta}>
              {Math.max(0, Math.round(snapshot.next.etaS))}
              {copy.secondsUnit}
            </span>
          </div>
        ) : null}
        {!compact && snapshot.following ? (
          <div className={styles.liveBoardRow}>
            <span className={styles.liveBoardSlot}>{copy.followingLabel}</span>
            <span className={styles.liveBoardSeries}>
              {snapshot.following.vehicleSeriesLabel} · {snapshot.following.carCount}
            </span>
            <span className={styles.liveBoardEta}>
              {Math.max(0, Math.round(snapshot.following.etaS))}
              {copy.secondsUnit}
            </span>
          </div>
        ) : null}
      </div>

      <div className={styles.liveBoardFoot}>
        <span className={styles.liveBoardHonesty}>{copy.honestyTag}</span>
        <span className={styles.liveBoardSignal} data-departure-signal={snapshot.departureSignal}>
          {copy.signalLabel}: {signalText}
        </span>
      </div>
    </section>
  );
}
