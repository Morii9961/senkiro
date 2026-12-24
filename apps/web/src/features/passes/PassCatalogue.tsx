import type { Locale } from '@senkiro/contracts';
import { formatTemplate, UnknownValue } from '@senkiro/ui-kit';
import { todayInJapan } from '../route/route-query.ts';
import { Amount, ViewLink } from './PassParts.tsx';
import type { PassSheet } from './pass-engine.ts';
import { adultPriceText, familyName, saleText, variantText } from './pass-format.ts';
import type { PassCopy } from './pass-messages.ts';
import { familyCopy, issuerName } from './pass-rule-copy.ts';
import styles from './passes.module.css';

export function PassCatalogue({
  passes,
  copy,
  lang,
}: {
  passes: readonly PassSheet[];
  copy: PassCopy;
  lang: Locale;
}) {
  const today = todayInJapan();
  const families = new Map<string, [PassSheet, ...PassSheet[]]>();
  for (const pass of passes) {
    const family = families.get(pass.familyId);
    if (family === undefined) {
      families.set(pass.familyId, [pass]);
    } else {
      family.push(pass);
    }
  }
  return (
    <>
      <p className={styles.text}>{copy.product.intro}</p>
      {[...families].map(([familyId, variants]) => (
        <section
          key={familyId}
          className={styles.block}
          aria-labelledby={`pass-${familyId}`}
          data-pass-family={familyId}
        >
          <h3 id={`pass-${familyId}`} className={styles.title}>
            {familyName(variants[0], lang)}
          </h3>
          <p className={styles.small}>
            {formatTemplate(copy.product.issuer, {
              name: issuerName(variants[0].issuerOperatorId, lang),
            })}
          </p>
          <p className={styles.text}>{familyCopy(familyId, lang)?.summary}</p>
          <ul className={styles.rows}>
            {variants.map((pass) => {
              const sale = saleText(pass, today, copy);
              const price = adultPriceText(pass, today, copy);
              return (
                <li key={pass.id} data-pass-id={pass.id}>
                  <ViewLink patch={{ pass: pass.id }} className={styles.product}>
                    <span className={styles.variant}>{variantText(pass, copy)}</span>{' '}
                    <span className={styles.sale}>{sale?.onSale === false ? sale.text : ''}</span>{' '}
                    {price === null ? (
                      sale?.onSale === false ? (
                        <span className={styles.sale}>{copy.product.notToday}</span>
                      ) : (
                        <UnknownValue lang={lang} label={copy.product.price} />
                      )
                    ) : (
                      <Amount text={price} />
                    )}
                  </ViewLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
