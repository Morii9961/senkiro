import {
  type AppTheme,
  type JourneySnapshot,
  type Locale,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { loadKansaiMunicipalityBoundaries } from '@senkiro/data-kansai/municipalities';
import { useEffect, useMemo, useState } from 'react';
import { JOURNEY_WEB } from '../../../i18n/journey-web.ts';
import { AtlasJourneyEvidenceCard } from './AtlasJourneyEvidenceCard.tsx';
import { AtlasJourneyMap } from './AtlasJourneyMap.tsx';
import styles from './atlas-journey.module.css';
import {
  type AtlasJourneyViewMode,
  computeAtlasLightingState,
  type MunicipalityBoundaryMap,
} from './atlas-journey-layers.ts';
import { ATLAS_JOURNEY_MESSAGES } from './atlas-journey-messages.ts';

export interface AtlasJourneyPanelProps {
  readonly trackGraph: TrackGraph;
  readonly snapshot: JourneySnapshot;
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly initialMode?: AtlasJourneyViewMode;
  readonly initialLineId?: SkId<'line'> | null;
  readonly initialOperatorId?: SkId<'operator'> | null;
  readonly initialSelectedSegmentId?: SkId<'segment'> | null;
  readonly initialSelectedMunicipalityCode?: string | null;
  readonly initialShowSources?: boolean;
  readonly loadBoundaries?: () => Promise<MunicipalityBoundaryMap>;
  readonly onModeChange?: (mode: AtlasJourneyViewMode) => void;
  readonly onLineChange?: (lineId: SkId<'line'> | null) => void;
  readonly onRecordLine?: (lineId: SkId<'line'>) => void;
}

export function AtlasJourneyPanel({
  trackGraph,
  snapshot,
  lang,
  theme,
  initialMode = 'line',
  initialLineId = null,
  initialOperatorId = null,
  initialSelectedSegmentId = null,
  initialSelectedMunicipalityCode = null,
  initialShowSources = false,
  loadBoundaries = loadKansaiMunicipalityBoundaries,
  onModeChange,
  onLineChange,
  onRecordLine,
}: AtlasJourneyPanelProps) {
  const m = ATLAS_JOURNEY_MESSAGES[lang];
  const [mode, setMode] = useState<AtlasJourneyViewMode>(initialMode);
  const [selectedLineId, setSelectedLineId] = useState<SkId<'line'> | null>(initialLineId);
  const [selectedOperatorId, setSelectedOperatorId] = useState<SkId<'operator'> | null>(
    initialOperatorId,
  );
  const [selectedSegmentId, setSelectedSegmentId] = useState<SkId<'segment'> | null>(
    initialSelectedSegmentId,
  );
  const [selectedMunicipalityCode, setSelectedMunicipalityCode] = useState<string | null>(
    initialSelectedMunicipalityCode,
  );
  const [boundaries, setBoundaries] = useState<MunicipalityBoundaryMap | null>(null);
  const [loadingBoundaries, setLoadingBoundaries] = useState(false);

  // Lazy-load boundaries ONLY when user activates municipality mode
  useEffect(() => {
    if (mode !== 'municipality' || boundaries !== null) {
      return;
    }
    let cancelled = false;
    setLoadingBoundaries(true);
    void loadBoundaries().then((loaded) => {
      if (!cancelled) {
        setBoundaries(loaded);
        setLoadingBoundaries(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, boundaries, loadBoundaries]);

  const lighting = useMemo(
    () =>
      computeAtlasLightingState(trackGraph, snapshot, {
        mode,
        lineId: selectedLineId,
        operatorId: selectedOperatorId,
      }),
    [trackGraph, snapshot, mode, selectedLineId, selectedOperatorId],
  );

  const switchMode = (nextMode: AtlasJourneyViewMode) => {
    setMode(nextMode);
    onModeChange?.(nextMode);
  };

  return (
    <section className={styles.panel} data-atlas-journey-panel="">
      <header className={styles.header}>
        <div>
          <h3 className={styles.title}>{m.heading}</h3>
          <p className={styles.subTitle}>{m.mapHint}</p>
        </div>
        <div className={styles.statsPillGroup}>
          <span className={styles.statPill} data-atlas-seg-ratio="">
            {m.coverageSegments}: {lighting.scopedCoverage.riddenSegments} /{' '}
            {lighting.scopedCoverage.totalSegments}
          </span>
          <span className={styles.statPill} data-atlas-km-ratio="">
            {m.coverageKm}:{' '}
            {lighting.scopedCoverage.knownKmRatio === null
              ? m.noKnownKm
              : `${lighting.scopedCoverage.knownRiddenKm.toFixed(1)} / ${lighting.scopedCoverage.knownTotalKm.toFixed(1)} km`}
          </span>
        </div>
      </header>

      <div className={styles.controlsRow}>
        <fieldset className={styles.modeGroup} aria-label={m.heading}>
          <button
            type="button"
            className={styles.modeBtn}
            aria-pressed={mode === 'line'}
            onClick={() => switchMode('line')}
          >
            {m.modeLine}
          </button>
          <button
            type="button"
            className={styles.modeBtn}
            aria-pressed={mode === 'operator'}
            onClick={() => switchMode('operator')}
          >
            {m.modeOperator}
          </button>
          <button
            type="button"
            className={styles.modeBtn}
            aria-pressed={mode === 'municipality'}
            onClick={() => switchMode('municipality')}
          >
            {m.modeMunicipality}
          </button>
        </fieldset>

        {mode === 'line' ? (
          <select
            className={styles.filterSelect}
            aria-label={m.modeLine}
            value={selectedLineId ?? ''}
            onChange={(e) => {
              const next = e.target.value ? (e.target.value as SkId<'line'>) : null;
              setSelectedLineId(next);
              onLineChange?.(next);
            }}
          >
            <option value="">{m.allScope}</option>
            {trackGraph.lines.map((line) => (
              <option key={line.id} value={line.id}>
                {resolveLocalizedName(line.names, lang).text}
              </option>
            ))}
          </select>
        ) : null}

        {mode === 'operator' ? (
          <select
            className={styles.filterSelect}
            aria-label={m.modeOperator}
            value={selectedOperatorId ?? ''}
            onChange={(e) =>
              setSelectedOperatorId(e.target.value ? (e.target.value as SkId<'operator'>) : null)
            }
          >
            <option value="">{m.allScope}</option>
            {trackGraph.operators.map((op) => (
              <option key={op.id} value={op.id}>
                {resolveLocalizedName(op.names, lang).text}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {selectedLineId && onRecordLine && mode === 'line' ? (
        <button
          type="button"
          className={styles.modeBtn}
          onClick={() => onRecordLine(selectedLineId)}
        >
          {JOURNEY_WEB[lang].record}
        </button>
      ) : null}
      {loadingBoundaries ? <p className={styles.loadingNote}>{m.loadingBoundaries}</p> : null}

      <div className={styles.layoutSplit}>
        <AtlasJourneyMap
          trackGraph={trackGraph}
          lighting={lighting}
          mode={mode}
          theme={theme}
          lang={lang}
          boundaries={boundaries}
          selectedSegmentId={selectedSegmentId}
          selectedMunicipalityCode={selectedMunicipalityCode}
          onSelectSegment={(segId) => {
            setSelectedSegmentId(segId);
            setSelectedMunicipalityCode(null);
          }}
          onSelectMunicipality={(code) => {
            setSelectedMunicipalityCode(code);
            setSelectedSegmentId(null);
          }}
        />

        <AtlasJourneyEvidenceCard
          trackGraph={trackGraph}
          lighting={lighting}
          mode={mode}
          lang={lang}
          selectedSegmentId={selectedSegmentId}
          selectedMunicipalityCode={selectedMunicipalityCode}
          initialShowSources={initialShowSources}
        />
      </div>
    </section>
  );
}
