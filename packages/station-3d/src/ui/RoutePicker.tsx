import type { Locale, StationHubDataset, StationPlace } from '@senkiro/contracts';
import { useMemo } from 'react';
import { nameText, placeKindLabel, t } from '../i18n.ts';
import { floorLabel } from '../plan2d/layout.ts';
import styles from './StationExplorer.module.css';

const ORDER: Readonly<Record<StationPlace['kind'], number>> = {
  platform: 0,
  entrance: 1,
  concourse: 2,
  passage: 3,
  landing: 4,
};

export function canRouteFrom(place: StationPlace) {
  return place.kind !== 'landing' && place.fareZone !== 'roadway';
}

export function RoutePicker({
  dataset,
  locale,
  from,
  to,
  stepFree,
  onFrom,
  onTo,
  onMode,
}: {
  dataset: StationHubDataset;
  locale: Locale;
  from: string;
  to: string;
  stepFree: boolean;
  onFrom: (id: string) => void;
  onTo: (id: string) => void;
  onMode: (stepFree: boolean) => void;
}) {
  const options = useMemo(() => {
    const levels = new Map(
      dataset.levels.map((level) => [level.id, floorLabel(dataset.levels, level.ordinal, locale)]),
    );
    const lines = new Map(
      dataset.lines.map((line) => [
        line.id,
        line.stationCodePrefix ?? nameText(line.names, locale),
      ]),
    );
    const groups = [
      ...dataset.stations.map((station) => ({
        id: station.id,
        title: nameText(station.names, locale) ?? t(locale, 'station'),
        places: [] as StationPlace[],
      })),
      { id: null, title: t(locale, 'publicAccess'), places: [] as StationPlace[] },
    ];
    const byId = new Map(groups.map((group) => [group.id, group.places]));
    for (const place of dataset.places) {
      if (canRouteFrom(place)) {
        (byId.get(place.stationId) ?? byId.get(null))?.push(place);
      }
    }
    return groups
      .filter(({ places }) => places.length > 0)
      .map((group) => (
        <optgroup key={group.id ?? 'public'} label={group.title}>
          {group.places
            .sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
            .map((place) => {
              const name = nameText(place.names, locale) ?? placeKindLabel(locale, place.kind);
              const floor = levels.get(place.levelId);
              const services = [
                ...new Set(
                  (place.tracks ?? []).flatMap((track) =>
                    track.services.flatMap(({ railLineId }) => lines.get(railLineId) ?? []),
                  ),
                ),
              ].join(' / ');
              const full = [name, floor, services].filter(Boolean).join(' · ');
              const basic = [name, floor].filter(Boolean).join(' · ');
              const short =
                [...full].length <= 40
                  ? full
                  : [...basic].length <= 40
                    ? basic
                    : [
                        [...name]
                          .slice(0, floor ? 37 - floor.length : 40)
                          .join('')
                          .trimEnd(),
                        floor,
                      ]
                        .filter(Boolean)
                        .join(' · ');
              return (
                <option key={place.id} value={place.id} title={full}>
                  {short}
                </option>
              );
            })}
        </optgroup>
      ));
  }, [dataset, locale]);
  return (
    <>
      <div className={styles.routeInputs}>
        <label className={styles.field}>
          <span>{t(locale, 'from')}</span>
          <select value={from} onChange={(event) => onFrom(event.currentTarget.value)}>
            <option value="">{t(locale, 'choosePlace')}</option>
            {options}
          </select>
        </label>
        <label className={styles.field}>
          <span>{t(locale, 'to')}</span>
          <select value={to} onChange={(event) => onTo(event.currentTarget.value)}>
            <option value="">{t(locale, 'choosePlace')}</option>
            {options}
          </select>
        </label>
        <button
          className={styles.swap}
          type="button"
          aria-label={t(locale, 'swap')}
          disabled={!from && !to}
          onClick={() => {
            onFrom(to);
            onTo(from);
          }}
        >
          ⇅
        </button>
      </div>
      <div className={styles.routeMode}>
        <button type="button" aria-pressed={!stepFree} onClick={() => onMode(false)}>
          {t(locale, 'standardMode')}
        </button>
        <label data-chosen={stepFree}>
          <input
            aria-label={t(locale, 'stepFreeMode')}
            type="checkbox"
            checked={stepFree}
            onChange={(event) => onMode(event.currentTarget.checked)}
          />
          {t(locale, 'elevatorMode')}
        </label>
      </div>
    </>
  );
}
