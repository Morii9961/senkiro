import { type Locale, resolveLocalizedName } from '@senkiro/contracts';
import { VisuallyHidden } from '@senkiro/ui-kit';
import { type ReactNode, useMemo, useState } from 'react';
import type { JourneyVehicleSummary } from './JourneyTimeline.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import { RIDE_ENTRY_COPY } from './ride-entry-copy.ts';
import {
  paidAmount,
  type RideEntryBasis,
  type RideEntryPayment,
  type RideEntrySettings,
  verifiedAmount,
} from './ride-entry-review.ts';
import { RideEntrySearch } from './ride-entry-search.tsx';

interface LegProps {
  readonly title: string;
  readonly endpoints: string;
  readonly line: string;
  /** The leg's line symbols; `line` stays the accessible text (P3.5-W5-S1). */
  readonly lineSymbols?: ReactNode;
  readonly transfer: string | null;
  readonly lineControl: ReactNode;
  readonly lang: Locale;
  readonly settings: RideEntrySettings;
  readonly review: RideEntryBasis;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly onChange: (change: Partial<RideEntrySettings>) => void;
}

export function RideEntryLeg({
  title,
  endpoints,
  line,
  lineSymbols,
  transfer,
  lineControl,
  lang,
  settings,
  review,
  vehicles,
  onChange,
}: LegProps) {
  const m = RIDE_ENTRY_COPY[lang];
  const existing = JOURNEY_MESSAGES[lang].composer;
  const [catalogOpen, setCatalogOpen] = useState(false);
  const vehicleOptions = useMemo(
    () =>
      vehicles.map(({ id, names, seriesCode }) => ({
        id,
        title: resolveLocalizedName(names, lang).text,
        meta: seriesCode,
        terms: [...Object.values(names), seriesCode, id],
      })),
    [vehicles, lang],
  );
  const candidateOptions = review.vehicles.flatMap((candidate) => {
    const option = vehicleOptions.find(({ id }) => id === candidate.id);
    return option ? [option] : [];
  });
  const selectedVehicle =
    settings.vehicle?.source === 'catalog' ||
    candidateOptions.some(({ id }) => id === settings.vehicle?.id)
      ? vehicleOptions.find(({ id }) => id === settings.vehicle?.id)
      : undefined;
  const amount = verifiedAmount(review.quote);
  const paid = paidAmount(settings, review);
  const quoteAccepted = settings.payment === 'quote' && paid !== null;
  const payment = settings.payment === 'quote' && !quoteAccepted ? 'unknown' : settings.payment;
  const money = (yen: number) =>
    new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'JPY',
      currencyDisplay: 'narrowSymbol',
    }).format(yen);

  return (
    <section className={styles.entryLeg} aria-label={title} data-ride-entry-leg="">
      <header className={styles.entryLegHead}>
        <h4>{title}</h4>
        <strong>{endpoints}</strong>
        {lineSymbols ? (
          <small>
            <VisuallyHidden>{line}</VisuallyHidden>
            <span className={styles.entryLineSymbols} aria-hidden="true">
              {lineSymbols}
            </span>
          </small>
        ) : (
          <small>{line}</small>
        )}
        {transfer ? (
          <small>
            {m.transferAt} {transfer}
          </small>
        ) : null}
      </header>
      {lineControl}
      <div className={styles.entryFields}>
        <label className={styles.field}>
          <span>{m.editDate}</span>
          <input
            className={styles.input}
            type="date"
            value={settings.date}
            onChange={(event) => onChange({ date: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          <span>{m.selectService}</span>
          <select
            className={styles.input}
            value={review.basis?.chosen?.service.id ?? ''}
            onChange={(event) => onChange({ serviceId: event.target.value || null })}
          >
            <option value="">{m.serviceUnknown}</option>
            {review.basis?.choices.map(({ service }) => (
              <option key={service.id} value={service.id}>
                {resolveLocalizedName(service.names, lang).text}
              </option>
            ))}
          </select>
        </label>
      </div>
      {review.basis?.invalidService ? (
        <div className={styles.entryWarning} role="status">
          {m.serviceMissing}{' '}
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => onChange({ serviceId: null })}
          >
            {m.serviceUnknown}
          </button>
        </div>
      ) : null}
      {review.products.length ? (
        <label className={styles.field}>
          <span>{m.seat}</span>
          <select
            className={styles.input}
            value={review.product?.id ?? ''}
            onChange={(event) => onChange({ productId: event.target.value || null })}
          >
            <option value="">{m.seatUnknown}</option>
            {review.products.map((product) => (
              <option key={product.id} value={product.id}>
                {resolveLocalizedName(product.names, lang).text}
              </option>
            ))}
          </select>
        </label>
      ) : review.basis?.chosen ? (
        <small>{m.noSeatEvidence}</small>
      ) : null}

      <div className={styles.entryQuote} data-ride-entry-quote="">
        <h5>{m.quote}</h5>
        {review.quoting ? (
          <p role="status">{m.quoting}</p>
        ) : (
          <>
            <p>
              {amount !== null ? (
                <strong className={styles.entryAmount}>{money(amount)}</strong>
              ) : review.quote?.status === 'partial' ? (
                m.quotePartial
              ) : (
                m.quoteUnknown
              )}
            </p>
            {review.quote?.components.length ? (
              <dl>
                {review.quote.components.map((component) => (
                  <div key={component.id}>
                    <dt>{resolveLocalizedName(component.names, lang).text}</dt>
                    <dd>
                      {component.amountYen === null ? m.unknownAmount : money(component.amountYen)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {review.quote?.sourceRefs.length ? (
              <details className={styles.entrySources}>
                <summary>{m.sources}</summary>
                <ul>
                  {review.quote.sourceRefs.map((ref) => (
                    <li key={ref}>{ref}</li>
                  ))}
                </ul>
              </details>
            ) : null}
            {amount !== null ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={quoteAccepted}
                onClick={() => {
                  if (review.key) {
                    onChange({
                      payment: 'quote',
                      acceptedQuote: { key: review.key, amountYen: amount },
                    });
                  }
                }}
              >
                {quoteAccepted ? m.paidByQuote : m.useQuote}
              </button>
            ) : null}
          </>
        )}
      </div>
      <div className={styles.entryFields}>
        <label className={styles.field}>
          <span>{m.payment}</span>
          <select
            className={styles.input}
            value={payment}
            onChange={(event) => {
              const next = event.target.value as RideEntryPayment;
              onChange({ payment: next, acceptedQuote: null });
            }}
          >
            <option value="unknown">{m.unknown}</option>
            <option value="pass">{m.pass}</option>
            <option value="unallocated">{m.unallocated}</option>
            <option value="manual">{m.manual}</option>
            {quoteAccepted ? <option value="quote">{m.paidByQuote}</option> : null}
          </select>
        </label>
        {settings.payment === 'manual' ? (
          <label className={styles.field}>
            <span>{m.amount}</span>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={settings.fareText}
              aria-invalid={paid === undefined}
              onChange={(event) => onChange({ fareText: event.target.value })}
            />
          </label>
        ) : null}
      </div>
      {paid === undefined ? <small role="alert">{existing.invalidFareError}</small> : null}
      {paid !== undefined && paid !== null ? (
        <small data-ride-entry-paid="">
          {m.confirmedPayment} {money(paid)}
        </small>
      ) : null}

      <div className={styles.entryVehicles}>
        <h5>{m.vehicle}</h5>
        {selectedVehicle ? (
          <div className={styles.entryVehicleSelected}>
            <span>
              <strong>{selectedVehicle.title}</strong> ·{' '}
              {settings.vehicle?.source === 'catalog' ? m.catalogPicked : m.candidate}
            </span>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => onChange({ vehicle: null })}
            >
              {m.clearVehicle}
            </button>
          </div>
        ) : (
          <small>{m.noVehicle}</small>
        )}
        {candidateOptions.length ? (
          <div className={styles.entryChoices}>
            {candidateOptions.map(({ id, title: name }) => (
              <button
                key={id}
                type="button"
                className={styles.secondaryBtn}
                aria-pressed={
                  settings.vehicle?.id === id && settings.vehicle.source === 'candidate'
                }
                onClick={() => onChange({ vehicle: { id, source: 'candidate' } })}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <small>{m.noCandidates}</small>
        )}
        <button
          type="button"
          className={styles.secondaryBtn}
          aria-expanded={catalogOpen}
          onClick={() => setCatalogOpen(!catalogOpen)}
        >
          {m.catalog}
        </button>
        {catalogOpen ? (
          <RideEntrySearch
            label={m.catalog}
            placeholder={m.catalog}
            options={vehicleOptions}
            selected={settings.vehicle?.source === 'catalog' ? settings.vehicle.id : null}
            onSelect={(id) => onChange({ vehicle: id ? { id, source: 'catalog' } : null })}
            noMatch={m.noVehicleMatch}
            clearLabel={m.clear}
          />
        ) : null}
      </div>

      <label className={styles.field}>
        <span>{existing.notesLabel}</span>
        <textarea
          className={styles.input}
          rows={2}
          value={settings.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
        />
      </label>
    </section>
  );
}
