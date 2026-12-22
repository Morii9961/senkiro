/** The two national PMTiles archives of the tile pack. */

import { ksjLineKey } from '../../../data-pipeline/src/ksj-national-stations.ts';
import { stitchLineSegments } from '../../../data-pipeline/src/line-stitcher.ts';
import { simplifyCoords } from '../../../data-pipeline/src/osm-pbf-reader.ts';
import {
  buildPmtilesArchive,
  type GeoJsonFeature,
  type PmtilesLayerSpec,
} from '../../../data-pipeline/src/pmtiles-writer.ts';
import { KSJ_N02_25_SOURCE, KSJ_N03_2026_SOURCE } from '../../src/index.ts';
import { BORDER_LEVELS } from './municipality-job.ts';
import type { MunicipalityData } from './municipality-step.ts';
import type { RailCatalogue } from './rail-catalogue.ts';
import type { NationalRailInputs } from './station-inputs.ts';

const JAPAN_BOUNDS = [122.5, 20, 154.5, 46] as const;
const MIN_ZOOM = 3;
/** About 2 m: below the grid of a z12 tile. */
const RAIL_TOLERANCE = 0.00002;

export const RAIL_MAX_ZOOM = 13;
export const STATION_MIN_ZOOM = 6;
export const PLATFORM_MIN_ZOOM = 11;
export const MUNICIPALITY_MAX_ZOOM = BORDER_LEVELS[BORDER_LEVELS.length - 1]?.maxZoom ?? 12;

const collection = (features: GeoJsonFeature[]) => ({
  type: 'FeatureCollection' as const,
  features,
});

const layerInfo = (
  id: string,
  minzoom: number,
  maxzoom: number,
  fields: Record<string, 'String' | 'Number'>,
) => ({ id, minzoom, maxzoom, fields });

/** `rail`, `platforms` and `stations`. */
export function buildRailTiles(
  inputs: NationalRailInputs,
  rail: RailCatalogue,
  municipalityOf: ReadonlyMap<string, string | null>,
): Buffer {
  const byKey = new Map<string, NationalRailInputs['sections'][number][]>();
  for (const section of inputs.sections) {
    const key = ksjLineKey(section.operatorName, section.lineName);
    byKey.set(key, [...(byKey.get(key) ?? []), section]);
  }
  const railFeatures = rail.lines.flatMap((line): GeoJsonFeature[] => {
    // Joined sections stay visible at low zoom, where the tiler drops very short lines.
    const byType = new Map<string, NationalRailInputs['sections'][number][]>();
    for (const section of byKey.get(line.key) ?? []) {
      const type = `${section.operatorType}/${section.railwayType}`;
      byType.set(type, [...(byType.get(type) ?? []), section]);
    }
    return [...byType.values()].flatMap((sections) => {
      const first = sections[0] as (typeof sections)[number];
      const properties = {
        id: line.id,
        name: line.nameJa,
        op: rail.operators[line.operator]?.nameJa,
        t: Number(first.operatorType),
        k: Number(first.railwayType),
      };
      return stitchLineSegments(
        sections.map(({ coordinates }) => ({
          fromId: String(coordinates[0]),
          toId: String(coordinates[coordinates.length - 1]),
          coords: coordinates,
        })),
      ).map((chain) => ({
        type: 'Feature',
        properties,
        geometry: { type: 'LineString', coordinates: simplifyCoords(chain, RAIL_TOLERANCE) },
      }));
    });
  });
  const stationProperties = (station: NationalRailInputs['build']['stations'][number]) => ({
    id: station.id,
    name: station.nameJa,
    op: station.operatorName,
    g: station.groupCodes[0],
    m: municipalityOf.get(station.id),
    n: station.lineKeys.length,
    t: Math.min(
      ...station.lineKeys.flatMap((key) =>
        (rail.lines[rail.lineIndex.get(key) ?? -1]?.operatorTypes ?? []).map(Number),
      ),
    ),
  });
  const layers: PmtilesLayerSpec[] = [
    { name: 'rail', featureCollection: collection(railFeatures) },
    {
      name: 'platforms',
      minZoom: PLATFORM_MIN_ZOOM,
      featureCollection: collection(
        inputs.build.stations.flatMap((station) =>
          station.platforms.map(
            ({ stationCode, coordinates }): GeoJsonFeature => ({
              type: 'Feature',
              properties: { id: station.id, code: stationCode },
              geometry: { type: 'LineString', coordinates },
            }),
          ),
        ),
      ),
    },
    {
      name: 'stations',
      minZoom: STATION_MIN_ZOOM,
      featureCollection: collection(
        inputs.build.stations.map((station) => ({
          type: 'Feature',
          properties: stationProperties(station),
          geometry: { type: 'Point', coordinates: station.coordinates },
        })),
      ),
    },
  ];
  return buildPmtilesArchive({
    minZoom: MIN_ZOOM,
    maxZoom: RAIL_MAX_ZOOM,
    bounds: JAPAN_BOUNDS,
    center: [137, 36, 5],
    layers,
    metadata: {
      name: 'SENKIRO national rail',
      attribution: [KSJ_N02_25_SOURCE, KSJ_N03_2026_SOURCE]
        .map((s) => s.attributionText)
        .join(' | '),
      license: 'CC BY 4.0',
      format: 'pbf',
      vector_layers: [
        layerInfo('rail', MIN_ZOOM, RAIL_MAX_ZOOM, {
          id: 'String',
          name: 'String',
          op: 'String',
          t: 'Number',
          k: 'Number',
        }),
        layerInfo('platforms', PLATFORM_MIN_ZOOM, RAIL_MAX_ZOOM, { id: 'String', code: 'String' }),
        layerInfo('stations', STATION_MIN_ZOOM, RAIL_MAX_ZOOM, {
          id: 'String',
          name: 'String',
          op: 'String',
          g: 'String',
          m: 'String',
          n: 'Number',
          t: 'Number',
        }),
      ],
    },
  });
}

