import { type FareQuote, type FareQuoteRequest, isSkId, type TicketType } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useEffect, useId, useMemo, useState } from 'react';
import { useAppSearch } from '../../app/hooks.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { FareTree, formatYen, UnpricedFareReason } from '../route/FareTree.tsx';
import { Figures } from '../route/ItineraryCard.tsx';
import styles from '../route/route.module.css';
import { isRouteServiceError } from '../route/route-errors.ts';
import { ROUTE_COPY } from '../route/route-messages.ts';
import { ticketTypeOf } from '../route/route-query.ts';
import { SAME_TICKET_PRICE, sameFare, TICKET_METHODS } from '../route/ticket-fare-comparison.tsx';
import { errorText } from '../route/use-route-plan.ts';
import { quoteToTree } from './quote-tree.ts';

type QuoteView = { status: 'done'; quote: FareQuote } | { status: 'error'; error: string };

export interface OrdinaryFareInputs {
  from: string | undefined;
  to: string | undefined;
  date: string | undefined;
}

export function canQuoteOrdinaryFare({ from, to }: OrdinaryFareInputs): boolean {
  return isSkId(from, 'station') && isSkId(to, 'station');
}

export function OrdinaryFareResults({
  from,
  to,
  date,
  refresh,
  legacy,
}: OrdinaryFareInputs & { refresh: number; legacy: boolean }) {
  const search = useAppSearch();
  const copy = ROUTE_COPY[search.lang];
  const { routeService } = useShellSlots();
  const methodName = useId();
  const [choice, setChoice] = useState(() => ticketTypeOf(search.ticket));
  const [answer, setAnswer] = useState<{
    request: FareQuoteRequest;
    refresh: number;
    quotes: Record<TicketType, QuoteView>;
  } | null>(null);
  const connected = routeService?.regions.includes(search.region) === true;
  const request = useMemo((): FareQuoteRequest | null => {
    if (!isSkId(from, 'station') || !isSkId(to, 'station') || date === undefined) {
      return null;
    }
    return {
      originStationId: from,
      destinationStationId: to,
      travelDate: date,
      ticketType: 'ic_card',
    };
  }, [from, to, date]);

  useEffect(() => {
    if (!connected || routeService === undefined || request === null) {
      return undefined;
    }
    let live = true;
    const ic = routeService.quote(request);
    const paper = routeService.quote({ ...request, ticketType: 'ordinary_paper' });
    const resolve = (result: Promise<FareQuote>): Promise<QuoteView> =>
      result.then(
        (quote) => ({ status: 'done', quote }),
        (error: unknown) => ({
          status: 'error',
          error: isRouteServiceError(error, 'cancelled') ? copy.tickets.quoting : errorText(error),
        }),
      );
    Promise.all([resolve(ic.result), resolve(paper.result)]).then(([icQuote, paperQuote]) => {
      if (live) {
        setAnswer({ request, refresh, quotes: { ic_card: icQuote, ordinary_paper: paperQuote } });
      }
    });
    return () => {
      live = false;
      routeService.cancel(ic.id);
      routeService.cancel(paper.id);
    };
  }, [connected, routeService, request, refresh, copy.tickets.quoting]);

  const quotes = answer?.request === request && answer.refresh === refresh ? answer.quotes : null;
  const current = quotes?.[choice];
  const same =
    quotes?.ic_card.status === 'done' &&
    quotes.ordinary_paper.status === 'done' &&
    sameFare(quotes.ic_card.quote, quotes.ordinary_paper.quote);

  return (
    <section
      className={styles.calc}
      data-ordinary-fare=""
      data-legacy-fares={legacy ? '' : undefined}
      aria-labelledby={methodName}
    >
      <h3 id={methodName} className={styles.heading}>
        {copy.tickets.heading}
      </h3>
      {!connected ? (
        <p className={styles.notice} data-route-state="engine-missing">
          {copy.state.engineMissing}
        </p>
      ) : request === null ? (
        <p className={styles.notice}>{copy.tickets.needStations}</p>
      ) : current === undefined ? (
        <p className={styles.notice} role="status">
          {copy.tickets.quoting}
        </p>
      ) : (
        <section
          className={styles.fareSection}
          data-quote-status={current.status === 'done' ? current.quote.status : undefined}
        >
          {same ? (
            <div className={styles.ticketChoice} data-ticket-comparison="same">
              <strong>{SAME_TICKET_PRICE[search.lang]}</strong>
              <QuoteSummary view={current} />
            </div>
          ) : quotes !== null ? (
            <fieldset className={styles.ticketChoices} data-ticket-comparison="separate">
              <legend>{copy.form.ticket}</legend>
              {TICKET_METHODS.map((type) => (
                <div className={styles.ticketChoice} key={type} data-ticket-method={type}>
                  <label>
                    <input
                      type="radio"
                      name={methodName}
                      checked={type === choice}
                      onChange={() => setChoice(type)}
                    />
                    {type === 'ic_card' ? copy.form.tickets.ic : copy.form.tickets.paper}
                  </label>
                  <QuoteSummary view={quotes[type]} />
                </div>
              ))}
            </fieldset>
          ) : null}
          {current.status === 'done' ? <QuoteDetails quote={current.quote} /> : null}
        </section>
      )}
    </section>
  );
}

function QuoteSummary({ view }: { view: QuoteView }) {
  const { lang } = useAppSearch();
  const copy = ROUTE_COPY[lang];
  if (view.status === 'error') {
    return (
      <p className={styles.errorNotice} role="alert">
        {formatTemplate(copy.state.error, { error: view.error })}
      </p>
    );
  }
  const { quote } = view;
  return quote.status === 'OK' ? (
    <p className={styles.fareLine} data-fare-state="priced">
      <span className={styles.fareTotal} data-fare-total={quote.totalAmountYen}>
        <Figures text={formatYen(quote.totalAmountYen, lang, copy)} />
      </span>
    </p>
  ) : (
    <p className={styles.fareLine} data-fare-state="unpriced">
      <strong className={styles.fareUnknown}>{copy.card.fareUnknown}</strong>
      <UnpricedFareReason status={quote.status} detail={quote.statusReason} copy={copy} />
    </p>
  );
}

function QuoteDetails({ quote }: { quote: FareQuote }) {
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
    <div>
      {quote.pathsDiffer && quote.pathDiffSummary !== null ? (
        <p className={styles.muted}>
          {formatTemplate(copy.tickets.paths, { summary: quote.pathDiffSummary })}
        </p>
      ) : null}
      <FareTree nodes={tree} lang={lang} copy={copy} label={copy.fare.heading} />
      {quote.tariffDisclaimer === null ? null : (
        <p className={styles.muted}>{quote.tariffDisclaimer}</p>
      )}
    </div>
  );
}
