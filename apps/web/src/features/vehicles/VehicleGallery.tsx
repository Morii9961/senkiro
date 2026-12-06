import {
  type AppTheme,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { getSeriesIdentification, VehicleSilhouetteSvg } from '@senkiro/rolling-stock/catalog';
import { lazy, Suspense, useMemo, useState } from 'react';
import type {
  VehicleCatalogItem,
  VehiclePreviewComponent,
  VehicleStageComponent,
} from './types.ts';
import { VehicleDetailPanel } from './VehicleDetailPanel.tsx';
import styles from './vehicles.module.css';
import { VEHICLES_MESSAGES } from './vehicles-messages.ts';

const LazyRollingStockPreview = lazy(() =>
  import('@senkiro/rolling-stock').then(({ RollingStockPreview }) => ({
    default: RollingStockPreview,
  })),
);

export interface VehicleGalleryProps {
  readonly catalog: readonly VehicleCatalogItem[];
  readonly snapshot: JourneySnapshot;
  readonly trackGraph: TrackGraph;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly stageComponent: VehicleStageComponent;
  readonly previewComponent?: VehiclePreviewComponent;
  readonly busy?: boolean;
  readonly initialSelectedSeriesId?: SkId<'vehicle'> | null;
  readonly selectedSeriesId?: SkId<'vehicle'> | null;
  readonly onSelectSeries?: (id: SkId<'vehicle'> | null) => void;
  readonly onAssignVehicle?: (
    rideId: SkId<'ride'>,
    vehicleSeriesId: SkId<'vehicle'> | null,
  ) => Promise<void> | void;
}

export function VehicleGallery({
  catalog,
  snapshot,
  trackGraph,
  theme,
  lang,
  stageComponent,
  previewComponent: PreviewOverride,
  busy = false,
  initialSelectedSeriesId = null,
  selectedSeriesId,
  onSelectSeries,
  onAssignVehicle,
}: VehicleGalleryProps) {
  const m = VEHICLES_MESSAGES[lang];
  const [showArchived, setShowArchived] = useState(false);
  const [riddenOnly, setRiddenOnly] = useState(false);
  const [internalId, setInternalId] = useState<SkId<'vehicle'> | null>(initialSelectedSeriesId);
  const selectedId = selectedSeriesId === undefined ? internalId : selectedSeriesId;
  const selectSeries = onSelectSeries ?? setInternalId;

  const riddenSet = useMemo(
    () => new Set(snapshot.highlights.vehicleSeriesIds),
    [snapshot.highlights.vehicleSeriesIds],
  );

  const filtered = useMemo(
    () =>
      catalog.filter((item) => {
        if (!showArchived && !item.featured) {
          return false;
        }
        if (riddenOnly && !riddenSet.has(item.id)) {
          return false;
        }
        return true;
      }),
    [catalog, showArchived, riddenOnly, riddenSet],
  );

  const activeSeries = catalog.find((item) => item.id === selectedId) ?? null;

  return (
    <section className={styles.galleryRoot} data-vehicle-gallery="">
      <header className={styles.galleryHeader}>
        <div>
          <h2 className={styles.galleryTitle}>{m.heading}</h2>
          <p className={styles.previewNotice}>{m.previewNotice}</p>
        </div>
        <div className={styles.filterGroup}>
          <button
            type="button"
            className={styles.filterBtn}
            aria-pressed={!showArchived}
            onClick={() => setShowArchived(false)}
          >
            {m.filterFeatured}
          </button>
          <button
            type="button"
            className={styles.filterBtn}
            aria-pressed={showArchived}
            onClick={() => setShowArchived(true)}
          >
            {m.filterAll}
          </button>
          <button
            type="button"
            className={styles.filterBtn}
            aria-pressed={riddenOnly}
            onClick={() => setRiddenOnly((v) => !v)}
          >
            {m.filterRiddenOnly}
          </button>
        </div>
      </header>

      {activeSeries ? (
        <VehicleDetailPanel
          series={activeSeries}
          snapshot={snapshot}
          trackGraph={trackGraph}
          theme={theme}
          lang={lang}
          stageComponent={stageComponent}
          busy={busy}
          {...(onAssignVehicle ? { onAssignVehicle } : {})}
          onBack={() => selectSeries(null)}
        />
      ) : (
        <div className={styles.cardGrid}>
          {filtered.map((item) => {
            const ridden = riddenSet.has(item.id);
            const title = resolveLocalizedName(item.names, lang).text;
            const nickname = item.nickname ? resolveLocalizedName(item.nickname, lang).text : null;
            const identification = getSeriesIdentification(item.id);
            const quickCue = identification
              ? resolveLocalizedName(identification.quickCue, lang).text
              : null;
            const previewFallback = (
              <div
                className={styles.cardPreviewFallback}
                data-series-preview={item.id}
                data-preview-mode="silhouette"
              >
                <VehicleSilhouetteSvg item={item} lang={lang} className={styles.cardPreviewSvg} />
              </div>
            );
            return (
              <button
                key={item.id}
                type="button"
                className={styles.seriesCard}
                data-series-card={item.id}
                onClick={() => selectSeries(item.id)}
              >
                <div className={styles.cardPreviewSlot}>
                  {PreviewOverride ? (
                    <PreviewOverride item={item} theme={theme} lang={lang} />
                  ) : (
                    <Suspense fallback={previewFallback}>
                      <LazyRollingStockPreview item={item} theme={theme} lang={lang} />
                    </Suspense>
                  )}
                </div>
                <div className={styles.cardLiveryStrip}>
                  <span style={{ background: item.livery.body, flex: 3 }} />
                  <span style={{ background: item.livery.accentPrimary, flex: 1 }} />
                  {item.livery.accentSecondary ? (
                    <span style={{ background: item.livery.accentSecondary, flex: 0.6 }} />
                  ) : null}
                </div>
                <div className={styles.cardTopRow}>
                  <code className={styles.seriesCode}>{item.seriesCode}</code>
                  <span
                    className={ridden ? styles.riddenBadge : styles.unriddenBadge}
                    data-card-ridden={ridden ? 'true' : 'false'}
                  >
                    {ridden ? m.riddenBadge : m.notRiddenBadge}
                  </span>
                </div>
                <strong className={styles.cardTitle}>{title}</strong>
                {nickname ? <span className={styles.cardSub}>{nickname}</span> : null}
                {quickCue ? <span className={styles.cardCue}>{quickCue}</span> : null}
                <span className={styles.cardConfidence}>
                  {item.factConfidence === 'verified'
                    ? m.confidenceVerified
                    : m.confidenceRepresentative}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
