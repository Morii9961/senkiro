/**
 * The four PMTiles layers of spec §3.2 (`rail_segments`, `rail_stations`,
 * `station_complexes`, `through_boundaries`) rebuilt as GeoJSON from a bundle's
 * `trackGraph`, with exactly the same property names. The map uses them when a bundle has
 * no published tiles (`pmtilesUrl === ''`), so one MapLibre style serves both sources.
 *
 * Derived values (`corridor_slot`, `corridor_count`, `importance_rank`) follow the spec's
 * definitions; they only affect drawing order and label density, never railway facts.
 */
import {
  type AppHub,
  hubFitsRegion,
  type Locale,
  type LocalizedNames,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import type { AtlasIndex } from './atlas-index.ts';
import { shortOperatorLabel } from './atlas-messages.ts';

export interface PointFeature<P> {
  type: 'Feature';
  id?: number;
  properties: P;
  geometry: { type: 'Point'; coordinates: [number, number] };
}

export interface LineFeature<P> {
  type: 'Feature';
  id?: number;
  properties: P;
  geometry: { type: 'LineString'; coordinates: [number, number][] };
}

export interface FeatureCollection<F> {
  type: 'FeatureCollection';
  features: F[];
}

interface LabelProps {
  label_zh_cn: string;
  label_ja: string;
  label_en: string;
}

export interface RailSegmentProps extends LabelProps {
  id: string;
  operator_id: string;
  primary_line_id: string;
  line_ids_json: string;
  color: string;
  line_class: string;
  is_shinkansen: boolean;
  corridor_slot: number;
  corridor_count: number;
}

export interface RailStationProps extends LabelProps {
  id: string;
  operator_id: string;
  complex_id: string;
  station_code: string;
  importance_rank: 1 | 2 | 3;
}

export const MAX_COMPLEX_OPERATOR_SLOTS = 6;

export interface StationComplexProps extends LabelProps {
  id: string;
  hub_key: AppHub | '';
  station_count: number;
  op0_color: string;
  op0_zh_cn: string;
  op0_ja: string;
  op0_en: string;
  op1_color: string;
  op1_zh_cn: string;
  op1_ja: string;
  op1_en: string;
  op2_color: string;
  op2_zh_cn: string;
  op2_ja: string;
  op2_en: string;
  op3_color: string;
  op3_zh_cn: string;
  op3_ja: string;
  op3_en: string;
  op4_color: string;
  op4_zh_cn: string;
  op4_ja: string;
  op4_en: string;
  op5_color: string;
  op5_zh_cn: string;
  op5_ja: string;
  op5_en: string;
}

export interface ThroughBoundaryProps extends LabelProps {
  id: string;
  boundary_station_id: string;
}

export interface RailLineLabelProps extends LabelProps {
  id: string;
  operator_id: string;
  primary_line_id: string;
  color: string;
  line_code: string;
  is_shinkansen: boolean;
}

export interface AtlasGeoJson {
  rail_segments: FeatureCollection<LineFeature<RailSegmentProps>>;
  rail_stations: FeatureCollection<PointFeature<RailStationProps>>;
  station_complexes: FeatureCollection<PointFeature<StationComplexProps>>;
  through_boundaries: FeatureCollection<PointFeature<ThroughBoundaryProps>>;
  rail_line_labels: FeatureCollection<LineFeature<RailLineLabelProps>>;
}

/** Complexes with a published (or in-progress) in-station model, by frozen complex ID. */
export const HUB_COMPLEX_IDS: Readonly<Record<AppHub, readonly SkId<'complex'>[]>> = {
  umeda: ['sk:complex:kansai:osaka-umeda'],
  kyoto: ['sk:complex:kansai:kyoto'],
  shinjuku: ['sk:complex:kanto:shinjuku'],
  yokohama: ['sk:complex:kanto:yokohama'],
  nagoya: ['sk:complex:chubu:nagoya'],
  sapporo: ['sk:complex:hokkaido:sapporo'],
  namba: ['sk:complex:kansai:osaka-namba'],
  sannomiya: ['sk:complex:kansai:kobe-sannomiya'],
  // Two complexes in the atlas, one in-station model.
  tokyo: ['sk:complex:kanto:tokyo', 'sk:complex:kanto:otemachi'],
  hakata: ['sk:complex:kyushu:hakata'],
  shinagawa: ['sk:complex:kanto:shinagawa'],
  ikebukuro: ['sk:complex:kanto:ikebukuro'],
  shibuya: ['sk:complex:kanto:shibuya'],
};

/** Hub stations that stand alone in the atlas: Yokohama has no complex there. */
const HUB_BY_STATION: Readonly<Record<string, AppHub>> = {
  'sk:station:kanto:jr-east-yokohama': 'yokohama',
};

/** The hub an atlas station belongs to, by itself or through its complex. */
export function hubForStation(stationId: string, complexId: string | null): AppHub | null {
  return HUB_BY_STATION[stationId] ?? (complexId === null ? null : hubForComplex(complexId));
}

export function hubForComplex(complexId: string): AppHub | null {
  for (const [hub, ids] of Object.entries(HUB_COMPLEX_IDS) as [AppHub, readonly string[]][]) {
    if (ids.includes(complexId)) {
      return hub;
    }
  }
  return null;
}

/** Empty strings, not guesses, for unknown names (the tile schema has no nulls). */
function labels(names: LocalizedNames): LabelProps {
  return { label_zh_cn: names.zh ?? '', label_ja: names.ja ?? '', label_en: names.en ?? '' };
}

/** Map-only place names, derived from the Kanto complex names used by both rail sources. */
export function compactKantoComplexNames(index: AtlasIndex, lang: Locale): Map<string, string> {
  const names = new Map<string, string>();
  for (const complex of index.complexes.values()) {
    const { text } = resolveLocalizedName(complex.names, lang);
    const compact = text
      .replace(/\s*(?:（[^（）]*）|\([^()]*\))$/u, '')
      .replace(/(?:駅?複合体|站?复合体|(?: Station)? Complex|駅|站| Station)$/u, '');
    if (compact !== '' && compact !== text) {
      names.set(complex.id, compact);
    }
  }
  return names;
}

/** Slot sequence 0, 1, -1, 2, -2 … for the n-th line sharing one corridor. */
export function corridorSlot(position: number): number {
  return position === 0 ? 0 : position % 2 === 1 ? (position + 1) / 2 : -position / 2;
}

function corridorKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function buildAtlasGeoJson(index: AtlasIndex): AtlasGeoJson {
  const { trackGraph, throughServices, region } = index.bundle;

  // Parallel lines between the same pair of stations (or a shared complex pair) share a
  // corridor and get distinct offset slots, ordered by line ID for stability.
  const complexOf = (stationId: string) =>
    index.stations.get(stationId)?.stationComplexId ?? stationId;
  const corridors = new Map<string, string[]>();
  for (const segment of trackGraph.segments) {
    const key = corridorKey(complexOf(segment.fromStationId), complexOf(segment.toStationId));
    const list = corridors.get(key) ?? [];
    list.push(segment.id);
    corridors.set(key, list);
  }
  const slotOf = new Map<string, { slot: number; count: number }>();
  for (const ids of corridors.values()) {
    const sorted = [...ids].sort((a, b) => a.localeCompare(b));
    for (const [position, id] of sorted.entries()) {
      slotOf.set(id, { slot: corridorSlot(position), count: sorted.length });
    }
  }

  const rail_segments = trackGraph.segments
    .filter((segment) => segment.geometry.length >= 2)
    .map((segment, i): LineFeature<RailSegmentProps> => {
      const primary = segment.railLineIds[0] ?? '';
      const line = index.lines.get(primary);
      const corridor = slotOf.get(segment.id) ?? { slot: 0, count: 1 };
      return {
        type: 'Feature',
        id: i,
        properties: {
          id: segment.id,
          operator_id: segment.operatorId,
          primary_line_id: primary,
          line_ids_json: JSON.stringify(segment.railLineIds),
          color: line?.color ?? '',
          line_class: segment.lineClass,
          is_shinkansen: segment.isShinkansen,
          corridor_slot: corridor.slot,
          corridor_count: corridor.count,
          ...labels(line?.names ?? segment.names),
        },
        geometry: { type: 'LineString', coordinates: segment.geometry },
      };
    });

  const hubComplexes = new Set(
    (Object.entries(HUB_COMPLEX_IDS) as [AppHub, readonly SkId<'complex'>[]][])
      .filter(([hub]) => hubFitsRegion(hub, region))
      .flatMap(([, ids]) => ids),
  );
  const rail_stations = trackGraph.stations.map((station, i): PointFeature<RailStationProps> => {
    const complex =
      station.stationComplexId === null ? undefined : index.complexes.get(station.stationComplexId);
    const lineCount = index.linesByStation.get(station.id)?.length ?? 0;
    const rank: 1 | 2 | 3 =
      complex !== undefined && (hubComplexes.has(complex.id) || complex.stationIds.length >= 3)
        ? 1
        : complex !== undefined || lineCount >= 2
          ? 2
          : 3;
    return {
      type: 'Feature',
      id: i,
      properties: {
        id: station.id,
        operator_id: station.operatorId,
        complex_id: station.stationComplexId ?? '',
        station_code: station.stationCode ?? '',
        importance_rank: rank,
        ...labels(station.names),
      },
      geometry: { type: 'Point', coordinates: station.coordinates },
    };
  });

  const station_complexes = trackGraph.complexes.map(
    (complex, i): PointFeature<StationComplexProps> => {
      const hub = hubForComplex(complex.id);
      const seenOps = new Set<string>();
      const ops: Array<{ color: string; zh: string; ja: string; en: string }> = [];
      for (const stationId of complex.stationIds) {
        const st = index.stations.get(stationId);
        const op = st === undefined ? undefined : index.operators.get(st.operatorId);
        if (op !== undefined && !seenOps.has(op.id)) {
          seenOps.add(op.id);
          ops.push({
            color: op.brandColor,
            zh: shortOperatorLabel(op.id, op.names.zh ?? op.names.ja ?? op.id, 'zh-CN'),
            ja: shortOperatorLabel(op.id, op.names.ja ?? op.names.en ?? op.id, 'ja'),
            en: shortOperatorLabel(op.id, op.names.en ?? op.names.ja ?? op.id, 'en'),
          });
        }
      }
      const opProps = Object.fromEntries(
        Array.from({ length: MAX_COMPLEX_OPERATOR_SLOTS }, (_, idx) => {
          const entry = ops[idx];
          return [
            [`op${idx}_color`, entry?.color ?? ''],
            [`op${idx}_zh_cn`, entry?.zh ?? ''],
            [`op${idx}_ja`, entry?.ja ?? ''],
            [`op${idx}_en`, entry?.en ?? ''],
          ];
        }).flat(),
      ) as Omit<StationComplexProps, 'id' | 'hub_key' | 'station_count' | keyof LabelProps>;
      return {
        type: 'Feature',
        id: i,
        properties: {
          id: complex.id,
          hub_key: hub !== null && hubFitsRegion(hub, region) ? hub : '',
          station_count: complex.stationIds.length,
          ...labels(complex.names),
          ...opProps,
        },
        geometry: { type: 'Point', coordinates: complex.coordinates },
      };
    },
  );

  const through_boundaries = throughServices.flatMap(
    (through, i): PointFeature<ThroughBoundaryProps>[] => {
      const boundary = index.stations.get(through.boundaryStationId);
      if (boundary === undefined) {
        return [];
      }
      return [
        {
          type: 'Feature',
          id: i,
          properties: {
            id: through.id,
            boundary_station_id: through.boundaryStationId,
            ...labels(through.names),
          },
          geometry: { type: 'Point', coordinates: boundary.coordinates },
        },
      ];
    },
  );

  const segsByLine = new Map<string, typeof trackGraph.segments>();
  for (const segment of trackGraph.segments) {
    if (segment.geometry.length < 2) {
      continue;
    }
    const primary = segment.railLineIds[0] ?? '';
    const list = segsByLine.get(primary) ?? [];
    list.push(segment);
    segsByLine.set(primary, list);
  }
  const rail_line_labels: LineFeature<RailLineLabelProps>[] = [];
  let labelSeq = 0;
  for (const [primaryLineId, segs] of [...segsByLine.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const line = index.lines.get(primaryLineId);
    if (line === undefined) {
      continue;
    }
    const used = new Array<boolean>(segs.length).fill(false);
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) {
        continue;
      }
      used[i] = true;
      const seed = segs[i];
      if (seed === undefined) {
        continue;
      }
      const coords: [number, number][] = seed.geometry.map(([lon, lat]) => [lon, lat]);
      let endId = seed.toStationId;
      for (let step = 0; step < segs.length; step++) {
        const nextIdx = segs.findIndex(
          (cand, j) => !used[j] && (cand.fromStationId === endId || cand.toStationId === endId),
        );
        if (nextIdx === -1) {
          break;
        }
        used[nextIdx] = true;
        const next = segs[nextIdx];
        if (next === undefined) {
          break;
        }
        const seq = next.fromStationId === endId ? next.geometry : [...next.geometry].reverse();
        for (const [lon, lat] of seq.slice(1)) {
          coords.push([lon, lat]);
        }
        endId = next.fromStationId === endId ? next.toStationId : next.fromStationId;
      }
      rail_line_labels.push({
        type: 'Feature',
        id: labelSeq++,
        properties: {
          id: `${primaryLineId}#${labelSeq}`,
          operator_id: line.operatorId,
          primary_line_id: primaryLineId,
          color: line.color,
          line_code: line.stationCodePrefix ?? '',
          is_shinkansen: line.lineClass === 'shinkansen',
          ...labels(line.names),
        },
        geometry: { type: 'LineString', coordinates: coords },
      });
    }
  }

  return {
    rail_segments: { type: 'FeatureCollection', features: rail_segments },
    rail_stations: { type: 'FeatureCollection', features: rail_stations },
    station_complexes: { type: 'FeatureCollection', features: station_complexes },
    through_boundaries: { type: 'FeatureCollection', features: through_boundaries },
    rail_line_labels: { type: 'FeatureCollection', features: rail_line_labels },
  };
}
