/**
 * Direct trains between two stations of the operator whose real timetable covers the region
 * (P4-S13): the next one, the ones after it and the last one of the service day.
 */
import type { AppRegion } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useId, useMemo } from 'react';
import { ROUTE_TIMETABLE, TIMETABLE_CATALOG } from './catalog.ts';
import { type LoadedTimetable, useTimetable } from './load-timetable.ts';
import { serviceDayOf, serviceMoment } from './service-day.ts';
import {
  Clock,
  DayNotes,
  ExactMark,
  type NameOf,
  NoServiceNote,
  TimetableSource,
  TrainStops,
  Unavailable,
  useJapanNow,
  WithStation,
} from './TimetableParts.tsx';
import type { TimetableCopy } from './timetable-messages.ts';
import styles from './timetables.module.css';
import { directTrains, hasDirect, type Train } from './trains.ts';

const FOLLOWING = 4;

export interface TimetableLookupProps {
  region: AppRegion;
  from: string | undefined;
  to: string | undefined;
  date: string | undefined;
  time: string | undefined;
  copy: TimetableCopy;
  nameOf: NameOf;
  onChange: (patch: {
    from?: string | undefined;
    to?: string | undefined;
    date?: string | undefined;
    time?: string | undefined;
  }) => void;
}

export function TimetableLookup(props: TimetableLookupProps) {
  const { region, copy, nameOf, onChange } = props;
  const operator = ROUTE_TIMETABLE[region];
  const { stations } = TIMETABLE_CATALOG[operator];
  const own = (id: string | undefined) =>
    id !== undefined && stations[id] !== undefined ? id : undefined;
  const from = own(props.from);
  const to = own(props.to);
  const now = useJapanNow();
  const date = props.date ?? now.date;
  // Without a time, today starts now and any other day with its first train.
  const time = props.time ?? (date === now.date ? now.time : '04:00');
  const timetable = useTimetable(operator);
  return (
    <div className={styles.lookup} data-timetable-lookup={operator}>
      <p className={styles.lead}>
        <ExactMark copy={copy} />{' '}
        {formatTemplate(copy.lookupLead, { operator: copy.operators[operator] })}
      </p>
      <div className={styles.ends}>
        <StationSelect
          end="from"
          label={copy.from}
          operator={operator}
          value={from}
          copy={copy}
          nameOf={nameOf}
          onChange={(id) => onChange({ from: id })}
        />
        <button
          type="button"
          className={styles.swap}
          aria-label={copy.swap}
          title={copy.swap}
          disabled={from === undefined && to === undefined}
          onClick={() => onChange({ from: to, to: from })}
        >
          <span aria-hidden="true">⇅</span>
        </button>
        <StationSelect
          end="to"
          label={copy.to}
          operator={operator}
          value={to}
          copy={copy}
          nameOf={nameOf}
          onChange={(id) => onChange({ to: id })}
        />
      </div>
      <div className={styles.when}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{copy.date}</span>
          <input
            type="date"
            className={styles.input}
            value={date}
            onChange={(event) => onChange({ date: event.target.value || undefined })}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{copy.departAfter}</span>
          <input
            type="time"
            className={styles.input}
            value={time}
            onChange={(event) => onChange({ time: event.target.value || undefined })}
          />
        </label>
      </div>
      {timetable.status === 'error' ? (
        <Unavailable operator={operator} copy={copy} onRetry={timetable.retry} />
      ) : from === undefined || to === undefined ? (
        <p className={styles.notice} data-timetable-state="need-stations">
          {copy.needStations}
        </p>
      ) : from === to ? (
        <p className={styles.notice} data-timetable-state="same-station">
          {copy.sameStation}
        </p>
      ) : timetable.status === 'loading' ? (
        <p className={styles.notice} role="status" data-timetable-state="loading">
          {copy.loading}
        </p>
      ) : (
        <Trains
          table={timetable.table}
          from={from}
          to={to}
          date={date}
          time={time}
          today={now.date}
          copy={copy}
          nameOf={nameOf}
        />
      )}
      {timetable.status === 'ready' && from !== undefined && to !== undefined ? null : (
        <TimetableSource operator={operator} table={null} lines={new Map()} copy={copy} />
      )}
    </div>
  );
}

