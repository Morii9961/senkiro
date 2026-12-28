/** Pieces shared by the train lookup on the Route page and the station departures in the Atlas. */
import type { Locale } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useEffect, useState } from 'react';
import { TIMETABLE_CATALOG, type TimetableOperator } from './catalog.ts';
import type { LoadedTimetable } from './load-timetable.ts';
import {
  clockOf,
  type DayKind,
  daysBetween,
  japanNow,
  type ServiceDay,
  STALE_AFTER_DAYS,
} from './service-day.ts';
import type { TimetableCopy } from './timetable-messages.ts';
import styles from './timetables.module.css';
import type { Train } from './trains.ts';

/** Station name in the interface language, or as the operator spells it. */
export type NameOf = (stationId: string) => { text: string; lang: Locale };

export function catalogName(operator: TimetableOperator): NameOf {
  const { stations } = TIMETABLE_CATALOG[operator];
  return (id) => ({ text: stations[id] ?? id, lang: 'ja' });
}

export function StationText({ id, nameOf }: { id: string; nameOf: NameOf }) {
  const { text, lang } = nameOf(id);
  return <span lang={lang}>{text}</span>;
}

/** A `{station}` template with the name marked up in its own language. */
export function WithStation({
  template,
  id,
  nameOf,
}: {
  template: string;
  id: string;
  nameOf: NameOf;
}) {
  const [before = '', after = ''] = template.split('{station}');
  return (
    <>
      {before}
      <StationText id={id} nameOf={nameOf} />
      {after}
    </>
  );
}

export function Clock({ time, copy }: { time: string; copy: TimetableCopy }) {
  const { text, nextDay } = clockOf(time);
  return (
    <time className={styles.clock} data-service-time={time}>
      {text}
      {nextDay ? <small className={styles.nextDay}>{copy.nextDay}</small> : null}
    </time>
  );
}

