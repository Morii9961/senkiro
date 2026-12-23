/** SENKIRO Journey, passes: the list, the terms of one pass and the break-even comparison. */
import { formatTemplate } from '@senkiro/ui-kit';
import { useAppSearch } from '../../app/hooks.ts';
import { PassCatalogue } from './PassCatalogue.tsx';
import { TaskNotice, ViewLink } from './PassParts.tsx';
import { PassTerms } from './PassTerms.tsx';
import { Payback } from './Payback.tsx';
import { PASS_COPY } from './pass-messages.ts';
import styles from './passes.module.css';
import { usePassCatalogue } from './use-pass-task.ts';

export default function PassViews() {
  const { lang, view, pass: passId } = useAppSearch();
  const copy = PASS_COPY[lang];
  const catalogue = usePassCatalogue();
  const chosen =
    catalogue.status === 'ready' ? catalogue.value.find(({ id }) => id === passId) : undefined;
  return (
    <div className={styles.stack} data-pass-view={view}>
      <nav aria-label={copy.sections}>
        <ul className={styles.switch}>
          {(['passes', 'payback'] as const).map((target) => (
            <li key={target}>
              <ViewLink
                patch={{ view: target, pass: undefined }}
                aria-current={view === target ? 'page' : undefined}
                data-pass-link={target}
              >
                {target === 'passes' ? copy.list : copy.payback}
              </ViewLink>
            </li>
          ))}
        </ul>
      </nav>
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
      ) : view === 'payback' ? (
        <Payback passes={catalogue.value} copy={copy} lang={lang} />
      ) : chosen !== undefined ? (
        <PassTerms key={chosen.id} pass={chosen} copy={copy} lang={lang} />
      ) : (
        <>
          {passId === undefined ? null : (
            <p role="status" className={styles.text}>
              {copy.product.unknownPass}
            </p>
          )}
          <PassCatalogue passes={catalogue.value} copy={copy} lang={lang} />
        </>
      )}
    </div>
  );
}
