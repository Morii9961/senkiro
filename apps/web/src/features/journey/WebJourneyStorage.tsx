import type { JourneyBackupFormat, JourneyBackupPayload, Locale } from '@senkiro/contracts';
import { downloadBlob } from '@senkiro/ticket-museum';
import { useState } from 'react';
import { JOURNEY_WEB } from '../../i18n/journey-web.ts';
import { MESSAGES } from '../../i18n/messages.ts';
import styles from '../../modules/modules.module.css';
import { readFallbackReason } from '../../slots/adapters/local-db-probe.tsx';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import type { WebJourneySession } from './web-journey-session.ts';

const MIME_TYPES = {
  json: 'application/json',
  csv: 'text/csv',
  sqlite: 'application/vnd.sqlite3',
};

async function readFile(file: File): Promise<JourneyBackupPayload> {
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (extension === 'json' || extension === 'csv') {
    return { format: extension, text: await file.text() };
  }
  if (extension === 'sqlite' || extension === 'sqlite3' || extension === 'db') {
    return { format: 'sqlite', bytes: new Uint8Array(await file.arrayBuffer()) };
  }
  throw new Error('Unsupported backup extension');
}

export function WebJourneyStorage({
  session: { access, driver },
  lang,
  onRestored,
}: {
  session: WebJourneySession;
  lang: Locale;
  onRestored: () => Promise<void>;
}) {
  const copy = JOURNEY_WEB[lang];
  const failures = JOURNEY_MESSAGES[lang].failures;
  const probe = MESSAGES[lang].probe;
  const fallback = readFallbackReason(driver);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ fileName: string; backup: JourneyBackupPayload } | null>(
    null,
  );
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);

  const perform = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setRestored(false);
    try {
      await action();
    } catch {
      setError(copy.failedBackup);
    } finally {
      setBusy(false);
    }
  };

  const saveFile = (format: JourneyBackupFormat) =>
    perform(async () => {
      const result = await access.exportBackup(format);
      if (!result.ok) {
        setError(failures[result.code]);
        return;
      }
      const backup = result.value;
      const content = backup.format === 'sqlite' ? new Uint8Array(backup.bytes) : backup.text;
      downloadBlob(new Blob([content], { type: MIME_TYPES[format] }), `senkiro-journeys.${format}`);
    });

  const inspect = (file: File) =>
    perform(async () => {
      setPending(null);
      const backup = await readFile(file);
      const result = await access.inspectBackup(backup);
      if (!result.ok) {
        setError(failures[result.code]);
        return;
      }
      setPending({ fileName: file.name, backup });
    });

  const replace = () =>
    perform(async () => {
      if (!pending) {
        return;
      }
      const result = await access.restoreBackup({ backup: pending.backup, confirmReplace: true });
      if (!result.ok) {
        setError(failures[result.code]);
        return;
      }
      setPending(null);
      setRestored(true);
      await onRestored();
    });

  return (
    <section className={styles.section} data-journey-storage={driver.persistenceMode}>
      <h3 className={styles.heading}>{copy.storage}</h3>
      <p className={styles.notice} data-journey-fallback={fallback ?? undefined}>
        {driver.persistenceMode === 'opfs-sahpool'
          ? probe.persistentNote
          : probe.fallbackNotes[fallback ?? 'unreported']}
      </p>
      <fieldset className={styles.actions}>
        <legend className={styles.heading}>{copy.backups}</legend>
        {(['json', 'csv', 'sqlite'] as const).map((format) => (
          <button
            key={format}
            type="button"
            className={styles.button}
            data-journey-export={format}
            disabled={busy}
            onClick={() => void saveFile(format)}
          >
            {probe.exportJson.replace(
              'JSON',
              format === 'sqlite' ? 'SQLite' : format.toUpperCase(),
            )}
          </button>
        ))}
      </fieldset>
      <label className={styles.field}>
        {copy.pickFile}
        <input
          type="file"
          accept=".json,.csv,.sqlite,.sqlite3,.db"
          data-journey-import=""
          disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) {
              void inspect(file);
            }
          }}
        />
      </label>
      {pending ? (
        <div className={styles.section} data-journey-replace="">
          <p className={styles.notice}>
            {pending.fileName} · {copy.confirmReplace}
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              disabled={busy}
              onClick={() => void replace()}
            >
              {copy.replace}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={busy}
              onClick={() => setPending(null)}
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" data-journey-backup-error="">
          {error}
        </p>
      ) : null}
      {restored ? (
        <p role="status" data-journey-restored="">
          {copy.restored}
        </p>
      ) : null}
    </section>
  );
}
