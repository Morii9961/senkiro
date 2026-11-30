import { lazy, Suspense } from 'react';
import { useMessages } from '../app/hooks.ts';
import styles from './modules.module.css';

const TicketsCalculator = lazy(() =>
  import('../features/tickets-calc/TicketsCalculator.tsx').then((m) => ({
    default: m.TicketsCalculator,
  })),
);

export function TicketsModule() {
  const m = useMessages();
  return (
    <div className={styles.stack}>
      <Suspense fallback={<p className={styles.notice}>{m.hubs.loading}</p>}>
        <TicketsCalculator />
      </Suspense>
      <section className={styles.section}>
        <h3 className={styles.heading}>{m.tickets.keepsake}</h3>
        <p className={styles.notice}>{m.tickets.keepsakeNotice}</p>
      </section>
    </div>
  );
}
