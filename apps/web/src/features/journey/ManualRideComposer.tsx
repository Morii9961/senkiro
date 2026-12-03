import {
  type ConfirmJourneyRidesInput,
  type JourneyRideInput,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { formatTemplate, LineBadge } from '@senkiro/ui-kit';
import { useMemo, useRef, useState } from 'react';
import type { RideDraft } from '../route/ride-draft.ts';
import type { JourneyVehicleSummary } from './JourneyTimeline.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import {
  allocateConfirmationSession,
  analyzeSegmentSelection,
  buildManualRideLeg,
  type ConfirmationSession,
  draftsToReviewLegs,
  isValidIsoDate,
  listLineOrderedSegments,
  type ReviewLegItem,
  type TravelDirection,
} from './manual-segment-builder.ts';

export interface ManualRideComposerProps {
  readonly trackGraph: TrackGraph;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly lang: Locale;
  readonly busy: boolean;
  readonly initialDate?: string;
  readonly editingEntry?: JourneyRideInput | null;
  readonly initialRouteDrafts?: {
    readonly drafts: readonly RideDraft[];
    readonly skipped: readonly { legId: string; reason: 'missing-segments' }[];
    readonly travelDate: string;
  } | null;
  readonly onConfirmRides: (input: ConfirmJourneyRidesInput) => Promise<boolean>;
  readonly onSaveEdit: (input: JourneyRideInput) => Promise<boolean>;
  readonly onCancel: () => void;
}

function stationLabel(graph: TrackGraph, id: SkId<'station'>, lang: Locale): string {
  const s = graph.stations.find((item) => item.id === id);
  return s ? resolveLocalizedName(s.names, lang).text : id;
}

function lineLabel(graph: TrackGraph, id: SkId<'line'>, lang: Locale): string {
  const line = graph.lines.find((item) => item.id === id);
  return line ? resolveLocalizedName(line.names, lang).text : id;
}

