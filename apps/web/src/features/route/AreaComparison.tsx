import type { Locale, RouteItinerary, RouteRideLeg } from '@senkiro/contracts';
import { safeLineColor } from '@senkiro/ui-kit';
import type { CSSProperties } from 'react';
import { type AtlasIndex, nameOf } from '../atlas/atlas-index.ts';
import { RailLineSymbol } from '../official-symbols/rail-marks.tsx';
import { formatYen } from './FareTree.tsx';
import { durationText, type FareView, headwayText } from './ItineraryCard.tsx';
import styles from './route.module.css';
import type { RouteCopy } from './route-messages.ts';
import { stationName } from './route-places.ts';

const families = [
  { operator: 'sk:operator:jp:jr-central', key: 'shinkansen' },
  { operator: 'sk:operator:jp:jr-west', key: 'jr', category: '新快速' },
  { operator: 'sk:operator:jp:hankyu', key: 'hankyu' },
  { operator: 'sk:operator:jp:keihan', key: 'keihan' },
] as const;

interface AreaComparisonProps {
  itineraries: readonly RouteItinerary[];
  index: AtlasIndex;
  lang: Locale;
  copy: RouteCopy;
  fareFor: (itinerary: RouteItinerary) => FareView;
}

/** Compare distinct results in the current sort, using the same prices and stations as the cards. */
export function AreaComparison({ itineraries, index, lang, copy, fareFor }: AreaComparisonProps) {
  if (itineraries.some((itinerary) => itinerary.provenance.dataNature === 'synthetic')) {
    return null;
  }
  const picked = new Set<string>();
  const options = [];
  for (const family of families) {
    let option: { itinerary: RouteItinerary; ride: RouteRideLeg } | undefined;
    for (const itinerary of itineraries) {
      if (picked.has(itinerary.id) || (family.key === 'shinkansen' && !itinerary.usesShinkansen)) {
        continue;
      }
      const ride = itinerary.legs.find(
        (leg): leg is RouteRideLeg =>
          leg.kind === 'ride' &&
          leg.operatorIds.includes(family.operator) &&
          (!('category' in family) || leg.serviceCategory === family.category),
      );
      if (ride !== undefined) {
        option = { itinerary, ride };
        break;
      }
    }
    if (option === undefined) {
      return null;
    }
    picked.add(option.itinerary.id);
    options.push({ ...option, ...family });
  }

  return (
    <section
      className={styles.areaComparison}
      data-area-comparison=""
      aria-label={copy.card.areaComparison}
    >
      <h4 className={styles.heading}>{copy.card.areaComparison}</h4>
      <ul className={styles.familyList}>
        {options.map(({ key, itinerary, operator, ride }) => {
          const company = index.operators.get(operator);
          const color = company === undefined ? null : safeLineColor(company.brandColor);
          const label = company === undefined ? null : nameOf(company.names, lang);
          const fare = fareFor(itinerary);
          const line = index.lines.get(ride.railLineIds[0] ?? '');
          return (
            <li
              key={key}
              className={styles.family}
              data-service-family={key}
              style={color === null ? undefined : ({ '--sk-op': color } as CSSProperties)}
            >
              <div className={styles.familyHeadline}>
                <strong>
                  {line === undefined ? null : (
                    <span className={styles.familyLine}>
                      <RailLineSymbol line={line} lang={lang} />
                    </span>
                  )}
                  {label ?? operator} · {ride.serviceCategory}
                </strong>
                <span>{durationText(itinerary, copy)}</span>
              </div>
              <span className={styles.familyTrip}>
                {stationName(index, itinerary.originStationId, lang)} →{' '}
                {stationName(index, itinerary.destinationStationId, lang)}
              </span>
              <div className={styles.familyHeadline}>
                <span className={styles.familyTrip}>{headwayText(itinerary, copy)}</span>
                <strong className={styles.familyFare}>
                  {fare.status === 'ready' && fare.fare?.status === 'OK'
                    ? formatYen(fare.fare.totalAmountYen, lang, copy)
                    : fare.status === 'repricing'
                      ? copy.seats.repricing
                      : copy.card.fareUnknown}
                </strong>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
