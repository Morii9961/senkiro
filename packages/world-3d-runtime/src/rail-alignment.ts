import { type CityPackConfig, createCityFrame, enuToSceneXYZ } from '@senkiro/city-3d-core';
import type { TrackControlPoint } from '@senkiro/world-3d-motion';
import { WorldRuntimeError } from './errors.ts';

export const RAIL_ALIGNMENT_SCHEMA = 'senkiro.rail-alignment/1';

export interface AlignmentStructure {
  readonly kind: 'bridge';
  readonly fromM: number;
  readonly toM: number;
  readonly sourceId: string;
}

export interface AlignmentStop {
  readonly anchorId: string;
  readonly osmNodeId: number;
  readonly chainageM: number;
  readonly anchorDistanceM: number;
  /** Platform track number from the stop position's `local_ref`, when mapped. */
  readonly trackRef: string | null;
  /** Station number from the stop position's `ref`, when mapped. */
  readonly stationCode: string | null;
}

export interface SignText {
  readonly ja: string;
  readonly en: string;
}

/** Texts shown at, or by a train that last stopped at, one station. */
export interface SignageStation {
  /** Direction on the printed header of a departure board; its LED rows show `board`. */
  readonly header: SignText;
  readonly board: SignText;
  /** Direction on the train from this station onwards. */
  readonly train: SignText;
  readonly next: SignText;
}

/** Sign texts checked against photographs. Without them the signs show a dash. */
export interface AlignmentSignage {
  readonly lineCode: string;
  readonly lineVariantJa: string;
  readonly doorsPerSide: number;
  readonly stations: Readonly<Record<string, SignageStation>>;
}

/** What the boards and the fleet need to know about the service on a track. */
export interface AlignmentService {
  readonly lineNameJa: string;
  readonly lineNameEn: string;
  readonly lineColorHex: string;
  readonly directionJa: string;
  readonly directionEn: string;
  readonly carCount: number;
  /** Number painted on the car that leads in the direction of travel: 1 or `carCount`. */
  readonly headCarNumber: number;
  readonly signage?: AlignmentSignage;
}

export interface AlignmentTrack {
  readonly trackId: string;
  readonly name: { readonly ja: string; readonly en: string };
  readonly relationId: number;
  readonly lengthM: number;
  readonly maxFillM: number;
  /** Absolute zone-plane easting, northing and rail height (orthometric metres). */
  readonly points: readonly (readonly [number, number, number])[];
  /** Bare-earth height under each point. */
  readonly groundM: readonly number[];
  readonly service: AlignmentService;
  readonly structures: readonly AlignmentStructure[];
  readonly stops: readonly AlignmentStop[];
}

export interface PlatformFace {
  readonly trackId: string;
  readonly side: 'left' | 'right';
  readonly fromM: number;
  readonly toM: number;
  readonly edgeOffsetM: number;
}

export interface AlignmentPlatform {
  readonly wayId: number;
  readonly ref: string | null;
  readonly outline: readonly (readonly [number, number])[];
  readonly faces: readonly PlatformFace[];
}

export interface StationNeighborSignSpec {
  readonly ja: string;
  readonly en: string;
  readonly code: string;
}

export interface StationTransferBadgeSpec {
  readonly code: string;
  readonly colorHex: string;
  readonly textHex: string;
  readonly ja: string;
  readonly en: string;
}

export interface StationPlatformSignage {
  readonly threeLetterCode: string | null;
  readonly lineCode: string;
  readonly stationNumber: string;
  readonly lineColorHex: string;
  readonly darkBandColorHex: string;
  readonly kanjiDisplay: string;
  readonly hiragana: string;
  readonly zhHans: string;
  readonly ko: string;
  readonly en: string;
  readonly zoneBadges: readonly { readonly label: string; readonly filled: boolean }[];
  readonly forwardPrev: StationNeighborSignSpec;
  readonly forwardNext: StationNeighborSignSpec;
  readonly exits: readonly SignText[];
  readonly railTransfers: readonly StationTransferBadgeSpec[];
  readonly otherTransfers: SignText;
}

export interface RailAlignment {
  readonly schema: typeof RAIL_ALIGNMENT_SCHEMA;
  readonly cityId: string;
  readonly epsg: number;
  readonly corridorId: string;
  readonly provenance: {
    readonly osmSnapshot: string;
    readonly osmUrl: string;
    readonly attributionIds: readonly string[];
    readonly notes: string;
  };
  readonly tracks: readonly AlignmentTrack[];
  readonly platforms: readonly AlignmentPlatform[];
  /** Optional station nameplate & exit/transfer wayfinding data keyed by anchorId. */
  readonly stationSignage?: Readonly<Record<string, StationPlatformSignage>>;
}

