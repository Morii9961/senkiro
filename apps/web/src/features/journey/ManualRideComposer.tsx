import {
  type ConfirmJourneyRidesInput,
  type JourneyRideInput,
  type Locale,
  type RailLine,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useMemo, useRef, useState } from 'react';
import {
  RailLineSymbol,
  StationNumberMarks,
  stationNumbersFor,
} from '../official-symbols/rail-marks.tsx';
import { ROUTE_COPY } from '../route/route-messages.ts';
import { formatHeadway } from '../route/route-query.ts';
import type { JourneyVehicleSummary } from './JourneyTimeline.tsx';
import type { RouteDraftReview } from './JourneyWorkspace.tsx';
import styles from './journey.module.css';
import { JOURNEY_MESSAGES } from './journey-messages.ts';
import {
  allocateConfirmationSession,
  analyzeSegmentSelection,
  buildEditedRideLeg,
  buildManualRideLeg,
  buildReviewedRideLeg,
  computeConfirmationContentFingerprint,
  draftsToReviewLegs,
  isValidIsoDate,
  listLineOrderedSegments,
  type ReviewLegItem,
  stampConfirmationInput,
  type TravelDirection,
} from './manual-segment-builder.ts';
import { RIDE_ENTRY_COPY } from './ride-entry-copy.ts';

export interface ManualRideComposerProps {
  readonly trackGraph: TrackGraph;
  readonly vehicles: readonly JourneyVehicleSummary[];
  readonly lang: Locale;
  readonly busy: boolean;
  readonly initialDate?: string;
  readonly initialLineId?: SkId<'line'> | null;
  readonly editingEntry?: JourneyRideInput | null;
  readonly initialRouteDrafts?: RouteDraftReview | null;
  readonly onConfirmRides: (input: ConfirmJourneyRidesInput) => Promise<boolean>;
  readonly onSaveEdit: (input: JourneyRideInput) => Promise<boolean>;
  readonly onSwitchToManual?: () => void;
  readonly onCancel: () => void;
}

function stationLabel(graph: TrackGraph, id: SkId<'station'>, lang: Locale): string {
  const s = graph.stations.find((item) => item.id === id);
  return s ? resolveLocalizedName(s.names, lang).text : id;
}

