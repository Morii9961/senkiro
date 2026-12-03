import {
  type AppTheme,
  type JourneyRideInput,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { LineBadge, UnknownValue } from '@senkiro/ui-kit';
import { useEffect, useState } from 'react';
import type { VehicleCatalogItem, VehicleStageComponent } from './types.ts';
import styles from './vehicles.module.css';
import { VEHICLES_MESSAGES } from './vehicles-messages.ts';

export interface VehicleDetailPanelProps {
  readonly series: VehicleCatalogItem;
  readonly snapshot: JourneySnapshot;
  readonly trackGraph: TrackGraph;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly stageComponent: VehicleStageComponent;
  readonly busy?: boolean;
  readonly forceFallback?: boolean;
  readonly onAssignVehicle?: (
    rideId: SkId<'ride'>,
    vehicleSeriesId: SkId<'vehicle'> | null,
  ) => Promise<void> | void;
  readonly onBack?: () => void;
}

function stationText(graph: TrackGraph, id: SkId<'station'>, lang: Locale): string {
  const s = graph.stations.find((item) => item.id === id);
  return s ? resolveLocalizedName(s.names, lang).text : id;
}

function rideSummary(entry: JourneyRideInput, graph: TrackGraph, lang: Locale): string {
  const { ride } = entry;
  return `${ride.travelDate} · ${stationText(graph, ride.originStationId, lang)} → ${stationText(graph, ride.destinationStationId, lang)}`;
}

export function VehicleDetailPanel({
  series,
  snapshot,
  trackGraph,
  theme,
  lang,
  stageComponent: StageComponent,
  busy = false,
  forceFallback = false,
  onAssignVehicle,
  onBack,
}: VehicleDetailPanelProps) {
  const m = VEHICLES_MESSAGES[lang];
  const isRidden = snapshot.highlights.vehicleSeriesIds.includes(series.id);
  const [selectedRideId, setSelectedRideId] = useState<string>(snapshot.timeline[0]?.ride.id ?? '');

  useEffect(() => {
    const exists = snapshot.timeline.some((entry) => entry.ride.id === selectedRideId);
    if (!exists) {
      setSelectedRideId(snapshot.timeline[0]?.ride.id ?? '');
    }
  }, [snapshot.timeline, selectedRideId]);

  const selectedEntry = snapshot.timeline.find((e) => e.ride.id === selectedRideId) ?? null;
  const lineById = new Map(trackGraph.lines.map((l) => [l.id, l]));
  const operator = trackGraph.operators.find((o) => o.id === series.operatorId);
  const displayName = resolveLocalizedName(series.names, lang).text;
  const nickname = series.nickname ? resolveLocalizedName(series.nickname, lang).text : null;

  const confidenceLabel =
    series.factConfidence === 'verified'
      ? m.confidenceVerified
      : series.factConfidence === 'representative'
        ? m.confidenceRepresentative
        : m.confidenceUnknown;

  return (
    <article className={styles.detailPanel} data-vehicle-detail={series.id}>
      <div className={styles.detailTopBar}>
        {onBack ? (
          <button type="button" className={styles.secondaryBtn} onClick={onBack}>
            ← {m.backToList}
          </button>
        ) : null}
        <div className={styles.badgeGroup}>
          <span
            className={isRidden ? styles.riddenBadge : styles.unriddenBadge}
            data-ridden-badge=""
          >
            {isRidden ? m.riddenBadge : m.notRiddenBadge}
          </span>
          <span className={styles.confidenceBadge} data-confidence={series.factConfidence}>
            {confidenceLabel}
          </span>
          <span className={styles.modelBadge} data-model-nature={series.modelNature}>
            {series.modelNature === 'verified-dimensions'
              ? m.modelVerifiedDim
              : m.modelRepresentative}
          </span>
        </div>
      </div>

      <header className={styles.detailHeader}>
        <h3 className={styles.detailTitle}>{displayName}</h3>
        {nickname ? <p className={styles.detailSub}>{nickname}</p> : null}
        <p className={styles.detailSummary}>{resolveLocalizedName(series.summary, lang).text}</p>
      </header>

      <StageComponent
        seriesId={series.id}
        theme={theme}
        lang={lang}
        forceFallback={forceFallback}
      />

      {/* Livery swatch strip */}
      <div className={styles.swatchBar}>
        <span className={styles.swatch} style={{ background: series.livery.body }} title="Body" />
        <span
          className={styles.swatch}
          style={{ background: series.livery.accentPrimary }}
          title="Accent 1"
        />
        {series.livery.accentSecondary ? (
          <span
            className={styles.swatch}
            style={{ background: series.livery.accentSecondary }}
            title="Accent 2"
          />
        ) : null}
        <span className={styles.swatch} style={{ background: series.livery.roof }} title="Roof" />
        <span className={styles.modelNote}>
          {resolveLocalizedName(series.modelNote, lang).text}
        </span>
      </div>

      <dl className={styles.specGrid}>
        <dt>{m.seriesCodeLabel}</dt>
        <dd>
          {operator ? `${resolveLocalizedName(operator.names, lang).text} · ` : ''}
          <code>{series.seriesCode}</code>
        </dd>

        <dt>{m.servicePeriodLabel}</dt>
        <dd>
          {series.inServicePeriod ?? <UnknownValue lang={lang} label={m.servicePeriodLabel} />}
        </dd>

        <dt>{m.formationLabel}</dt>
        <dd>
          {series.carCountOptions.length > 0 ? (
            series.carCountOptions.map((c) => `${c}${m.carsUnit}`).join(' / ')
          ) : (
            <UnknownValue lang={lang} label={m.formationLabel} />
          )}
        </dd>

        <dt>{m.dimensionsLabel}</dt>
        <dd>
          {series.dimensionsMm.bodyLengthMm !== null ? (
            `${series.dimensionsMm.bodyLengthMm} × ${series.dimensionsMm.bodyWidthMm ?? '?'} × ${series.dimensionsMm.roofHeightMm ?? '?'}`
          ) : (
            <UnknownValue lang={lang} label={m.dimensionsLabel} />
          )}
        </dd>
      </dl>

      {series.assignedLineIds.length > 0 ? (
        <div className={styles.linesBlock}>
          <span className={styles.blockLabel}>{m.assignedLinesLabel}</span>
          <div className={styles.badgeGroup}>
            {series.assignedLineIds.map((lid) => {
              const line = lineById.get(lid);
              return line ? (
                <LineBadge
                  key={lid}
                  lineName={resolveLocalizedName(line.names, lang).text}
                  color={line.color ?? '#4f5662'}
                  prefix={line.stationCodePrefix}
                  lang={lang}
                  size="sm"
                />
              ) : null;
            })}
          </div>
        </div>
      ) : null}

      {/* Explicit user confirmation section: never triggered by previewing */}
      {onAssignVehicle ? (
        <section className={styles.confirmBox} data-vehicle-confirm-box="">
          <h4 className={styles.confirmTitle}>{m.confirmSectionTitle}</h4>
          {snapshot.timeline.length === 0 ? (
            <p className={styles.mutedNote}>{m.noRidesAvailable}</p>
          ) : (
            <>
              <label className={styles.field}>
                <span>{m.selectRideLabel}</span>
                <select
                  className={styles.select}
                  value={selectedRideId}
                  onChange={(e) => setSelectedRideId(e.target.value)}
                >
                  {snapshot.timeline.map((entry) => (
                    <option key={entry.ride.id} value={entry.ride.id}>
                      {rideSummary(entry, trackGraph, lang)}
                    </option>
                  ))}
                </select>
              </label>

              {selectedEntry?.ride.vehicleSeriesId === series.id ? (
                <p className={styles.hintNote}>{m.alreadyAssignedHint}</p>
              ) : null}

              <div className={styles.confirmActions}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={busy || !selectedEntry}
                  onClick={() => {
                    if (selectedEntry) {
                      void onAssignVehicle(selectedEntry.ride.id, series.id);
                    }
                  }}
                >
                  {m.confirmRiddenBtn}
                </button>
                {selectedEntry?.ride.vehicleSeriesId ? (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busy}
                    onClick={() => {
                      void onAssignVehicle(selectedEntry.ride.id, null);
                    }}
                  >
                    {m.clearRiddenBtn}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </section>
      ) : null}

      {series.archiveLinks.length > 0 ? (
        <div className={styles.infoBlock}>
          <span className={styles.blockLabel}>{m.archiveLabel}</span>
          <ul className={styles.plainList}>
            {series.archiveLinks.map((link) => (
              <li key={link.archiveId}>
                <code>{link.labRef}</code> · <code>{link.legacyId}</code> — {link.reuseScope}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={styles.infoBlock}>
        <span className={styles.blockLabel}>{m.sourcesLabel}</span>
        <ul className={styles.plainList}>
          {series.sources.map((src) => (
            <li key={src.id}>
              <strong>{src.title}</strong> ({src.publisher}) · {src.license}
              {src.url ? (
                <div>
                  <a href={src.url} target="_blank" rel="noreferrer" className={styles.sourceLink}>
                    {src.url}
                  </a>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
