import type { Locale } from '@senkiro/contracts';
import { lazy, Suspense, useState } from 'react';
import styles from '../../modules/modules.module.css';
import { acquireLocalDb, releaseLocalDb } from '../../slots/adapters/local-db-probe.tsx';
import { PROFILE_MESSAGES } from './profile-messages.ts';
import { saveJson } from './save-json.ts';
import { syncServerOrigin } from './sync-server.ts';

/** Everything that talks to a server; not even downloaded in a build without one. */
const Panel = lazy(async () => {
  const [{ AccountPanel }, { getSyncController }] = await Promise.all([
    import('./AccountPanel.tsx'),
    import('./sync-runtime.ts'),
  ]);
  const controller = getSyncController();
  const baseUrl = syncServerOrigin();
  return {
    default: ({ lang }: { lang: Locale }) =>
      controller === null || baseUrl === null ? null : (
        <AccountPanel controller={controller} baseUrl={baseUrl} lang={lang} />
      ),
  };
});

/** Profile: the account with its sync, and the export of what this device holds. */
export default function AccountSection({ lang }: { lang: Locale }) {
  const copy = PROFILE_MESSAGES[lang];
  const online = syncServerOrigin() !== null;
  return (
    <>
      <section className={styles.section} data-account={online ? 'server' : 'local-only'}>
        <h3 className={styles.heading}>{copy.heading}</h3>
        {online ? (
          <Suspense fallback={<p role="status">{copy.loading}</p>}>
            <Panel lang={lang} />
          </Suspense>
        ) : (
          <p className={styles.lead}>{copy.localOnly}</p>
        )}
      </section>
      <LocalExport lang={lang} />
    </>
  );
}

function LocalExport({ lang }: { lang: Locale }) {
  const copy = PROFILE_MESSAGES[lang];
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const save = async () => {
    setPhase('busy');
    try {
      const { repository } = await acquireLocalDb();
      try {
        saveJson(await repository.exportJSON(), 'senkiro-journeys');
      } finally {
        releaseLocalDb();
      }
      setPhase('done');
    } catch {
      setPhase('failed');
    }
  };
  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>{copy.data}</h3>
      <p className={styles.lead}>{copy.exportLocalNote}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          data-local-export=""
          disabled={phase === 'busy'}
          onClick={() => void save()}
        >
          {copy.exportLocal}
        </button>
      </div>
      {phase === 'done' || phase === 'failed' ? (
        <p className={styles.notice} role={phase === 'done' ? 'status' : 'alert'}>
          {phase === 'done' ? copy.exported : copy.exportFailed}
        </p>
      ) : null}
    </section>
  );
}
