/** Way to the stations of Fukuoka and Nagoya, which the regional maps and search do not have. */
import type { Locale } from '@senkiro/contracts';
import { normalizeSearchText } from '../../features/atlas/atlas-index.ts';
import { STATION_TIMETABLES, TIMETABLE_CATALOG } from './catalog.ts';
import { TIMETABLE_COPY } from './timetable-messages.ts';
import styles from './timetables.module.css';

const MAX_RESULTS = 12;

export interface StationFinderProps {
  query: string;
  lang: Locale;
  onSelect: (stationId: string) => void;
}

export default function StationFinder({ query, lang, onSelect }: StationFinderProps) {
  const copy = TIMETABLE_COPY[lang];
  const text = normalizeSearchText(query);
  const station = (id: string, name: string) => (
    <li key={id}>
      <button
        type="button"
        className={styles.button}
        data-timetable-station={id}
        onClick={() => onSelect(id)}
      >
        <span lang="ja">{name}</span>
      </button>
    </li>
  );
  if (text !== '') {
    const groups = STATION_TIMETABLES.map((operator) => ({
      operator,
      found: Object.entries(TIMETABLE_CATALOG[operator].stations)
        .filter(([, name]) => normalizeSearchText(name).includes(text))
        .slice(0, MAX_RESULTS),
    })).filter(({ found }) => found.length > 0);
    return groups.length === 0 ? null : (
      <section className={styles.finder} data-timetable-finder="results">
        <h4 className={styles.heading}>{copy.finderResults}</h4>
        {groups.map(({ operator, found }) => (
          <div key={operator} className={styles.group}>
            <p className={styles.muted}>{copy.operators[operator]}</p>
            <ul className={styles.stations}>{found.map(([id, name]) => station(id, name))}</ul>
          </div>
        ))}
      </section>
    );
  }
  return (
    <details className={styles.finder} data-timetable-finder="browse">
      <summary>{copy.finderHeading}</summary>
      <p className={styles.muted}>{copy.finderLead}</p>
      {STATION_TIMETABLES.map((operator) => (
        <section key={operator} className={styles.group}>
          <h4 className={styles.heading}>{copy.operators[operator]}</h4>
          {TIMETABLE_CATALOG[operator].lines.map((line) => (
            <details key={line.name}>
              <summary lang="ja">{line.name}</summary>
              <ul className={styles.stations}>
                {line.stationIds.map((id) =>
                  station(id, TIMETABLE_CATALOG[operator].stations[id] ?? id),
                )}
              </ul>
            </details>
          ))}
        </section>
      ))}
    </details>
  );
}
