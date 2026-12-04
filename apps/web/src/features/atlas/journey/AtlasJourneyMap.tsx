import {
  type AppTheme,
  type Locale,
  type LonLat,
  type MunicipalityGeometry,
  resolveLocalizedName,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { useMemo } from 'react';
import styles from './atlas-journey.module.css';
import type {
  AtlasJourneyViewMode,
  AtlasLightingState,
  MunicipalityBoundaryMap,
} from './atlas-journey-layers.ts';
import { ATLAS_JOURNEY_MESSAGES } from './atlas-journey-messages.ts';

export interface AtlasJourneyMapProps {
  readonly trackGraph: TrackGraph;
  readonly lighting: AtlasLightingState;
  readonly mode: AtlasJourneyViewMode;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly boundaries: MunicipalityBoundaryMap | null;
  readonly selectedSegmentId: SkId<'segment'> | null;
  readonly selectedMunicipalityCode: string | null;
  readonly onSelectSegment: (segmentId: SkId<'segment'>) => void;
  readonly onSelectMunicipality: (code: string) => void;
}

const WIDTH = 760;
const HEIGHT = 480;
const PAD = 24;

function computeProjection(
  coordinates: readonly LonLat[],
): (lonLat: readonly [number, number]) => [number, number] {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const [lon, lat] of coordinates) {
    if (lon < minLon) {
      minLon = lon;
    }
    if (lon > maxLon) {
      maxLon = lon;
    }
    if (lat < minLat) {
      minLat = lat;
    }
    if (lat > maxLat) {
      maxLat = lat;
    }
  }
  if (!Number.isFinite(minLon)) {
    minLon = 135.0;
    maxLon = 136.2;
    minLat = 34.4;
    maxLat = 35.2;
  }

  const lonSpan = Math.max(0.015, maxLon - minLon);
  const latSpan = Math.max(0.015, maxLat - minLat);
  const cosLat = Math.cos(((minLat + maxLat) * 0.5 * Math.PI) / 180);
  const scaleX = (WIDTH - PAD * 2) / (lonSpan * cosLat);
  const scaleY = (HEIGHT - PAD * 2) / latSpan;
  const scale = Math.min(scaleX, scaleY);

  const usedW = lonSpan * cosLat * scale;
  const usedH = latSpan * scale;
  const offsetX = (WIDTH - usedW) * 0.5;
  const offsetY = (HEIGHT - usedH) * 0.5;

  return ([lon, lat]) => {
    const x = offsetX + (lon - minLon) * cosLat * scale;
    const y = HEIGHT - offsetY - (lat - minLat) * scale;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  };
}

function geometryToPath(
  geometry: MunicipalityGeometry,
  project: (lonLat: readonly [number, number]) => [number, number],
): string {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const parts: string[] = [];
  for (const poly of polygons) {
    for (const ring of poly) {
      if (ring.length === 0) {
        continue;
      }
      const cmds = ring.map((pt, idx) => {
        const [x, y] = project(pt);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      });
      parts.push(`${cmds.join(' ')} Z`);
    }
  }
  return parts.join(' ');
}

