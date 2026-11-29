import type { Locale, StationPlace } from '@senkiro/contracts';
import { nameText, placeKindLabel, t } from '../i18n.ts';
import styles from '../ui/StationExplorer.module.css';

export function PlacesList({
  places,
  locale,
  selectedId,
  onSelect,
}: {
  places: readonly StationPlace[];
  locale: Locale;
  selectedId: string | null;
  onSelect: (id: StationPlace['id']) => void;
}) {
  if (!places.length) {
    return null;
  }
  return (
    <details className={styles.planPlaces}>
      <summary>
        {t(locale, 'planPlaces')} ({places.length})
      </summary>
      <ul>
        {places.map((place) => {
          const title = nameText(place.names, locale) ?? placeKindLabel(locale, place.kind);
          return (
            <li key={place.id}>
              <button
                type="button"
                aria-pressed={selectedId === place.id}
                title={title}
                onClick={() => onSelect(place.id)}
              >
                {title}
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
