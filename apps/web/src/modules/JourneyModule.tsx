import { Link } from '@tanstack/react-router';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { applySearchPatch, type JourneyView, parseWebSearch } from '../app/search.ts';
import entry from '../features/passes/entry.module.css';
import { useJourneyRevision } from '../features/profile/journey-revision.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import { SlotBoundary, useShellSlots } from '../slots/slots.tsx';
import styles from './modules.module.css';

const WebJourneyViews = lazy(() =>
  import('../features/journey/WebJourneyViews.tsx').then(({ WebJourneyViews }) => ({
    default: WebJourneyViews,
  })),
);

const PassViews = lazy(() => import('../features/passes/PassViews.tsx'));

const NewRidesNotice = lazy(() => import('../features/profile/NewRidesNotice.tsx'));

/** A form for a new or changed ride: reading the journey again would discard its input. */
const isEditingRide = () =>
  document.querySelector('[data-journey-workspace] :is(input, select, textarea)') !== null;

interface Tab {
  view: JourneyView | undefined;
  key: 'journey' | 'footprint' | 'museum' | 'vehicles' | 'passes';
}

/** `undefined` is the ride log; `record` opens it with the composer. */
const TABS: readonly Tab[] = [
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
  const current = view === 'record' ? undefined : view === 'payback' ? 'passes' : view;
  // A sync that brought in rides of other devices: show them, but never over unsaved input.
  const revision = useJourneyRevision((state) => state.revision);
  const [shown, setShown] = useState(revision);
  useEffect(() => {
    if (!isEditingRide()) {
      setShown(revision);
    }
  }, [revision]);
  const tab = ({ view: target, key }: Tab) => (
    <li key={key}>
      <Link
        to="/"
        search={(prev) =>
          applySearchPatch(parseWebSearch(prev), {
            view: target,
            vehicle: undefined,
            pass: undefined,
          })
        }
        className={styles.tab}
        data-journey-tab={target ?? 'log'}
        aria-current={current === target ? 'page' : undefined}
      >
        {copy[key]}
      </Link>
    </li>
  );
  return (
    <div className={styles.stack}>
      <div className={styles.tabs}>
        {region === 'kansai' ? (
          <nav aria-label={copy.sectionsLabel} className={entry.group}>
            <ul>{TABS.map(tab)}</ul>
          </nav>
        ) : null}
        <nav aria-label={copy.passes} className={entry.group}>
          <ul>
            {/* Without the rides of Kansai the log is the way back from the passes. */}
            {region === 'kansai' ? null : tab({ view: undefined, key: 'journey' })}
            {tab({ view: 'passes', key: 'passes' })}
          </ul>
        </nav>
      </div>
      <Suspense fallback={<p role="status">{copy.loading}</p>}>
        {shown === revision || current === 'passes' ? null : (
          <NewRidesNotice lang={lang} onShow={() => setShown(revision)} />
        )}
        {current === 'passes' ? <PassViews /> : <WebJourneyViews key={shown} />}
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
