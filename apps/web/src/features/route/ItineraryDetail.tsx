/**
 * Expanded itinerary (spec §6, §7.2): a timeline of rides (original service category,
 * through-service mark, stops, seat products) and transfers (gates, level changes and the
 * `sk-transfer-allowance-v1` estimate, never a walking time), then the fare breakdown.
 */
import {
  type HubTransferPreview,
  type Locale,
  type RouteItinerary,
  type RouteRideLeg,
  type RouteTransferLeg,
  resolveLocalizedName,
  type SurchargeType,
  type TicketType,
} from '@senkiro/contracts';
import { formatTemplate, safeLineColor } from '@senkiro/ui-kit';
import { type CSSProperties, type ReactNode, useId } from 'react';
import { type AtlasIndex, nameOf } from '../atlas/atlas-index.ts';
import {
  RailLineSymbol,
  StationNumberMarks,
  type SymbolLine,
  stationNumbersFor,
} from '../official-symbols/rail-marks.tsx';
import { FareTree } from './FareTree.tsx';
import { type FareView, legTimesText, stepFreeText } from './ItineraryCard.tsx';
import styles from './route.module.css';
import { type RouteCopy, surchargeLabel } from './route-messages.ts';
import { stationName } from './route-places.ts';
import { formatHeadway, type SeatSelection } from './route-query.ts';
import { TicketFareComparison } from './ticket-fare-comparison.tsx';

export interface ItineraryDetailProps {
  id: string;
  itinerary: RouteItinerary;
  rank: number;
  fare: FareView;
  alternativeFare: FareView;
  travelDate: string;
  initialTicket: TicketType;
  ticket: TicketType;
  onTicketChange: (ticket: TicketType) => void;
  selection: SeatSelection;
  onRequired: (legId: string, group: readonly SurchargeType[], product: SurchargeType) => void;
  onOptional: (legId: string, product: SurchargeType, on: boolean) => void;
  onClose: () => void;
  onOpenTour: (preview: HubTransferPreview) => void;
  onOpenOrdinaryFare: () => void;
  recordLabel?: string;
  onRecordRide?: (view: FareView) => void;
  /** Further things to do with the itinerary, after «record this ride». */
  actions?: ReactNode;
  index: AtlasIndex | null;
  lang: Locale;
  copy: RouteCopy;
}