/** Japan time, renewed twice a minute so that «next train» stays true. */
export function useJapanNow(): { date: string; time: string } {
  const [now, setNow] = useState(() => japanNow());
  useEffect(() => {
    const timer = setInterval(
      () =>
        setNow((current) => {
          const next = japanNow();
          return next.time === current.time && next.date === current.date ? current : next;
        }),
      30_000,
    );
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function ExactMark({ copy }: { copy: TimetableCopy }) {
  return (
    <span className={styles.exact} data-exact-times="" title={copy.exactHint}>
      {copy.exact}
    </span>
  );
}

export function Unavailable({
  operator,
  copy,
  onRetry,
}: {
  operator: TimetableOperator;
  copy: TimetableCopy;
  onRetry: () => void;
}) {
  return (
    <div className={styles.notice} role="alert" data-timetable-state="unavailable">
      <p>{formatTemplate(copy.unavailable, { operator: copy.operators[operator] })}</p>
      <p className={styles.actions}>
        <button type="button" className={styles.linkButton} onClick={onRetry}>
          {copy.retry}
        </button>
        <a href={TIMETABLE_CATALOG[operator].source.url} target="_blank" rel="noreferrer">
          {copy.officialPage}
        </a>
      </p>
    </div>
  );
}

const KIND_ORDER: readonly DayKind[] = ['weekday', 'saturday', 'holiday', 'saturday_holiday'];

/** Which day's trains these are, and every reason to doubt that they still run like this. */
export function DayNotes({
  operator,
  day,
  date,
  today,
  calendarIds,
  copy,
}: {
  operator: TimetableOperator;
  day: ServiceDay;
  date: string;
  today: string;
  /** Calendars of the trains on screen; the operator may run others on the same day. */
  calendarIds: ReadonlySet<string>;
  copy: TimetableCopy;
}) {
  const shown = new Set([...calendarIds].map((id) => day.kinds.get(id)));
  const kinds = KIND_ORDER.filter((kind) => shown.has(kind));
  const checked = TIMETABLE_CATALOG[operator].source.retrievedAt;
  const age = daysBetween(checked, date > today ? date : today);
  return (
    <div className={styles.dayNotes}>
      {kinds.length === 0 ? null : (
        <p data-day-kind={kinds.join(' ')}>
          {formatTemplate(copy.dayLabel, {
            date,
            kind: kinds.map((kind) => copy.day[kind]).join(' / '),
          })}
        </p>
      )}
      {day.newYear === null || day.excluded ? null : (
        <p data-new-year={day.newYear}>
          {day.newYear === 'verified' ? copy.newYear : copy.newYearUnverified}
        </p>
      )}
      {age > STALE_AFTER_DAYS && !day.expired ? (
        <p className={styles.warning} data-timetable-stale={age}>
          {formatTemplate(copy.stale, { checked, days: String(age) })}
        </p>
      ) : null}
    </div>
  );
}

/** Why a day has no trains at all. */
export function NoServiceNote({
  day,
  date,
  copy,
}: {
  day: ServiceDay;
  date: string;
  copy: TimetableCopy;
}) {
  const reason = day.excluded ? 'excluded' : day.expired ? 'expired' : 'noService';
  return (
    <p className={styles.notice} role="status" data-timetable-state={reason}>
      {formatTemplate(copy[reason], { date })}
    </p>
  );
}

/** The calls of one train between the two stations shown. */
export function TrainStops({
  train,
  nameOf,
  copy,
}: {
  train: Train;
  nameOf: NameOf;
  copy: TimetableCopy;
}) {
  const time = (value: string | null | undefined) =>
    value ? <Clock time={value} copy={copy} /> : null;
  return (
    <table className={styles.stops}>
      <thead>
        <tr>
          <th scope="col">{copy.station}</th>
          {train.singleTimes ? (
            <th scope="col">{copy.timeAtStation}</th>
          ) : (
            <>
              <th scope="col">{copy.arrives}</th>
              <th scope="col">{copy.departs}</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {train.stops.map(([id, arrival, departure, published], i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a loop train calls at a station twice
          <tr key={`${id}-${i}`} data-stop={id}>
            <th scope="row">
              <StationText id={id} nameOf={nameOf} />
            </th>
            {train.singleTimes ? (
              <td>{time(published)}</td>
            ) : (
              <>
                <td>{time(arrival)}</td>
                <td>{time(departure)}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Publisher, licence and dates. The words of the credit are the ones the licence asks for. */
export function TimetableSource({
  operator,
  table,
  lines,
  copy,
}: {
  operator: TimetableOperator;
  table: LoadedTimetable | null;
  /** Lines on screen with the day their timetable came into force. */
  lines: ReadonlyMap<string, string | null>;
  copy: TimetableCopy;
}) {
  const { source, index } = TIMETABLE_CATALOG[operator];
  return (
    <section className={styles.source} data-timetable-source={operator}>
      <h4 className={styles.heading}>{copy.sourceHeading}</h4>
      <ul>
        <li data-checked-on={source.retrievedAt}>
          {formatTemplate(copy.checkedOn, { date: source.retrievedAt })}
        </li>
        {table === null
          ? null
          : [...lines].map(([line, from]) => (
              <li key={line} data-valid-from={from ?? 'unknown'}>
                {formatTemplate(from === null ? copy.validFromUnknown : copy.validFrom, {
                  line,
                  date: from ?? '',
                })}
              </li>
            ))}
        {index.attributions.map(({ text, url }) => (
          <li key={url}>
            <span lang="ja">{text}</span>
          </li>
        ))}
        <li>
          <a href={source.url} target="_blank" rel="noreferrer">
            <span lang="ja">{source.publisher}</span>
          </a>
          {' · '}
          <a href={source.licenseUrl} target="_blank" rel="license noreferrer">
            {formatTemplate(copy.license, { license: source.license })}
          </a>
          {' · '}
          {formatTemplate(copy.version, { version: index.version })}
        </li>
      </ul>
    </section>
  );
}
