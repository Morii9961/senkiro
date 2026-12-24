/** One pass: price, validity, who may buy it, the terms and where each of them is published. */
import type { Locale } from '@senkiro/contracts';
import { formatTemplate, UnknownValue } from '@senkiro/ui-kit';
import { useEffect, useRef } from 'react';
import { useAppSearch } from '../../app/hooks.ts';
import { todayInJapan } from '../route/route-query.ts';
import { Amount, ViewLink, Yen } from './PassParts.tsx';
import type { PassClauseRole, PassSheet } from './pass-engine.ts';
import {
  adultPriceText,
  homeRegion,
  notOver,
  passName,
  periodText,
  priceConditions,
  saleText,
  validityText,
} from './pass-format.ts';
import type { PassCopy } from './pass-messages.ts';
import { requirementsText } from './pass-reasons.ts';
import { familyCopy, issuerName, ruleText } from './pass-rule-copy.ts';
import styles from './passes.module.css';

function Source({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const ROLES: readonly PassClauseRole[] = [
  'area',
  'trains',
  'charges',
  'through',
  'open',
  'validity',
  'purchase',
];

export function PassTerms({ pass, copy, lang }: { pass: PassSheet; copy: PassCopy; lang: Locale }) {
  const { region } = useAppSearch();
  const { product } = copy;
  const today = todayInJapan();
  const sale = saleText(pass, today, copy);
  const price = adultPriceText(pass, today, copy);
  const prices = notOver(pass.prices, today, ({ period }) => period);
  const seats = pass.includedSeatReservations;
  const heading = useRef<HTMLHeadingElement>(null);
  // The list is gone after the click on one of its rows, and the focus with it.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const periods = (list: PassSheet['salesPeriods'], label: string) => {
    const open = list === null ? null : notOver(list, today, (period) => period);
    return (
      <div className={styles.pair}>
        <dt>{label}</dt>
        <dd>
          {open === null ? (
            <UnknownValue lang={lang} kind="unverified" label={label} />
          ) : open.length === 0 ? (
            product.noLongerSold
          ) : (
            open.map((period) => <div key={period.from}>{periodText(period, copy)}</div>)
          )}
        </dd>
      </div>
    );
  };
  return (
    <article className={styles.stack} data-pass-id={pass.id}>
      <header className={styles.block}>
        <ViewLink patch={{ pass: undefined }} className={styles.link}>
          ← {product.back}
        </ViewLink>
        <h3 ref={heading} tabIndex={-1} className={styles.title}>
          {passName(pass, copy, lang)}
        </h3>
        <p className={styles.small}>
          {formatTemplate(product.issuer, { name: issuerName(pass.issuerOperatorId, lang) })}
          {lang === 'ja' ? null : (
            <>
              {' · '}
              <span lang="ja">{pass.names.ja}</span>
            </>
          )}
        </p>
        <p className={styles.text}>{familyCopy(pass.familyId, lang)?.summary}</p>
        <p className={styles.actions}>
          {price === null ? (
            <UnknownValue lang={lang} label={product.price} />
          ) : (
            <Amount text={price} large />
          )}
          <span className={styles.small}>
            {product.price}
            {sale === null ? null : ` · ${sale.text}`}
          </span>
        </p>
        <div className={styles.actions}>
          <ViewLink
            patch={{ view: 'payback', pass: undefined }}
            className={`${styles.action} ${styles.seal}`}
          >
            {product.compare}
          </ViewLink>
          <ViewLink
            patch={{
              module: 'atlas',
              view: 'pass-map',
              pass: pass.id,
              region: homeRegion(pass) ?? region,
            }}
            className={styles.action}
          >
            {product.showMap}
          </ViewLink>
          {homeRegion(pass) === 'kanto' ? null : (
            // Routes exist for Kansai only.
            <ViewLink
              patch={{
                module: 'route',
                view: undefined,
                prefer: 'pass',
                pass: pass.id,
                region: 'kansai',
              }}
              className={styles.action}
            >
              {product.showRoute}
            </ViewLink>
          )}
        </div>
      </header>
      <section className={styles.block}>
        <h4 className={styles.subtitle}>{product.prices}</h4>
        <ul className={styles.rows} data-pass-prices="">
          {prices.map((entry) => (
            <li key={`${priceConditions(entry, copy)} ${entry.period.from}`}>
              <span className={styles.itemText}>
                {priceConditions(entry, copy)}
                <span className={styles.small}> {periodText(entry.period, copy)}</span>
              </span>
              <Yen
                amount={entry.amountYen}
                label={priceConditions(entry, copy)}
                copy={copy}
                lang={lang}
              />
            </li>
          ))}
        </ul>
      </section>
      <dl className={styles.pairs}>
        <div className={styles.pair}>
          <dt>{product.validity}</dt>
          <dd>{validityText(pass, copy)}</dd>
        </div>
        {periods(pass.salesPeriods, product.salesPeriod)}
        {periods(pass.usagePeriods, product.usagePeriod)}
        <div className={styles.pair}>
          <dt>{product.seats}</dt>
          <dd>
            {seats === null ? (
              <UnknownValue lang={lang} kind="unverified" label={product.seats} />
            ) : seats === 'unlimited' ? (
              product.seatsUnlimited
            ) : seats === 0 ? (
              product.seatsNone
            ) : (
              formatTemplate(product.seatsCount, { n: String(seats) })
            )}
          </dd>
        </div>
      </dl>
      <section className={styles.block}>
        <h4 className={styles.subtitle}>{product.who}</h4>
        {pass.requirements === null ? (
          <p className={styles.text}>
            <UnknownValue lang={lang} kind="unverified" label={product.who} />
          </p>
        ) : pass.requirements.length === 0 ? (
          <p className={styles.text}>{product.everyone}</p>
        ) : (
          <>
            {pass.requirements.length > 1 ? <p className={styles.text}>{product.whoAll}</p> : null}
            <ul className={styles.rows} data-pass-requirements="">
              {pass.requirements.map((alternatives) => (
                <li key={alternatives.map(({ kind }) => kind).join()}>
                  <span className={styles.itemText}>{requirementsText(alternatives, lang)}</span>
                  {alternatives[0] === undefined ? null : (
                    <Source href={alternatives[0].citation.officialUrl}>{product.source}</Source>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className={styles.block}>
        <h4 className={styles.subtitle}>{product.terms}</h4>
        <dl className={styles.pairs} data-pass-clauses="">
          {ROLES.map((role) => {
            const clauses = pass.clauses.filter((clause) => clause.role === role);
            return clauses.length === 0 ? null : (
              <div key={role} className={styles.clause}>
                <dt>{product.roles[role]}</dt>
                {clauses.map(({ ruleId, summary, officialUrl }) => (
                  <dd key={ruleId}>
                    {ruleText(ruleId, summary, lang)}
                    <Source href={officialUrl}>{product.source}</Source>
                  </dd>
                ))}
              </div>
            );
          })}
          {pass.extraTrains.length === 0 ? null : (
            <div className={styles.clause}>
              <dt>{product.extraTrains}</dt>
              {pass.extraTrains.map(({ categories, supplement, officialUrl }) => (
                <dd key={categories.join()}>
                  <span lang="ja">{categories.join('、')}</span>
                  {' — '}
                  {copy.supplements[supplement]}
                  <Source href={officialUrl}>{product.source}</Source>
                </dd>
              ))}
            </div>
          )}
        </dl>
      </section>
      <section className={styles.block}>
        <h4 className={styles.subtitle}>{product.sources}</h4>
        <ul className={styles.rows} data-pass-sources="">
          <li>
            <Source href={pass.termsUrl}>{product.termsPage}</Source>
          </li>
          {pass.sources.map(({ id, title, publisher, url, retrievedAt }) => (
            <li key={id}>
              <span className={styles.itemText}>
                {url === null ? title : <Source href={url}>{title}</Source>}
              </span>
              <span className={styles.small}>
                {publisher} · {formatTemplate(product.readOn, { date: retrievedAt.slice(0, 10) })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