/** Verified number of a station on one line, for its badge (none when not on record). */
function numbersOn(graph: TrackGraph, stationId: SkId<'station'>, line: RailLine | undefined) {
  const station = graph.stations.find((item) => item.id === stationId);
  return station === undefined || line === undefined
    ? []
    : stationNumbersFor(station, [line], [line.id]);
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
  initialLineId = null,
  editingEntry = null,
  initialRouteDrafts = null,
  onConfirmRides,
  onSaveEdit,
  onSwitchToManual,
  onCancel,
}: ManualRideComposerProps) {
  const m = JOURNEY_MESSAGES[lang].composer;
  const quoteCopy = RIDE_ENTRY_COPY[lang];
  const isEditing = editingEntry !== null;
  const isReviewMode = initialRouteDrafts !== null && !isEditing;

  const defaultLineId =
    editingEntry?.ride.lineId ??
    trackGraph.lines.find(({ id }) => id === initialLineId)?.id ??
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
  const [routeGeometryEdited, setRouteGeometryEdited] = useState(false);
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
  const [legErrors, setLegErrors] = useState<Record<string, string>>({});

  // Route multi-leg review + missing-segments backfill state
  const [reviewLegs, setReviewLegs] = useState<ReviewLegItem[]>(() =>
    initialRouteDrafts
      ? [
          ...draftsToReviewLegs(
            initialRouteDrafts.drafts,
            initialRouteDrafts.skipped,
            initialRouteDrafts.routeLegs,
          ),
        ]
      : [],
  );
  const [backfillTargetKey, setBackfillTargetKey] = useState<string | null>(null);

  // Double-click and retry safety: cache the exact stamped payload by logical content fingerprint
  // so retrying after a lost receipt submits the exact same confirmationKey, rideIds & timestamps.
  const pendingConfirmRef = useRef<{
    fingerprint: string;
    input: ConfirmJourneyRidesInput;
  } | null>(null);
  const submittingRef = useRef(false);

  const orderedLineSegments = useMemo(
    () => listLineOrderedSegments(trackGraph, selectedLineId),
    [trackGraph, selectedLineId],
  );
  const selectedLine = trackGraph.lines.find((line) => line.id === selectedLineId);

  const analysis = useMemo(
    () => analyzeSegmentSelection(trackGraph, selectedSegmentIds, direction, selectedLineId),
    [trackGraph, selectedSegmentIds, direction, selectedLineId],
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
    setRouteGeometryEdited(true);
    setSelectedSegmentIds((prev) =>
      prev.includes(segId) ? prev.filter((id) => id !== segId) : [...prev, segId],
    );
  };

  const handleLineChange = (nextLineId: SkId<'line'>) => {
    setSelectedLineId(nextLineId);
    setSelectedSegmentIds([]);
    setRouteGeometryEdited(true);
    setValidationError(null);
  };

  const executeAtomicConfirmation = async (templateLegs: readonly JourneyRideInput[]) => {
    if (templateLegs.length === 0) {
      setValidationError(m.allSkippedWarning);
      return;
    }
    const fingerprint = computeConfirmationContentFingerprint(travelDate, templateLegs);
    let payload: ConfirmJourneyRidesInput;
    if (pendingConfirmRef.current?.fingerprint === fingerprint) {
      payload = pendingConfirmRef.current.input;
    } else {
      const session = allocateConfirmationSession(templateLegs.length);
      const nowIso = new Date().toISOString();
      payload = stampConfirmationInput(session, travelDate, templateLegs, nowIso);
      pendingConfirmRef.current = { fingerprint, input: payload };
    }

    submittingRef.current = true;
    try {
      const ok = await onConfirmRides(payload);
      if (ok) {
        pendingConfirmRef.current = null;
      }
    } finally {
      submittingRef.current = false;
    }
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
    if ((!isEditing || routeGeometryEdited) && selectedSegmentIds.length === 0) {
      setValidationError(m.emptySegmentsError);
      return;
    }

    const chosenVehicle = vehicleSeriesId ? (vehicleSeriesId as SkId<'vehicle'>) : null;

    if (isEditing && editingEntry) {
      const built = buildEditedRideLeg({
        graph: trackGraph,
        existingEntry: editingEntry,
        routeGeometryEdited,
        travelDate,
        selectedSegmentIds,
        direction,
        primaryLineId: selectedLineId,
        vehicleSeriesId: chosenVehicle,
        farePaidYen: parsedFare.value,
        notes,
      });
      if (!built.ok) {
        setValidationError(
          built.reason === 'non-contiguous'
            ? formatTemplate(m.nonContiguousWarning, { chains: String(analysis.chains.length) })
            : m.reasonLabels[built.reason],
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

    if (chainsToSubmit.length === 0) {
      setValidationError(m.emptySegmentsError);
      return;
    }

    const templateRideId = 'sk:ride:kansai:template' as SkId<'ride'>;
    const templateTimestamp = '1970-01-01T00:00:00.000Z';
    const templateLegs: JourneyRideInput[] = [];
    for (const [idx, segIds] of chainsToSubmit.entries()) {
      const built = buildManualRideLeg({
        graph: trackGraph,
        rideId: templateRideId,
        travelDate,
        selectedSegmentIds: segIds,
        direction,
        primaryLineId: selectedLineId,
        vehicleSeriesId: chosenVehicle,
        farePaidYen: idx === 0 ? parsedFare.value : null,
        notes,
        timestamp: templateTimestamp,
      });
      if (!built.ok) {
        setValidationError(
          formatTemplate(m.legErrorSummary, {
            index: String(idx + 1),
            label: lineLabel(trackGraph, selectedLineId, lang),
            reason: m.reasonLabels[built.reason],
          }),
        );
        return;
      }
      templateLegs.push(built.input);
    }

    await executeAtomicConfirmation(templateLegs);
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
              originStationId: analysis.originStationId,
              destinationStationId: analysis.destinationStationId,
              lineId: selectedLineId,
              segmentIds: analysis.orderedSegments.map((s) => s.id),
              direction,
            }
          : leg,
      ),
    );
    setLegErrors((prev) => {
      const next = { ...prev };
      delete next[backfillTargetKey];
      return next;
    });
    setBackfillTargetKey(null);
    setSelectedSegmentIds([]);
    setValidationError(null);
  };

  const setReviewFare = (key: string, raw: string, fromQuote = false) => {
    const trimmed = raw.trim();
    const amount = trimmed === '' ? null : /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
    setLegErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setValidationError(null);
    setReviewLegs((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
              ...item,
              fareInputText: raw,
              farePaidYen: amount,
              externalIds: {
                ...item.externalIds,
                'senkiro:ride-entry:payment':
                  amount === null ? 'unknown' : fromQuote ? 'quote' : 'manual',
              },
            }
          : item,
      ),
    );
  };

  const submitReviewedRouteLegs = async () => {
    if (busy || submittingRef.current) {
      return;
    }
    setValidationError(null);
    setLegErrors({});
    if (!isValidIsoDate(travelDate)) {
      setValidationError(m.invalidDateError);
      return;
    }
    const activeEntries = reviewLegs
      .map((leg, idx) => ({ leg, idx }))
      .filter(({ leg }) => leg.include);
    if (activeEntries.length === 0) {
      setValidationError(m.allSkippedWarning);
      return;
    }

    const templateRideId = 'sk:ride:kansai:template' as SkId<'ride'>;
    const templateTimestamp = '1970-01-01T00:00:00.000Z';
    const nextLegErrors: Record<string, string> = {};
    const templateLegs: JourneyRideInput[] = [];

    for (const { leg, idx } of activeEntries) {
      const legLine = leg.lineId ? trackGraph.lines.find((l) => l.id === leg.lineId) : undefined;
      const legName = legLine
        ? resolveLocalizedName(legLine.names, lang).text
        : (leg.legId ?? `Leg ${idx + 1}`);
      const legLabel =
        leg.originStationId && leg.destinationStationId
          ? `${legName} · ${stationLabel(trackGraph, leg.originStationId, lang)} → ${stationLabel(trackGraph, leg.destinationStationId, lang)}`
          : legName;

      const built = buildReviewedRideLeg({
        graph: trackGraph,
        rideId: templateRideId,
        travelDate,
        leg:
          leg.externalIds['senkiro:ride-entry:payment'] === 'quote' &&
          travelDate !== initialRouteDrafts?.travelDate
            ? {
                ...leg,
                farePaidYen: null,
                externalIds: { ...leg.externalIds, 'senkiro:ride-entry:payment': 'unknown' },
              }
            : leg,
        timestamp: templateTimestamp,
      });
      if (!built.ok) {
        nextLegErrors[leg.key] = formatTemplate(m.legErrorSummary, {
          index: String(idx + 1),
          label: legLabel,
          reason: m.reasonLabels[built.reason],
        });
      } else {
        templateLegs.push(built.input);
      }
    }

    if (Object.keys(nextLegErrors).length > 0 || templateLegs.length !== activeEntries.length) {
      setLegErrors(nextLegErrors);
      const firstErr = Object.values(nextLegErrors)[0];
      setValidationError(firstErr ?? m.allSkippedWarning);
      return;
    }

    await executeAtomicConfirmation(templateLegs);
  };

  const activeReviewLegCount = reviewLegs.filter((leg) => leg.include && !leg.isSynthetic).length;
  const hasSyntheticDrafts = reviewLegs.some((leg) => leg.isSynthetic);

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
        <span className={styles.provenanceBadge}>
          {isEditing && !routeGeometryEdited
            ? m.preservingEvidenceNotice
            : isReviewMode && backfillTargetKey === null
              ? m.reviewDraftsNotice
              : m.selfReportedNotice}
        </span>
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
            const legErr = legErrors[leg.key];
            return (
              <div key={leg.key} className={styles.reviewLegCard} data-review-leg={leg.key}>
                <div className={styles.reviewLegHead}>
                  <strong>
                    #{idx + 1}{' '}
                    {legLine ? <RailLineSymbol line={legLine} lang={lang} /> : (leg.legId ?? 'Leg')}
                  </strong>
                  <div className={styles.reviewBadges}>
                    <span
                      className={leg.isSynthetic ? styles.syntheticBadge : styles.provenanceTag}
                      data-leg-provenance={leg.provenance.dataNature}
                    >
                      {leg.isSynthetic
                        ? m.syntheticBlockedBadge
                        : m.dataNatureLabels[leg.provenance.dataNature]}
                    </span>
                    {isMissing ? (
                      <span className={styles.missingBadge}>{m.missingSegmentsTag}</span>
                    ) : (
                      <span className={styles.metaPill}>{leg.segmentIds.length} seg</span>
                    )}
                  </div>
                </div>

                {leg.originStationId && leg.destinationStationId ? (
                  <div className={styles.reviewEndpoints} data-leg-endpoints={leg.key}>
                    {stationLabel(trackGraph, leg.originStationId, lang)}
                    <StationNumberMarks
                      numbers={numbersOn(trackGraph, leg.originStationId, legLine)}
                      lang={lang}
                      className={styles.stationMarks}
                    />{' '}
                    → {stationLabel(trackGraph, leg.destinationStationId, lang)}
                    <StationNumberMarks
                      numbers={numbersOn(trackGraph, leg.destinationStationId, legLine)}
                      lang={lang}
                      className={styles.stationMarks}
                    />
                  </div>
                ) : null}

                {leg.routeLeg ? (
                  <p className={styles.metaPill}>
                    {leg.routeLeg.headway === null
                      ? formatTemplate(ROUTE_COPY[lang].leg.rideMinutesNoHeadway, {
                          min: String(leg.routeLeg.rideMinutes),
                        })
                      : formatTemplate(ROUTE_COPY[lang].leg.rideMinutes, {
                          min: String(leg.routeLeg.rideMinutes),
                          h: formatHeadway(leg.routeLeg.headway),
                        })}
                  </p>
                ) : null}
                {leg.isSynthetic ? (
                  <p className={styles.warningBanner} data-synthetic-warning={leg.key}>
                    {m.syntheticDisclosure}
                  </p>
                ) : isMissing && !leg.include ? (
                  <div className={styles.reviewActions}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => {
                        setBackfillTargetKey(leg.key);
                        if (leg.lineId) {
                          setSelectedLineId(leg.lineId);
                        }
                        setSelectedSegmentIds([]);
                        setValidationError(null);
                      }}
                    >
                      {m.backfillButton}
                    </button>
                  </div>
                ) : (
                  <div className={styles.reviewLegBody}>
                    {leg.quotedFareYen !== undefined &&
                    travelDate === initialRouteDrafts?.travelDate ? (
                      <div className={styles.entryQuote}>
                        <strong>
                          {quoteCopy.quote} ·{' '}
                          {new Intl.NumberFormat(lang, {
                            style: 'currency',
                            currency: 'JPY',
                          }).format(leg.quotedFareYen)}
                        </strong>
                        <small>{travelDate}</small>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() => setReviewFare(leg.key, String(leg.quotedFareYen), true)}
                        >
                          {quoteCopy.useQuote}
                        </button>
                      </div>
                    ) : null}
                    <label className={styles.inlineField}>
                      <span>{m.fareLabel}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        className={styles.input}
                        value={
                          leg.externalIds['senkiro:ride-entry:payment'] === 'quote' &&
                          travelDate !== initialRouteDrafts?.travelDate
                            ? ''
                            : leg.fareInputText
                        }
                        placeholder={m.farePlaceholder}
                        onChange={(e) => setReviewFare(leg.key, e.target.value)}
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

                {legErr ? (
                  <p className={styles.errorBanner} role="alert" data-leg-error={leg.key}>
                    {legErr}
                  </p>
                ) : null}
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
            {(hasSyntheticDrafts || activeReviewLegCount === 0) && onSwitchToManual ? (
              <button
                type="button"
                className={styles.actionBtn}
                disabled={busy}
                onClick={onSwitchToManual}
              >
                {m.switchToManual}
              </button>
            ) : null}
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
              {selectedLine ? (
                <span className={styles.selectedLineSymbol} data-selected-line-symbol="">
                  <RailLineSymbol line={selectedLine} lang={lang} />
                </span>
              ) : null}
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
                  onClick={() => {
                    setDirection('forward');
                    setRouteGeometryEdited(true);
                  }}
                >
                  {m.forward}
                </button>
                <button
                  type="button"
                  className={styles.toggleBtn}
                  aria-pressed={direction === 'reverse'}
                  onClick={() => {
                    setDirection('reverse');
                    setRouteGeometryEdited(true);
                  }}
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
                onClick={() => {
                  setSelectedSegmentIds(orderedLineSegments.map((s) => s.id));
                  setRouteGeometryEdited(true);
                }}
              >
                {m.selectAll}
              </button>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() => {
                  setSelectedSegmentIds([]);
                  setRouteGeometryEdited(true);
                }}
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
                {isEditing && !routeGeometryEdited && editingEntry
                  ? `${stationLabel(trackGraph, editingEntry.ride.originStationId, lang)} → ${stationLabel(trackGraph, editingEntry.ride.destinationStationId, lang)}`
                  : analysis.originStationId && analysis.destinationStationId
                    ? `${stationLabel(trackGraph, analysis.originStationId, lang)} → ${stationLabel(trackGraph, analysis.destinationStationId, lang)}`
                    : m.unknownEndpoint}
              </strong>
            </div>
            <div className={styles.echoRow}>
              <span>{m.involvedLines}:</span>
              <span className={styles.echoLines}>
                {analysis.lineIds.map((lid) => {
                  const line = trackGraph.lines.find((l) => l.id === lid);
                  return line ? <RailLineSymbol key={lid} line={line} lang={lang} /> : null;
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
                {m.applyBackfill}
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
