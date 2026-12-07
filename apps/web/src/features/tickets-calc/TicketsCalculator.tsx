/**
 * SENKIRO Tickets fare calculator: two stations + ticket type + add-on → `RouteService.quote`,
 * shown in the same explanation tree as Route itineraries. Stations come from `from` / `to`
 * in the URL (station `SkId`s only), so "open in the fare calculator" from an itinerary and
 * a shared link both land on the same quote.
 */
import {
  type FareQuote,
  type FareQuoteRequest,
  isSkId,
  type SurchargeType,
} from '@senkiro/contracts';
import { formatTemplate, SegmentedControl } from '@senkiro/ui-kit';
import { type FormEvent, useEffect, useId, useMemo, useState } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../../app/hooks.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { FareTree, formatYen } from '../route/FareTree.tsx';
import { Figures } from '../route/ItineraryCard.tsx';
import { PlacePicker } from '../route/PlacePicker.tsx';
import styles from '../route/route.module.css';
import { isRouteServiceError } from '../route/route-errors.ts';
import { ROUTE_COPY, surchargeLabel } from '../route/route-messages.ts';
import { useRoutePlaces } from '../route/route-places.ts';
import { ticketTypeOf, todayInJapan, urlTicketOf } from '../route/route-query.ts';
import { errorText } from '../route/use-route-plan.ts';
import { quoteToTree } from './quote-tree.ts';

const SURCHARGES: readonly SurchargeType[] = [
  'none',
  'limited_express_non_reserved',
  'limited_express_reserved',
  'green_car',
  'a_seat',
  'privace',
  'premium_car',
  'kintetsu_limited_express',
  // CR-01: offer the two Hinotori tiers, never the tier-less legacy value.
  'hinotori_regular',
  'hinotori_premium',
];

type QuoteState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | { status: 'done'; key: string; quote: FareQuote }
  | { status: 'error'; key: string; error: string };

