import {
  type AppTheme,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import {
  getSeriesIdentification,
  resolveVehicleChoices,
  SERVICE_CANDIDATE_RULES,
  type ServiceCandidateRule,
  serviceRuleLabel,
  type VehicleChoice,
  VehicleSilhouetteSvg,
} from '@senkiro/rolling-stock/catalog';
import { lazy, Suspense, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  /** Where the resource packs with the detailed cars are served. */
  readonly packsUrl?: string | undefined;
  readonly initialSelectedSeriesId?: SkId<'vehicle'> | null;
  readonly selectedSeriesId?: SkId<'vehicle'> | null;
  readonly onSelectSeries?: (id: SkId<'vehicle'> | null) => void;
  readonly onAssignVehicle?: (
    rideId: SkId<'ride'>,
    vehicleSeriesId: SkId<'vehicle'> | null,
  ) => Promise<void> | void;
}

interface SavedScrollState {
  readonly scroller: HTMLElement | null;
  readonly panelTop: number;
  readonly winY: number;
}

function findScrollContainer(node: HTMLElement | null): HTMLElement | null {
  let current = node?.parentElement ?? null;
  while (current) {
    const oy = window.getComputedStyle(current).overflowY;
    if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') {
      return current;
    }
    if (current.scrollHeight > current.clientHeight && current.clientHeight > 0) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

const KANSAI_AIRPORT_LINE_ID: SkId<'line'> = 'sk:line:kansai:jr-west-kansai-airport';
const KANSAI_AIRPORT_CORRIDOR_LINE_IDS: ReadonlySet<SkId<'line'>> = new Set([
  KANSAI_AIRPORT_LINE_ID,
  'sk:line:kansai:jr-west-hanwa',
  'sk:line:kansai:jr-west-tokaido-express',
]);

function isKansaiAirportServiceScopeOnly(rules: readonly ServiceCandidateRule[]): boolean {
  return (
    rules.length > 0 &&
    rules.some((rule) => rule.lineIds.includes(KANSAI_AIRPORT_LINE_ID)) &&
    rules.every(
      (rule) =>
        rule.lineIds.length > 0 &&
        rule.lineIds.every((lineId) => KANSAI_AIRPORT_CORRIDOR_LINE_IDS.has(lineId)),
    )
  );
}

function safeWindowScrollTo(y: number): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom')) {
    return;
  }
  try {
    window.scrollTo(0, y);
  } catch {
    // Ignore in environments without scrollTo implementation
  }
}

