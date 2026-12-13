import { Link } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { applySearchPatch, type JourneyView, parseWebSearch } from '../app/search.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import { SlotBoundary, useShellSlots } from '../slots/slots.tsx';
import styles from './modules.module.css';

const WebJourneyViews = lazy(() =>
  import('../features/journey/WebJourneyViews.tsx').then(({ WebJourneyViews }) => ({
    default: WebJourneyViews,
  })),
);

/** `undefined` is the ride log; `record` opens it with the composer. */
const TABS: readonly {
  view: JourneyView | undefined;
  key: 'journey' | 'footprint' | 'museum' | 'vehicles';
}[] = [
  { view: undefined, key: 'journey' },
  { view: 'footprint', key: 'footprint' },
  { view: 'museum', key: 'museum' },
  { view: 'vehicles', key: 'vehicles' },
];

/**
 * SENKIRO Journey (P3.5-W2): the passenger's own rides, footprint, ticket collection and
 * rolling-stock guide. Each section is a URL view, so links, Back and a refresh land on the
 * same section. The shell shows it in the wide column beside the map or as a full page
 * (P3.5-W4-S1); nothing here draws the Atlas map itself.
 */
export function JourneyModule() {
  const { lang, region, view } = useAppSearch();
  const m = useMessages();
  const copy = JOURNEY_WEB[lang];
  const { localDbStatusProbe: LocalDbStatusProbe } = useShellSlots();
  const current = view === 'record' ? undefined : view;
  return (
    <div className={styles.stack}>
      {region === 'kansai' ? (
        <nav aria-label={copy.sectionsLabel}>
          <ul className={styles.tabs}>
            {TABS.map((tab) => (
              <li key={tab.key}>
                <Link
                  to="/"
                  search={(prev) =>
                    applySearchPatch(parseWebSearch(prev), { view: tab.view, vehicle: undefined })
                  }
                  className={styles.tab}
                  data-journey-tab={tab.view ?? 'log'}
                  aria-current={current === tab.view ? 'page' : undefined}
                >
                  {copy[tab.key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <Suspense fallback={<p role="status">{copy.loading}</p>}>
        <WebJourneyViews />
      </Suspense>
      {view === undefined || view === 'record' ? (
        // Phase 3.5 UI: diagnostics fold by default; shown only on the log and record views.
        <details className={styles.about} data-diagnostics="">
          <summary className={styles.aboutSummary}>{m.profile.localDb}</summary>
          <div className={styles.slot} data-slot="local-db-status-probe">
            {LocalDbStatusProbe === undefined ? (
              m.slots.localDbPending
            ) : (
              <SlotBoundary fallback={m.slots.localDbError} loading={m.slots.localDbLoading}>
                <LocalDbStatusProbe lang={lang} />
              </SlotBoundary>
            )}
          </div>
        </details>
      ) : null}
    </div>
  );
}
