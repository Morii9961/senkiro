import type {
  ConfirmJourneyRidesInput,
  JourneyAccess,
  JourneyRideInput,
  JourneySnapshot,
  Locale,
  RouteRideLeg,
  SkId,
  TrackGraph,
} from '@senkiro/contracts';
import { useState } from 'react';
import type { RideDraft } from '../route/ride-draft.ts';
import { JourneyMetricsBar } from './JourneyMetricsBar.tsx';
import { JourneyTimeline, type JourneyVehicleSummary } from './JourneyTimeline.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import { ManualRideComposer } from './ManualRideComposer.tsx';
import {
  RideEntryComposer,
  RideEntryReviewStage,
  type RideEntryStart,
} from './ride-entry-composer.tsx';
import type { RideEntryDependencies } from './ride-entry-data.ts';

export type JourneyWriteCallbacks = Pick<
  JourneyAccess,
  'confirmRides' | 'editRide' | 'undoRide' | 'deleteRide'
>;

export interface RouteDraftReview {
  readonly drafts: readonly RideDraft[];
  readonly skipped: readonly { legId: string; reason: 'missing-segments' }[];
  readonly travelDate: string;
  readonly routeLegs?: readonly RouteRideLeg[];
}

export interface JourneyWorkspaceProps {
  readonly snapshot: JourneySnapshot;
  readonly trackGraph: TrackGraph;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly lang: Locale;
  readonly callbacks: JourneyWriteCallbacks;
  readonly onRefresh: () => Promise<void> | void;
  readonly initialComposerOpen?: boolean;
  readonly initialRouteDrafts?: RouteDraftReview | null;
  readonly initialLineId?: SkId<'line'> | null;
  readonly initialDate?: string;
  readonly initialEndpoints?: RideEntryStart;
  readonly rideEntryDependencies?: RideEntryDependencies;
  readonly onDraftResolved?: () => void;
  readonly selectedRideId?: SkId<'ride'> | null;
  readonly onSelectRide?: (entry: JourneyRideInput) => void;
  readonly onInspectVehicle?: (vehicleSeriesId: SkId<'vehicle'>) => void;
}

export function JourneyWorkspace({
  snapshot,
  trackGraph,
  vehicles,
  lang,
  callbacks,
  onRefresh,
  initialComposerOpen = false,
  initialRouteDrafts = null,
  initialLineId = null,
  initialDate = snapshot.query.catalogDate,
  initialEndpoints,
  rideEntryDependencies,
  onDraftResolved,
  selectedRideId = null,
  onSelectRide,
  onInspectVehicle,
}: JourneyWorkspaceProps) {
  const m = JOURNEY_MESSAGES[lang];
  const [composerOpen, setComposerOpen] = useState(
    initialComposerOpen || initialRouteDrafts !== null,
  );
  const [editingEntry, setEditingEntry] = useState<JourneyRideInput | null>(null);
  const [routeDrafts, setRouteDrafts] = useState(initialRouteDrafts);
  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleConfirmRides = async (input: ConfirmJourneyRidesInput): Promise<boolean> => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await callbacks.confirmRides(input);
      if (!res.ok) {
        setErrorBanner(m.failures[res.code]);
        return false;
      }
      await onRefresh();
      setComposerOpen(false);
      setRouteDrafts(null);
      onDraftResolved?.();
      return true;
    } catch {
      setErrorBanner(m.failures.STORAGE_FAILURE);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (input: JourneyRideInput): Promise<boolean> => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await callbacks.editRide(input);
      if (!res.ok) {
        setErrorBanner(m.failures[res.code]);
        return false;
      }
      await onRefresh();
      setEditingEntry(null);
      setComposerOpen(false);
      return true;
    } catch {
      setErrorBanner(m.failures.STORAGE_FAILURE);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async (rideId: SkId<'ride'>) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await callbacks.undoRide(rideId);
      if (!res.ok) {
        setErrorBanner(m.failures[res.code]);
        return;
      }
      await onRefresh();
    } catch {
      setErrorBanner(m.failures.STORAGE_FAILURE);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (rideId: SkId<'ride'>) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await callbacks.deleteRide(rideId);
      if (!res.ok) {
        setErrorBanner(m.failures[res.code]);
        return;
      }
      await onRefresh();
    } catch {
      setErrorBanner(m.failures.STORAGE_FAILURE);
    } finally {
      setBusy(false);
    }
  };

  const stationEntryOpen = composerOpen && editingEntry === null && routeDrafts === null;
  const cancelComposer = () => {
    onDraftResolved?.();
    setComposerOpen(false);
    setEditingEntry(null);
    setRouteDrafts(null);
    setErrorBanner(null);
  };

  const draftOrEdit = (
    <ManualRideComposer
      trackGraph={trackGraph}
      vehicles={vehicles}
      lang={lang}
      busy={busy}
      initialDate={initialDate}
      initialLineId={initialLineId}
      editingEntry={editingEntry}
      initialRouteDrafts={routeDrafts}
      onConfirmRides={handleConfirmRides}
      onSaveEdit={handleSaveEdit}
      onSwitchToManual={() => {
        setRouteDrafts(null);
        setEditingEntry(null);
        setErrorBanner(null);
        setComposerOpen(true);
      }}
      onCancel={cancelComposer}
    />
  );

  return (
    <div className={styles.workspace} data-journey-workspace="">
      <header className={styles.workspaceHeader}>
        <h2 className={styles.workspaceTitle}>{m.title}</h2>
        {!composerOpen ? (
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={busy}
            onClick={() => {
              setEditingEntry(null);
              setRouteDrafts(null);
              setErrorBanner(null);
              setComposerOpen(true);
            }}
          >
            {m.addManualRide}
          </button>
        ) : null}
      </header>

      <JourneyMetricsBar snapshot={snapshot} lang={lang} />

      {errorBanner && !stationEntryOpen ? (
        <div className={styles.errorBanner} role="alert" data-journey-error="">
          {errorBanner}
        </div>
      ) : null}

      {stationEntryOpen ? (
        <RideEntryComposer
          trackGraph={trackGraph}
          vehicles={vehicles}
          lang={lang}
          busy={busy}
          date={initialDate}
          initialLineId={initialLineId}
          {...(initialEndpoints ? { initialEndpoints } : {})}
          {...(rideEntryDependencies ? { dependencies: rideEntryDependencies } : {})}
          error={errorBanner}
          onConfirm={handleConfirmRides}
          onCancel={cancelComposer}
        />
      ) : composerOpen ? (
        routeDrafts ? (
          <RideEntryReviewStage>{draftOrEdit}</RideEntryReviewStage>
        ) : (
          draftOrEdit
        )
      ) : null}

      <JourneyTimeline
        entries={snapshot.timeline}
        trackGraph={trackGraph}
        vehicles={vehicles}
        lang={lang}
        busy={busy}
        selectedRideId={selectedRideId}
        {...(onSelectRide ? { onSelectRide } : {})}
        onEditRide={(entry) => {
          setEditingEntry(entry);
          setRouteDrafts(null);
          setErrorBanner(null);
          setComposerOpen(true);
        }}
        onUndoRide={handleUndo}
        onDeleteRide={handleDelete}
        {...(onInspectVehicle ? { onInspectVehicle } : {})}
      />
    </div>
  );
}