export function TicketsCalculator() {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const copy = ROUTE_COPY[search.lang];
  const m = useMessages();
  const { routeService } = useShellSlots();
  const places = useRoutePlaces(search.region);
  const surchargeId = useId();
  const today = useMemo(() => todayInJapan(), []);
  const [surcharge, setSurcharge] = useState<SurchargeType>('none');
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<QuoteState>({ status: 'idle' });
  const connected = routeService?.regions.includes(search.region) === true;

  const request = useMemo((): FareQuoteRequest | null => {
    if (!isSkId(search.from, 'station') || !isSkId(search.to, 'station')) {
      return null;
    }
    return {
      originStationId: search.from,
      destinationStationId: search.to,
      travelDate: search.date ?? today,
      ticketType: ticketTypeOf(search.ticket),
      ...(surcharge === 'none' ? {} : { surchargeType: surcharge }),
    };
  }, [search.from, search.to, search.date, search.ticket, surcharge, today]);
  const key = request === null ? '' : JSON.stringify(request);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `request`; `nonce` forces a recalculation.
  useEffect(() => {
    if (!connected || routeService === undefined || request === null) {
      setState({ status: 'idle' });
      return undefined;
    }
    let live = true;
    setState({ status: 'loading', key });
    const call = routeService.quote(request);
    call.result.then(
      (quote) => live && setState({ status: 'done', key, quote }),
      (error: unknown) => {
        if (live && !isRouteServiceError(error, 'cancelled')) {
          setState({ status: 'error', key, error: errorText(error) });
        }
      },
    );
    return () => {
      live = false;
      routeService.cancel(call.id);
    };
  }, [connected, routeService, key, nonce]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNonce((value) => value + 1);
  };

  const current = state.status !== 'idle' && state.key === key ? state : null;

  return (
    <section className={styles.calc} data-tickets-calc="">
      <h3 className={styles.heading}>{copy.tickets.heading}</h3>
      {routeService?.preview === true ? (
        <p className={styles.demoBanner} role="note" data-demo-data="">
          {copy.state.demoBanner}
        </p>
      ) : null}
      <p className={styles.muted}>{copy.tickets.lead}</p>
      <form className={styles.form} onSubmit={submit} aria-label={copy.tickets.heading}>
        <div className={styles.calcEnds}>
          <PlacePicker
            end="from"
            label={m.search.from}
            placeholder={copy.picker.kind.station}
            value={search.from}
            onChange={(id) => update({ from: id })}
            places={places}
            lang={search.lang}
            copy={copy}
            kinds={['station']}
          />
          <PlacePicker
            end="to"
            label={m.search.to}
            placeholder={copy.picker.kind.station}
            value={search.to}
            onChange={(id) => update({ to: id })}
            places={places}
            lang={search.lang}
            copy={copy}
            kinds={['station']}
          />
        </div>
        <div className={styles.when}>
          <label className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.date}</span>
            <input
              type="date"
              className={styles.input}
              value={search.date ?? today}
              onChange={(event) =>
                update({ date: event.target.value === '' ? undefined : event.target.value })
              }
            />
          </label>
          <div className={styles.smallField}>
            <span className={styles.fieldLabel}>{copy.form.ticket}</span>
            <SegmentedControl
              label={copy.form.ticket}
              size="sm"
              value={ticketTypeOf(search.ticket)}
              options={[
                { value: 'ic_card', label: copy.form.tickets.ic },
                { value: 'ordinary_paper', label: copy.form.tickets.paper },
              ]}
              onValueChange={(ticketType) => update({ ticket: urlTicketOf(ticketType) })}
            />
          </div>
          <label className={styles.smallField} htmlFor={surchargeId}>
            <span className={styles.fieldLabel}>{copy.tickets.surcharge}</span>
            <select
              id={surchargeId}
              className={styles.select}
              value={surcharge}
              onChange={(event) => setSurcharge(event.target.value as SurchargeType)}
            >
              {SURCHARGES.map((product) => (
                <option key={product} value={product}>
                  {surchargeLabel(copy, product)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.formActions}>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={!connected || request === null}
          >
            {copy.tickets.submit}
          </button>
        </div>
      </form>
      {!connected ? (
        <p className={styles.notice} data-route-state="engine-missing">
          {copy.state.engineMissing}
        </p>
      ) : request === null ? (
        <p className={styles.notice}>{copy.tickets.needStations}</p>
      ) : current === null || current.status === 'loading' ? (
        <p className={styles.notice} role="status">
          {copy.tickets.quoting}
        </p>
      ) : current.status === 'error' ? (
        <p className={styles.errorNotice} role="alert">
          {formatTemplate(copy.state.error, { error: current.error })}
        </p>
      ) : (
        <QuoteResult quote={current.quote} />
      )}
    </section>
  );
}

function QuoteResult({ quote }: { quote: FareQuote }) {
  const { lang } = useAppSearch();
  const copy = ROUTE_COPY[lang];
  const tree = useMemo(
    () =>
      quoteToTree(quote, {
        ja: ROUTE_COPY.ja.fare.component,
        ja_kana: null,
        en: ROUTE_COPY.en.fare.component,
        zh: ROUTE_COPY['zh-CN'].fare.component,
      }),
    [quote],
  );
  return (
    <section className={styles.fareSection} data-quote-status={quote.status}>
      <div className={styles.fareHead}>
        <h4 className={styles.heading}>{copy.tickets.result}</h4>
        {quote.status === 'OK' ? (
          <p className={styles.fareLine} data-fare-state="priced">
            <span className={styles.fareTotal} data-fare-total={quote.totalAmountYen}>
              <Figures text={formatYen(quote.totalAmountYen, lang, copy)} />
            </span>
          </p>
        ) : (
          <p className={styles.fareLine} data-fare-state="unpriced">
            <strong className={styles.fareUnknown}>{copy.card.fareUnknown}</strong>
            <span className={styles.fareReason}>
              {copy.fare.status[quote.status]} ·{' '}
              {formatTemplate(copy.state.reason, { reason: quote.statusReason })}
            </span>
          </p>
        )}
      </div>
      {quote.pathsDiffer && quote.pathDiffSummary !== null ? (
        <p className={styles.muted}>
          {formatTemplate(copy.tickets.paths, { summary: quote.pathDiffSummary })}
        </p>
      ) : null}
      <FareTree nodes={tree} lang={lang} copy={copy} label={copy.fare.heading} />
      {quote.tariffDisclaimer === null ? null : (
        <p className={styles.muted}>{quote.tariffDisclaimer}</p>
      )}
    </section>
  );
}