function StationSelect({
  end,
  label,
  operator,
  value,
  copy,
  nameOf,
  onChange,
}: {
  end: 'from' | 'to';
  label: string;
  operator: keyof typeof TIMETABLE_CATALOG;
  value: string | undefined;
  copy: TimetableCopy;
  nameOf: NameOf;
  onChange: (id: string | undefined) => void;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <select
        className={styles.input}
        data-timetable-end={end}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{copy.choose}</option>
        {TIMETABLE_CATALOG[operator].lines.map((line) => (
          <optgroup key={line.name} label={line.name}>
            {line.stationIds.map((id) => (
              <option key={id} value={id} lang={nameOf(id).lang}>
                {nameOf(id).text}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function Trains({
  table,
  from,
  to,
  date,
  time,
  today,
  copy,
  nameOf,
}: {
  table: LoadedTimetable;
  from: string;
  to: string;
  date: string;
  time: string;
  today: string;
  copy: TimetableCopy;
  nameOf: NameOf;
}) {
  const { operator, data } = table;
  const headingId = useId();
  const moment = serviceMoment(date, time);
  const trains = useMemo(
    () => directTrains(table, from, to, moment.date),
    [table, from, to, moment.date],
  );
  const day = useMemo(() => serviceDayOf(data, moment.date), [data, moment.date]);
  if (!hasDirect(data, from, to)) {
    return (
      <>
        <p className={styles.notice} role="status" data-timetable-state="no-direct">
          {copy.noDirect}
        </p>
        <TimetableSource operator={operator} table={table} lines={new Map()} copy={copy} />
      </>
    );
  }
  const last = trains[trains.length - 1];
  const left = trains.filter((train) => train.departs >= moment.time);
  const [next] = left;
  const lines = new Map(trains.map((train) => [train.line, train.validFrom]));
  const row = (train: Train) => (
    <TrainRow
      key={`${train.id}-${train.departs}`}
      train={train}
      showLine={lines.size > 1}
      copy={copy}
      nameOf={nameOf}
    />
  );
  return (
    <section
      className={styles.results}
      aria-labelledby={headingId}
      data-timetable-state={trains.length === 0 ? 'no-service' : 'trains'}
    >
      <h3 id={headingId} className={styles.title}>
        <WithStation template="{station}" id={from} nameOf={nameOf} />
        {' → '}
        <WithStation template="{station}" id={to} nameOf={nameOf} />
      </h3>
      <DayNotes
        operator={operator}
        day={day}
        date={moment.date}
        today={today}
        calendarIds={new Set(trains.map((train) => train.calendarId))}
        copy={copy}
      />
      {moment.date === date || trains.length === 0 ? null : (
        <p className={styles.muted} data-early-hours={moment.date}>
          {formatTemplate(copy.earlyHours, { date: moment.date })}
        </p>
      )}
      {last === undefined ? (
        <NoServiceNote day={day} date={moment.date} copy={copy} />
      ) : (
        <>
          <div className={styles.headline}>
            {next === undefined ? (
              <p className={styles.notice} role="status" data-timetable-state="none-left">
                {formatTemplate(copy.noneLeft, { time })}
              </p>
            ) : (
              <Headline
                label={copy.nextTrain}
                kind="next"
                train={next}
                copy={copy}
                nameOf={nameOf}
              />
            )}
            <Headline label={copy.lastTrain} kind="last" train={last} copy={copy} nameOf={nameOf} />
          </div>
          {left.length > 1 ? (
            <div className={styles.group}>
              <h4 className={styles.heading}>{copy.following}</h4>
              <ul className={styles.rows}>{left.slice(1, 1 + FOLLOWING).map(row)}</ul>
            </div>
          ) : null}
          <details className={styles.allDay}>
            <summary>{formatTemplate(copy.allDay, { n: String(trains.length) })}</summary>
            <ul className={styles.rows}>{trains.map(row)}</ul>
          </details>
          {operator === 'toei' ? <p className={styles.muted}>{copy.throughNote}</p> : null}
          {last.singleTimes ? (
            <p className={styles.muted} data-single-times="">
              {formatTemplate(copy.singleTimes, { operator: copy.operators[operator] })}
            </p>
          ) : null}
        </>
      )}
      <TimetableSource operator={operator} table={table} lines={lines} copy={copy} />
    </section>
  );
}

function rideMinutes(train: Train): number | null {
  if (train.arrives === null || train.singleTimes) {
    return null;
  }
  const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return minute(train.arrives) - minute(train.departs);
}

/** Departure and arrival, each named: a source with one time per station has no such names. */
function Times({ train, copy }: { train: Train; copy: TimetableCopy }) {
  return (
    <span className={styles.times}>
      <Clock time={train.departs} copy={copy} />
      {train.singleTimes ? null : <small>{copy.departs}</small>}
      <span aria-hidden="true">→</span>
      {train.arrives === null ? (
        <span className={styles.muted}>{copy.noTime}</span>
      ) : (
        <>
          <Clock time={train.arrives} copy={copy} />
          {train.singleTimes ? null : <small>{copy.arrives}</small>}
        </>
      )}
    </span>
  );
}

function Direction({
  train,
  showLine,
  copy,
  nameOf,
}: {
  train: Train;
  showLine: boolean;
  copy: TimetableCopy;
  nameOf: NameOf;
}) {
  const minutes = rideMinutes(train);
  return (
    <span className={styles.direction}>
      <WithStation template={copy.towards} id={train.terminal} nameOf={nameOf} />
      {showLine ? (
        <>
          {' · '}
          <span lang="ja">{train.line}</span>
        </>
      ) : null}
      {minutes === null ? null : ` · ${formatTemplate(copy.minutes, { min: String(minutes) })}`}
    </span>
  );
}

function Headline({
  label,
  kind,
  train,
  copy,
  nameOf,
}: {
  label: string;
  kind: 'next' | 'last';
  train: Train;
  copy: TimetableCopy;
  nameOf: NameOf;
}) {
  return (
    <div className={styles.headlineItem} data-train={kind} data-train-id={train.id}>
      <h4 className={styles.heading}>{label}</h4>
      <p className={styles.bigTimes}>
        <Times train={train} copy={copy} />
      </p>
      <p>
        <Direction train={train} showLine copy={copy} nameOf={nameOf} />
      </p>
    </div>
  );
}

function TrainRow({
  train,
  showLine,
  copy,
  nameOf,
}: {
  train: Train;
  showLine: boolean;
  copy: TimetableCopy;
  nameOf: NameOf;
}) {
  return (
    <li data-train-id={train.id}>
      <details>
        <summary className={styles.row}>
          <Times train={train} copy={copy} />
          <Direction train={train} showLine={showLine} copy={copy} nameOf={nameOf} />
        </summary>
        <TrainStops train={train} nameOf={nameOf} copy={copy} />
      </details>
    </li>
  );
}