export function ManualRideComposer({
  trackGraph,
  vehicles,
  lang,
  busy,
  initialDate = '2026-12-03',
  editingEntry = null,
  initialRouteDrafts = null,
  onConfirmRides,
  onSaveEdit,
  onCancel,
}: ManualRideComposerProps) {
  const m = JOURNEY_MESSAGES[lang].composer;
  const isEditing = editingEntry !== null;
  const isReviewMode = initialRouteDrafts !== null && !isEditing;

  const defaultLineId =
    editingEntry?.ride.lineId ??
    trackGraph.lines[0]?.id ??
    ('sk:line:kansai:jr-west-kyoto' as SkId<'line'>);

  const [travelDate, setTravelDate] = useState(
    editingEntry?.ride.travelDate ?? initialRouteDrafts?.travelDate ?? initialDate,
  );
  const [selectedLineId, setSelectedLineId] = useState<SkId<'line'>>(defaultLineId);
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<SkId<'segment'>[]>(
    editingEntry ? [...editingEntry.ride.segmentIds] : [],
  );
  const [direction, setDirection] = useState<TravelDirection>(
    editingEntry?.segments[0]?.direction === 'reverse' ? 'reverse' : 'forward',
  );
  const [fareText, setFareText] = useState(
    editingEntry?.ride.farePaidYen !== undefined && editingEntry.ride.farePaidYen !== null
      ? String(editingEntry.ride.farePaidYen)
      : '',
  );
  const [vehicleSeriesId, setVehicleSeriesId] = useState<string>(
    editingEntry?.ride.vehicleSeriesId ?? '',
  );
  const [notes, setNotes] = useState(editingEntry?.ride.notes ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Route multi-leg review + missing-segments backfill state
  const [reviewLegs, setReviewLegs] = useState<ReviewLegItem[]>(() =>
    initialRouteDrafts
      ? [...draftsToReviewLegs(initialRouteDrafts.drafts, initialRouteDrafts.skipped)]
      : [],
  );
  const [backfillTargetKey, setBackfillTargetKey] = useState<string | null>(null);

  // Double-click and retry safety: keep one confirmation session per confirmation attempt
  const sessionRef = useRef<ConfirmationSession | null>(null);
  const submittingRef = useRef(false);

  const orderedLineSegments = useMemo(
    () => listLineOrderedSegments(trackGraph, selectedLineId),
    [trackGraph, selectedLineId],
  );

  const analysis = useMemo(
    () => analyzeSegmentSelection(trackGraph, selectedSegmentIds, direction),
    [trackGraph, selectedSegmentIds, direction],
  );

  const parseFare = (): { ok: true; value: number | null } | { ok: false } => {
    const trimmed = fareText.trim();
    if (trimmed === '') {
      return { ok: true, value: null };
    }
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false };
    }
    return { ok: true, value: Number(trimmed) };
  };

  const toggleSegment = (segId: SkId<'segment'>) => {
    setValidationError(null);
    setSelectedSegmentIds((prev) =>
      prev.includes(segId) ? prev.filter((id) => id !== segId) : [...prev, segId],
    );
  };

  const handleLineChange = (nextLineId: SkId<'line'>) => {
    setSelectedLineId(nextLineId);
    setSelectedSegmentIds([]);
    setValidationError(null);
  };

  const submitManualOrSplit = async (splitChains: boolean) => {
    if (busy || submittingRef.current) {
      return;
    }
    setValidationError(null);
    if (!isValidIsoDate(travelDate)) {
      setValidationError(m.invalidDateError);
      return;
    }
    const parsedFare = parseFare();
    if (!parsedFare.ok) {
      setValidationError(m.invalidFareError);
      return;
    }
    if (selectedSegmentIds.length === 0) {
      setValidationError(m.emptySegmentsError);
      return;
    }

    const chosenVehicle = vehicleSeriesId ? (vehicleSeriesId as SkId<'vehicle'>) : null;

    if (isEditing && editingEntry) {
      const built = buildManualRideLeg({
        graph: trackGraph,
        rideId: editingEntry.ride.id,
        travelDate,
        selectedSegmentIds,
        direction,
        primaryLineId: selectedLineId,
        vehicleSeriesId: chosenVehicle,
        farePaidYen: parsedFare.value,
        notes,
        existingRide: editingEntry.ride,
      });
      if (!built.ok) {
        setValidationError(
          built.reason === 'non-contiguous'
            ? formatTemplate(m.nonContiguousWarning, { chains: String(analysis.chains.length) })
            : m.emptySegmentsError,
        );
        return;
      }
      submittingRef.current = true;
      try {
        await onSaveEdit(built.input);
      } finally {
        submittingRef.current = false;
      }
      return;
    }

    if (!analysis.contiguous && !splitChains) {
      setValidationError(
        formatTemplate(m.nonContiguousWarning, { chains: String(analysis.chains.length) }),
      );
      return;
    }

    const chainsToSubmit = analysis.contiguous
      ? [analysis.orderedSegments.map((s) => s.id)]
      : analysis.chains.map((chain) => chain.map((s) => s.id));

    if (!sessionRef.current || sessionRef.current.rideIds.length !== chainsToSubmit.length) {
      sessionRef.current = allocateConfirmationSession(chainsToSubmit.length);
    }
    const session = sessionRef.current;

    const legs: JourneyRideInput[] = [];
    for (const [idx, segIds] of chainsToSubmit.entries()) {
      const rideId = session.rideIds[idx];
      if (!rideId) {
        continue;
      }
      const built = buildManualRideLeg({
        graph: trackGraph,
        rideId,
        travelDate,
        selectedSegmentIds: segIds,
        direction,
        primaryLineId: selectedLineId,
        vehicleSeriesId: chosenVehicle,
        farePaidYen: idx === 0 ? parsedFare.value : null,
        notes,
      });
      if (built.ok) {
        legs.push(built.input);
      }
    }

    const firstLeg = legs[0];
    if (!firstLeg) {
      setValidationError(m.emptySegmentsError);
      return;
    }
    submittingRef.current = true;
    try {
      const ok = await onConfirmRides({
        confirmationKey: session.confirmationKey,
        travelDate,
        legs: [firstLeg, ...legs.slice(1)],
      });
      if (ok) {
        sessionRef.current = null;
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const applyBackfillToLeg = () => {
    if (!backfillTargetKey || !analysis.contiguous || analysis.orderedSegments.length === 0) {
      setValidationError(m.emptySegmentsError);
      return;
    }
    setReviewLegs((prev) =>
      prev.map((leg) =>
        leg.key === backfillTargetKey
          ? {
              ...leg,
              include: true,
              lineId: selectedLineId,
              segmentIds: analysis.orderedSegments.map((s) => s.id),
              direction,
            }
          : leg,
      ),
    );
    setBackfillTargetKey(null);
    setSelectedSegmentIds([]);
    setValidationError(null);
  };

  const submitReviewedRouteLegs = async () => {
    if (busy || submittingRef.current) {
      return;
    }
    setValidationError(null);
    if (!isValidIsoDate(travelDate)) {
      setValidationError(m.invalidDateError);
      return;
    }
    const activeLegs = reviewLegs.filter((leg) => leg.include && leg.segmentIds.length > 0);
    if (activeLegs.length === 0) {
      setValidationError(m.allSkippedWarning);
      return;
    }

    if (!sessionRef.current || sessionRef.current.rideIds.length !== activeLegs.length) {
      sessionRef.current = allocateConfirmationSession(activeLegs.length);
    }
    const session = sessionRef.current;

    const builtLegs: JourneyRideInput[] = [];
    for (const [idx, leg] of activeLegs.entries()) {
      const rideId = session.rideIds[idx];
      if (!rideId) {
        continue;
      }
      const res = buildManualRideLeg({
        graph: trackGraph,
        rideId,
        travelDate,
        selectedSegmentIds: leg.segmentIds,
        direction: leg.direction,
        primaryLineId: leg.lineId,
        vehicleSeriesId: leg.vehicleSeriesId,
        trainNumber: leg.trainNumber,
        farePaidYen: leg.farePaidYen,
        notes: leg.notes,
      });
      if (res.ok) {
        builtLegs.push(res.input);
      }
    }

    const first = builtLegs[0];
    if (!first) {
      setValidationError(m.allSkippedWarning);
      return;
    }
    submittingRef.current = true;
    try {
      const ok = await onConfirmRides({
        confirmationKey: session.confirmationKey,
        travelDate,
        legs: [first, ...builtLegs.slice(1)],
      });
      if (ok) {
        sessionRef.current = null;
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const activeReviewLegCount = reviewLegs.filter(
    (leg) => leg.include && leg.segmentIds.length > 0,
  ).length;

  return (
    <section className={styles.composerCard} data-manual-composer="">
      <div className={styles.composerHeader}>
        <h3 className={styles.sectionHeading}>
          {isEditing
            ? JOURNEY_MESSAGES[lang].editRideTitle
            : isReviewMode
              ? JOURNEY_MESSAGES[lang].reviewDraftsTitle
              : JOURNEY_MESSAGES[lang].addManualRide}
        </h3>
        <span className={styles.provenanceBadge}>{m.selfReportedNotice}</span>
      </div>

      <div className={styles.formRow}>
        <label className={styles.field}>
          <span>{m.dateLabel}</span>
          <input
            type="date"
            className={styles.input}
            value={travelDate}
            onChange={(e) => {
              setTravelDate(e.target.value);
              setValidationError(null);
            }}
          />
        </label>
      </div>

      {isReviewMode && backfillTargetKey === null ? (
        <div className={styles.reviewList}>
          {reviewLegs.map((leg, idx) => {
            const isMissing = leg.segmentIds.length === 0;
            const legLine = leg.lineId
              ? trackGraph.lines.find((l) => l.id === leg.lineId)
              : undefined;
            return (
              <div key={leg.key} className={styles.reviewLegCard} data-review-leg={leg.key}>
                <div className={styles.reviewLegHead}>
                  <strong>
                    #{idx + 1}{' '}
                    {legLine
                      ? resolveLocalizedName(legLine.names, lang).text
                      : (leg.legId ?? 'Leg')}
                  </strong>
                  {isMissing ? (
                    <span className={styles.missingBadge}>{m.missingSegmentsTag}</span>
                  ) : (
                    <span className={styles.metaPill}>{leg.segmentIds.length} seg</span>
                  )}
                </div>

                {isMissing ? (
                  <div className={styles.reviewActions}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => {
                        setBackfillTargetKey(leg.key);
                        setSelectedSegmentIds([]);
                      }}
                    >
                      {m.backfillButton}
                    </button>
                  </div>
                ) : (
                  <div className={styles.reviewLegBody}>
                    <label className={styles.inlineField}>
                      <span>{m.fareLabel}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        className={styles.input}
                        value={leg.farePaidYen === null ? '' : String(leg.farePaidYen)}
                        placeholder={m.farePlaceholder}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const nextFare =
                            raw === '' ? null : /^\d+$/.test(raw) ? Number(raw) : leg.farePaidYen;
                          setReviewLegs((prev) =>
                            prev.map((item) =>
                              item.key === leg.key ? { ...item, farePaidYen: nextFare } : item,
                            ),
                          );
                        }}
                      />
                    </label>
                    <label className={styles.inlineField}>
                      <span>{m.vehicleLabel}</span>
                      <select
                        className={styles.input}
                        value={leg.vehicleSeriesId ?? ''}
                        onChange={(e) => {
                          const nextVal = e.target.value
                            ? (e.target.value as SkId<'vehicle'>)
                            : null;
                          setReviewLegs((prev) =>
                            prev.map((item) =>
                              item.key === leg.key ? { ...item, vehicleSeriesId: nextVal } : item,
                            ),
                          );
                        }}
                      >
                        <option value="">{m.vehicleNone}</option>
                        {vehicles.map((v) => (
                          <option key={v.id} value={v.id}>
                            {resolveLocalizedName(v.names, lang).text}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      aria-pressed={leg.include}
                      onClick={() =>
                        setReviewLegs((prev) =>
                          prev.map((item) =>
                            item.key === leg.key ? { ...item, include: !item.include } : item,
                          ),
                        )
                      }
                    >
                      {leg.include ? m.includeLeg : m.skipLeg}
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {activeReviewLegCount === 0 ? (
            <p className={styles.errorBanner} role="alert">
              {m.allSkippedWarning}
            </p>
          ) : null}

          {validationError ? (
            <p className={styles.errorBanner} role="alert">
              {validationError}
            </p>
          ) : null}

          <div className={styles.composerActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy || activeReviewLegCount === 0}
              onClick={submitReviewedRouteLegs}
            >
              {busy ? m.saving : m.confirmSave}
            </button>
            <button type="button" className={styles.actionBtn} disabled={busy} onClick={onCancel}>
              {m.cancel}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>{m.lineLabel}</span>
              <select
                className={styles.input}
                value={selectedLineId}
                onChange={(e) => handleLineChange(e.target.value as SkId<'line'>)}
              >
                {trackGraph.lines.map((line) => (
                  <option key={line.id} value={line.id}>
                    {resolveLocalizedName(line.names, lang).text}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.field}>
              <span>{m.directionLabel}</span>
              <fieldset
                className={`${styles.fieldsetReset} ${styles.directionGroup}`}
                aria-label={m.directionLabel}
              >
                <button
                  type="button"
                  className={styles.toggleBtn}
                  aria-pressed={direction === 'forward'}
                  onClick={() => setDirection('forward')}
                >
                  {m.forward}
                </button>
                <button
                  type="button"
                  className={styles.toggleBtn}
                  aria-pressed={direction === 'reverse'}
                  onClick={() => setDirection('reverse')}
                >
                  {m.reverse}
                </button>
              </fieldset>
            </div>
          </div>

          <div className={styles.segmentPickerHeader}>
            <span className={styles.fieldLabel}>{m.segmentsLabel}</span>
            <div className={styles.segmentTools}>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() => setSelectedSegmentIds(orderedLineSegments.map((s) => s.id))}
              >
                {m.selectAll}
              </button>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() => setSelectedSegmentIds([])}
              >
                {m.clearAll}
              </button>
            </div>
          </div>

          <fieldset
            className={`${styles.fieldsetReset} ${styles.segmentList}`}
            aria-label={m.segmentsLabel}
          >
            {orderedLineSegments.map((seg) => {
              const checked = selectedSegmentIds.includes(seg.id);
              const fromName = stationLabel(trackGraph, seg.fromStationId, lang);
              const toName = stationLabel(trackGraph, seg.toStationId, lang);
              return (
                <label
                  key={seg.id}
                  className={`${styles.segmentOption} ${checked ? styles.segmentOptionChecked : ''}`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggleSegment(seg.id)} />
                  <span className={styles.segmentStations}>
                    {direction === 'reverse'
                      ? `${toName} → ${fromName}`
                      : `${fromName} → ${toName}`}
                  </span>
                  <span className={styles.segmentKm}>
                    {seg.operatingKm === null ? 'km ?' : `${seg.operatingKm.toFixed(1)} km`}
                  </span>
                </label>
              );
            })}
          </fieldset>

          {/* Live summary echo */}
          <div className={styles.echoCard} data-entry-echo="">
            <div className={styles.echoRow}>
              <span>{m.originToDest}:</span>
              <strong>
                {analysis.originStationId && analysis.destinationStationId
                  ? `${stationLabel(trackGraph, analysis.originStationId, lang)} → ${stationLabel(trackGraph, analysis.destinationStationId, lang)}`
                  : m.unknownEndpoint}
              </strong>
            </div>
            <div className={styles.echoRow}>
              <span>{m.involvedLines}:</span>
              <span className={styles.echoLines}>
                {analysis.lineIds.map((lid) => {
                  const line = trackGraph.lines.find((l) => l.id === lid);
                  return line ? (
                    <LineBadge
                      key={lid}
                      lineName={lineLabel(trackGraph, lid, lang)}
                      color={line.color ?? '#4f5662'}
                      prefix={line.stationCodePrefix}
                      lang={lang}
                      size="sm"
                    />
                  ) : null;
                })}
              </span>
            </div>
            <div className={styles.echoRow}>
              <span>{direction === 'reverse' ? m.reverse : m.forward}:</span>
              <span>
                {selectedSegmentIds.length} seg · {analysis.knownKm.toFixed(1)} km
                {analysis.unknownKmCount > 0 ? ` (+${analysis.unknownKmCount} km ?)` : ''}
              </span>
            </div>
          </div>

          {selectedSegmentIds.length > 0 && !analysis.contiguous ? (
            <div className={styles.warningBanner} role="status">
              <p>
                {formatTemplate(m.nonContiguousWarning, {
                  chains: String(analysis.chains.length),
                })}
              </p>
              {!isEditing && !backfillTargetKey ? (
                <button
                  type="button"
                  className={styles.actionBtn}
                  disabled={busy}
                  onClick={() => submitManualOrSplit(true)}
                >
                  {formatTemplate(m.splitIntoLegs, { chains: String(analysis.chains.length) })}
                </button>
              ) : null}
            </div>
          ) : null}

          {!backfillTargetKey ? (
            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span>{m.fareLabel}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  className={styles.input}
                  value={fareText}
                  placeholder={m.farePlaceholder}
                  onChange={(e) => {
                    setFareText(e.target.value);
                    setValidationError(null);
                  }}
                />
                {fareText.trim() === '0' ? (
                  <span className={styles.hintText}>{m.fareFreeHint}</span>
                ) : null}
              </label>

              <label className={styles.field}>
                <span>{m.vehicleLabel}</span>
                <select
                  className={styles.input}
                  value={vehicleSeriesId}
                  onChange={(e) => setVehicleSeriesId(e.target.value)}
                >
                  <option value="">{m.vehicleNone}</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {resolveLocalizedName(v.names, lang).text}
                    </option>
                  ))}
                </select>
                <span className={styles.hintText}>{m.vehiclePreviewHint}</span>
              </label>
            </div>
          ) : null}

          {!backfillTargetKey ? (
            <label className={styles.field}>
              <span>{m.notesLabel}</span>
              <input
                type="text"
                className={styles.input}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          ) : null}

          {validationError ? (
            <p className={styles.errorBanner} role="alert">
              {validationError}
            </p>
          ) : null}

          <div className={styles.composerActions}>
            {backfillTargetKey ? (
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={busy || !analysis.contiguous || selectedSegmentIds.length === 0}
                onClick={applyBackfillToLeg}
              >
                {m.confirmSave}
              </button>
            ) : (
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={busy}
                onClick={() => submitManualOrSplit(false)}
              >
                {busy ? m.saving : isEditing ? m.saveEdits : m.confirmSave}
              </button>
            )}
            <button
              type="button"
              className={styles.actionBtn}
              disabled={busy}
              onClick={() => {
                if (backfillTargetKey) {
                  setBackfillTargetKey(null);
                } else {
                  onCancel();
                }
              }}
            >
              {m.cancel}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
