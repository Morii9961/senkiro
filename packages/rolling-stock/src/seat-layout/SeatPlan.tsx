import { type KeyboardEvent, useId, useMemo, useRef, useState } from 'react';
import type { SeatLayoutMessages } from './messages.ts';
import { moreMarks, useOverflow } from './overflow.ts';
import {
  bodyPath,
  labelWidth,
  type MoveDirection,
  neighbourSeat,
  planLevels,
  toUnits,
  WALL_MM,
} from './plan.ts';
import { SeatGlyph } from './SeatGlyph.tsx';
import styles from './SeatLayoutViewer.module.css';
import type { AreaRecord, BodyEnd, CarLayout, DeckId, DoorRecord, SeatRecord } from './types.ts';

const MARGIN_X = 10;
const MARGIN_TOP = 10;
const RULER = 34;
const LABEL_SIZE = 11;

const KEY_DIRECTIONS: Readonly<Record<string, MoveDirection>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/** Letters shown in areas too small for their name; the facility list repeats them. */
export function areaKeys(
  areas: readonly AreaRecord[],
  names: SeatLayoutMessages['areas'],
): ReadonlyMap<string, string> {
  const keys = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const item of areas) {
    const name = names[item.kind];
    const label = item.seatNo ? `${name} ${item.seatNo}` : name;
    if (labelWidth(label, LABEL_SIZE) + 6 <= toUnits(item.length)) {
      continue;
    }
    const key = byName.get(label) ?? String.fromCharCode(97 + byName.size);
    byName.set(label, key);
    keys.set(item.id, key);
  }
  return keys;
}

function Doorway({ door, widthMm }: { door: DoorRecord; widthMm: number }) {
  const x = toUnits(door.x);
  const w = toUnits(door.width);
  const band = toUnits(WALL_MM);
  const isTop = door.side === 'top';
  const y = isTop ? 0 : toUnits(widthMm - WALL_MM);
  const outer = isTop ? 0 : toUnits(widthMm);
  const inward = isTop ? 1 : -1;
  const middle = x + w / 2;
  return (
    <g>
      <rect className={styles.opening} x={x} y={y - 1.5} width={w} height={band + 3} />
      <path
        className={styles.doorLeaf}
        d={`M ${x} ${outer} H ${middle - 1.5} M ${middle + 1.5} ${outer} H ${x + w}`}
      />
      {door.kind === 'passenger' && (
        <path
          className={styles.doorMark}
          d={`M ${middle - 5} ${outer + inward * 6} h 10 l -5 ${inward * 6} Z`}
        />
      )}
    </g>
  );
}

function Gangway({ end, x, widthMm }: { end: BodyEnd; x: number; widthMm: number }) {
  if (end.kind === 'cab') {
    return null;
  }
  const height = toUnits(800);
  return (
    <rect
      className={styles.gangway}
      x={x - 3}
      y={toUnits(widthMm / 2) - height / 2}
      width={6}
      height={height}
    />
  );
}

interface AreaProps {
  item: AreaRecord;
  name: string;
  areaKey: string | null;
  /** Keeps the cab inside the curve of the nose. */
  clipId: string;
}

function Area({ item, name, areaKey, clipId }: AreaProps) {
  const x = toUnits(item.x);
  const y = toUnits(item.y);
  const w = toUnits(item.length);
  const h = toUnits(item.width);
  const open = item.kind === 'wheelchair-space' || item.kind === 'free-space';
  const treads = Math.max(Math.floor(w / 6) - 1, 0);
  return (
    <g>
      <rect
        className={
          open
            ? styles.areaOpen
            : item.kind === 'unidentified'
              ? styles.areaUnknown
              : item.kind === 'cab'
                ? styles.areaCab
                : styles.area
        }
        x={x}
        y={y}
        width={w}
        height={h}
        clipPath={item.kind === 'cab' ? `url(#${clipId})` : undefined}
      />
      {item.kind === 'stairs' && (
        <path
          className={styles.stairs}
          d={Array.from(
            { length: treads },
            (_, index) => `M ${x + (index + 1) * 6} ${y} v ${h}`,
          ).join(' ')}
        />
      )}
      <text className={areaKey ? styles.areaKey : styles.areaLabel} x={x + w / 2} y={y + h / 2}>
        {areaKey ?? (item.seatNo ? `${name} ${item.seatNo}` : name)}
      </text>
    </g>
  );
}

