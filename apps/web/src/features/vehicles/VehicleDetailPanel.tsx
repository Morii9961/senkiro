import {
  type AppTheme,
  type JourneyRideInput,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import {
  getSeriesIdentification,
  getVehiclePhotos,
  JR_223_225_CONTRAST,
} from '@senkiro/rolling-stock/catalog';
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
  readonly prevSeriesName?: string | null | undefined;
  readonly nextSeriesName?: string | null | undefined;
  readonly onSelectPrev?: (() => void) | undefined;
  readonly onSelectNext?: (() => void) | undefined;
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
  prevSeriesName,
  nextSeriesName,
  onSelectPrev,
  onSelectNext,
  onAssignVehicle,
  onBack,
}: VehicleDetailPanelProps) {
  const m = VEHICLES_MESSAGES[lang];
  const isRidden = snapshot.highlights.vehicleSeriesIds.includes(series.id);
  const [selectedRideId, setSelectedRideId] = useState<string>(snapshot.timeline[0]?.ride.id ?? '');
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const exists = snapshot.timeline.some((entry) => entry.ride.id === selectedRideId);
    if (!exists) {
      setSelectedRideId(snapshot.timeline[0]?.ride.id ?? '');
    }
  }, [snapshot.timeline, selectedRideId]);

  useEffect(() => {
    if (series.id) {
      setFailedPhotos({});
    }
  }, [series.id]);

  const selectedEntry = snapshot.timeline.find((e) => e.ride.id === selectedRideId) ?? null;
  const lineById = new Map(trackGraph.lines.map((l) => [l.id, l]));
  const operator = trackGraph.operators.find((o) => o.id === series.operatorId);
  const displayName = resolveLocalizedName(series.names, lang).text;
  const nickname = series.nickname ? resolveLocalizedName(series.nickname, lang).text : null;
  const photos = getVehiclePhotos(series.id);
  const identification = getSeriesIdentification(series.id);
  const showContrast =
    series.id === 'sk:vehicle:jp:jr-west-223' || series.id === 'sk:vehicle:jp:jr-west-225';

  const confidenceLabel =
    series.factConfidence === 'verified'
      ? m.confidenceVerified
      : series.factConfidence === 'representative'
        ? m.confidenceRepresentative
        : m.confidenceUnknown;

  return (
    <article className={styles.detailPanel} data-vehicle-detail={series.id}>
      <div className={styles.detailTopBar}>
        <div className={styles.detailNavGroup}>
          {onBack ? (
            <button
              type="button"
              className={styles.secondaryBtn}
              data-vehicle-back=""
              onClick={onBack}
            >
              ← {m.backToList}
            </button>
          ) : null}
          {onSelectPrev ? (
            <button
              type="button"
              className={styles.secondaryBtn}
              data-series-prev=""
              aria-label={prevSeriesName ? `${m.prevSeries}: ${prevSeriesName}` : m.prevSeries}
              title={prevSeriesName ?? undefined}
              onClick={onSelectPrev}
            >
              ‹ {m.prevSeries}
            </button>
          ) : null}
          {onSelectNext ? (
            <button
              type="button"
              className={styles.secondaryBtn}
              data-series-next=""
              aria-label={nextSeriesName ? `${m.nextSeries}: ${nextSeriesName}` : m.nextSeries}
              title={nextSeriesName ?? undefined}
              onClick={onSelectNext}
            >
              {m.nextSeries} ›
            </button>
          ) : null}
        </div>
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

      {/* 3D schematic model (explicitly labelled distinct from real photos) */}
      <figure className={styles.mediaFigure} data-vehicle-model-figure="">
        <div className={styles.figureHeader}>
          <span className={styles.modelFigureTag}>{m.modelFigureBadge}</span>
        </div>
        <StageComponent
          seriesId={series.id}
          theme={theme}
          lang={lang}
          initialPreset="front"
          forceFallback={forceFallback}
        />
        <figcaption className={styles.figureCaption}>
          <strong>{m.modelFigureCaptionPrefix}</strong>
          {resolveLocalizedName(series.modelNote, lang).text}
        </figcaption>
      </figure>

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
      </div>

      {/* Licensed Wikimedia Commons photographs */}
      <section className={styles.infoBlock} aria-label={m.photoSectionTitle}>
        <h4 className={styles.sectionHeading}>{m.photoSectionTitle}</h4>
        {photos.length > 0 ? (
          photos.map((photo) => {
            const hasFailed = failedPhotos[photo.assetId] === true;
            return (
              <figure
                key={photo.assetId}
                className={styles.photoFigure}
                data-vehicle-photo={photo.assetId}
              >
                <div className={styles.figureHeader}>
                  <span className={styles.photoFigureTag}>{m.photoFigureBadge}</span>
                  <code className={styles.photoAssetId}>{photo.assetId}</code>
                </div>
                {hasFailed ? (
                  <div className={styles.photoFallbackBox}>
                    <p className={styles.mutedNote}>{m.photoLoadFailed}</p>
                    <a
                      href={photo.filePageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.sourceLink}
                    >
                      {m.photoViewFilePage}
                    </a>
                  </div>
                ) : (
                  <img
                    src={photo.displayUrl}
                    alt={resolveLocalizedName(photo.alt, lang).text}
                    referrerPolicy="no-referrer"
                    className={styles.photoImg}
                    onError={() => setFailedPhotos((prev) => ({ ...prev, [photo.assetId]: true }))}
                  />
                )}
                <figcaption className={styles.photoCaption}>
                  <p className={styles.photoCaptionMain}>
                    {resolveLocalizedName(photo.caption, lang).text}
                  </p>
                  <dl className={styles.attributionGrid} data-photo-attribution="">
                    <dt>{m.photoVariantLabel}</dt>
                    <dd>{resolveLocalizedName(photo.matchedVariant, lang).text}</dd>

                    <dt>{m.photoAuthorLabel}</dt>
                    <dd>
                      {photo.author} · {photo.platform}
                    </dd>

                    <dt>{m.photoAttributionLabel}</dt>
                    <dd>{photo.attribution}</dd>

                    <dt>{m.photoLicenseLabel}</dt>
                    <dd>
                      <a
                        href={photo.licenseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.sourceLink}
                      >
                        {photo.licenseName}
                      </a>
                      {' · '}
                      <a
                        href={photo.filePageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.sourceLink}
                      >
                        {m.photoViewFilePage}
                      </a>
                    </dd>

                    {photo.takenOn || photo.uploadedOn ? (
                      <>
                        <dt>{m.photoDateLabel}</dt>
                        <dd>{[photo.takenOn, photo.uploadedOn].filter(Boolean).join(' / ')}</dd>
                      </>
                    ) : null}

                    <dt>{m.photoModificationLabel}</dt>
                    <dd>{resolveLocalizedName(photo.modification, lang).text}</dd>
                  </dl>
                </figcaption>
              </figure>
            );
          })
        ) : (
          <div className={styles.emptyPhotoBox} data-vehicle-photo-empty="">
            <span className={styles.photoFigureTag}>{m.photoFigureBadge}</span>
            <p className={styles.mutedNote}>{m.noPhotoNotice}</p>
          </div>
        )}
      </section>

      {/* Six-row identification cue table */}
      {identification ? (
        <section className={styles.infoBlock} data-identification-table="">
          <h4 className={styles.sectionHeading}>{m.identificationTitle}</h4>
          <ul className={styles.identificationList}>
            {identification.features.map((feat) => (
              <li key={feat.key} className={styles.identificationRow} data-feature-key={feat.key}>
                <div className={styles.identificationTop}>
                  <strong>{m.featureKeys[feat.key]}</strong>
                  <span className={styles.coverageBadge} data-coverage={feat.model}>
                    {m.coverageLabels[feat.model]}
                  </span>
                </div>
                <p className={styles.identificationObs}>
                  {resolveLocalizedName(feat.observed, lang).text}
                </p>
                <span className={styles.identificationBasis}>
                  {m.basisLabel}: <code>{feat.basis}</code>
                </span>
              </li>
            ))}
          </ul>

          {showContrast ? (
            <div className={styles.contrastBox} data-contrast-223-225="">
              <h5 className={styles.contrastHeading}>{m.contrast223225Title}</h5>
              <div className={styles.contrastGrid}>
                <span className={styles.contrastHead}>{m.contrastFeatureLabel}</span>
                <span className={styles.contrastHead}>{m.contrast223Label}</span>
                <span className={styles.contrastHead}>{m.contrast225Label}</span>
                {JR_223_225_CONTRAST.map((row) => (
                  <div key={row.key} className={styles.contrastRow}>
                    <span className={styles.contrastKey}>{m.featureKeys[row.key]}</span>
                    <span>{resolveLocalizedName(row.jr223, lang).text}</span>
                    <span>{resolveLocalizedName(row.jr225, lang).text}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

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
