/**
 * One itinerary in the comparison grid (spec §6): headline duration without any clock
 * time, transfers, operators, total fare or «fare cannot be determined» with the reason,
 * transfer step-free status, the endpoint-differs warning and the data-nature label.
 */
import {
  type ItineraryFare,
  type Locale,
  type RouteItinerary,
  type RouteRideLeg,
  resolveLocalizedName,
  type TicketType,
} from '@senkiro/contracts';
import { formatTemplate, ProvenanceTag, safeLineColor } from '@senkiro/ui-kit';
import type { CSSProperties, ReactNode } from 'react';
import { type AtlasIndex, nameOf } from '../atlas/atlas-index.ts';
import { RailLineSymbol, type SymbolLine } from '../official-symbols/rail-marks.tsx';
import { formatYen, UnpricedFareReason } from './FareTree.tsx';
import styles from './route.module.css';
import type { RouteCopy } from './route-messages.ts';
import { stationName } from './route-places.ts';
import { formatHeadway, headlineMinutes, rideLegs } from './route-query.ts';
import { resolveRouteSources } from './route-sources.ts';

/** Sets numeric parts of a figure in the tunable display numeral face while preserving textContent. */
export function Figures({ text }: { text: string }) {
  return (
    <>
      {text.split(/([\d][\d,.]*)/).map((part, i) =>
        /^\d/.test(part) ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed string
          <span key={i} className={styles.figure}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

export type FareView =
  | { status: 'ready'; fare: ItineraryFare | null }
  | { status: 'repricing' }
  | { status: 'error'; error: string };

export function durationText(itinerary: RouteItinerary, copy: RouteCopy): string {
  return formatTemplate(copy.card.duration, {
    min: String(Math.round(headlineMinutes(itinerary))),
  });
}

/** Departure and arrival of real trains; null when either is not on record. */
export function legTimesText(
  first: RouteRideLeg | undefined,
  last: RouteRideLeg | undefined,
  copy: RouteCopy,
): string | null {
  const dep = first?.departureTime;
  const arr = last?.arrivalTime;
  return dep && arr
    ? formatTemplate(copy.card.times, { dep: dep.slice(0, 5), arr: arr.slice(0, 5) })
    : null;
}

/** «every M min» for one ride, «first train every M min» when there are more. */
export function headwayText(itinerary: RouteItinerary, copy: RouteCopy): string {
  const rides = rideLegs(itinerary);
  const times = legTimesText(rides[0], rides[rides.length - 1], copy);
  if (itinerary.schedulePrecision === 'timetable' && times !== null) {
    return times;
  }
  const first = rides[0]?.headway ?? null;
  if (first === null) {
    return copy.card.headwayUnknown;
  }
  const template = rides.length > 1 ? copy.card.headwayFirst : copy.card.headwayAll;
  return formatTemplate(template, { h: formatHeadway(first) });
}

/** Lines ridden, in order, each once per run (a through service lists every line it uses). */
export function ridenLines(itinerary: RouteItinerary, index: AtlasIndex | null): SymbolLine[] {
  const out: SymbolLine[] = [];
  for (const leg of rideLegs(itinerary)) {
    for (const lineId of leg.railLineIds) {
      const line = index?.lines.get(lineId);
      if (line !== undefined && out[out.length - 1]?.id !== line.id) {
        out.push(line);
      }
    }
  }
  return out;
}

export function stepFreeText(value: boolean | null, copy: RouteCopy): string {
  return value === true
    ? copy.card.stepFree.yes
    : value === false
      ? copy.card.stepFree.no
      : copy.card.stepFree.unknown;
}

export function FareSummary({
  view,
  lang,
  copy,
  ticket,
}: {
  view: FareView;
  ticket?: TicketType;
  lang: Locale;
  copy: RouteCopy;
}) {
  const ticketLabel =
    ticket === undefined ? null : (
      <span className={styles.muted}>
        {ticket === 'ic_card' ? copy.form.tickets.ic : copy.form.tickets.paper}
      </span>
    );
  if (view.status === 'repricing') {
    return (
      <p className={styles.fareLine} data-fare-state="repricing" role="status">
        {copy.seats.repricing}
        {ticketLabel}
      </p>
    );
  }
  if (view.status === 'error') {
    return (
      <p className={styles.fareLine} data-fare-state="error" role="alert">
        <strong>{copy.card.fareUnknown}</strong>
        <span className={styles.fareReason}>
          {formatTemplate(copy.seats.error, { error: view.error })}
        </span>
        {ticketLabel}
      </p>
    );
  }
  const fare = view.fare;
  if (fare === null) {
    return (
      <p className={styles.fareLine} data-fare-state="pending">
        {copy.card.farePending}
        {ticketLabel}
      </p>
    );
  }
  if (fare.status === 'OK') {
    return (
      <p className={styles.fareLine} data-fare-state="priced">
        <span className={styles.fareTotal} data-fare-total={fare.totalAmountYen}>
          <Figures text={formatYen(fare.totalAmountYen, lang, copy)} />
        </span>
        {ticketLabel}
      </p>
    );
  }
  return (
    <p className={styles.fareLine} data-fare-state="unpriced" data-fare-status={fare.status}>
      <strong className={styles.fareUnknown}>{copy.card.fareUnknown}</strong>
      {ticketLabel}
      <UnpricedFareReason status={fare.status} detail={fare.statusReason} copy={copy} />
    </p>
  );
}

export interface ItineraryCardProps {
  itinerary: RouteItinerary;
  rank: number;
  fare: FareView;
  ticket: TicketType;
  expanded: boolean;
  detailId: string;
  onToggle: () => void;
  index: AtlasIndex | null;
  lang: Locale;
  copy: RouteCopy;
  /** The station the user picked, when the origin / destination is a single station. */
  pickedOrigin: string | null;
  pickedDestination: string | null;
  /** What the chosen preference says about this itinerary (P4-S4). */
  preference?: ReactNode;
}

export function ItineraryCard({
  itinerary,
  rank,
  fare,
  ticket,
  expanded,
  detailId,
  onToggle,
  index,
  lang,
  copy,
  pickedOrigin,
  pickedDestination,
  preference,
}: ItineraryCardProps) {
  const range =
    itinerary.duration.expectedMinutes !== null && itinerary.duration.maxMinutes !== null
      ? formatTemplate(copy.card.range, {
          min: String(Math.round(itinerary.duration.minMinutes)),
          max: String(Math.round(itinerary.duration.maxMinutes)),
        })
      : null;
  const differs = itinerary.warnings.filter((warning) => warning.code === 'endpoint-differs');
  const originDiffers = pickedOrigin !== itinerary.originStationId;
  const destinationDiffers = pickedDestination !== itinerary.destinationStationId;
  const lines = ridenLines(itinerary, index);
  return (
    <article
      className={styles.card}
      data-itinerary-id={itinerary.id}
      data-expanded={expanded}
      data-step-free={String(itinerary.stepFree)}
      aria-label={formatTemplate(copy.card.rank, { n: String(rank) })}
    >
      <header className={styles.cardHead}>
        <span className={styles.rank}>{rank}</span>
        <div className={styles.cardDuration}>
          <strong data-duration="">
            <Figures text={durationText(itinerary, copy)} />
          </strong>
          <span
            className={styles.precision}
            data-precision-mark={itinerary.schedulePrecision}
            title={copy.card.nature[itinerary.schedulePrecision]}
          >
            {copy.card.precision[itinerary.schedulePrecision]}
          </span>
          <span className={styles.headway}>
            {lang === 'en'
              ? `(${headwayText(itinerary, copy)})`
              : `（${headwayText(itinerary, copy)}）`}
          </span>
          {range === null ? null : <span className={styles.range}>{range}</span>}
        </div>
      </header>
      {lines.length === 0 ? null : (
        <ol className={styles.lineStrip} aria-label={copy.card.lines} data-itinerary-lines="">
          {lines.map((line, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a line may recur after a transfer
            <li key={`${line.id}-${position}`}>
              <RailLineSymbol line={line} lang={lang} />
            </li>
          ))}
        </ol>
      )}
      <ul className={styles.facts} aria-label={copy.card.operators}>
        <li className={styles.fact}>
          {itinerary.transfers === 0
            ? copy.card.direct
            : formatTemplate(copy.card.transfers, { n: String(itinerary.transfers) })}
        </li>
        {itinerary.operatorIds.map((id) => {
          const operator = index?.operators.get(id);
          const color = operator === undefined ? null : safeLineColor(operator.brandColor);
          return (
            <li
              key={id}
              className={styles.operator}
              data-operator-id={id}
              style={color === null ? undefined : ({ '--sk-op': color } as CSSProperties)}
            >
              {operator === undefined ? id : (nameOf(operator.names, lang) ?? id)}
            </li>
          );
        })}
        {itinerary.usesShinkansen ? <li className={styles.fact}>{copy.card.shinkansen}</li> : null}
        {itinerary.requiresSurcharge ? (
          <li className={styles.fact}>{copy.card.surcharge}</li>
        ) : null}
      </ul>
      <FareSummary view={fare} ticket={ticket} lang={lang} copy={copy} />
      {preference}
      <p className={styles.stepFree} data-step-free={String(itinerary.stepFree)}>
        <span className={styles.stepFreeMark} aria-hidden="true" />
        {stepFreeText(itinerary.stepFree, copy)}
      </p>
      {originDiffers || destinationDiffers || differs.length > 0 ? (
        <div
          className={styles.endpoints}
          data-endpoint-differs={differs.length > 0 ? 'true' : 'false'}
        >
          {originDiffers ? (
            <p>
              {formatTemplate(copy.card.endpointFrom, {
                station: stationName(index, itinerary.originStationId, lang),
              })}
            </p>
          ) : null}
          {destinationDiffers ? (
            <p>
              {formatTemplate(copy.card.endpointTo, {
                station: stationName(index, itinerary.destinationStationId, lang),
              })}
            </p>
          ) : null}
          {differs.map((warning) => (
            <p key={`${warning.code}-${warning.legIds.join()}`} className={styles.warnText}>
              {resolveLocalizedName(warning.message, lang).text}
            </p>
          ))}
        </div>
      ) : null}
      <footer className={styles.cardFoot}>
        <span className={styles.nature} data-schedule-precision={itinerary.schedulePrecision}>
          {copy.card.nature[itinerary.schedulePrecision]}
        </span>
        <ProvenanceTag
          provenance={itinerary.provenance}
          sources={resolveRouteSources(itinerary.provenance.sourceIds)}
          lang={lang}
          schedulePrecision={itinerary.schedulePrecision}
        />
        <button
          type="button"
          className={styles.button}
          aria-expanded={expanded}
          id={`${detailId}-toggle`}
          aria-controls={expanded ? detailId : undefined}
          onClick={onToggle}
        >
          {expanded ? copy.card.collapse : copy.card.expand}
        </button>
      </footer>
    </article>
  );
}
