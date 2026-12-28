import { type JourneySnapshot, resolveLocalizedName, type SkId } from '@senkiro/contracts';
import { ROLLING_STOCK_CATALOG } from '@senkiro/rolling-stock/catalog';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { JOURNEY_WEB } from '../../i18n/journey-web.ts';
import styles from '../../modules/modules.module.css';
import { packModelsUrl } from '../../modules/rail-3d/pack-url.ts';
import { useShellSlots } from '../../slots/slots.tsx';
import { installFootprintSeed } from '../atlas/journey/footprint-debug.ts';
import { JourneyWorkspace } from './JourneyWorkspace.tsx';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import type { RideEntryStart } from './ride-entry-composer.tsx';
import { WebJourneyStorage } from './WebJourneyStorage.tsx';
import {
  createRideEntryDependencies,
  getWebJourneySession,
  resolveJourneyFaceContext,
  type WebJourneySession,
} from './web-journey-session.ts';
import { useWebJourneyState } from './web-journey-state.ts';

const FootprintAtlas = lazy(() =>
  import('../atlas/journey/FootprintAtlas.tsx').then(({ FootprintAtlas }) => ({
    default: FootprintAtlas,
  })),
);
const VehicleGallery = lazy(() =>
  import('../vehicles/VehicleGallery.tsx').then(({ VehicleGallery }) => ({
    default: VehicleGallery,
  })),
);
const RollingStockStage = lazy(() =>
  import('@senkiro/rolling-stock').then(({ RollingStockStage }) => ({
    default: RollingStockStage,
  })),
);
const TicketMuseum = lazy(() =>
  import('../tickets-museum/TicketMuseum.tsx').then(({ TicketMuseum }) => ({
    default: TicketMuseum,
  })),
);

/** The same place the 3D world reads its trains from, see `world-source.ts`. */
const trainPacksUrl = () =>
  packModelsUrl(
    `${import.meta.env.BASE_URL}world-3d`,
    window.location.href,
    import.meta.env.VITE_SENKIRO_PACKS_BASE_URL || import.meta.env.VITE_SENKIRO_PACK_BASE_URL,
  );

