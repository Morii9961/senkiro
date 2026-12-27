import {
  type Locale,
  type LocalizedNames,
  resolveLocalizedName,
  type SourceRecord,
} from '@senkiro/contracts';
import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fill, type SeatLayoutMessages } from './messages.ts';
import { moreMarks, useOverflow } from './overflow.ts';
import { seatPosition } from './plan.ts';
import { SeatGlyph } from './SeatGlyph.tsx';
import styles from './SeatLayoutViewer.module.css';
import { areaKeys, SeatHatch, SeatPlan } from './SeatPlan.tsx';
import type {
  CarLayout,
  Formation,
  FormationCar,
  SeatFacing,
  SeatLayoutBook,
  SeatRecord,
} from './types.ts';
import { countSeats } from './validate.ts';

export interface SeatSelection {
  formationId: string;
  carNo: number;
  layoutId: string | null;
  seatId: string | null;
  /** Official number of the selected seat, `null` when it has none. */
  seatNo: string | null;
}

export interface SeatLayoutViewerProps {
  book: SeatLayoutBook;
  locale: Locale;
  /** Every interface string. See `SEAT_LAYOUT_MESSAGES` for a ready-made set. */
  messages: SeatLayoutMessages;
  defaultFormationId?: string;
  defaultCarNo?: number;
  onSelectionChange?: (selection: SeatSelection) => void;
}

/** 2D seat layout of a vehicle: pick a car on the train, then a seat on its plan. */
export function SeatLayoutViewer(props: SeatLayoutViewerProps) {
  const { book, defaultFormationId } = props;
  const formation =
    book.formations.find((entry) => entry.id === defaultFormationId) ?? book.formations[0];
  if (!formation) {
    return null;
  }
  // A new vehicle starts from its own first car instead of keeping the old selection.
  return <Viewer key={book.vehicleId} {...props} initialFormation={formation} />;
}

function pickCar(formation: Formation, carNo: number | undefined): FormationCar | undefined {
  return (
    formation.cars.find((entry) => entry.carNo === carNo) ??
    formation.cars.find((entry) => entry.layoutId !== null) ??
    formation.cars[0]
  );
}

