import { lazy, Suspense } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import styles from './modules.module.css';

const TicketsCalculator = lazy(() =>
  import('../features/tickets-calc/TicketsCalculator.tsx').then((m) => ({
    default: m.TicketsCalculator,
  })),
);
const WebJourneyViews = lazy(() =>
  import('../features/journey/WebJourneyViews.tsx').then(({ WebJourneyViews }) => ({
    default: WebJourneyViews,
  })),
);

export function TicketsModule() {
  const { lang, region, view } = useAppSearch();
  const m = useMessages();
  const copy = JOURNEY_WEB[lang];
  const update = useUpdateSearch();
  const museum = view === 'museum';
  return (
    <div className={styles.stack}>
      {region === 'kansai' ? (
        // Phase 3.5: a text tab row. The current view is plain text (aria-current); the other
        // view stays the same button as before, so names and behaviour are unchanged.
        <div className={styles.tabs}>
          {museum ? (
            <button
              type="button"
              className={styles.tab}
              onClick={() => update({ view: undefined })}
            >
              {copy.fares}
            </button>
          ) : (
            <span className={styles.tabCurrent} aria-current="true">
              {copy.fares}
            </span>
          )}
          {museum ? (
            <span className={styles.tabCurrent} aria-current="true">
              {copy.museum}
            </span>
          ) : (
            <button type="button" className={styles.tab} onClick={() => update({ view: 'museum' })}>
              {copy.museum}
            </button>
          )}
          {museum ? (
            <button
              type="button"
              className={styles.tab}
              data-tab-link=""
              onClick={() => update({ module: 'atlas', view: 'footprint' })}
            >
              {copy.footprint}
            </button>
          ) : null}
        </div>
      ) : null}
      <Suspense fallback={<p className={styles.notice}>{m.hubs.loading}</p>}>
        {museum ? <WebJourneyViews /> : <TicketsCalculator />}
      </Suspense>
    </div>
  );
}
