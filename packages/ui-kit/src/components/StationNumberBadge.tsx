import type { CSSProperties } from 'react';
import { safeLineColor } from './LineBadge.tsx';
import type { OfficialSymbol } from './LineSymbol.tsx';
import styles from './StationNumberBadge.module.css';

export interface StationNumberBadgeProps {
  /** The verified station number as recorded, e.g. `B01` or `HK-86`. */
  code: string;
  /**
   * The digits after the line prefix (`01` for `B01`). With an official symbol they are shown
   * next to the operator's line mark; `null` shows the full code.
   */
  number: string | null;
  /** Line identity colour for the fallback ring (`#rgb` / `#rrggbb`). */
  color: string;
  /** The operator's official line mark, looked up by the app; `null` falls back to text. */
  symbol: OfficialSymbol | null;
  /** Localised accessible name, e.g. "站号 B01". */
  label: string;
  className?: string | undefined;
}

/**
 * Station number badge beside a station's title. With the operator's official line mark the
 * badge is the mark followed by the number (`[B] 01`); otherwise the verified code in the
 * SENKIRO ring. Render it only for a verified number: a station without one gets no badge.
 */
export function StationNumberBadge({
  code,
  number,
  color,
  symbol,
  label,
  className,
}: StationNumberBadgeProps) {
  const lineColor = safeLineColor(color);
  const style =
    lineColor === null ? undefined : ({ '--sk-line-color': lineColor } as CSSProperties);
  const official = symbol !== null && number !== null ? { src: symbol.src, number } : null;
  return (
    <span
      className={[styles.root, className].filter(Boolean).join(' ')}
      style={style}
      role="img"
      aria-label={label}
      data-station-number={code}
      data-symbol-source={official === null ? 'fallback' : 'official'}
    >
      {official !== null ? (
        <>
          <img className={styles.mark} src={official.src} alt="" decoding="async" />
          <span className={styles.number} aria-hidden="true">
            {official.number}
          </span>
        </>
      ) : (
        <span className={styles.code} aria-hidden="true">
          {code}
        </span>
      )}
    </span>
  );
}
