/**
 * The footprint (P3.5-W4-S5, Morii round-2 item 6): one large map of Japan that lights
 * ridden segments by line only, jumps to the country, a region or a prefecture, and lists
 * completion layered country → region → prefecture. The evidence inspector floats over the
 * map. Areas without station data show no figures.
 *
 * The shell's pane decides its size (P3.5-W5-S3): full, the default, is a page with the map
 * across it; half is the wide column beside the resident map. The Journey tabs and the pane
 * switch stay above it. Where the footprint is narrow (the column, a phone) the panel and the
 * evidence become sheets at the foot of the map. Company and municipality lighting stay in
 * `AtlasJourneyPanel` (not shown here).
 */
import {
  type AppTheme,
  computeJourneyCoverage,
  type JourneyCoverage,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
  type TrackSegment,
} from '@senkiro/contracts';
import {
  getJapanPrefecture,
  getKantoStationPrefecture,
  JAPAN_NATIONAL_SOURCES,
  JAPAN_REGIONS,
} from '@senkiro/data-japan';
import {
  kansaiStationMunicipalityCodes,
  unresolvedKansaiStationMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { formatTemplate } from '@senkiro/ui-kit';
import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { JOURNEY_WEB } from '../../../i18n/journey-web.ts';
import { AtlasJourneyEvidenceCard } from './AtlasJourneyEvidenceCard.tsx';
import { computeAtlasLightingState } from './atlas-journey-layers.ts';
import { ATLAS_JOURNEY_MESSAGES } from './atlas-journey-messages.ts';
import type { FootprintCameraTarget } from './FootprintMapView.tsx';
import styles from './footprint.module.css';
import { FOOTPRINT_MESSAGES } from './footprint-messages.ts';
import {
  CATALOG_SCOPE,
  childScopes,
  computeFootprintCompletion,
  type FootprintRegionCatalog,
  type FootprintRegionId,
  type FootprintScope,
  type FootprintScopeId,
  footprintJumpBounds,
  getFootprintScope,
  lineGeometryBounds,
  makeStationPrefectureResolver,
  segmentsOnDate,
} from './footprint-scopes.ts';

const FootprintMapView = lazy(() => import('./FootprintMapView.tsx'));

const kansaiPrefecture = makeStationPrefectureResolver(
  kansaiStationMunicipalityCodes,
  unresolvedKansaiStationMunicipalities,
);

export interface FootprintAtlasProps {
  /** The Journey catalog (Kansai): the only region rides can be recorded in. */
  readonly trackGraph: TrackGraph;
  readonly snapshot: JourneySnapshot;
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly initialLineId?: SkId<'line'> | null;
  readonly onLineChange?: (lineId: SkId<'line'> | null) => void;
  readonly onRecord?: () => void;
  /** Kanto preview track; loaded on demand by default. */
  readonly loadKantoGraph?: () => Promise<TrackGraph>;
}

async function loadKantoPreview(): Promise<TrackGraph> {
  const { kantoPreviewAtlasBundle } = await import('../../../slots/adapters/atlas-kanto.ts');
  return kantoPreviewAtlasBundle.trackGraph;
}

/** Below 48rem the footprint lays out narrow, as the container query in its stylesheet. */
const NARROW_WIDTH = 768;

interface FootprintSize {
  /** False until the box has been measured once; the map waits for it (its first frame). */
  readonly measured: boolean;
  readonly narrow: boolean;
  readonly height: number;
}

/**
 * The footprint's own box, not the viewport: the shell's pane sizes it (P3.5-W5-S3), so the
 * wide column beside the map is narrow even on a desktop. State changes only when the box
 * crosses the breakpoint or changes height, and the update renders later, outside the
 * observer's callback.
 */
function useFootprintSize(element: HTMLElement | null): FootprintSize {
  const [size, setSize] = useState<FootprintSize>(() => ({
    measured: false,
    narrow: window.matchMedia?.('(max-width: 767px)').matches ?? false,
    height: window.innerHeight,
  }));
  useEffect(() => {
    if (element === null) {
      return undefined;
    }
    const measure = (width: number, height: number) => {
      // A box between panes (detached for a moment) has no size; keep the last one.
      if (width === 0 || height === 0) {
        return;
      }
      const next = { measured: true, narrow: width < NARROW_WIDTH, height: Math.round(height) };
      setSize((previous) =>
        previous.measured && previous.narrow === next.narrow && previous.height === next.height
          ? previous
          : next,
      );
    };
    const box = element.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) {
      // No layout to read (a test DOM): keep the viewport's guess and let the map start.
      setSize((previous) => (previous.measured ? previous : { ...previous, measured: true }));
    } else {
      measure(box.width, box.height);
    }
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry !== undefined) {
        measure(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

function segmentBounds(segment: TrackSegment): [[number, number], [number, number]] {
  const lons = segment.geometry.map(([lon]) => lon);
  const lats = segment.geometry.map(([, lat]) => lat);
  const pad = 0.02;
  return [
    [Math.min(...lons) - pad, Math.min(...lats) - pad],
    [Math.max(...lons) + pad, Math.max(...lats) + pad],
  ];
}

export function FootprintAtlas({
  trackGraph,
  snapshot,
  lang,
  theme,
  initialLineId = null,
  onLineChange,
  onRecord,
  loadKantoGraph = loadKantoPreview,
}: FootprintAtlasProps) {
  const m = FOOTPRINT_MESSAGES[lang];
  const legacy = ATLAS_JOURNEY_MESSAGES[lang];
  const nav = JOURNEY_WEB[lang];
  const titleId = useId();
  const [screenElement, setScreenElement] = useState<HTMLElement | null>(null);
  const { measured, narrow, height: screenHeight } = useFootprintSize(screenElement);
  const [kanto, setKanto] = useState<TrackGraph | null>(null);
  const [kantoFailed, setKantoFailed] = useState(false);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [panelOpen, setPanelOpen] = useState(true);
  const [lineId, setLineId] = useState<SkId<'line'> | null>(initialLineId);
  const [segmentId, setSegmentId] = useState<SkId<'segment'> | null>(null);
  const [areaCode, setAreaCode] = useState<string | null>(null);
  const [scopeId, setScopeId] = useState<FootprintScopeId>('japan');
  const [camera, setCamera] = useState<FootprintCameraTarget>(() => ({
    key: 0,
    bounds:
      (initialLineId === null ? null : lineGeometryBounds(trackGraph.segments, initialLineId)) ??
      footprintJumpBounds('japan'),
  }));

  useEffect(() => {
    let active = true;
    void loadKantoGraph().then(
      (graph) => active && setKanto(graph),
      () => active && setKantoFailed(true),
    );
    return () => {
      active = false;
    };
  }, [loadKantoGraph]);

  const litSegmentIds = useMemo(
    () => new Set<SkId<'segment'>>(snapshot.highlights.segmentIds),
    [snapshot.highlights.segmentIds],
  );
  const catalogDate = snapshot.query.catalogDate;

  const graphs = useMemo(() => {
    const list: { region: FootprintRegionId; graph: TrackGraph }[] = [
      { region: 'kansai', graph: trackGraph },
    ];
    if (kanto !== null) {
      list.push({ region: 'kanto', graph: kanto });
    }
    return list;
  }, [trackGraph, kanto]);

  // Regions whose station catalogue is loaded: the only ones with figures (decision D4).
  const collectedRegions = useMemo(
    () => new Set<FootprintScopeId>(graphs.map(({ region }) => CATALOG_SCOPE[region])),
    [graphs],
  );
  const collectedPrefectureCodes = useMemo(
    () =>
      JAPAN_REGIONS.filter((region) => collectedRegions.has(region.id)).flatMap(
        (region) => region.prefectureCodes,
      ),
    [collectedRegions],
  );

  const completion = useMemo(() => {
    const catalogs: FootprintRegionCatalog[] = [
      { region: 'kansai', graph: trackGraph, stationPrefecture: kansaiPrefecture },
    ];
    if (kanto !== null) {
      catalogs.push({
        region: 'kanto',
        graph: kanto,
        stationPrefecture: getKantoStationPrefecture,
      });
    }
    return computeFootprintCompletion(catalogs, litSegmentIds, catalogDate);
  }, [trackGraph, kanto, litSegmentIds, catalogDate]);

  // Evidence spans both catalogs, so a Kanto segment opens its own (unlit) card.
  const evidenceGraph = useMemo<TrackGraph>(
    () =>
      kanto === null
        ? trackGraph
        : {
            ...trackGraph,
            segments: [...trackGraph.segments, ...kanto.segments],
            lines: [...trackGraph.lines, ...kanto.lines],
            stations: [...trackGraph.stations, ...kanto.stations],
          },
    [trackGraph, kanto],
  );
  const lighting = useMemo(
    () => computeAtlasLightingState(evidenceGraph, snapshot, { mode: 'line', lineId }),
    [evidenceGraph, snapshot, lineId],
  );

  const allSegments = useMemo(
    () => graphs.flatMap(({ graph }) => segmentsOnDate(graph.segments, catalogDate)),
    [graphs, catalogDate],
  );
  const lineCoverage = useMemo<JourneyCoverage | null>(
    () =>
      lineId === null
        ? null
        : computeJourneyCoverage(
            allSegments.filter((segment) => segment.railLineIds.includes(lineId)),
            litSegmentIds,
          ),
    [lineId, allSegments, litSegmentIds],
  );
  const focus =
    lineId !== null ? lineCoverage : (completion.byScope.get(scopeId)?.coverage ?? null);

  const litSegments = useMemo(() => {
    const stationName = new Map(
      evidenceGraph.stations.map((station) => [
        station.id,
        resolveLocalizedName(station.names, lang).text,
      ]),
    );
    const lineById = new Map(evidenceGraph.lines.map((line) => [line.id, line]));
    return evidenceGraph.segments
      .filter((segment) => litSegmentIds.has(segment.id))
      .map((segment) => {
        const line = lineById.get(segment.railLineIds[0] as SkId<'line'>);
        return {
          segment,
          label: `${stationName.get(segment.fromStationId) ?? segment.fromStationId} → ${
            stationName.get(segment.toStationId) ?? segment.toStationId
          }`,
          lineName: line ? resolveLocalizedName(line.names, lang).text : '',
          color: line?.color ?? '#4f5662',
        };
      });
  }, [evidenceGraph, litSegmentIds, lang]);

  const jumpTo = (id: FootprintScopeId) => {
    setScopeId(id);
    // Keep the chosen area's row in view in the panel (it may be far down the list).
    document
      .querySelector(`[data-footprint-scope="${id}"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
    setCamera((previous) => ({ key: previous.key + 1, bounds: footprintJumpBounds(id) }));
  };
  const chooseLine = (next: SkId<'line'> | null) => {
    setLineId(next);
    onLineChange?.(next);
    const bounds = next === null ? null : lineGeometryBounds(allSegments, next);
    if (bounds !== null) {
      setCamera((previous) => ({ key: previous.key + 1, bounds }));
    }
  };
  const selectSegment = (id: SkId<'segment'> | null, fly = false) => {
    setSegmentId(id);
    const segment = id === null ? undefined : allSegments.find((item) => item.id === id);
    if (fly && segment !== undefined && segment.geometry.length > 0) {
      setCamera((previous) => ({ key: previous.key + 1, bounds: segmentBounds(segment) }));
    }
  };

  // Keep the frame clear of the top bar and the panel. Narrow, the panel is a sheet over at
  // most 46% of the map's foot. The national tiles start at zoom 3, where all of Japan is
  // about 311 px high, so in a short box (the column, a phone) the frame keeps at least
  // 320 px and the open sheet covers part of the south rather than the map losing it.
  const narrowBottom = panelOpen
    ? Math.max(56, Math.min(Math.round(screenHeight * 0.46) + 16, screenHeight - 72 - 320))
    : 56;
  const padding = narrow
    ? { top: 72, right: 24, bottom: narrowBottom, left: 24 }
    : { top: 96, right: 48, bottom: 48, left: panelOpen ? 416 : 48 };

  const figures = (coverage: JourneyCoverage | null) =>
    coverage === null ? (
      <span className={styles.muted} data-footprint-figures="none">
        {m.notCollected}
      </span>
    ) : (
      <span className={styles.figures} data-footprint-figures="">
        <span>
          {m.segments} {coverage.riddenSegments} / {coverage.totalSegments}
        </span>
        <span>
          {m.km}{' '}
          {coverage.knownKmRatio === null
            ? legacy.noKnownKm
            : `${coverage.knownRiddenKm.toFixed(1)} / ${coverage.knownTotalKm.toFixed(1)} km`}
        </span>
      </span>
    );

  const scopeRow = (scope: FootprintScope) => {
    const entry = completion.byScope.get(scope.id);
    const coverage = entry?.coverage ?? null;
    const ratio =
      coverage === null || coverage.totalSegments === 0
        ? null
        : coverage.riddenSegments / coverage.totalSegments;
    return (
      <button
        type="button"
        className={styles.scopeRow}
        data-footprint-scope={scope.id}
        data-scope-level={scope.level}
        aria-pressed={scopeId === scope.id}
        onClick={() => jumpTo(scope.id)}
      >
        <span className={styles.scopeName}>{resolveLocalizedName(scope.names, lang).text}</span>
        {figures(coverage)}
        {ratio === null ? null : (
          <span className={styles.meter} aria-hidden="true">
            <span style={{ width: `${Math.max(ratio * 100, ratio > 0 ? 1.5 : 0)}%` }} />
          </span>
        )}
      </button>
    );
  };

  const regionNotes = (region: FootprintScope) => {
    if (region.id === 'kanto' && kanto === null) {
      return (
        <p className={styles.note} role="status">
          {kantoFailed ? m.mapError : m.loadingKanto}
        </p>
      );
    }
    if (!collectedRegions.has(region.id)) {
      return <p className={styles.note}>{m.regionNotCollected}</p>;
    }
    const entry = completion.byScope.get(region.id);
    return (
      <p className={styles.note}>
        {region.id === 'kanto' ? `${m.kantoNote} ` : ''}
        {m.crossNote}
        {entry !== undefined && entry.unassignedSegments > 0
          ? ` ${formatTemplate(m.unassignedNote, { n: String(entry.unassignedSegments) })}`
          : ''}
      </p>
    );
  };

  const areaPrefecture = areaCode === null ? undefined : getJapanPrefecture(areaCode);
  const areaScope =
    areaPrefecture === undefined ? undefined : getFootprintScope(`pref-${areaPrefecture.code}`);
  const areaRegion =
    areaPrefecture === undefined
      ? undefined
      : JAPAN_REGIONS.find((item) => item.id === areaPrefecture.region);
  const areaCoverage =
    areaScope === undefined ? null : (completion.byScope.get(areaScope.id)?.coverage ?? null);

  const selectedEvidence = segmentId !== null && lighting.segmentEvidence.has(segmentId);

  return (
    <section
      ref={setScreenElement}
      className={styles.screen}
      data-footprint-screen=""
      data-footprint-layout={narrow ? 'narrow' : 'wide'}
      data-theme={theme}
      data-panel={panelOpen ? 'open' : 'closed'}
      aria-labelledby={titleId}
    >
      <div className={styles.mapFrame} data-atlas-journey-map="" data-map-status={mapStatus}>
        <Suspense fallback={<p className={styles.mapNotice}>{m.loadingMap}</p>}>
          {/* The map frames its first view with the padding of the measured layout. */}
          {measured ? (
            <FootprintMapView
              graphs={graphs}
              litSegmentIds={litSegmentIds}
              selectedLineId={lineId}
              selectedSegmentId={segmentId}
              theme={theme}
              lang={lang}
              camera={camera}
              padding={padding}
              label={m.mapLabel}
              collectedPrefectureCodes={collectedPrefectureCodes}
              onSelectSegment={(id) => {
                selectSegment(id);
                if (id !== null) {
                  setAreaCode(null);
                }
              }}
              onSelectArea={setAreaCode}
              onStatus={setMapStatus}
            />
          ) : (
            <p className={styles.mapNotice}>{m.loadingMap}</p>
          )}
        </Suspense>
        {mapStatus === 'error' ? (
          <p className={styles.mapNotice} role="alert">
            {m.mapError}
          </p>
        ) : null}
      </div>

      <header className={styles.bar}>
        <h2 id={titleId} className={styles.title}>
          {m.title}
        </h2>
        {onRecord === undefined ? null : (
          <button
            type="button"
            className={styles.record}
            data-footprint-record=""
            onClick={onRecord}
          >
            {nav.record}
          </button>
        )}
      </header>

      <aside className={styles.panel} data-footprint-panel="" aria-label={m.layersHeading}>
        <button
          type="button"
          className={styles.panelToggle}
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((open) => !open)}
        >
          {panelOpen ? m.hidePanel : m.showPanel}
        </button>
        <div className={styles.panelBody} hidden={!panelOpen}>
          <fieldset className={styles.jumps}>
            <legend className={styles.label}>{m.jumpLabel}</legend>
            {(['japan', ...JAPAN_REGIONS.map((region) => region.id)] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={styles.chip}
                data-footprint-jump={id}
                aria-pressed={scopeId === id}
                onClick={() => jumpTo(id)}
              >
                {resolveLocalizedName(getFootprintScope(id).names, lang).text}
              </button>
            ))}
          </fieldset>

          <label className={styles.field}>
            <span className={styles.label}>{legacy.modeLine}</span>
            <select
              className={styles.select}
              aria-label={legacy.modeLine}
              value={lineId ?? ''}
              onChange={(event) =>
                chooseLine(event.target.value ? (event.target.value as SkId<'line'>) : null)
              }
            >
              <option value="">{m.allLines}</option>
              {graphs.map(({ region, graph }) => (
                <optgroup
                  key={region}
                  label={
                    resolveLocalizedName(getFootprintScope(CATALOG_SCOPE[region]).names, lang).text
                  }
                >
                  {graph.lines.map((line) => (
                    <option key={line.id} value={line.id}>
                      {resolveLocalizedName(line.names, lang).text}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className={styles.focus} data-footprint-focus={lineId === null ? 'area' : 'line'}>
            <span className={styles.label}>{lineId === null ? m.focusArea : m.focusLine}</span>
            {focus === null ? (
              <span className={styles.muted} data-footprint-figures="none">
                {m.notCollected}
              </span>
            ) : (
              <div className={styles.focusStats}>
                <span className={styles.stat} data-atlas-seg-ratio="">
                  {m.segments}: {focus.riddenSegments} / {focus.totalSegments}
                </span>
                <span className={styles.stat} data-atlas-km-ratio="">
                  {m.km}:{' '}
                  {focus.knownKmRatio === null
                    ? legacy.noKnownKm
                    : `${focus.knownRiddenKm.toFixed(1)} / ${focus.knownTotalKm.toFixed(1)} km`}
                </span>
              </div>
            )}
          </div>

          <section className={styles.layers} data-footprint-layers="">
            <h3 className={styles.heading}>{m.layersHeading}</h3>
            <ul className={styles.tree}>
              <li>
                {scopeRow(getFootprintScope('japan'))}
                <p className={styles.note}>{m.countryNote}</p>
                <ul className={styles.tree}>
                  {childScopes('japan').map((region) => (
                    <li key={region.id}>
                      {scopeRow(region)}
                      {regionNotes(region)}
                      {collectedRegions.has(region.id) ? (
                        <ul className={styles.prefectures}>
                          {childScopes(region.id).map((pref) => (
                            <li key={pref.id}>{scopeRow(pref)}</li>
                          ))}
                        </ul>
                      ) : (
                        <div className={styles.prefChips}>
                          {childScopes(region.id).map((pref) => (
                            <button
                              key={pref.id}
                              type="button"
                              className={styles.prefChip}
                              data-footprint-scope={pref.id}
                              data-scope-level="prefecture"
                              data-footprint-figures="none"
                              aria-pressed={scopeId === pref.id}
                              onClick={() => jumpTo(pref.id)}
                            >
                              {resolveLocalizedName(pref.names, lang).text}
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            </ul>
            <p className={styles.note}>{m.extentNote}</p>
            <p className={styles.note}>{m.regionSchemeNote}</p>
          </section>

          <section className={styles.litList} data-footprint-lit="">
            <h3 className={styles.heading}>
              {m.litHeading} ({litSegments.length})
            </h3>
            {litSegments.length === 0 ? (
              <p className={styles.muted}>{m.noRides}</p>
            ) : (
              <ul className={styles.litItems}>
                {litSegments.map(({ segment, label, lineName, color }) => (
                  <li key={segment.id}>
                    <button
                      type="button"
                      className={styles.litItem}
                      data-segment-id={segment.id}
                      data-lit="true"
                      aria-pressed={segmentId === segment.id}
                      onClick={() => selectSegment(segment.id, true)}
                    >
                      <span className={styles.swatch} style={{ background: color }} />
                      <span>{label}</span>
                      <span className={styles.muted}>{lineName}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.sources} data-footprint-sources="">
            <h3 className={styles.heading}>{m.sourcesHeading}</h3>
            <ul className={styles.sourceList}>
              {JAPAN_NATIONAL_SOURCES.map((record) => (
                <li key={record.id}>
                  {record.attributionText}
                  <span className={styles.muted}> · {record.license}</span>
                </li>
              ))}
            </ul>
            <p className={styles.note}>{m.sourcesNote}</p>
          </section>
        </div>
      </aside>

      {selectedEvidence ? (
        <div className={styles.evidence} data-footprint-evidence="">
          <button
            type="button"
            className={styles.close}
            aria-label={m.closeEvidence}
            onClick={() => setSegmentId(null)}
          >
            ×
          </button>
          <AtlasJourneyEvidenceCard
            trackGraph={evidenceGraph}
            lighting={lighting}
            mode="line"
            lang={lang}
            selectedSegmentId={segmentId}
            selectedMunicipalityCode={null}
          />
          <p className={styles.evidenceNote}>{m.evidenceSourcesNote}</p>
        </div>
      ) : areaPrefecture !== undefined && areaScope !== undefined ? (
        <div
          className={styles.evidence}
          data-footprint-area={areaPrefecture.code}
          data-collected={collectedRegions.has(areaPrefecture.region) ? 'true' : 'false'}
        >
          <button
            type="button"
            className={styles.close}
            aria-label={m.closeEvidence}
            onClick={() => setAreaCode(null)}
          >
            ×
          </button>
          <div className={styles.areaCard}>
            <p className={styles.label}>
              {areaRegion === undefined ? '' : resolveLocalizedName(areaRegion.names, lang).text}
            </p>
            <h4 className={styles.areaTitle}>
              {resolveLocalizedName(areaPrefecture.names, lang).text}
            </h4>
            {!collectedRegions.has(areaPrefecture.region) ? (
              <>
                <p className={styles.areaStatus}>{m.notCollected}</p>
                <p className={styles.note}>{m.areaNotCollected}</p>
              </>
            ) : areaCoverage === null ? (
              <p className={styles.note}>{m.areaNoPrefectureData}</p>
            ) : (
              figures(areaCoverage)
            )}
            <button type="button" className={styles.chip} onClick={() => jumpTo(areaScope.id)}>
              {m.jumpHere}
            </button>
          </div>
        </div>
      ) : null}

      <div className={styles.legend} aria-hidden="true">
        <span>
          <span className={styles.swatchLit} />
          {legacy.legendLit}
        </span>
        <span>
          <span className={styles.swatchUnlit} />
          {legacy.legendUnlit}
        </span>
      </div>
    </section>
  );
}
