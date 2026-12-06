import type { ItineraryFare, Locale, TicketType } from '@senkiro/contracts';
import { useId } from 'react';
import { FareSummary, type FareView } from './ItineraryCard.tsx';
import styles from './route.module.css';
import type { RouteCopy } from './route-messages.ts';

export const TICKET_METHODS = ['ic_card', 'ordinary_paper'] as const;
export function otherTicket(type: TicketType): TicketType {
  return type === 'ic_card' ? 'ordinary_paper' : 'ic_card';
}

export const SAME_TICKET_PRICE = {
  'zh-CN': 'IC 卡 / 纸质车票同价',
  ja: 'ICカード・紙のきっぷは同額',
  en: 'Same fare · IC card or paper ticket',
};

export function sameFare(
  first: { status: string; totalAmountYen: number | null } | null,
  second: { status: string; totalAmountYen: number | null } | null,
): boolean {
  return (
    first?.status === 'OK' &&
    second?.status === 'OK' &&
    first.totalAmountYen !== null &&
    first.totalAmountYen === second.totalAmountYen
  );
}

export function sameItineraryFare(first: ItineraryFare | null, second: ItineraryFare | null) {
  return (
    sameFare(first, second) &&
    first !== null &&
    second !== null &&
    first.components.length === second.components.length &&
    first.components.every((part, index) => {
      const other = second.components[index];
      return (
        other?.kind === part.kind &&
        other.quote.request.surchargeType === part.quote.request.surchargeType &&
        sameFare(part.quote, other.quote)
      );
    })
  );
}

export function TicketFareComparison({
  views,
  choice,
  onChoice,
  lang,
  copy,
}: {
  views: Readonly<Record<TicketType, FareView>>;
  choice: TicketType;
  onChoice: (type: TicketType) => void;
  lang: Locale;
  copy: RouteCopy;
}) {
  const name = useId();
  const ic = views.ic_card;
  const paper = views.ordinary_paper;
  if (ic.status === 'ready' && paper.status === 'ready' && sameItineraryFare(ic.fare, paper.fare)) {
    return (
      <div className={styles.ticketChoice} data-ticket-comparison="same">
        <strong>{SAME_TICKET_PRICE[lang]}</strong>
        <FareSummary view={views[choice]} lang={lang} copy={copy} />
      </div>
    );
  }
  return (
    <fieldset className={styles.ticketChoices} data-ticket-comparison="separate">
      <legend>{copy.form.ticket}</legend>
      {TICKET_METHODS.map((type) => (
        <div className={styles.ticketChoice} key={type} data-ticket-method={type}>
          <label>
            <input
              type="radio"
              name={name}
              checked={choice === type}
              onChange={() => onChoice(type)}
            />
            {type === 'ic_card' ? copy.form.tickets.ic : copy.form.tickets.paper}
          </label>
          <FareSummary view={views[type]} lang={lang} copy={copy} />
        </div>
      ))}
    </fieldset>
  );
}