export function ItineraryDetail({
  id,
  itinerary,
  rank,
  fare,
  alternativeFare,
  travelDate,
  initialTicket,
  ticket,
  onTicketChange,
  selection,
  onRequired,
  onOptional,
  onClose,
  onOpenTour,
  onOpenOrdinaryFare,
  recordLabel,
  onRecordRide,
  actions,
  index,
  lang,
  copy,
}: ItineraryDetailProps) {
  const headingId = `${id}-heading`;
  const fareHeadingId = `${id}-fare`;
  const otherWarnings = itinerary.warnings.filter(
    (warning) => warning.code !== 'endpoint-differs' && warning.code !== 'fare-unavailable',
  );
  const views = {
    ic_card: initialTicket === 'ic_card' ? fare : alternativeFare,
    ordinary_paper: initialTicket === 'ordinary_paper' ? fare : alternativeFare,
  };
  const view = views[ticket];
  const shownFare = view.status === 'ready' ? view.fare : null;
  return (
    <section
      id={id}
      className={styles.detail}
      aria-labelledby={headingId}
      data-itinerary-detail={itinerary.id}
    >
      <div className={styles.fareHead}>
        <h3 id={headingId} tabIndex={-1} className={styles.detailHeading}>
          {formatTemplate(copy.card.rank, { n: String(rank) })} · {copy.leg.timeline}
        </h3>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => {
            const heading = document.getElementById(fareHeadingId);
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView?.({ block: 'start' });
          }}
        >
          {copy.fare.heading}
        </button>
      </div>
      <ol className={styles.timeline}>
        {itinerary.legs.map((leg) =>
          leg.kind === 'ride' ? (
            <RideItem
              key={leg.id}
              leg={leg}
              selection={selection[leg.id] ?? []}
              onRequired={onRequired}
              onOptional={onOptional}
              index={index}
              lang={lang}
              copy={copy}
            />
          ) : (
            <TransferItem
              key={leg.id}
              leg={leg}
              onOpenTour={onOpenTour}
              index={index}
              lang={lang}
              copy={copy}
            />
          ),
        )}
      </ol>
      {otherWarnings.length > 0 ? (
        <div className={styles.warnings}>
          <h4 className={styles.heading}>{copy.leg.warnings}</h4>
          <ul>
            {otherWarnings.map((warning) => (
              <li key={`${warning.code}-${warning.legIds.join()}`} data-warning={warning.code}>
                {resolveLocalizedName(warning.message, lang).text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <section className={styles.fareSection} data-fare-section="">
        <div className={styles.fareHead}>
          <h4 id={fareHeadingId} tabIndex={-1} className={styles.heading}>
            {copy.fare.heading}
          </h4>
          <time className={styles.muted} dateTime={travelDate}>
            {travelDate}
          </time>
        </div>
        <TicketFareComparison
          views={views}
          choice={ticket}
          onChoice={onTicketChange}
          lang={lang}
          copy={copy}
        />
        {shownFare === null ? null : (
          <>
            <FareTree nodes={shownFare.tree} lang={lang} copy={copy} label={copy.fare.heading} />
            {shownFare.disclaimers.length > 0 ? (
              <div className={styles.disclaimers}>
                <h5 className={styles.heading}>{copy.fare.disclaimers}</h5>
                <ul>
                  {shownFare.disclaimers.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
        <button type="button" className={styles.linkButton} onClick={onOpenOrdinaryFare}>
          {copy.fare.openOrdinaryFare}
        </button>
        {onRecordRide ? (
          <button
            type="button"
            className={styles.linkButton}
            data-record-route=""
            onClick={() => onRecordRide(view)}
          >
            {recordLabel}
          </button>
        ) : null}
        {actions}
      </section>
      <button type="button" className={styles.button} onClick={onClose}>
        {copy.card.collapse}
      </button>
    </section>
  );
}

function RideItem({
  leg,
  selection,
  onRequired,
  onOptional,
  index,
  lang,
  copy,
}: {
  leg: RouteRideLeg;
  selection: readonly SurchargeType[];
  onRequired: ItineraryDetailProps['onRequired'];
  onOptional: ItineraryDetailProps['onOptional'];
  index: AtlasIndex | null;
  lang: Locale;
  copy: RouteCopy;
}) {
  const line = index?.lines.get(leg.railLineIds[0] ?? '');
  const color = line === undefined ? null : safeLineColor(line.color);
  const legLines = leg.railLineIds
    .map((lineId) => index?.lines.get(lineId))
    .filter((item): item is NonNullable<typeof item> => item !== undefined);
  const operators = leg.operatorIds
    .map((id) => {
      const operator = index?.operators.get(id);
      return operator === undefined ? id : (nameOf(operator.names, lang) ?? id);
    })
    .join(' → ');
  const minutes = String(Math.round(leg.rideMinutes));
  const legTimes = leg.schedulePrecision === 'timetable' ? legTimesText(leg, leg, copy) : null;
  const stops = leg.stopStationIds;
  return (
    <li
      className={styles.ride}
      data-leg-id={leg.id}
      data-leg-kind="ride"
      style={color === null ? undefined : ({ '--sk-line': color } as CSSProperties)}
    >
      <div className={styles.legHead}>
        <span className={styles.category} data-service-category="">
          {leg.serviceCategory}
        </span>
        {legLines.length === 0 ? null : (
          <span className={styles.legSymbols} data-leg-lines="">
            {legLines.map((item) => (
              <RailLineSymbol key={item.id} line={item} lang={lang} />
            ))}
          </span>
        )}
        <span className={styles.legOperators}>{operators}</span>
        {leg.throughServiceId !== null || leg.operatorIds.length > 1 ? (
          <span className={styles.throughMark} data-through="">
            {copy.leg.through}
          </span>
        ) : null}
      </div>
      <p className={styles.legStations}>
        {withStation(
          copy.leg.board,
          <LegStation stationId={leg.boardStationId} lines={legLines} index={index} lang={lang} />,
        )}
        {' → '}
        {withStation(
          copy.leg.alight,
          <LegStation stationId={leg.alightStationId} lines={legLines} index={index} lang={lang} />,
        )}
      </p>
      <p className={styles.legMinutes} data-ride-minutes="">
        {legTimes !== null
          ? `${legTimes} · ${copy.card.precision.timetable}`
          : leg.headway === null
            ? formatTemplate(copy.leg.rideMinutesNoHeadway, { min: minutes })
            : formatTemplate(copy.leg.rideMinutes, { min: minutes, h: formatHeadway(leg.headway) })}
      </p>
      {stops.length > 2 ? (
        <details className={styles.stops}>
          <summary>
            {copy.leg.showStops} · {formatTemplate(copy.leg.stops, { n: String(stops.length) })}
          </summary>
          <ol>
            {stops.map((stationId) => (
              <li key={stationId}>{stationName(index, stationId, lang)}</li>
            ))}
          </ol>
        </details>
      ) : (
        <p className={styles.muted}>
          {formatTemplate(copy.leg.stops, { n: String(stops.length) })}
        </p>
      )}
      <SeatChooser
        leg={leg}
        selection={selection}
        onRequired={onRequired}
        onOptional={onOptional}
        copy={copy}
      />
    </li>
  );
}

/** A `{station}` template with the station rendered as a node (name plus number badge). */
function withStation(template: string, station: ReactNode): ReactNode {
  const at = template.indexOf('{station}');
  if (at < 0) {
    return template;
  }
  return (
    <>
      {template.slice(0, at)}
      {station}
      {template.slice(at + '{station}'.length)}
    </>
  );
}

/** Station name with its verified number on this leg's lines; no badge when none is on record. */
function LegStation({
  stationId,
  lines,
  index,
  lang,
}: {
  stationId: string;
  lines: readonly SymbolLine[];
  index: AtlasIndex | null;
  lang: Locale;
}) {
  const station = index?.stations.get(stationId);
  const numbers =
    station === undefined
      ? []
      : stationNumbersFor(
          station,
          lines,
          lines.map((line) => line.id),
        );
  return (
    <span className={styles.legStationName} data-leg-station={stationId}>
      {stationName(index, stationId, lang)}
      <StationNumberMarks numbers={numbers} lang={lang} className={styles.stationMarks} />
    </span>
  );
}

function SeatChooser({
  leg,
  selection,
  onRequired,
  onOptional,
  copy,
}: {
  leg: RouteRideLeg;
  selection: readonly SurchargeType[];
  onRequired: ItineraryDetailProps['onRequired'];
  onOptional: ItineraryDetailProps['onOptional'];
  copy: RouteCopy;
}) {
  const products = leg.fareProducts;
  const groupName = useId();
  if (products === null) {
    return <p className={styles.muted}>{copy.seats.unverified}</p>;
  }
  if (
    products.required.length === 0 &&
    products.optional.length === 0 &&
    products.unsupportedRequired.length === 0
  ) {
    return <p className={styles.muted}>{copy.seats.none}</p>;
  }
  return (
    <fieldset className={styles.seats} data-seats={leg.id}>
      <legend>{copy.seats.heading}</legend>
      {products.required.map((group, groupIndex) => (
        <div
          key={group.join('|')}
          role="radiogroup"
          aria-label={copy.seats.required}
          className={styles.seatGroup}
        >
          <span className={styles.seatGroupLabel}>{copy.seats.required}</span>
          {group.map((product) => (
            <label key={product} className={styles.seatOption}>
              <input
                type="radio"
                name={`${groupName}-${groupIndex}`}
                value={product}
                checked={selection.includes(product)}
                onChange={() => onRequired(leg.id, group, product)}
              />
              {surchargeLabel(copy, product)}
            </label>
          ))}
        </div>
      ))}
      {products.optional.length > 0 ? (
        <div className={styles.seatGroup}>
          <span className={styles.seatGroupLabel}>{copy.seats.optional}</span>
          {products.optional.map((product) => (
            <label key={product} className={styles.seatOption}>
              <input
                type="checkbox"
                checked={selection.includes(product)}
                onChange={(event) => onOptional(leg.id, product, event.target.checked)}
              />
              {surchargeLabel(copy, product)}
            </label>
          ))}
        </div>
      ) : null}
      {products.unsupportedRequired.length > 0 ? (
        <p className={styles.warnText}>
          {formatTemplate(copy.seats.unsupported, {
            products: products.unsupportedRequired.join(' / '),
          })}
        </p>
      ) : null}
    </fieldset>
  );
}

function TransferItem({
  leg,
  onOpenTour,
  index,
  lang,
  copy,
}: {
  leg: RouteTransferLeg;
  onOpenTour: (preview: HubTransferPreview) => void;
  index: AtlasIndex | null;
  lang: Locale;
  copy: RouteCopy;
}) {
  const from = stationName(index, leg.fromStationId, lang);
  const to = stationName(index, leg.toStationId, lang);
  const complex = leg.complexId === null ? undefined : index?.complexes.get(leg.complexId);
  const title =
    leg.fromStationId === leg.toStationId
      ? formatTemplate(copy.leg.transferAt, { station: from })
      : complex !== undefined
        ? `${formatTemplate(copy.leg.transferAt, { station: nameOf(complex.names, lang) ?? from })} · ${from} → ${to}`
        : formatTemplate(copy.leg.transferBetween, { from, to });
  const preview = leg.preview;
  return (
    <li className={styles.transfer} data-leg-id={leg.id} data-leg-kind="transfer">
      <p className={styles.transferTitle}>{title}</p>
      <ul className={styles.transferFacts}>
        <li>{copy.leg.gateType[leg.gateType]}</li>
        <li data-gate-passes={leg.gatePasses ?? 'unknown'}>
          {leg.gatePasses === null
            ? copy.leg.gatePassesUnknown
            : formatTemplate(copy.leg.gatePasses, { n: String(leg.gatePasses) })}
        </li>
        <li data-level-changes={leg.levelChanges ?? 'unknown'}>
          {leg.levelChanges === null
            ? copy.leg.levelChangesUnknown
            : formatTemplate(copy.leg.levelChanges, { n: String(leg.levelChanges) })}
        </li>
        <li data-step-free={String(leg.stepFree)}>{stepFreeText(leg.stepFree, copy)}</li>
      </ul>
      <p className={styles.allowance} data-allowance={leg.allowanceMinutes}>
        {formatTemplate(copy.leg.allowance, { min: String(leg.allowanceMinutes) })}
        <span className={styles.muted}> · {copy.leg.basis[leg.allowanceBasis]}</span>
      </p>
      {preview === null ? null : (
        <button
          type="button"
          className={styles.tourButton}
          data-open-tour={preview.hub}
          title={copy.leg.tourHint}
          onClick={() => onOpenTour(preview)}
        >
          {copy.leg.openTour}
        </button>
      )}
    </li>
  );
}
