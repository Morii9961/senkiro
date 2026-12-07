import { type FareQuote, type FareQuoteRequest, isSkId, type TicketType } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { type FormEvent, useEffect, useId, useMemo, useState } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../../app/hooks.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { FareTree, formatYen } from '../route/FareTree.tsx';
import { Figures } from '../route/ItineraryCard.tsx';
import { PlacePicker } from '../route/PlacePicker.tsx';
import styles from '../route/route.module.css';
import { isRouteServiceError } from '../route/route-errors.ts';
import { ROUTE_COPY } from '../route/route-messages.ts';
import { useRoutePlaces } from '../route/route-places.ts';
import { ticketTypeOf, todayInJapan } from '../route/route-query.ts';
import { SAME_TICKET_PRICE, sameFare, TICKET_METHODS } from '../route/ticket-fare-comparison.tsx';
import { errorText } from '../route/use-route-plan.ts';
import { quoteToTree } from './quote-tree.ts';

type QuoteView = { status: 'done'; quote: FareQuote } | { status: 'error'; error: string };

export interface CalculatorInputs {
  from: string | undefined;
  to: string | undefined;
  date: string | undefined;
}

const extraCopy = {
  'zh-CN': '查询普通运价。按列车查询特急券或席别费用，请展开路线方案。',
  ja: '普通運賃を調べます。列車別の特急料金・座席料金は、経路の詳細をご覧ください。',
  en: 'Look up the ordinary fare. Open an itinerary for train-specific express and seat charges.',
};

/** Both its legacy Tickets mount and its Route mount use the same published fare service. */
export function TicketsCalculator({ seed }: { seed?: CalculatorInputs } = {}) {
  const search = useAppSearch();
  const update = useUpdateSearch();
  const copy = ROUTE_COPY[search.lang];
  const m = useMessages();
  const { routeService } = useShellSlots();
  const places = useRoutePlaces(search.region);
  const [today] = useState(() => todayInJapan());
  const [local, setLocal] = useState(seed);
  const { from, to, date } = local ?? search;
  const methodName = useId();
  const [choice, setChoice] = useState(() => ticketTypeOf(search.ticket));
  const [nonce, setNonce] = useState(0);
  const [answer, setAnswer] = useState<{
    request: FareQuoteRequest;
    quotes: Record<TicketType, QuoteView>;
  } | null>(null);
  const connected = routeService?.regions.includes(search.region) === true;
  const patch = (inputs: Partial<CalculatorInputs>) => {
    if (local === undefined) {
      update(inputs);
    } else {
      setLocal({ ...local, ...inputs });
    }
  };

  const request = useMemo((): FareQuoteRequest | null => {
    if (!isSkId(from, 'station') || !isSkId(to, 'station')) {
      return null;
    }
    return {
      originStationId: from,
      destinationStationId: to,
      travelDate: date ?? today,
      ticketType: 'ic_card',
    };
  }, [from, to, date, today]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: nonce requests an explicit refresh.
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
        setAnswer({ request, quotes: { ic_card: icQuote, ordinary_paper: paperQuote } });
      }
    });
    return () => {
      live = false;
      routeService.cancel(ic.id);
      routeService.cancel(paper.id);
    };
  }, [connected, routeService, request, nonce, copy.tickets.quoting]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAnswer(null);
    setNonce((value) => value + 1);
  };

  const quotes = answer?.request === request ? answer.quotes : null;
  const current = quotes?.[choice];
  const same =
    quotes?.ic_card.status === 'done' &&
    quotes.ordinary_paper.status === 'done' &&
    sameFare(quotes.ic_card.quote, quotes.ordinary_paper.quote);

  return (
    <section className={styles.calc} data-tickets-calc="">
      <h3 className={styles.heading}>{copy.tickets.heading}</h3>
      {routeService?.preview === true ? (
        <p className={styles.demoBanner} role="note" data-demo-data="">
          {copy.state.demoBanner}
        </p>
      ) : null}
      <p className={styles.muted}>{extraCopy[search.lang]}</p>
      <form className={styles.form} onSubmit={submit} aria-label={copy.tickets.heading}>
        <div className={styles.calcEnds}>
          <PlacePicker
            end="from"
            label={m.search.from}
            placeholder={copy.picker.kind.station}
            value={from}
            onChange={(id) => patch({ from: id })}
            places={places}
            lang={search.lang}
            copy={copy}
            kinds={['station']}
          />
          <PlacePicker
            end="to"
            label={m.search.to}
            placeholder={copy.picker.kind.station}
            value={to}
            onChange={(id) => patch({ to: id })}
            places={places}
            lang={search.lang}
            copy={copy}
            kinds={['station']}
          />
        </div>
        <label className={styles.smallField}>
          <span className={styles.fieldLabel}>{copy.form.date}</span>
          <input
            type="date"
            className={styles.input}
            value={date ?? today}
            onChange={(event) => patch({ date: event.target.value || undefined })}
          />
        </label>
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
      ) : current === undefined ? (
        <p className={styles.notice} role="status">
          {copy.tickets.quoting}
        </p>
      ) : (
        <section
          className={styles.fareSection}
          data-quote-status={current.status === 'done' ? current.quote.status : undefined}
        >
          <h4 className={styles.heading}>{copy.tickets.result}</h4>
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
      <span className={styles.fareReason}>
        {copy.fare.status[quote.status]} ·{' '}
        {formatTemplate(copy.state.reason, { reason: quote.statusReason })}
      </span>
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
