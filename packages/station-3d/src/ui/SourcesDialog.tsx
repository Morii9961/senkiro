import type { Locale, SourceRecord } from '@senkiro/contracts';
import { useEffect, useRef } from 'react';
import { t } from '../i18n.ts';
import styles from './StationExplorer.module.css';
import { UnknownValue } from './UnknownValue.tsx';

export function SourcesDialog({
  sources,
  locale,
  onClose,
}: {
  sources: readonly SourceRecord[];
  locale: Locale;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog?.setAttribute('open', '');
    }
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={t(locale, 'sources')}
      onCancel={onClose}
      className={styles.dialog}
    >
      <header className={styles.dialogHeader}>
        <h2>{t(locale, 'sources')}</h2>
        <button type="button" onClick={onClose}>
          {t(locale, 'close')}
        </button>
      </header>
      <ul>
        {sources.map((source) => (
          <li key={source.id}>
            <strong>
              {source.url ? (
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
              ) : (
                source.title
              )}
            </strong>
            <div>
              {source.publisher} · {t(locale, 'retrieved')} {source.retrievedAt}
            </div>
            <div>
              {t(locale, 'sourceDate')} {source.sourceDate ?? <UnknownValue locale={locale} />}
            </div>
            <div>
              {t(locale, 'licence')}{' '}
              {source.licenseUrl ? (
                <a href={source.licenseUrl} target="_blank" rel="noreferrer">
                  {source.license}
                </a>
              ) : (
                source.license
              )}
            </div>
            {source.attributionText ? <p>{source.attributionText}</p> : null}
            {source.notes ? <p>{source.notes}</p> : null}
          </li>
        ))}
      </ul>
    </dialog>
  );
}
