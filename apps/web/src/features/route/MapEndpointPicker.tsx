import type { AppRegion, AppTheme, Locale, SkId } from '@senkiro/contracts';
import { type ComponentType, lazy, Suspense, useRef, useState } from 'react';
import { hasWebGL } from '../atlas/AtlasMapLayer.tsx';
import type { AtlasPick } from '../atlas/atlas-pick.ts';
import { useAtlasUi } from '../atlas/atlas-store.ts';
import { useAtlasBundle } from '../atlas/use-atlas-bundle.ts';
import styles from './route.module.css';
import type { RouteEndpointCopy } from './route-endpoint-copy.ts';
import type { RouteCopy } from './route-messages.ts';
import { describePlace, type RoutePlaces } from './route-places.ts';

const AtlasMapView = lazy(() => import('../atlas/AtlasMapView.tsx'));

export type RouteMapCandidate = Exclude<AtlasPick, { kind: 'line' }>;
export type RouteEndpoint = 'from' | 'to';

/** Exit may supply the shared map. Each callback belongs to its current selection session. */
export interface RouteMapSurfaceProps {
  endpoint: RouteEndpoint;
  region: AppRegion;
  theme: AppTheme;
  lang: Locale;
  near: SkId<'station'> | undefined;
  label: string;
  loadingLabel: string;
  unavailableLabel: string;
  onCandidates: (candidates: readonly RouteMapCandidate[]) => void;
  onCancel: () => void;
}

export function AtlasRouteMap({
  region,
  theme,
  lang,
  near,
  label,
  loadingLabel,
  unavailableLabel,
  onCandidates,
}: RouteMapSurfaceProps) {
  const bundle = useAtlasBundle(region);
  const hidden = useAtlasUi((state) => state.hiddenOperators[region]);
  const [webgl] = useState(hasWebGL);
  const [mapFailed, setMapFailed] = useState(false);
  if (
    !webgl ||
    mapFailed ||
    bundle.status === 'error' ||
    bundle.status === 'unconnected' ||
    bundle.status === 'unavailable'
  ) {
    return <p role="status">{unavailableLabel}</p>;
  }
  return (
    <section className={styles.pickMap} aria-label={label}>
      <Suspense fallback={<p role="status">{loadingLabel}</p>}>
        {bundle.status === 'ready' ? (
          <AtlasMapView
            bundle={bundle.bundle}
            index={bundle.index}
            region={region}
            theme={theme}
            lang={lang}
            hiddenOperatorIds={hidden}
            selection={near === undefined ? {} : { stationId: near }}
            onStatus={(status) => {
              if (status === 'error') {
                setMapFailed(true);
              }
            }}
            onPick={(pick) => {
              if (pick.kind !== 'line') {
                onCandidates([pick]);
              }
            }}
          />
        ) : (
          <p role="status">{loadingLabel}</p>
        )}
      </Suspense>
    </section>
  );
}

export function candidateStationIds(
  candidates: readonly RouteMapCandidate[],
  index: RoutePlaces['index'],
): SkId<'station'>[] {
  if (index === null) {
    return [];
  }
  const ids = candidates.flatMap((candidate) =>
    candidate.kind === 'station'
      ? [candidate.id]
      : (index.complexes.get(candidate.id)?.stationIds ?? []),
  );
  return [...new Set(ids)].filter((id) => index.stations.has(id));
}

export function MapEndpointPicker({
  Surface,
  surface,
  places,
  copy,
  endpointCopy,
  onConfirm,
  headingId,
}: {
  Surface: ComponentType<RouteMapSurfaceProps>;
  surface: Omit<RouteMapSurfaceProps, 'onCandidates'>;
  places: RoutePlaces;
  copy: RouteCopy;
  endpointCopy: RouteEndpointCopy;
  onConfirm: (id: SkId<'station'>) => void;
  headingId: string;
}) {
  const [candidates, setCandidates] = useState<readonly RouteMapCandidate[]>([]);
  const [picked, setPicked] = useState<SkId<'station'> | null>(null);
  const choicesRef = useRef<HTMLFieldSetElement>(null);
  const ids = candidateStationIds(candidates, places.index);
  const selected =
    ids.length === 1 ? ids[0] : picked != null && ids.includes(picked) ? picked : undefined;
  return (
    <section
      className={styles.pickPane}
      data-map-pick={surface.endpoint}
      aria-labelledby={headingId}
    >
      <div className={styles.pickHead}>
        <h3 id={headingId} tabIndex={-1} className={styles.heading}>
          {surface.label}
        </h3>
        <button
          type="button"
          className={styles.button}
          onClick={surface.onCancel}
          data-map-cancel=""
        >
          {endpointCopy.cancel}
        </button>
      </div>
      <p className={styles.muted}>{endpointCopy.hint}</p>
      <Surface
        {...surface}
        onCandidates={(next) => {
          setCandidates(next);
          setPicked(null);
          // The fieldset stays mounted so pointer and keyboard can both continue at the choices.
          choicesRef.current?.focus();
        }}
      />
      <fieldset ref={choicesRef} tabIndex={-1} className={styles.pickChoices}>
        <legend>{endpointCopy.candidates}</legend>
        <div className={styles.pickChoiceList}>
          {ids.map((id) => {
            const place = describePlace(places, id, surface.lang, copy.picker);
            return (
              <label key={id} className={styles.pickChoice}>
                <input
                  type="radio"
                  name={headingId}
                  value={id}
                  checked={id === selected}
                  onChange={() => setPicked(id)}
                />
                <span>
                  <strong>{place?.title ?? id}</strong>
                  <small>{place?.meta}</small>
                </span>
              </label>
            );
          })}
        </div>
        {ids.length === 0 ? (
          <p className={styles.muted} role="status">
            {candidates.length ? endpointCopy.noMatch : endpointCopy.awaiting}
          </p>
        ) : null}
        <button
          type="button"
          className={styles.primaryButton}
          disabled={selected === undefined}
          data-map-confirm=""
          onClick={() => {
            if (selected !== undefined) {
              onConfirm(selected);
            }
          }}
        >
          {endpointCopy.confirm}
        </button>
      </fieldset>
    </section>
  );
}
