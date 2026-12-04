import { lazy, Suspense } from 'react';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import { SlotBoundary, useShellSlots } from '../slots/slots.tsx';
import styles from './modules.module.css';

const WebJourneyViews = lazy(() =>
  import('../features/journey/WebJourneyViews.tsx').then(({ WebJourneyViews }) => ({
    default: WebJourneyViews,
  })),
);

export function JourneyModule() {
  const { lang, view } = useAppSearch();
  const m = useMessages();
  const { localDbStatusProbe: LocalDbStatusProbe } = useShellSlots();
  return (
    <div className={styles.stack}>
      <Suspense fallback={<p role="status">{JOURNEY_WEB[lang].loading}</p>}>
        <WebJourneyViews />
      </Suspense>
      {view !== 'vehicles' ? (
        <section className={styles.section}>
          <h3 className={styles.heading}>{m.profile.localDb}</h3>
          <div className={styles.slot} data-slot="local-db-status-probe">
            {LocalDbStatusProbe === undefined ? (
              m.slots.localDbPending
            ) : (
              <SlotBoundary fallback={m.slots.localDbError} loading={m.slots.localDbLoading}>
                <LocalDbStatusProbe lang={lang} />
              </SlotBoundary>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