function invalid(message: string): never {
  throw new WorldRuntimeError('ALIGNMENT_INVALID', message);
}

/** Checks a rail alignment document against the city it will be drawn in. */
export function parseRailAlignment(input: unknown, config: CityPackConfig): RailAlignment {
  const doc = input as RailAlignment;
  if (typeof input !== 'object' || input === null || doc.schema !== RAIL_ALIGNMENT_SCHEMA) {
    invalid(`Rail alignment must have schema ${RAIL_ALIGNMENT_SCHEMA}.`);
  }
  if (doc.cityId !== config.cityId || doc.epsg !== config.epsgZone) {
    invalid(
      `Rail alignment is for ${doc.cityId} (EPSG:${doc.epsg}), not ${config.cityId} (EPSG:${config.epsgZone}).`,
    );
  }
  if (!Array.isArray(doc.tracks) || doc.tracks.length === 0 || !Array.isArray(doc.platforms)) {
    invalid('Rail alignment has no tracks.');
  }
  const anchors = new Set(config.stationHeroAnchors.map((a) => a.anchorId));
  const attributions = new Set(config.attributions.map((a) => a.id));
  const missing = doc.provenance.attributionIds.filter((id) => !attributions.has(id));
  if (missing.length > 0) {
    invalid(`Rail alignment cites unknown attributions: ${missing.join(', ')}.`);
  }
  const ids = new Set<string>();
  for (const track of doc.tracks) {
    if (ids.has(track.trackId)) {
      invalid(`Duplicate track ${track.trackId}.`);
    }
    ids.add(track.trackId);
    if (
      track.points.length < 2 ||
      track.points.some((p: readonly number[]) => p.length !== 3 || !p.every(Number.isFinite))
    ) {
      invalid(`Track ${track.trackId} has unusable points.`);
    }
    if (track.groundM.length !== track.points.length || !track.groundM.every(Number.isFinite)) {
      invalid(`Track ${track.trackId} needs one ground height per point.`);
    }
    const { headCarNumber, carCount } = track.service;
    if (carCount < 2 || (headCarNumber !== 1 && headCarNumber !== carCount)) {
      invalid(`Track ${track.trackId} has an impossible formation.`);
    }
    const unsigned = track.stops.find(
      (s: AlignmentStop) => track.service.signage && !track.service.signage.stations[s.anchorId],
    );
    if (unsigned) {
      invalid(`Track ${track.trackId} has sign texts but none for ${unsigned.anchorId}.`);
    }
    for (const stop of track.stops) {
      if (!anchors.has(stop.anchorId)) {
        invalid(`Track ${track.trackId} stops at unknown anchor ${stop.anchorId}.`);
      }
      if (!(stop.chainageM >= 0 && stop.chainageM <= track.lengthM)) {
        invalid(`Stop ${stop.anchorId} lies outside track ${track.trackId}.`);
      }
    }
  }
  for (const platform of doc.platforms) {
    for (const face of platform.faces) {
      if (!ids.has(face.trackId) || !(face.toM > face.fromM)) {
        invalid(`Platform ${platform.wayId} has a bad face.`);
      }
    }
  }
  return doc;
}

/** Control points in the pack's local ENU frame, ready for `buildSmoothTrack`. */
export function alignmentControlPoints(
  track: AlignmentTrack,
  origin: { readonly easting: number; readonly northing: number },
): TrackControlPoint[] {
  return track.points.map(([e, n, up]) => ({
    east: e - origin.easting,
    north: n - origin.northing,
    up,
  }));
}

export interface HubPlace {
  readonly hubId: string;
  readonly name: { readonly ja: string; readonly en: string };
  /** Scene position; `y` is 0 and the caller adds the ground height. */
  readonly scene: readonly [number, number, number];
}

/** One fly-to target per station anchor of the city pack, in declaration order. */
export function hubPlaces(config: CityPackConfig): HubPlace[] {
  const frame = createCityFrame(config);
  return config.stationHeroAnchors.map((a) => {
    const p = frame.lonLatToLocal(a.lonLat[0], a.lonLat[1]);
    return { hubId: a.anchorId, name: a.name, scene: enuToSceneXYZ(p.east, p.north, 0) };
  });
}
