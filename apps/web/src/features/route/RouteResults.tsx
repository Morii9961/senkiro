import type { RoutePlanResult } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useAppSearch } from '../../app/hooks.ts';
import styles from './route.module.css';
import { ROUTE_COPY } from './route-messages.ts';
import { headlineMinutes } from './route-query.ts';

export interface RouteResultsProps {
  result: RoutePlanResult;
  today: string;
}

/** M1 result list; itinerary cards, details and fares arrive with M2. */
export function RouteResults({ result }: RouteResultsProps) {
  const { lang } = useAppSearch();
  const copy = ROUTE_COPY[lang];
  return (
    <section className={styles.results} data-route-state="results">
      <h3 className={styles.heading}>
        {formatTemplate(copy.card.results, { n: String(result.itineraries.length) })}
      </h3>
      <ol className={styles.simpleList}>
        {result.itineraries.map((itinerary) => (
          <li key={itinerary.id} data-itinerary-id={itinerary.id}>
            {formatTemplate(copy.card.duration, { min: String(headlineMinutes(itinerary)) })}
          </li>
        ))}
      </ol>
    </section>
  );
}
