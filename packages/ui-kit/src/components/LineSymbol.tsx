import type { Locale } from '@senkiro/contracts';
import type { CSSProperties } from 'react';
import { formatTemplate, UI_KIT_STRINGS } from '../strings.ts';
import { safeLineColor } from './LineBadge.tsx';
import styles from './LineSymbol.module.css';

/** An official line-symbol file served by the app, e.g. `/official-symbols/kintetsu/…svg`. */
export interface OfficialSymbol {
  /** URL of the operator's own symbol file (never a redrawing). */
  src: string;
}

export interface LineSymbolProps {
  /** Resolved, localised line name. */
  lineName: string;
  /** Line identity colour (`#rgb` / `#rrggbb`), used only by the fallback strip and code ring. */
  color: string;
  /** Station number prefix (`RailLine.stationCodePrefix`); `null` when there is none on record. */
  prefix: string | null;
  /** Station number after the prefix, when the symbol stands for one station on this line. */
  number?: string | null;
  /**
   * The operator's official symbol for this line, looked up by the app from its source table.
   * `null` falls back to the SENKIRO strip and code ring.
   */
  symbol: OfficialSymbol | null;
  lang: Locale;
  size?: 'sm' | 'md';
  className?: string | undefined;
  /** Line ID echoed as `data-line-id`, for hooks and tests. */
  lineId?: string | undefined;
}

/**
 * Line symbol: the operator's official line mark when the app has the file, otherwise the
 * SENKIRO strip with the line code. A line without a recorded code shows its strip and name
 * only: nothing is guessed and no "?" placeholder is drawn.
 */
export function LineSymbol({
  lineName,
  color,
  prefix,
  number = null,
  symbol,
  lang,
  size = 'md',
  className,
  lineId,
}: LineSymbolProps) {
  const strings = UI_KIT_STRINGS[lang].lineBadge;
  const code = prefix === null ? null : `${prefix}${number ?? ''}`;
  const ariaLabel =
    code === null ? lineName : formatTemplate(strings.withCode, { line: lineName, code });
  const lineColor = safeLineColor(color);
  const style =
    lineColor === null ? undefined : ({ '--sk-line-color': lineColor } as CSSProperties);
  const classes = [styles.root, size === 'sm' ? styles.sm : styles.md, className]
    .filter(Boolean)
    .join(' ');
  const source = symbol === null ? 'fallback' : 'official';

  return (
    <span
      className={classes}
      style={style}
      role="img"
      aria-label={ariaLabel}
      data-symbol-source={source}
      data-line-id={lineId}
    >
      {symbol === null ? (
        <>
          <span className={styles.strip} aria-hidden="true" />
          {prefix === null ? null : (
            <span className={styles.code} aria-hidden="true">
              <span className={styles.prefix}>{prefix}</span>
              {number !== null && <span className={styles.number}>{number}</span>}
            </span>
          )}
        </>
      ) : (
        <span className={styles.official} aria-hidden="true">
          <img className={styles.mark} src={symbol.src} alt="" decoding="async" />
          {number !== null && <span className={styles.officialNumber}>{number}</span>}
        </span>
      )}
      <span className={styles.name} aria-hidden="true">
        {lineName}
      </span>
    </span>
  );
}