function Ruler({ lengthMm, y, unit }: { lengthMm: number; y: number; unit: string }) {
  const metres = Array.from({ length: Math.floor(lengthMm / 1000) + 1 }, (_, index) => index);
  return (
    <g>
      <path
        className={styles.ruler}
        d={metres.map((m) => `M ${toUnits(m * 1000)} ${y} v ${m % 5 === 0 ? 8 : 4}`).join(' ')}
      />
      {metres
        .filter((m) => m % 5 === 0)
        .map((m) => (
          <text key={m} className={styles.rulerText} x={toUnits(m * 1000)} y={y + 19}>
            {m === 0 ? `0 ${unit}` : m}
          </text>
        ))}
    </g>
  );
}

interface LevelProps {
  layout: CarLayout;
  decks: readonly DeckId[];
  messages: SeatLayoutMessages;
  label: string;
  hintId: string;
  hatchId: string;
  selectedId: string | null;
  describeSeat: (seat: SeatRecord) => string;
  onSelect: (seatId: string) => void;
}

function Level({
  layout,
  decks,
  messages,
  label,
  hintId,
  hatchId,
  selectedId,
  describeSeat,
  onSelect,
}: LevelProps) {
  const seats = useMemo(
    () => layout.seats.filter((seat) => decks.includes(seat.deck)),
    [layout, decks],
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  const nodes = useRef(new Map<string, SVGGElement>());
  const keys = useMemo(() => areaKeys(layout.areas, messages.areas), [layout, messages]);
  const areas = layout.areas.filter((item) => decks.includes(item.deck));
  const hidden = layout.decks.filter((deck) => !decks.includes(deck.id) && deck.id === 'main');

  const tabStop =
    seats.find((seat) => seat.id === focusId) ??
    seats.find((seat) => seat.id === selectedId) ??
    seats[0];

  const moveTo = (seat: SeatRecord | null | undefined) => {
    if (seat) {
      setFocusId(seat.id);
      nodes.current.get(seat.id)?.focus();
    }
  };
  const handleKey = (event: KeyboardEvent, seat: SeatRecord) => {
    const direction = KEY_DIRECTIONS[event.key];
    if (direction) {
      moveTo(neighbourSeat(seats, seat, direction));
    } else if (event.key === 'Home') {
      moveTo(seats[0]);
    } else if (event.key === 'End') {
      moveTo(seats.at(-1));
    } else if (event.key === 'Enter' || event.key === ' ') {
      onSelect(seat.id);
    } else {
      return;
    }
    event.preventDefault();
  };

  const clipId = `${useId()}-body`;
  const length = toUnits(layout.lengthMm);
  const width = toUnits(layout.widthMm);
  const band = toUnits(WALL_MM);
  const totalWidth = length + MARGIN_X * 2;
  const totalHeight = width + MARGIN_TOP + RULER;
  const wallStart = toUnits(layout.leftEnd.taperMm);
  const wallEnd = toUnits(layout.lengthMm - layout.rightEnd.taperMm);
  const wallClass = layout.windows ? styles.wall : styles.wallUnknown;

  return (
    <svg
      className={styles.plan}
      viewBox={`${-MARGIN_X} ${-MARGIN_TOP} ${totalWidth} ${totalHeight}`}
      style={{ minWidth: totalWidth, maxWidth: totalWidth * 1.4 }}
      role="presentation"
    >
      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a drawing group without a tabindex is not focusable */}
      <g aria-hidden="true">
        <clipPath id={clipId}>
          <path d={bodyPath(layout)} />
        </clipPath>
        <path className={styles.body} d={bodyPath(layout)} />
        {[0, width - band].map((y) => (
          <rect
            key={y}
            className={wallClass}
            x={wallStart}
            y={y}
            width={wallEnd - wallStart}
            height={band}
          />
        ))}
        {(layout.windows ?? []).map((item) => (
          <rect
            key={`${item.side}-${item.x}`}
            className={styles.window}
            x={toUnits(item.x)}
            y={item.side === 'top' ? 0 : width - band}
            width={toUnits(item.length)}
            height={band}
          />
        ))}
        {decks.includes('main') &&
          layout.doors.map((door) => (
            <Doorway key={door.id} door={door} widthMm={layout.widthMm} />
          ))}
        <Gangway end={layout.leftEnd} x={0} widthMm={layout.widthMm} />
        <Gangway end={layout.rightEnd} x={length} widthMm={layout.widthMm} />
        {hidden.map((deck) => (
          <rect
            key={deck.xStart}
            className={styles.areaCab}
            x={toUnits(deck.xStart) + 1}
            y={band}
            width={toUnits(deck.xEnd - deck.xStart) - 2}
            height={width - band * 2}
          />
        ))}
        {areas.map((item) => (
          <Area
            key={item.id}
            item={item}
            name={messages.areas[item.kind]}
            areaKey={keys.get(item.id) ?? null}
            clipId={clipId}
          />
        ))}
        <Ruler lengthMm={layout.lengthMm} y={width + 6} unit={messages.metres} />
      </g>
      <g role="listbox" aria-label={label} aria-describedby={hintId}>
        {seats.map((seat) => {
          const x = toUnits(seat.x);
          const y = toUnits(seat.y);
          const w = toUnits(seat.length);
          const h = toUnits(seat.width);
          const selected = seat.id === selectedId;
          return (
            <g
              key={seat.id}
              ref={(node) => {
                if (node) {
                  nodes.current.set(seat.id, node);
                } else {
                  nodes.current.delete(seat.id);
                }
              }}
              className={styles.seat}
              role="option"
              aria-selected={selected}
              aria-label={describeSeat(seat)}
              tabIndex={seat.id === tabStop?.id ? 0 : -1}
              data-seat-id={seat.id}
              onClick={() => {
                setFocusId(seat.id);
                onSelect(seat.id);
              }}
              onFocus={() => setFocusId(seat.id)}
              onKeyDown={(event) => handleKey(event, seat)}
            >
              <SeatGlyph
                seat={seat}
                x={x}
                y={y}
                length={w}
                width={h}
                hatchId={hatchId}
                label={seat.seatNo}
                selected={selected}
              />
              <rect className={styles.focusRing} x={x - 2} y={y - 2} width={w + 4} height={h + 4} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export interface SeatPlanProps {
  layout: CarLayout;
  carNo: number;
  messages: SeatLayoutMessages;
  label: string;
  hintId: string;
  selectedId: string | null;
  describeSeat: (seat: SeatRecord) => string;
  onSelect: (seatId: string) => void;
}

/** Plan of one car at a fixed minimum scale; where it is wider than the page it scrolls sideways. */
export function SeatPlan(props: SeatPlanProps) {
  const { layout, messages, label } = props;
  const hatchId = `${useId()}-priority`;
  const levels = useMemo(() => planLevels(layout), [layout]);
  const scroller = useRef<HTMLDivElement>(null);
  const more = useOverflow(scroller);
  return (
    <>
      <div
        ref={scroller}
        className={styles.scroller}
        data-slot="seat-plan-scroller"
        {...moreMarks(more)}
      >
        <svg className={styles.definitions} aria-hidden="true" focusable="false">
          <defs>
            <SeatHatch id={hatchId} />
          </defs>
        </svg>
        {levels.map((decks) => {
          const deckName = messages.decks[decks.at(-1) ?? 'main'];
          return (
            <div key={decks.join()} className={styles.level}>
              {levels.length > 1 && <p className={styles.levelName}>{deckName}</p>}
              <Level
                layout={layout}
                decks={decks}
                messages={messages}
                label={levels.length > 1 ? `${label} · ${deckName}` : label}
                hintId={props.hintId}
                hatchId={hatchId}
                selectedId={props.selectedId}
                describeSeat={props.describeSeat}
                onSelect={props.onSelect}
              />
            </div>
          );
        })}
      </div>
      {more.start || more.end ? (
        <p className={styles.hint} data-slot="seat-plan-more">
          {messages.scrollHint}
        </p>
      ) : null}
    </>
  );
}

export function SeatHatch({ id }: { id: string }) {
  return (
    <pattern
      id={id}
      width={5}
      height={5}
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(45)"
    >
      <rect className={styles.hatchLine} width={1.4} height={5} />
    </pattern>
  );
}
