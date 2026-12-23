/** Legend of the coverage map: which pass, what each mark means, and the way out. */
import { formatTemplate } from '@senkiro/ui-kit';
import { useEffect, useId } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { ATLAS_COVERAGE_MARKS, ATLAS_PALETTES, type AtlasCoverage } from '../atlas/atlas-style.ts';
import { TaskNotice, ViewLink } from './PassParts.tsx';
import { PassSelect } from './PassSelect.tsx';
import type { PassMapClass } from './pass-engine.ts';
import styles from './pass-map.module.css';
import { PASS_COPY } from './pass-messages.ts';
import { usePassCatalogue, usePassTask } from './use-pass-task.ts';

const CLASSES: readonly PassMapClass[] = [
  'covered',
  'supplement',
  'conditional',
  'separate',
  'unverified',
];

function Mark({ name, theme }: { name: PassMapClass; theme: 'light' | 'dark' }) {
  const mark = name === 'separate' ? null : ATLAS_COVERAGE_MARKS[name];
  const width = mark === null ? 1.5 : 5;
  return (
    <svg className={styles.mark} viewBox="0 0 40 8" width="40" height="8" aria-hidden="true">
      <line
        x1="0"
        x2="40"
        y1="4"
        y2="4"
        stroke={mark === null ? ATLAS_PALETTES[theme].hairlineStrong : mark[theme]}
        strokeWidth={width}
        strokeDasharray={mark?.dash.map((step) => step * width).join(' ')}
      />
    </svg>
  );
}

export default function PassMapPanel({
  onCoverage,
}: {
  onCoverage: (coverage: AtlasCoverage | null) => void;
}) {
  const { lang, theme, region, pass } = useAppSearch();
  const update = useUpdateSearch();
  const copy = PASS_COPY[lang];
  const { map } = copy;
  const heading = useId();
  const catalogue = usePassCatalogue();
  const known =
    catalogue.status === 'ready' ? catalogue.value.find(({ id }) => id === pass) : undefined;
  const coverage = usePassTask(known === undefined ? null : `${region} ${known.id}`, (service) =>
    known === undefined ? Promise.reject(new Error('no pass')) : service.coverage(region, known.id),
  );
  const shown = known !== undefined && coverage.status === 'ready' ? coverage.value : null;
  useEffect(() => {
    onCoverage(shown);
    return () => onCoverage(null);
  }, [shown, onCoverage]);

  return (
    <section
      className={styles.panel}
      aria-labelledby={heading}
      data-pass-map={shown === null ? 'pending' : 'ready'}
    >
      <header className={styles.head}>
        <h2 id={heading} className={styles.title}>
          {map.heading}
        </h2>
        <button
          type="button"
          className={styles.close}
          aria-label={map.close}
          title={map.close}
          onClick={() => update({ view: undefined, pass: undefined })}
        >
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {catalogue.status !== 'ready' ? (
        <TaskNotice
          status={catalogue.status}
          text={
            catalogue.status === 'loading'
              ? copy.loading
              : formatTemplate(copy.failed, { error: catalogue.error })
          }
          onRetry={catalogue.retry}
          copy={copy}
        />
      ) : (
        <>
          <PassSelect
            label={map.pick}
            passes={catalogue.value}
            value={pass}
            onChange={(next) => update({ pass: next })}
            copy={copy}
            lang={lang}
          />
          {known === undefined ? null : coverage.status !== 'ready' ? (
            <TaskNotice
              status={coverage.status}
              text={
                coverage.status === 'loading'
                  ? map.loading
                  : formatTemplate(map.failed, { error: coverage.error })
              }
              onRetry={coverage.retry}
              copy={copy}
            />
          ) : (
            <>
              <ul className={styles.legend} aria-label={map.legend}>
                {CLASSES.map((name) => {
                  const count = coverage.value[name].length;
                  // «Conditional» exists for a few passes only; the four basic classes stay.
                  return count === 0 && name === 'conditional' ? null : (
                    <li key={name} data-coverage={name} data-count={count}>
                      <Mark name={name} theme={theme} />
                      <span>
                        <strong>{map.classes[name]}</strong>
                        <span className={styles.hint}>{map.hints[name]}</span>
                      </span>
                      <span className={styles.count}>
                        {count === 0 ? map.none : formatTemplate(map.count, { n: String(count) })}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {region === 'kanto' ? <p className={styles.hint}>※ {map.preview}</p> : null}
              <ViewLink
                patch={{ module: 'journey', view: 'passes', pass: known.id }}
                className={styles.link}
              >
                {map.terms}
              </ViewLink>
            </>
          )}
        </>
      )}
    </section>
  );
}
