/**
 * Departures of a Fukuoka or Nagoya station by direction and kind of day (P4-S13). Neither city
 * is a region of the app, so the entry is found by its station ID alone and shows no map facts.
 */
import type { Locale } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import type { ReactNode } from 'react';
import { stationTimetableOperator, type TimetableOperator } from './catalog.ts';
import { type LoadedTimetable, useTimetable } from './load-timetable.ts';
import { clockOf, nextDayOf, serviceDayOf, serviceMoment } from './service-day.ts';
import {
  Clock,
  catalogName,
  DayNotes,
  ExactMark,
  NoServiceNote,
  StationText,
  TimetableSource,
  TrainStops,
  Unavailable,
  useJapanNow,
  WithStation,
} from './TimetableParts.tsx';
import { TIMETABLE_COPY, type TimetableCopy } from './timetable-messages.ts';
import styles from './timetables.module.css';
import { byHour, type DepartureBoard, departureBoards } from './trains.ts';

export interface StationTimetableProps {
  stationId: string;
  lang: Locale;
  /** Service date of the URL; today when there is none. */
  date: string | undefined;
  onDate: (date: string | undefined) => void;
  /** Shown for a station without a timetable here. */
  children: ReactNode;
}

export default function StationTimetable({ children, ...props }: StationTimetableProps) {
  const operator = stationTimetableOperator(props.stationId);
  return operator === null ? children : <Entry {...props} operator={operator} />;
}

function Entry({
  stationId,
  operator,
  lang,
  date: chosen,
  onDate,
}: Omit<StationTimetableProps, 'children'> & { operator: TimetableOperator }) {
  const copy = TIMETABLE_COPY[lang];
  const nameOf = catalogName(operator);
  const clock = useJapanNow();
  const now = serviceMoment(clock.date, clock.time);
  const date = chosen ?? now.date;
  const timetable = useTimetable(operator);
  return (
    <div className={styles.lookup} data-station-timetable={operator}>
      <header className={styles.entryHead}>
        <h3 className={styles.entryTitle}>
          <StationText id={stationId} nameOf={nameOf} />
        </h3>
        <p className={styles.muted}>
          {copy.operators[operator]} · {copy.offMap}
        </p>
      </header>
      <h4 className={styles.title}>
        {copy.heading} <ExactMark copy={copy} />
      </h4>
      <div className={styles.when}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{copy.date}</span>
          <input
            type="date"
            className={styles.input}
            value={date}
            onChange={(event) => onDate(event.target.value || undefined)}
          />
        </label>
        <fieldset className={styles.dayButtons}>
          <legend className={styles.fieldLabel}>{copy.dayButtons}</legend>
          {(['weekday', 'saturday', 'holiday'] as const).map((kind) => {
            const day = nextDayOf(now.date, kind);
            return day === null ? null : (
              <button
                key={kind}
                type="button"
                className={styles.button}
                aria-pressed={day === date}
                data-day-button={kind}
                onClick={() => onDate(day)}
              >
                {copy.day[kind]}
              </button>
            );
          })}
        </fieldset>
      </div>
      {timetable.status === 'ready' ? (
        <Boards
          table={timetable.table}
          stationId={stationId}
          date={date}
          today={clock.date}
          after={date === now.date ? now.time : null}
          copy={copy}
        />
      ) : (
        <>
          {timetable.status === 'error' ? (
            <Unavailable operator={operator} copy={copy} onRetry={timetable.retry} />
          ) : (
            <p className={styles.notice} role="status" data-timetable-state="loading">
              {copy.loading}
            </p>
          )}
          <TimetableSource operator={operator} table={null} lines={new Map()} copy={copy} />
        </>
      )}
    </div>
  );
}

function Boards({
  table,
  stationId,
  date,
  today,
  after,
  copy,
}: {
  table: LoadedTimetable;
  stationId: string;
  date: string;
  today: string;
  /** Time on today's service clock; null on any other day. */
  after: string | null;
  copy: TimetableCopy;
}) {
  const { operator, data } = table;
  const day = serviceDayOf(data, date);
  const boards = departureBoards(table, stationId, date);
  const trains = boards.some((board) => board.departures.some(({ train }) => train !== null));
  return (
    <>
      <DayNotes
        operator={operator}
        day={day}
        date={date}
        today={today}
        calendarIds={new Set(boards.map((board) => board.calendarId))}
        copy={copy}
      />
      {boards.length === 0 ? (
        <NoServiceNote day={day} date={date} copy={copy} />
      ) : (
        boards.map((board) => (
          <Board key={board.key} board={board} operator={operator} after={after} copy={copy} />
        ))
      )}
      {boards.length === 0 ? null : (
        <p className={styles.muted} data-timetable-limits={trains ? 'trains' : 'boards'}>
          {trains ? `${copy.missingArrivals} ${copy.throughNote}` : copy.boardOnly}
        </p>
      )}
      <TimetableSource
        operator={operator}
        table={table}
        lines={new Map(boards.map((board) => [board.line, board.validFrom]))}
        copy={copy}
      />
    </>
  );
}