export function WebJourneyViews() {
  const { lang, region, theme, view } = useAppSearch();
  const copy = JOURNEY_WEB[lang];
  const [session, setSession] = useState<WebJourneySession | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (region !== 'kansai') {
      return;
    }
    let active = true;
    void getWebJourneySession().then(
      (value) => {
        if (active) {
          setSession(value);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [region]);

  if (region !== 'kansai') {
    return <p className={styles.notice}>{copy.kansaiOnly}</p>;
  }
  if (failed) {
    return (
      <p className={styles.notice} role="alert">
        {copy.storageError}
      </p>
    );
  }
  if (!session) {
    return <p role="status">{copy.loading}</p>;
  }

  return (
    <div data-journey-mode={session.driver.persistenceMode}>
      <Suspense fallback={<p role="status">{copy.loading}</p>}>
        {view === 'museum' ? (
          <TicketMuseum
            access={session.access}
            connectionAccess={session.access}
            journeyQuery={session.query}
            lang={lang}
            theme={theme}
            resolveFaceContext={(candidate) => resolveJourneyFaceContext(session.graph, candidate)}
            stationLabel={(id) => {
              const station = session.graph.stations.find((item) => item.id === id);
              return station ? resolveLocalizedName(station.names, lang).text : id;
            }}
          />
        ) : (
          <JourneyDataViews session={session} />
        )}
      </Suspense>
    </div>
  );
}

function JourneyDataViews({ session }: { session: WebJourneySession }) {
  const { lang, theme, view, vehicle, line, date } = useAppSearch();
  const copy = JOURNEY_WEB[lang];
  const update = useUpdateSearch();
  const routeDrafts = useWebJourneyState((state) => state.routeDrafts);
  const setRouteDrafts = useWebJourneyState((state) => state.setRouteDrafts);
  const setEntryPrefill = useWebJourneyState((state) => state.setEntryPrefill);
  // One-shot context from the page that opened the composer (an Atlas station entry).
  const [prefill] = useState(() => useWebJourneyState.getState().entryPrefill);
  useEffect(() => {
    if (prefill !== null) {
      setEntryPrefill(null);
    }
  }, [prefill, setEntryPrefill]);
  const { routeService } = useShellSlots();
  const rideEntryDependencies = useMemo(
    () => createRideEntryDependencies(routeService),
    [routeService],
  );
  const [snapshot, setSnapshot] = useState<JourneySnapshot | null>(null);
  const [error, setError] = useState('');
  const [assigning, setAssigning] = useState(false);
  const { access, graph, query } = session;

  const readSnapshot = useCallback(() => access.readJourney(query), [access, query]);
  const refresh = async () => {
    const result = await readSnapshot();
    if (result.ok) {
      setSnapshot(result.value);
      setError('');
    } else {
      setError(JOURNEY_MESSAGES[lang].failures[result.code]);
    }
  };

  // E2E seam (opt-in before load only): seed confirmed rides for the footprint tests.
  useEffect(
    () =>
      installFootprintSeed(access, graph, async () => {
        const result = await readSnapshot();
        if (result.ok) {
          setSnapshot(result.value);
        }
      }),
    [access, graph, readSnapshot],
  );

  useEffect(() => {
    let active = true;
    void readSnapshot().then((result) => {
      if (!active) {
        return;
      }
      if (result.ok) {
        setSnapshot(result.value);
      } else {
        setError(JOURNEY_MESSAGES[lang].failures[result.code]);
      }
    });
    return () => {
      active = false;
    };
  }, [readSnapshot, lang]);

  if (!snapshot) {
    return error ? <p role="alert">{error}</p> : <p role="status">{copy.loading}</p>;
  }

  const initialEndpoints: RideEntryStart | undefined =
    prefill === null ? undefined : { originStationId: prefill.originStationId };
  const assignVehicle = async (rideId: SkId<'ride'>, vehicleSeriesId: SkId<'vehicle'> | null) => {
    const entry = snapshot.timeline.find(({ ride }) => ride.id === rideId);
    if (!entry) {
      return;
    }
    setAssigning(true);
    try {
      const result = await access.editRide({
        ...entry,
        ride: { ...entry.ride, vehicleSeriesId, updatedAt: new Date().toISOString() },
      });
      if (result.ok) {
        await refresh();
      } else {
        setError(JOURNEY_MESSAGES[lang].failures[result.code]);
      }
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className={styles.stack}>
      {error ? (
        <p className={styles.notice} role="alert">
          {error}
        </p>
      ) : null}
      {view === 'footprint' ? (
        // P3.5-W4-S5: the footprint, sized by the shell's pane (full by default, P3.5-W5-S3);
        // its record button logs a ride on the line it is showing.
        <FootprintAtlas
          trackGraph={graph}
          snapshot={snapshot}
          lang={lang}
          theme={theme}
          initialLineId={line ?? null}
          onLineChange={(selected) => update({ line: selected ?? undefined }, { replace: true })}
          onRecord={() => {
            setRouteDrafts(null);
            update({ view: 'record', line });
          }}
        />
      ) : view === 'vehicles' ? (
        <VehicleGallery
          catalog={ROLLING_STOCK_CATALOG}
          snapshot={snapshot}
          trackGraph={graph}
          theme={theme}
          lang={lang}
          stageComponent={RollingStockStage}
          packsUrl={trainPacksUrl()}
          busy={assigning}
          selectedSeriesId={vehicle ?? null}
          onSelectSeries={(id) => update({ vehicle: id ?? undefined })}
          onAssignVehicle={assignVehicle}
        />
      ) : (
        <>
          <JourneyWorkspace
            key={view ?? 'log'}
            snapshot={snapshot}
            trackGraph={graph}
            vehicles={ROLLING_STOCK_CATALOG}
            lang={lang}
            callbacks={access}
            onRefresh={refresh}
            initialComposerOpen={view === 'record' || prefill !== null}
            initialRouteDrafts={routeDrafts}
            initialLineId={prefill?.lineId ?? line ?? null}
            initialDate={date ?? query.catalogDate}
            {...(initialEndpoints ? { initialEndpoints } : {})}
            rideEntryDependencies={rideEntryDependencies}
            onDraftResolved={() => setRouteDrafts(null)}
            onInspectVehicle={(id) => update({ view: 'vehicles', vehicle: id })}
          />
          <WebJourneyStorage session={session} lang={lang} onRestored={refresh} />
        </>
      )}
    </div>
  );
}
