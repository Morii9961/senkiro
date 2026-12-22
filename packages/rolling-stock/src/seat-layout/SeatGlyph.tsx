import styles from './SeatLayoutViewer.module.css';
import type { SeatFacing, SeatRecord } from './types.ts';

type GlyphSeat = Pick<SeatRecord, 'form' | 'facing' | 'seatClass' | 'priority' | 'tags'>;

interface SeatGlyphProps {
  seat: GlyphSeat;
  x: number;
  y: number;
  length: number;
  width: number;
  /** Id of the hatch pattern used for priority seats. */
  hatchId: string;
  label?: string | null;
  selected?: boolean;
}

/** The side the backrest is on, opposite to where the passenger looks. */
const BACK: Readonly<Record<Exclude<SeatFacing, 'variable'>, 'left' | 'right' | 'top' | 'bottom'>> =
  { left: 'right', right: 'left', down: 'top', up: 'bottom' };

/**
 * One seat. Every property has its own mark, so none depends on colour: the backrest side for
 * fixed seats, a bar at both ends for flip-over ones, two arrowheads for rotating ones, a double
 * outline for the higher class, hatching for priority seats.
 */
export function SeatGlyph({
  seat,
  x,
  y,
  length,
  width,
  hatchId,
  label = null,
  selected = false,
}: SeatGlyphProps) {
  const left = x + 1;
  const top = y + 1;
  const w = length - 2;
  const h = width - 2;
  const middle = top + h / 2;
  const back = seat.facing === 'variable' ? null : BACK[seat.facing];
  return (
    <g className={selected ? styles.glyphSelected : styles.glyph}>
      <rect className={styles.seatBox} x={left} y={top} width={w} height={h} />
      {seat.priority === true && (
        <rect x={left} y={top} width={w} height={h} fill={`url(#${hatchId})`} />
      )}
      {seat.seatClass !== 'ordinary' && (
        <rect
          className={styles.seatInner}
          x={left + 2.5}
          y={top + 2.5}
          width={w - 5}
          height={h - 5}
        />
      )}
      {back === 'left' && (
        <rect className={styles.seatBack} x={left} y={top} width={4} height={h} />
      )}
      {back === 'right' && (
        <rect className={styles.seatBack} x={left + w - 4} y={top} width={4} height={h} />
      )}
      {back === 'top' && <rect className={styles.seatBack} x={left} y={top} width={w} height={4} />}
      {back === 'bottom' && (
        <rect className={styles.seatBack} x={left} y={top + h - 4} width={w} height={4} />
      )}
      {seat.form === 'transverse-flip' && back === null && (
        <>
          <rect className={styles.seatBack} x={left} y={top} width={2.5} height={h} />
          <rect className={styles.seatBack} x={left + w - 2.5} y={top} width={2.5} height={h} />
        </>
      )}
      {seat.form === 'transverse-rotating' && (
        <path
          className={styles.seatBack}
          d={`M ${left + 2} ${middle} l 4 -3.5 v 7 Z M ${left + w - 2} ${middle} l -4 -3.5 v 7 Z`}
        />
      )}
      {seat.tags.includes('wheelchair-priority') && (
        <path className={styles.seatBack} d={`M ${left + w} ${top} h -8 l 8 8 Z`} />
      )}
      {seat.tags.includes('restricted-sale') && (
        <path className={styles.seatStrike} d={`M ${left} ${top + h} L ${left + w} ${top}`} />
      )}
      {label && (
        <text className={styles.seatNo} x={left + w / 2} y={middle}>
          {label}
        </text>
      )}
      {selected && (
        <rect className={styles.selectedBar} x={left} y={top + h - 4} width={w} height={4} />
      )}
    </g>
  );
}
