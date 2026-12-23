import type { Locale, TicketType } from '@senkiro/contracts';
import { formatTemplate, UnknownValue } from '@senkiro/ui-kit';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { applySearchPatch, parseWebSearch, type SearchPatch } from '../../app/search.ts';
import { ROUTE_COPY } from '../route/route-messages.ts';
import { type PassCopy, yen } from './pass-messages.ts';
import type { ReasonText } from './pass-reasons.ts';
import styles from './passes.module.css';

/** A link to another view of the same page, so that Back and a shared link both work. */
export function ViewLink({
  patch,
  children,
  ...rest
}: {
  patch: SearchPatch;
  children: ReactNode;
  className?: string | undefined;
  'aria-current'?: 'page' | undefined;
  'data-pass-link'?: string;
}) {
  return (
    <Link to="/" search={(prev) => applySearchPatch(parseWebSearch(prev), patch)} {...rest}>
      {children}
    </Link>
  );
}

/** Sets the digits of a sentence in the numeral face. */
export function Amount({ text, large = false }: { text: string; large?: boolean }) {
  const [before = '', digits = '', after = ''] = text.split(/([\d][\d,–.]*)/);
  return (
    <span className={styles.amount} data-size={large ? 'large' : undefined}>
      {before}
      <b>{digits}</b>
      {after}
    </span>
  );
}

export function Yen({
  amount,
  label,
  copy,
  lang,
  large,
}: {
  amount: number | null;
  /** What the amount is, for the reader of an unknown one. */
  label: string;
  copy: PassCopy;
  lang: Locale;
  large?: boolean;
}) {
  return amount === null ? (
    <UnknownValue lang={lang} label={label} />
  ) : (
    <Amount text={formatTemplate(copy.yen, { yen: yen(amount) })} large={large === true} />
  );
}

/** Paper and IC fares differ, and IC cards are no use on the Shinkansen. */
export function TicketTypeSelect({
  value,
  onChange,
  lang,
}: {
  value: TicketType;
  onChange: (ticketType: TicketType) => void;
  lang: Locale;
}) {
  const { ticket, tickets } = ROUTE_COPY[lang].form;
  return (
    <label className={styles.field}>
      {ticket}
      <select
        className={styles.input}
        value={value}
        data-ticket-type=""
        onChange={({ target }) =>
          onChange(target.value === 'ordinary_paper' ? 'ordinary_paper' : 'ic_card')
        }
      >
        <option value="ic_card">{tickets.ic}</option>
        <option value="ordinary_paper">{tickets.paper}</option>
      </select>
    </label>
  );
}

export function Reason({ reason, copy }: { reason: ReasonText; copy: PassCopy }) {
  return (
    <>
      {reason.text}
      {reason.original === undefined ? null : (
        <span lang="en"> {formatTemplate(copy.original, { text: reason.original })}</span>
      )}
    </>
  );
}

export function TaskNotice({
  status,
  text,
  onRetry,
  copy,
}: {
  status: 'loading' | 'error';
  text: string;
  onRetry: () => void;
  copy: PassCopy;
}) {
  return status === 'loading' ? (
    <p className={styles.text} role="status">
      {text}
    </p>
  ) : (
    <div role="alert" className={styles.actions}>
      <p className={styles.text}>{text}</p>
      <button type="button" className={styles.action} onClick={onRetry}>
        {copy.retry}
      </button>
    </div>
  );
}
