import { type JourneySnapshot, resolveLocalizedName, type SkId } from '@senkiro/contracts';
import { ROLLING_STOCK_CATALOG } from '@senkiro/rolling-stock/catalog';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { JOURNEY_WEB } from '../../i18n/journey-web.ts';
import styles from '../../modules/modules.module.css';
import { useShellUi } from '../../state/ui-store.ts';
import { JourneyWorkspace } from './JourneyWorkspace.tsx';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import { WebJourneyStorage } from './WebJourneyStorage.tsx';
import { getWebJourneySession, type WebJourneySession } from './web-journey-session.ts';
import { useWebJourneyState } from './web-journey-state.ts';

const AtlasJourneyPanel = lazy(() =>
  import('../atlas/journey/AtlasJourneyPanel.tsx').then(({ AtlasJourneyPanel }) => ({
    default: AtlasJourneyPanel,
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
            journeyQuery={session.query}
            lang={lang}
            theme={theme}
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
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const routeDrafts = useWebJourneyState((state) => state.routeDrafts);
  const setRouteDrafts = useWebJourneyState((state) => state.setRouteDrafts);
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

  const openFootprint = () => {
    setPanelOpen(true);
    update({ module: 'atlas', view: 'footprint' });
  };
  const openManual = (lineId?: SkId<'line'>) => {
    setRouteDrafts(null);
    update({ module: 'journey', view: 'record', line: lineId });
  };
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
        <>
          <div className={styles.tabs}>
            <span className={styles.tabCurrent} aria-current="true">
              {copy.footprint}
            </span>
            <button
              type="button"
              className={styles.button}
              onClick={() => update({ view: undefined })}
            >
              {copy.backToAtlas}
            </button>
            <button type="button" className={styles.button} onClick={() => openManual(line)}>
              {copy.record}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => update({ module: 'tickets', view: 'museum' })}
            >
              {copy.museum}
            </button>
          </div>
          <AtlasJourneyPanel
            trackGraph={graph}
            snapshot={snapshot}
            lang={lang}
            theme={theme}
            initialLineId={line ?? null}
            onLineChange={(selected) => update({ line: selected ?? undefined }, { replace: true })}
          />
        </>
      ) : view === 'vehicles' ? (
        <>
          <div className={styles.tabs}>
            <button
              type="button"
              className={styles.tab}
              onClick={() => update({ view: undefined })}
            >
              {copy.journey}
            </button>
            <span className={styles.tabCurrent} aria-current="true">
              {copy.vehicles}
            </span>
          </div>
          <VehicleGallery
            catalog={ROLLING_STOCK_CATALOG}
            snapshot={snapshot}
            trackGraph={graph}
            theme={theme}
            lang={lang}
            stageComponent={RollingStockStage}
            busy={assigning}
            selectedSeriesId={vehicle ?? null}
            onSelectSeries={(id) => update({ vehicle: id ?? undefined })}
            onAssignVehicle={assignVehicle}
          />
        </>
      ) : (
        <>
          <div className={styles.tabs}>
            <span className={styles.tabCurrent} aria-current="true">
              {copy.journey}
            </span>
            <button type="button" className={styles.button} onClick={openFootprint}>
              {copy.footprint}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => update({ view: 'vehicles' })}
            >
              {copy.vehicles}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => update({ module: 'tickets', view: 'museum' })}
            >
              {copy.museum}
            </button>
          </div>
          <JourneyWorkspace
            key={view ?? 'log'}
            snapshot={snapshot}
            trackGraph={graph}
            vehicles={ROLLING_STOCK_CATALOG}
            lang={lang}
            callbacks={access}
            onRefresh={refresh}
            initialComposerOpen={view === 'record'}
            initialRouteDrafts={routeDrafts}
            initialLineId={line ?? null}
            initialDate={date ?? query.catalogDate}
            onDraftResolved={() => setRouteDrafts(null)}
            onInspectVehicle={(id) => update({ view: 'vehicles', vehicle: id })}
          />
          <WebJourneyStorage session={session} lang={lang} onRestored={refresh} />
        </>
      )}
    </div>
  );
}