function Board({
  board,
  operator,
  after,
  copy,
}: {
  board: DepartureBoard;
  operator: TimetableOperator;
  after: string | null;
  copy: TimetableCopy;
}) {
  const nameOf = catalogName(operator);
  const { departures } = board;
  const last = departures[departures.length - 1];
  const left = after === null ? [] : departures.filter(({ at }) => at >= after);
  const [next] = left;
  // Trains with their stops: the next ones today, the first ones on another day.
  const detailed = (after === null ? departures : left)
    .slice(0, 3)
    .flatMap(({ train }) => (train === null ? [] : [train]));
  return (
    <section className={styles.board} data-board={board.key}>
      <h5 className={styles.boardTitle}>
        {board.label === null ? (
          board.towards.map((id, i) => (
            <span key={id}>
              {i === 0 ? null : ' / '}
              <WithStation template={copy.towards} id={id} nameOf={nameOf} />
            </span>
          ))
        ) : (
          <span lang="ja">{board.label}</span>
        )}
      </h5>
      <p className={styles.muted}>
        <span lang="ja">{board.line}</span>
        {board.nextStop === null ? null : (
          <>
            {' · '}
            <WithStation template={copy.nextStop} id={board.nextStop} nameOf={nameOf} />
          </>
        )}
      </p>
      <dl className={styles.facts}>
        {after === null ? (
          <Fact label={copy.firstTrain} at={departures[0]?.at} kind="first" copy={copy} />
        ) : next === undefined ? null : (
          <Fact label={copy.nextTrain} at={next.at} kind="next" copy={copy} />
        )}
        <Fact label={copy.lastTrain} at={last?.at} kind="last" copy={copy} />
      </dl>
      {after !== null && next === undefined ? (
        <p className={styles.notice} data-timetable-state="none-left">
          {copy.noMoreToday}
        </p>
      ) : null}
      {detailed.length === 0 ? null : (
        <ul className={styles.rows}>
          {detailed.map((train) => (
            <li key={train.id} data-train-id={train.id}>
              <details>
                <summary className={styles.row}>
                  <span className={styles.times}>
                    <Clock time={train.departs} copy={copy} />
                    <small>{copy.departs}</small>
                  </span>
                  <span className={styles.direction}>
                    <WithStation template={copy.towards} id={train.terminal} nameOf={nameOf} />
                  </span>
                </summary>
                <TrainStops train={train} nameOf={nameOf} copy={copy} />
              </details>
            </li>
          ))}
        </ul>
      )}
      <details className={styles.allDay}>
        <summary>{formatTemplate(copy.allDay, { n: String(departures.length) })}</summary>
        <table className={styles.hours}>
          <thead>
            <tr>
              <th scope="col">{copy.hour}</th>
              <th scope="col">{copy.minutesColumn}</th>
            </tr>
          </thead>
          <tbody>
            {byHour(departures).map(({ hour, items }) => (
              <tr key={hour}>
                <th scope="row">
                  {hour % 24}
                  {hour >= 24 ? <small className={styles.nextDay}>{copy.nextDay}</small> : null}
                </th>
                <td>
                  {items.map(({ key, at, mark }) => (
                    <time
                      key={key}
                      data-service-time={at}
                      data-gone={after !== null && at < after ? '' : undefined}
                      title={clockOf(at).text}
                    >
                      {at.slice(3, 5)}
                      {mark === null ? null : <sup lang="ja">{mark}</sup>}
                    </time>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {board.legend === null ? null : (
        <p className={styles.muted} data-board-legend="">
          {copy.legend} <span lang="ja">{board.legend}</span>
        </p>
      )}
    </section>
  );
}

function Fact({
  label,
  at,
  kind,
  copy,
}: {
  label: string;
  at: string | undefined;
  kind: 'first' | 'next' | 'last';
  copy: TimetableCopy;
}) {
  return at === undefined ? null : (
    <div data-departure={kind}>
      <dt className={styles.heading}>{label}</dt>
      <dd className={styles.bigTimes}>
        <Clock time={at} copy={copy} />
      </dd>
    </div>
  );
}