function Viewer({
  book,
  locale,
  messages,
  defaultCarNo,
  onSelectionChange,
  initialFormation,
}: SeatLayoutViewerProps & { initialFormation: Formation }) {
  const [formationId, setFormationId] = useState(initialFormation.id);
  const [carNo, setCarNo] = useState(pickCar(initialFormation, defaultCarNo)?.carNo ?? 1);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [seatId, setSeatId] = useState<string | null>(null);
  const hintId = useId();
  const say = (names: LocalizedNames) => resolveLocalizedName(names, locale).text;

  const formation = book.formations.find((entry) => entry.id === formationId) ?? initialFormation;
  const current = pickCar(formation, carNo);
  const layout =
    book.layouts.find((entry) => entry.id === (versionId ?? current?.layoutId)) ?? null;
  const seat = layout?.seats.find((entry) => entry.id === seatId) ?? null;

  const change = (
    nextFormation: Formation,
    nextCar: FormationCar | undefined,
    nextLayoutId: string | null,
    nextSeat: SeatRecord | null,
  ) => {
    setFormationId(nextFormation.id);
    setCarNo(nextCar?.carNo ?? 1);
    setVersionId(nextLayoutId === nextCar?.layoutId ? null : nextLayoutId);
    setSeatId(nextSeat?.id ?? null);
    onSelectionChange?.({
      formationId: nextFormation.id,
      carNo: nextCar?.carNo ?? 1,
      layoutId: nextLayoutId,
      seatId: nextSeat?.id ?? null,
      seatNo: nextSeat?.seatNo ?? null,
    });
  };

  const facingText = (facing: SeatFacing) => {
    if (facing === 'variable') {
      return messages.facingVariable;
    }
    if (facing === 'up' || facing === 'down') {
      return messages.facingAisle;
    }
    return fill(messages.facingEnd, { end: say(formation.ends[facing]) });
  };
  const seatName = (item: SeatRecord) =>
    item.seatNo
      ? fill(messages.seatNumbered, { seatNo: item.seatNo })
      : fill(messages.seatUnnumbered, seatPosition(layout?.seats ?? [], item));
  const statusTexts = (item: SeatRecord) => [
    item.priority === null
      ? messages.priorityUnknown
      : item.priority
        ? messages.priorityYes
        : messages.priorityNo,
    ...(item.tags.includes('wheelchair-priority') ? [messages.wheelchairPriority] : []),
    ...(item.tags.includes('restricted-sale') ? [messages.restrictedSale] : []),
  ];
  const describeSeat = (item: SeatRecord) =>
    [
      fill(messages.carName, { carNo: current?.carNo ?? '' }),
      ...(current?.designations ?? [])
        .filter((entry) => entry.condition === null)
        .map((entry) => messages.designations[entry.kind]),
      seatName(item),
      messages.classes[item.seatClass],
      messages.forms[item.form],
      facingText(item.facing),
      ...statusTexts(item),
      ...(item.note ? [say(item.note)] : []),
    ].join(messages.separator);

  return (
    <section className={styles.viewer} aria-label={messages.viewerLabel} data-slot="seat-layout">
      {book.formations.length > 1 && (
        <Choice
          label={messages.formationLabel}
          options={book.formations.map((entry) => ({ id: entry.id, text: say(entry.names) }))}
          value={formation.id}
          onChange={(id) => {
            const next = book.formations.find((entry) => entry.id === id);
            if (next) {
              const nextCar = pickCar(next, undefined);
              change(next, nextCar, nextCar?.layoutId ?? null, null);
            }
          }}
        />
      )}
      {book.formations.length === 1 && (
        <p className={styles.formationName}>{say(formation.names)}</p>
      )}

      <TrainStrip
        formation={formation}
        messages={messages}
        say={say}
        carNo={current?.carNo ?? null}
        onChange={(next) => change(formation, next, next.layoutId, null)}
      />

      {current && (
        <CarHeading
          key={current.carNo}
          car={current}
          layout={layout}
          messages={messages}
          say={say}
        />
      )}

      {current && current.alternates.length > 0 && (
        <Choice
          label={messages.layoutChoiceLabel}
          options={[
            { id: current.layoutId ?? '', text: messages.standardLayout },
            ...current.alternates.map((entry) => ({
              id: entry.layoutId,
              text: say(entry.condition),
            })),
          ]}
          value={layout?.id ?? ''}
          onChange={(id) => change(formation, current, id, null)}
        />
      )}

      {current?.missing && (
        <div className={styles.missing}>
          <p className={styles.missingTitle}>
            <span className={styles.stampUnknown}>{messages.unknown}</span>
            {messages.missingTitle}
          </p>
          <p>{say(current.missing.reason)}</p>
          <p className={styles.small}>{messages.checkedLabel}</p>
          <CheckedList items={current.missing.checked} />
        </div>
      )}

      {layout && current && (
        <>
          <div className={styles.directions}>
            <span>← {fill(messages.towards, { end: say(formation.ends.left) })}</span>
            <span>{fill(messages.towards, { end: say(formation.ends.right) })} →</span>
          </div>
          <SeatPlan
            key={layout.id}
            layout={layout}
            carNo={current.carNo}
            messages={messages}
            label={fill(messages.planLabel, { carNo: current.carNo })}
            hintId={hintId}
            selectedId={seatId}
            describeSeat={describeSeat}
            onSelect={(id) => {
              const next = layout.seats.find((entry) => entry.id === id && id !== seatId) ?? null;
              change(formation, current, layout.id, next);
            }}
          />
          <p id={hintId} className={styles.hint}>
            {messages.keyboardHint}
          </p>
          <SeatDetail
            messages={messages}
            fields={
              seat && [
                [messages.fieldSeat, seatName(seat)],
                [messages.fieldForm, messages.forms[seat.form]],
                [messages.fieldFacing, facingText(seat.facing)],
                [messages.fieldClass, messages.classes[seat.seatClass]],
                [
                  messages.fieldStatus,
                  [...statusTexts(seat), ...(seat.note ? [say(seat.note)] : [])].join(' · '),
                ],
              ]
            }
          />
          <Legend layout={layout} messages={messages} />
          <Reference
            book={book}
            formation={formation}
            car={current}
            layout={layout}
            messages={messages}
            say={say}
          />
        </>
      )}

      {book.gaps.length > 0 && (
        <details className={styles.fold}>
          <summary>{messages.gapsLabel}</summary>
          <ul className={styles.plainList}>
            {book.gaps.map((gap) => (
              <li key={say(gap.subject)}>
                <strong>{say(gap.subject)}</strong>
                <br />
                {say(gap.reason)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** Arrow keys, Home and End for a row of radio buttons. Returns the index to move to. */
function rovingIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return Math.min(index + 1, count - 1);
    case 'ArrowLeft':
    case 'ArrowUp':
      return Math.max(index - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

function useRovingFocus(count: number, onMove: (index: number) => void) {
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  return {
    register: (index: number) => (node: HTMLButtonElement | null) => {
      nodes.current[index] = node;
    },
    onKeyDown: (event: KeyboardEvent, index: number) => {
      const next = rovingIndex(event.key, index, count);
      if (next === null) {
        return;
      }
      event.preventDefault();
      if (next !== index) {
        nodes.current[next]?.focus();
        onMove(next);
      }
    },
  };
}

interface ChoiceProps {
  label: string;
  options: readonly { id: string; text: string }[];
  value: string;
  onChange: (id: string) => void;
}

function Choice({ label, options, value, onChange }: ChoiceProps) {
  const roving = useRovingFocus(options.length, (index) => {
    const option = options[index];
    if (option) {
      onChange(option.id);
    }
  });
  return (
    <div className={styles.choice}>
      <span className={styles.small} aria-hidden="true">
        {label}
      </span>
      <div role="radiogroup" aria-label={label} className={styles.choiceOptions}>
        {options.map((option, index) => (
          // biome-ignore lint/a11y/useSemanticElements: styled buttons with radio semantics and roving focus
          <button
            key={option.id}
            ref={roving.register(index)}
            type="button"
            role="radio"
            aria-checked={option.id === value}
            tabIndex={option.id === value ? 0 : -1}
            className={styles.choiceOption}
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => roving.onKeyDown(event, index)}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  );
}

interface TrainStripProps {
  formation: Formation;
  messages: SeatLayoutMessages;
  say: (names: LocalizedNames) => string;
  carNo: number | null;
  onChange: (car: FormationCar) => void;
}

function TrainStrip({ formation, messages, say, carNo, onChange }: TrainStripProps) {
  const { cars } = formation;
  const roving = useRovingFocus(cars.length, (index) => {
    const next = cars[index];
    if (next) {
      onChange(next);
    }
  });
  const strip = useRef<HTMLDivElement>(null);
  // Bring the chosen car into view without moving the page itself.
  useLayoutEffect(() => {
    const box = strip.current;
    const chosen = box?.querySelector<HTMLElement>(`[data-car-no="${carNo}"]`);
    if (box && chosen) {
      box.scrollLeft = chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2;
    }
  }, [carNo]);
  const more = useOverflow(strip);
  return (
    <div className={styles.train} ref={strip} {...moreMarks(more)}>
      <div role="radiogroup" aria-label={messages.trainLabel} className={styles.trainCars}>
        {cars.map((entry, index) => {
          const always = entry.designations.filter((item) => item.condition === null);
          const varies = always.length < entry.designations.length;
          // Boarding the wrong car matters here, so the mark is spelled out even when it varies.
          const womenOnlyAtTimes = entry.designations.some(
            (item) => item.kind === 'women-only' && item.condition !== null,
          );
          const checked = entry.carNo === carNo;
          return (
            // biome-ignore lint/a11y/useSemanticElements: styled buttons with radio semantics and roving focus
            <button
              key={entry.carNo}
              ref={roving.register(index)}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={[
                fill(messages.carName, { carNo: entry.carNo }),
                ...always.map((item) => messages.designations[item.kind]),
                ...entry.designations
                  .filter((item) => item.condition !== null)
                  .map((item) =>
                    fill(messages.withCondition, {
                      name: messages.designations[item.kind],
                      detail: item.condition ? say(item.condition) : '',
                    }),
                  ),
                ...(entry.missing ? [messages.missingTitle] : []),
              ].join(messages.separator)}
              tabIndex={checked ? 0 : -1}
              className={styles.trainCar}
              data-car-no={entry.carNo}
              data-missing={entry.missing ? '' : undefined}
              onClick={() => onChange(entry)}
              onKeyDown={(event) => roving.onKeyDown(event, index)}
            >
              <span className={styles.trainNo}>{entry.carNo}</span>
              <span className={styles.trainUse}>
                {entry.missing
                  ? messages.missingShort
                  : [
                      ...always.map((item) => messages.designationShort[item.kind]),
                      ...(womenOnlyAtTimes ? [messages.designationShort['women-only']] : []),
                      ...(varies ? [messages.variesMark] : []),
                    ].join(' ') || '\u00a0'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Figure({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) {
  return (
    <div className={styles.figure}>
      <dt>{label}</dt>
      <dd>
        {value}
        {unit && <small>{unit}</small>}
      </dd>
    </div>
  );
}

interface CarHeadingProps {
  car: FormationCar;
  layout: CarLayout | null;
  messages: SeatLayoutMessages;
  say: (names: LocalizedNames) => string;
}

function CarHeading({ car, layout, messages, say }: CarHeadingProps) {
  const unknown = <span className={styles.stampUnknown}>{messages.unknown}</span>;
  const name = fill(messages.carName, { carNo: car.carNo });
  const metres = (mm: number) => (mm / 1000).toFixed(2);
  return (
    <header className={styles.heading}>
      <div className={styles.headingName}>
        <h3>{name}</h3>
        <p className={styles.headingMeta}>
          {car.modelCode && <span lang="ja">{car.modelCode}</span>}
          {layout && layout.evidence.arrangement === 'official-diagram' && (
            <span className={styles.stampVerified}>
              {messages.evidenceLevels['official-diagram']}
            </span>
          )}
          {layout && layout.evidence.arrangement === 'inferred' && (
            <span className={styles.stampInferred}>{messages.evidenceLevels.inferred}</span>
          )}
        </p>
        {layout && say(layout.names) !== name && (
          <p className={styles.small}>{say(layout.names)}</p>
        )}
      </div>
      {layout && (
        <dl className={styles.figures}>
          <Figure
            label={messages.drawnSeats}
            value={`${countSeats(layout)}${layout.capacity.difference ? messages.variesMark : ''}`}
          />
          <Figure label={messages.publishedSeats} value={layout.capacity.seats ?? unknown} />
          <Figure label={messages.publishedTotal} value={layout.capacity.total ?? unknown} />
          <Figure
            label={messages.bodySize}
            value={`${metres(layout.lengthMm)} × ${metres(layout.widthMm)}`}
            unit={messages.metres}
          />
        </dl>
      )}
    </header>
  );
}

interface SeatDetailProps {
  messages: SeatLayoutMessages;
  fields: readonly (readonly [label: string, value: string])[] | null;
}

function SeatDetail({ messages, fields }: SeatDetailProps) {
  return (
    <div className={styles.detail} aria-live="polite" data-slot="seat-detail">
      <h4>{messages.seatDetailLabel}</h4>
      {fields ? (
        <dl>
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.detailEmpty}>{messages.seatDetailEmpty}</p>
      )}
    </div>
  );
}

const SAMPLE = { x: 1, y: 1, length: 34, width: 24 } as const;

function Legend({ layout, messages }: { layout: CarLayout; messages: SeatLayoutMessages }) {
  const hatchId = `${useId()}-legend`;
  const samples = useMemo(() => {
    const found = new Map<string, SeatRecord>();
    const plain = { seatClass: 'ordinary', priority: false, tags: [] } as const;
    for (const seat of layout.seats) {
      const form = messages.forms[seat.form];
      if (!found.has(form)) {
        found.set(form, { ...seat, ...plain });
      }
      if (seat.seatClass !== 'ordinary') {
        found.set(messages.classes[seat.seatClass], {
          ...seat,
          ...plain,
          seatClass: seat.seatClass,
        });
      }
      if (seat.priority) {
        found.set(messages.priorityYes, { ...seat, ...plain, priority: true });
      }
      for (const [tag, name] of [
        ['wheelchair-priority', messages.wheelchairPriority],
        ['restricted-sale', messages.restrictedSale],
      ] as const) {
        if (seat.tags.includes(tag)) {
          found.set(name, { ...seat, ...plain, tags: [tag] });
        }
      }
    }
    return [...found];
  }, [layout, messages]);
  return (
    <div className={styles.legend}>
      <h4>{messages.legendLabel}</h4>
      <ul>
        {samples.map(([name, seat], index) => (
          <li key={name}>
            <svg width={36} height={26} viewBox="0 0 36 26" aria-hidden="true">
              {index === 0 && (
                <defs>
                  <SeatHatch id={hatchId} />
                </defs>
              )}
              <SeatGlyph seat={seat} {...SAMPLE} hatchId={hatchId} />
            </svg>
            {name}
          </li>
        ))}
        <li>
          <svg width={36} height={26} viewBox="0 0 36 26" aria-hidden="true">
            <rect className={styles.wall} x={0} y={4} width={36} height={6} />
            <rect className={styles.opening} x={8} y={2} width={20} height={10} />
            <path className={styles.doorLeaf} d="M 8 4 H 17 M 19 4 H 28" />
            <path className={styles.doorMark} d="M 13 11 h 10 l -5 6 Z" />
          </svg>
          {messages.legendDoor}
        </li>
        <li>
          <svg width={36} height={26} viewBox="0 0 36 26" aria-hidden="true">
            <rect
              className={layout.windows ? styles.wall : styles.wallUnknown}
              x={0}
              y={10}
              width={36}
              height={6}
            />
            {layout.windows && (
              <rect className={styles.window} x={8} y={10} width={20} height={6} />
            )}
          </svg>
          {layout.windows ? messages.legendWindow : messages.legendWindowUnknown}
        </li>
      </ul>
    </div>
  );
}

interface ReferenceProps extends CarHeadingProps {
  book: SeatLayoutBook;
  formation: Formation;
  layout: CarLayout;
}

/** The small print below the plan: facilities, use, notes, evidence and sources. */
function Reference({ book, formation, car, layout, messages, say }: ReferenceProps) {
  const keys = areaKeys(layout.areas, messages.areas);
  const facilities = new Map<string, { text: string; key: string | null; count: number }>();
  for (const item of layout.areas) {
    const name = messages.areas[item.kind];
    const label = item.seatNo ? `${name} ${item.seatNo}` : name;
    const id = `${label}|${item.note ? say(item.note) : ''}`;
    const known = facilities.get(id);
    facilities.set(id, {
      text: item.note ? fill(messages.withNote, { name: label, detail: say(item.note) }) : label,
      key: known?.key ?? keys.get(item.id) ?? null,
      count: (known?.count ?? 0) + 1,
    });
  }
  const notes = [
    ...(layout.capacity.difference ? [layout.capacity.difference.reason] : []),
    ...(layout.capacity.note ? [layout.capacity.note] : []),
    layout.evidence.note,
    ...(formation.note ? [formation.note] : []),
  ];
  const usedSources = new Set([
    ...layout.sourceIds,
    ...layout.capacity.sourceIds,
    ...formation.sourceIds,
    ...car.designations.flatMap((entry) => entry.sourceIds),
  ]);
  const { evidence } = layout;
  return (
    <div className={styles.reference}>
      {car.designations.length > 0 && (
        <section>
          <h4>{messages.useLabel}</h4>
          <dl className={styles.rows}>
            {car.designations.map((entry) => {
              const when = entry.condition ? say(entry.condition) : messages.useAlways;
              return (
                <div key={`${entry.kind}-${when}`}>
                  <dt>{messages.designations[entry.kind]}</dt>
                  <dd>
                    {entry.condition ? `${messages.variesMark} ` : ''}
                    {when}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
      {facilities.size > 0 && (
        <section>
          <h4>{messages.facilitiesLabel}</h4>
          <ul className={styles.facilities}>
            {[...facilities].map(([id, item]) => (
              <li key={id}>
                {item.key && <span className={styles.facilityKey}>{item.key}</span>}
                <span>
                  {item.text}
                  {item.count > 1 ? ` ×${item.count}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h4>{messages.evidenceLabel}</h4>
        <dl className={styles.rows}>
          <div>
            <dt>{messages.evidenceArrangement}</dt>
            <dd>{messages.evidenceLevels[evidence.arrangement]}</dd>
          </div>
          <div>
            <dt>{messages.evidenceNumbering}</dt>
            <dd>{messages.numberingLevels[evidence.numbering]}</dd>
          </div>
          <div>
            <dt>{messages.evidenceGeometry}</dt>
            <dd>{messages.geometryLevels[evidence.geometry]}</dd>
          </div>
          <div>
            <dt>{messages.evidenceWindows}</dt>
            <dd>{messages.windowLevels[evidence.windows]}</dd>
          </div>
        </dl>
      </section>
      <section>
        <h4>{messages.notesLabel}</h4>
        <ul className={styles.notes}>
          {notes.map((note) => (
            <li key={say(note)}>{say(note)}</li>
          ))}
        </ul>
      </section>
      <details className={styles.fold}>
        <summary>{messages.sourcesLabel}</summary>
        <ul className={styles.plainList}>
          {book.sources
            .filter((source) => usedSources.has(source.id))
            .map((source) => (
              <SourceItem key={source.id} source={source} messages={messages} />
            ))}
        </ul>
      </details>
    </div>
  );
}

function SourceItem({ source, messages }: { source: SourceRecord; messages: SeatLayoutMessages }) {
  const title = <span lang="ja">{`${source.publisher}「${source.title}」`}</span>;
  return (
    <li>
      {source.url ? (
        <a href={source.url} target="_blank" rel="noreferrer">
          {title}
        </a>
      ) : (
        title
      )}
      <br />
      {fill(messages.retrieved, { date: source.retrievedAt })} · {source.license}
    </li>
  );
}

function CheckedList({ items }: { items: readonly string[] }) {
  return (
    <ul className={styles.plainList}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
