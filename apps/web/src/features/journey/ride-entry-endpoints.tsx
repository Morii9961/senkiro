import { type AppTheme, type Locale, resolveLocalizedName } from '@senkiro/contracts';
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { MESSAGES } from '../../i18n/messages.ts';
import type { AtlasIndex } from '../atlas/atlas-index.ts';
import { MapEndpointPicker, type RouteEndpoint } from '../route/MapEndpointPicker.tsx';
import { ENDPOINT_COPY } from '../route/route-endpoint-copy.ts';
import { ROUTE_COPY } from '../route/route-messages.ts';
import styles from './journey.module.css';
import { RIDE_ENTRY_COPY } from './ride-entry-copy.ts';
import type { RideEntryDependencies } from './ride-entry-data.ts';
import type { StationId } from './ride-entry-paths.ts';
import { RideEntrySearch } from './ride-entry-search.tsx';

const RouteMapSurface = lazy(() =>
  import('../../modules/RouteMapSurface.tsx').then(({ ShellRouteMapSurface }) => ({
    default: ShellRouteMapSurface,
  })),
);
export interface RideEntryStations {
  readonly from: StationId | null;
  readonly to: StationId | null;
  readonly via: StationId | null;
}

interface Props {
  readonly index: AtlasIndex;
  readonly lang: Locale;
  readonly stations: RideEntryStations;
  readonly aliases: RideEntryDependencies['stationSearchTerms'];
  readonly onChange: (endpoint: keyof RideEntryStations, id: StationId | null) => void;
}

export function RideEntryEndpoints({ index, lang, stations, aliases, onChange }: Props) {
  const m = RIDE_ENTRY_COPY[lang];
  const endpointCopy = ENDPOINT_COPY[lang];
  const heading = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [map, setMap] = useState<{ endpoint: RouteEndpoint; theme: AppTheme } | null>(null);

  useEffect(() => {
    if (!map) {
      return;
    }
    document.getElementById(heading)?.focus();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMap(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [map, heading]);

  function closeMap() {
    setMap(null);
    trigger.current?.focus();
  }

  const options = useMemo(
    () =>
      [...index.stations.values()].map((station) => {
        const operator = index.operators.get(station.operatorId);
        const lines = (index.linesByStation.get(station.id) ?? []).map(
          ({ names }) => resolveLocalizedName(names, lang).text,
        );
        return {
          id: station.id,
          title: resolveLocalizedName(station.names, lang).text,
          meta: [
            operator ? resolveLocalizedName(operator.names, lang).text : station.operatorId,
            ...lines,
            station.stationCode,
          ]
            .filter(Boolean)
            .join(' · '),
          terms: [
            ...Object.values(station.names),
            station.stationCode,
            station.id,
            ...lines,
            ...(aliases?.[station.id] ?? []),
          ],
        };
      }),
    [index, lang, aliases],
  );
  const labels = { from: m.board, to: m.alight, via: m.via } as const;

  return (
    <>
      <div className={styles.entryStops}>
        {(['from', 'to', 'via'] as const).map((endpoint) => (
          <div key={endpoint} className={styles.entrySearch}>
            <RideEntrySearch
              label={labels[endpoint]}
              placeholder={MESSAGES[lang].atlas.search.placeholder}
              options={options}
              selected={stations[endpoint]}
              onSelect={(id) => onChange(endpoint, id)}
              noMatch={m.noMatch}
              clearLabel={m.clear}
            />
            {endpoint !== 'via' ? (
              <button
                type="button"
                className={styles.secondaryBtn}
                aria-expanded={map?.endpoint === endpoint}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  const theme = event.currentTarget
                    .closest('[data-theme]')
                    ?.getAttribute('data-theme');
                  setMap({ endpoint, theme: theme === 'light' ? 'light' : 'dark' });
                }}
              >
                {endpointCopy[endpoint]}
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {map ? (
        <Suspense fallback={<p role="status">{endpointCopy.loading}</p>}>
          <MapEndpointPicker
            key={map.endpoint}
            Surface={RouteMapSurface}
            places={{ index, areas: [], loading: false }}
            copy={ROUTE_COPY[lang]}
            endpointCopy={endpointCopy}
            headingId={heading}
            surface={{
              endpoint: map.endpoint,
              region: index.bundle.region,
              theme: map.theme,
              lang,
              near: stations[map.endpoint] ?? stations.from ?? undefined,
              label: endpointCopy[map.endpoint],
              loadingLabel: endpointCopy.loading,
              unavailableLabel: endpointCopy.unavailable,
              onCancel: closeMap,
            }}
            onConfirm={(id) => {
              onChange(map.endpoint, id);
              closeMap();
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