export function AtlasJourneyMap({
  trackGraph,
  lighting,
  mode,
  theme,
  lang,
  boundaries,
  selectedSegmentId,
  selectedMunicipalityCode,
  onSelectSegment,
  onSelectMunicipality,
}: AtlasJourneyMapProps) {
  const m = ATLAS_JOURNEY_MESSAGES[lang];
  const project = useMemo(() => {
    const scoped = lighting.scopedSegments;
    const coordinates =
      scoped.length > 0 && scoped.length < trackGraph.segments.length && mode !== 'municipality'
        ? scoped.flatMap(({ geometry }) => geometry)
        : trackGraph.stations.map(({ coordinates }) => coordinates);
    return computeProjection(coordinates);
  }, [trackGraph, lighting.scopedSegments, mode]);
  const scopedIds = useMemo(
    () => new Set(lighting.scopedSegments.map((s) => s.id)),
    [lighting.scopedSegments],
  );

  const litAccent = theme === 'dark' ? '#ff8a65' : '#b8432a';
  const haloColor = theme === 'dark' ? '#13161b' : '#ffffff';
  const dimStroke = theme === 'dark' ? '#465060' : '#c6c2b8';

  const municipalityPaths = useMemo(() => {
    if (mode !== 'municipality' || !boundaries) {
      return [];
    }
    return Object.entries(boundaries).map(([code, geom]) => ({
      code,
      d: geometryToPath(geom, project),
      lit: lighting.litMunicipalities.has(code),
    }));
  }, [mode, boundaries, project, lighting.litMunicipalities]);

  const segmentPaths = useMemo(
    () =>
      trackGraph.segments
        .filter((seg) => seg.geometry.length >= 2)
        .map((seg) => {
          const d = seg.geometry
            .map((pt, i) => {
              const [x, y] = project(pt);
              return `${i === 0 ? 'M' : 'L'}${x},${y}`;
            })
            .join(' ');
          const inScope = scopedIds.has(seg.id);
          const lit = inScope && lighting.litSegmentIds.has(seg.id);
          return { seg, d, inScope, lit };
        }),
    [trackGraph.segments, project, scopedIds, lighting.litSegmentIds],
  );

  const unresolvedDots = useMemo(
    () =>
      lighting.unresolvedVisits.flatMap((uv) => {
        const station = trackGraph.stations.find((s) => s.id === uv.stationId);
        if (!station) {
          return [];
        }
        const [x, y] = project(station.coordinates);
        return [{ ...uv, x, y, label: resolveLocalizedName(station.names, lang).text }];
      }),
    [lighting.unresolvedVisits, trackGraph.stations, project, lang],
  );

  return (
    <div className={styles.mapFrame} data-atlas-journey-map="" data-mode={mode}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.mapSvg}
        role="img"
        aria-label={m.heading}
      >
        {/* Optional Municipality polygons (lazy loaded only in municipality mode) */}
        {municipalityPaths.length > 0 ? (
          <g data-municipality-polygons="">
            {municipalityPaths.map(({ code, d, lit }) => {
              const isSelected = selectedMunicipalityCode === code;
              const fill = lit
                ? theme === 'dark'
                  ? 'rgba(255, 138, 101, 0.34)'
                  : 'rgba(184, 67, 42, 0.24)'
                : 'transparent';
              const stroke =
                isSelected || lit
                  ? litAccent
                  : theme === 'dark'
                    ? 'rgba(180, 188, 200, 0.25)'
                    : 'rgba(35, 39, 46, 0.18)';
              if (!lit) {
                return (
                  <path
                    key={code}
                    d={d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={0.7}
                    data-muni-code={code}
                    data-muni-lit="false"
                  />
                );
              }
              return (
                // biome-ignore lint/a11y/useSemanticElements: Interactive map polygon must be an SVG path.
                <path
                  key={code}
                  d={d}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 1.8 : 0.9}
                  data-muni-code={code}
                  data-muni-lit="true"
                  role="button"
                  tabIndex={0}
                  aria-label={code}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectMunicipality(code)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMunicipality(code);
                    }
                  }}
                />
              );
            })}
          </g>
        ) : null}

        {/* Base unridden segments */}
        <g>
          {segmentPaths
            .filter((item) => !item.lit)
            .map(({ seg, d, inScope }) => (
              // biome-ignore lint/a11y/useSemanticElements: Interactive map segment must be an SVG path.
              <path
                key={seg.id}
                d={d}
                fill="none"
                stroke={dimStroke}
                strokeWidth={inScope ? 1.5 : 0.9}
                strokeOpacity={inScope ? 0.6 : 0.24}
                strokeLinecap="round"
                data-segment-id={seg.id}
                data-lit="false"
                role="button"
                tabIndex={0}
                aria-label={seg.id}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectSegment(seg.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSegment(seg.id);
                  }
                }}
              />
            ))}
        </g>

        {/* Lit ridden segments (strictly matched by segment ID) */}
        <g>
          {segmentPaths
            .filter((item) => item.lit)
            .map(({ seg, d, inScope }) => {
              const isSelected = selectedSegmentId === seg.id;
              return (
                // biome-ignore lint/a11y/useSemanticElements: Interactive map segment group must be an SVG element.
                <g
                  key={seg.id}
                  role="button"
                  tabIndex={0}
                  aria-label={seg.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectSegment(seg.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSegment(seg.id);
                    }
                  }}
                >
                  <path
                    d={d}
                    fill="none"
                    stroke={haloColor}
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={isSelected ? 7.5 : 5.5}
                    strokeLinecap="round"
                    strokeOpacity={inScope ? 0.95 : 0.5}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={litAccent}
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={isSelected ? 4.6 : 3.4}
                    strokeLinecap="round"
                    strokeOpacity={inScope ? 1 : 0.45}
                    data-segment-id={seg.id}
                    data-lit="true"
                  />
                </g>
              );
            })}
        </g>

        {/* Unresolved / expired station markers in municipality mode */}
        {mode === 'municipality'
          ? unresolvedDots.map((dot) => (
              <g key={`${dot.rideId}-${dot.stationId}`} data-unresolved-station={dot.stationId}>
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={5.5}
                  fill="none"
                  stroke={theme === 'dark' ? '#ffc46b' : '#8a5a00'}
                  strokeWidth={2}
                  strokeDasharray="2 2"
                />
                <title>{`${dot.label} (${dot.travelDate}) -> null`}</title>
              </g>
            ))
          : null}
      </svg>

      <div className={styles.legendRow}>
        <span className={styles.legendItem}>
          <span className={styles.swatchLit} />
          {m.legendLit}
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchUnlit} />
          {m.legendUnlit}
        </span>
        {mode === 'municipality' ? (
          <>
            <span className={styles.legendItem}>
              <span className={styles.swatchMuniLit} />
              {m.legendMuniLit}
            </span>
            <span className={styles.legendItem}>
              <span className={styles.swatchMuniNull} />
              {m.legendMuniNull}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}