/** `municipalities` (polygons, three levels of detail) and `municipality_labels`. */
export function buildMunicipalityTiles(data: MunicipalityData): Buffer {
  const labelOf = (m: MunicipalityData['municipalities'][number]) => ({
    code: m.code,
    pref: m.code.slice(0, 2),
    name: `${m.nameJa}${m.wardNameJa ?? ''}`,
  });
  const layers: PmtilesLayerSpec[] = BORDER_LEVELS.map(({ minZoom, maxZoom }, level) => ({
    name: 'municipalities',
    minZoom,
    maxZoom,
    featureCollection: collection(
      data.municipalities.flatMap((m) =>
        (m.levels[level] ?? []).map(
          (coordinates): GeoJsonFeature => ({
            type: 'Feature',
            properties: labelOf(m),
            geometry: { type: 'Polygon', coordinates },
          }),
        ),
      ),
    ),
  }));
  layers.push({
    name: 'municipality_labels',
    minZoom: 7,
    featureCollection: collection(
      data.municipalities.map((m) => ({
        type: 'Feature',
        properties: labelOf(m),
        geometry: { type: 'Point', coordinates: m.labelPoint },
      })),
    ),
  });
  const fields = { code: 'String', pref: 'String', name: 'String' } as const;
  return buildPmtilesArchive({
    minZoom: MIN_ZOOM,
    maxZoom: MUNICIPALITY_MAX_ZOOM,
    bounds: JAPAN_BOUNDS,
    center: [137, 36, 5],
    layers,
    metadata: {
      name: 'SENKIRO national municipalities',
      attribution: KSJ_N03_2026_SOURCE.attributionText,
      license: 'CC BY 4.0',
      format: 'pbf',
      vector_layers: [
        layerInfo('municipalities', MIN_ZOOM, MUNICIPALITY_MAX_ZOOM, fields),
        layerInfo('municipality_labels', 7, MUNICIPALITY_MAX_ZOOM, fields),
      ],
    },
  });
}
