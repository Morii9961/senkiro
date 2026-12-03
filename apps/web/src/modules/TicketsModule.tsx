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
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={() => update({ view: museum ? undefined : 'museum' })}
          >
            {museum ? copy.fares : copy.museum}
          </button>
          {museum ? (
            <button
              type="button"
              className={styles.button}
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