export function VehicleGallery({
  catalog,
  snapshot,
  trackGraph,
  theme,
  lang,
  stageComponent,
  packsUrl,
  previewComponent: PreviewOverride,
  busy = false,
  initialSelectedSeriesId = null,
  selectedSeriesId,
  onSelectSeries,
  onAssignVehicle,
}: VehicleGalleryProps) {
  const m = VEHICLES_MESSAGES[lang];
  const serviceFilterId = useId();
  const serviceFilterHintId = useId();
  const galleryRef = useRef<HTMLElement>(null);
  const returnFocusSeriesIdRef = useRef<SkId<'vehicle'> | null>(null);
  const savedScrollRef = useRef<SavedScrollState | null>(null);
  const prevSelectedIdRef = useRef<SkId<'vehicle'> | null>(null);

  const [showArchived, setShowArchived] = useState(false);
  const [riddenOnly, setRiddenOnly] = useState(false);
  const [selectedServiceKey, setSelectedServiceKey] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [internalId, setInternalId] = useState<SkId<'vehicle'> | null>(initialSelectedSeriesId);
  const selectedId = selectedSeriesId === undefined ? internalId : selectedSeriesId;
  const selectSeries = onSelectSeries ?? setInternalId;

  const catalogById = useMemo(() => new Map(catalog.map((item) => [item.id, item])), [catalog]);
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

  const trimmedQuery = searchQuery.trim();
  const hasServiceFilter = selectedServiceKey !== '';
  const hasSearchQuery = trimmedQuery.length > 0;
  const airportScopeOnly = useMemo(
    () => isKansaiAirportServiceScopeOnly(SERVICE_CANDIDATE_RULES),
    [],
  );
  const serviceFilterLabel = airportScopeOnly ? m.serviceFilterLabel : m.serviceFilterLabelGeneral;
  const serviceFilterScopeHint = airportScopeOnly
    ? m.serviceFilterScopeHint
    : m.serviceFilterScopeFallback;
  const choiceResult = useMemo(() => {
    if (!hasServiceFilter && !hasSearchQuery) {
      return null;
    }
    return resolveVehicleChoices({
      serviceKey: hasServiceFilter ? selectedServiceKey : null,
      query: hasSearchQuery ? trimmedQuery : null,
      catalog,
    });
  }, [hasServiceFilter, hasSearchQuery, selectedServiceKey, trimmedQuery, catalog]);

  const activeSeries = catalog.find((item) => item.id === selectedId) ?? null;

  const navPool = useMemo(() => {
    if (!activeSeries) {
      return [];
    }
    if (filtered.some((item) => item.id === activeSeries.id)) {
      return filtered;
    }
    const featured = catalog.filter((item) => item.featured);
    if (featured.some((item) => item.id === activeSeries.id)) {
      return featured;
    }
    return [...catalog];
  }, [activeSeries, filtered, catalog]);

  const activeIndex = activeSeries ? navPool.findIndex((item) => item.id === activeSeries.id) : -1;
  const prevSeries =
    activeIndex >= 0 && navPool.length > 1
      ? navPool[(activeIndex - 1 + navPool.length) % navPool.length]
      : null;
  const nextSeries =
    activeIndex >= 0 && navPool.length > 1 ? navPool[(activeIndex + 1) % navPool.length] : null;

  useLayoutEffect(() => {
    const prevId = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;

    if (selectedId) {
      const scroller = findScrollContainer(galleryRef.current);
      if (scroller) {
        scroller.scrollTop = 0;
      }
      safeWindowScrollTo(0);
      return;
    }

    if (prevId && !selectedId) {
      const targetId = returnFocusSeriesIdRef.current ?? prevId;
      const saved = savedScrollRef.current;
      const restore = () => {
        if (saved) {
          if (saved.scroller) {
            saved.scroller.scrollTop = saved.panelTop;
          }
          safeWindowScrollTo(saved.winY);
        }
        const escapedId = targetId.replace(/"/g, '\\"');
        const card = galleryRef.current?.querySelector<HTMLButtonElement>(
          `[data-series-card="${escapedId}"]`,
        );
        if (card) {
          card.focus({ preventScroll: true });
        }
      };
      restore();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(restore);
      }
    }
  }, [selectedId]);

  const openSeriesFromList = (id: SkId<'vehicle'>) => {
    returnFocusSeriesIdRef.current = id;
    const scroller = findScrollContainer(galleryRef.current);
    savedScrollRef.current = {
      scroller,
      panelTop: scroller?.scrollTop ?? 0,
      winY: typeof window !== 'undefined' ? window.scrollY : 0,
    };
    selectSeries(id);
  };

  const renderCard = (item: VehicleCatalogItem, choice?: VehicleChoice) => {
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

    let choiceBadge: string | null = null;
    if (choice) {
      if (choice.basis === 'service-candidate') {
        choiceBadge = `${m.badgeServiceCandidate}${choice.claimId ? ` · ${choice.claimId}` : ''}`;
      } else if (hasServiceFilter) {
        choiceBadge = choice.inServiceCandidates ? m.badgeManualInside : m.badgeManualOutside;
      } else {
        choiceBadge = m.badgeManualPlain;
      }
    }

    return (
      <button
        key={`${choice?.basis ?? 'catalog'}-${item.id}`}
        type="button"
        className={styles.seriesCard}
        data-series-card={item.id}
        {...(choice
          ? {
              'data-choice-basis': choice.basis,
              'data-in-service-candidates': choice.inServiceCandidates ? 'true' : 'false',
            }
          : {})}
        onClick={() => openSeriesFromList(item.id)}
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
        {choiceBadge ? (
          <span
            className={
              choice?.inServiceCandidates ? styles.candidateBadge : styles.manualSearchBadge
            }
            data-choice-badge=""
          >
            {choiceBadge}
          </span>
        ) : null}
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
          {item.factConfidence === 'verified' ? m.confidenceVerified : m.confidenceRepresentative}
        </span>
      </button>
    );
  };

  return (
    <section ref={galleryRef} className={styles.galleryRoot} data-vehicle-gallery="">
      {!activeSeries ? (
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
      ) : null}

      {activeSeries ? (
        <VehicleDetailPanel
          series={activeSeries}
          snapshot={snapshot}
          trackGraph={trackGraph}
          theme={theme}
          lang={lang}
          stageComponent={stageComponent}
          packsUrl={packsUrl}
          busy={busy}
          prevSeriesName={prevSeries ? resolveLocalizedName(prevSeries.names, lang).text : null}
          nextSeriesName={nextSeries ? resolveLocalizedName(nextSeries.names, lang).text : null}
          onSelectPrev={prevSeries ? () => selectSeries(prevSeries.id) : undefined}
          onSelectNext={nextSeries ? () => selectSeries(nextSeries.id) : undefined}
          {...(onAssignVehicle ? { onAssignVehicle } : {})}
          onBack={() => selectSeries(null)}
        />
      ) : (
        <>
          <div className={styles.searchControls} data-vehicle-controls="">
            <div className={styles.controlField} style={{ alignContent: 'start' }}>
              <label htmlFor={serviceFilterId}>{serviceFilterLabel}</label>
              <select
                id={serviceFilterId}
                className={styles.select}
                data-service-filter=""
                aria-describedby={serviceFilterHintId}
                value={selectedServiceKey}
                onChange={(e) => setSelectedServiceKey(e.target.value)}
              >
                <option value="">{m.serviceFilterAll}</option>
                {SERVICE_CANDIDATE_RULES.map((rule) => (
                  <option key={rule.serviceKey} value={rule.serviceKey}>
                    {serviceRuleLabel(rule, lang)} ({rule.serviceClaimId})
                  </option>
                ))}
              </select>
              <p id={serviceFilterHintId} className={styles.hintNote} data-service-filter-scope="">
                {serviceFilterScopeHint}
              </p>
            </div>

            <label className={styles.controlField} style={{ alignContent: 'start' }}>
              <span>{m.searchLabel}</span>
              <div className={styles.searchInputRow}>
                <input
                  type="search"
                  className={styles.searchInput}
                  data-vehicle-search=""
                  value={searchQuery}
                  placeholder={m.searchPlaceholder}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {hasSearchQuery ? (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setSearchQuery('')}
                  >
                    {m.clearSearch}
                  </button>
                ) : null}
              </div>
            </label>
          </div>

          {choiceResult ? (
            <div className={styles.choiceSections}>
              {choiceResult.rule ? (
                <section className={styles.choiceSection} data-service-candidates-section="">
                  <div className={styles.choiceHeader}>
                    <h3 className={styles.sectionHeading}>
                      {m.serviceCandidatesTitle} · {serviceRuleLabel(choiceResult.rule, lang)}
                    </h3>
                    <span className={styles.choiceMeta}>
                      <code>{choiceResult.rule.serviceClaimId}</code>
                      {choiceResult.rule.sampleTrains.length > 0
                        ? ` · ${choiceResult.rule.sampleTrains.join(' / ')}`
                        : ''}
                    </span>
                  </div>

                  {choiceResult.candidates.length > 0 ? (
                    <div className={styles.cardGrid}>
                      {choiceResult.candidates.map((choice) => {
                        const item = catalogById.get(choice.seriesId);
                        if (!item || (riddenOnly && !riddenSet.has(item.id))) {
                          return null;
                        }
                        return renderCard(item, choice);
                      })}
                    </div>
                  ) : null}

                  {choiceResult.externalCandidates.length > 0 ? (
                    <div className={styles.externalCandidateBox} data-external-candidates="">
                      <strong className={styles.blockLabel}>{m.externalCandidatesLabel}</strong>
                      <ul className={styles.plainList}>
                        {choiceResult.externalCandidates.map((ext) => (
                          <li key={ext.claimId}>
                            <strong>
                              {ext.externalLabel
                                ? resolveLocalizedName(ext.externalLabel, lang).text
                                : ext.claimId}
                            </strong>{' '}
                            (<code>{ext.claimId}</code>) —{' '}
                            {resolveLocalizedName(ext.scope, lang).text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {choiceResult.evidenceGap ? (
                    <div className={styles.evidenceGapBox} data-evidence-gap="">
                      <strong>{m.evidenceGapTitle}</strong>
                      <p className={styles.mutedNote}>
                        {resolveLocalizedName(choiceResult.evidenceGap, lang).text}
                      </p>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {hasSearchQuery ? (
                <section className={styles.choiceSection} data-manual-search-section="">
                  <h3 className={styles.sectionHeading}>{m.manualSearchTitle}</h3>
                  {choiceResult.searchResults.length === 0 ? (
                    <p className={styles.mutedNote}>{m.manualSearchEmpty}</p>
                  ) : (
                    <div className={styles.cardGrid}>
                      {choiceResult.searchResults.map((choice) => {
                        const item = catalogById.get(choice.seriesId);
                        if (!item || (riddenOnly && !riddenSet.has(item.id))) {
                          return null;
                        }
                        return renderCard(item, choice);
                      })}
                    </div>
                  )}
                </section>
              ) : null}
            </div>
          ) : (
            <div className={styles.cardGrid}>{filtered.map((item) => renderCard(item))}</div>
          )}
        </>
      )}
    </section>
  );
}
