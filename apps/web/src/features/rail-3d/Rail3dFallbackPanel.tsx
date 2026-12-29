import type { Locale } from '@senkiro/contracts';
import type { ReactNode } from 'react';
import styles from './Rail3dViewport.module.css';
import { RAIL_3D_HUD_MESSAGES, type Rail3dFallbackKind } from './runtime/hud-messages.ts';

export interface Rail3dFallbackPanelProps {
  readonly kind: Rail3dFallbackKind;
  readonly detail?: string | null;
  readonly lang: Locale;
  readonly onReturnAtlas: () => void;
  readonly onOpenShinjuku: () => void;
  readonly onRetry?: () => void;
  /** Station view offered instead of Shinjuku's; `null` for a line without one. */
  readonly station?: { readonly label: string; readonly open: () => void } | null;
  /** More ways out, below the buttons. */
  readonly children?: ReactNode;
}

/**
 * Honest fault-isolation degradation panel for WebGL2 unavailability, context loss,
 * version mismatch, bad tile, unsupported corridor, or runtime errors.
 */
export function Rail3dFallbackPanel({
  kind,
  detail,
  lang,
  onReturnAtlas,
  onOpenShinjuku,
  onRetry,
  station,
  children,
}: Rail3dFallbackPanelProps) {
  const copy = RAIL_3D_HUD_MESSAGES[lang].fallback;

  return (
    <div className={styles.fallbackLayer} role="alert" data-rail-3d-fallback={kind}>
      <div className={styles.fallbackBox}>
        <div className={styles.fallbackHead}>
          <span className={styles.fallbackCode}>FAULT ISOLATION · {kind.toUpperCase()}</span>
        </div>
        <h2 className={styles.fallbackTitle}>{copy.titles[kind]}</h2>
        <p className={styles.fallbackText}>{copy.descriptions[kind]}</p>
        {detail ? <p className={styles.fallbackDetail}>※ {detail}</p> : null}
        <div className={styles.fallbackActions}>
          <button
            type="button"
            className={styles.primarySealButton}
            data-rail-3d-exit="atlas"
            onClick={onReturnAtlas}
          >
            {copy.returnAtlas}
          </button>
          {station === null ? null : (
            <button
              type="button"
              className={styles.hudButton}
              data-rail-3d-fallback-station={station ? '' : 'shinjuku'}
              onClick={station?.open ?? onOpenShinjuku}
            >
              {station?.label ?? copy.openShinjuku2d}
            </button>
          )}
          {onRetry &&
          (kind === 'context_lost' || kind === 'runtime_error' || kind === 'missing_pack') ? (
            <button
              type="button"
              className={styles.hudButton}
              data-rail-3d-retry=""
              onClick={onRetry}
            >
              {copy.retry}
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
