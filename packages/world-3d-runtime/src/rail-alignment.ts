import { type CityPackConfig, createCityFrame, enuToSceneXYZ } from '@senkiro/city-3d-core';
import type { TrackControlPoint } from '@senkiro/world-3d-motion';
import type {
  GuideExitEntry,
  GuidePictogram,
  GuideTransferEntry,
} from './boards/guide-sign-fields.ts';
import { WorldRuntimeError } from './errors.ts';

export const RAIL_ALIGNMENT_SCHEMA = 'senkiro.rail-alignment/1';

export type PlatformEnvironment = 'elevated' | 'underground';
export type UndergroundPlatformKind = 'island' | 'side';
export type UndergroundColumnVariant = 'column-steel' | 'column-stone' | 'column-tile' | 'none';
export type UndergroundScreenDoorKind = 'none' | 'half' | 'full';
export type UndergroundTunnelKind = 'circle' | 'box';

export interface UndergroundStationStyle {
  readonly platformKind?: UndergroundPlatformKind;
  readonly columnVariant?: UndergroundColumnVariant;
  readonly screenDoors?: UndergroundScreenDoorKind;
  readonly tunnelKind?: UndergroundTunnelKind;
  readonly accentColorHex?: string;
  /**
   * Colours of single kit materials, as photographs of this line show them. Textured ones take
   * linear factors, which may exceed one to lighten the texture.
   */
  readonly surfaceColors?: Readonly<Record<string, string | readonly [number, number, number]>>;
  /** Sliding panels of the screen doors where they are not as white as the fixed ones. */
  readonly screenDoorLeafHex?: string;
  readonly kitVersion?: string;
}

export interface FleetPackRef {
  readonly series: string;
  readonly version: string;
  readonly hasLeadRear?: boolean;
  readonly hasMidPantograph?: boolean;
}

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
  /** Operator layout ids from `BOARD_LAYOUTS`, `NAME_SIGN_LAYOUTS`, `GUIDE_SIGN_LAYOUTS`. */
  readonly boardLayoutId?: string;
  readonly nameSignLayoutId?: string;
  readonly guideSignLayoutId?: string;
  /** Train service class label (e.g. Local / Rapid) when a board displays one. */
  readonly trainType?: SignText;
  readonly trainTypeColorHex?: string;
  /**
   * External fleet pack (`p4-fleet/<series>/<version>`) overriding the default train. `null` says
   * that the trains of this line are not modelled: none is shown, rather than one of another line.
   */
  readonly fleetPack?: FleetPackRef | null;
  /** Series that runs here, for the note shown while it is not modelled. */
  readonly rollingStock?: SignText;
  /** Coupler to coupler; sets where doors and boarding marks are. The built-in train has 20 m. */
  readonly carLengthM?: number;
  /** Optional suspended colour-coded boarding lamp rack style. */
  readonly boardingLamps?: 'five' | 'four' | 'none';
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
  /** Documented form of an underground platform; its width then follows the track spacing. */
  readonly kind?: UndergroundPlatformKind;
  /** Screen doors of this platform where they differ from the rest of the line. */
  readonly screenDoors?: UndergroundScreenDoorKind;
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
  /** Optional operator-specific exit/transfer entries with exit codes or circular badges. */
  readonly guideExits?: readonly GuideExitEntry[];
  readonly guideTransfers?: readonly GuideTransferEntry[];
  readonly guideArrow?: 'down' | 'up' | 'left' | 'right' | 'none';
  readonly guidePictogram?: GuidePictogram;
  readonly specialNote?: SignText;
}

export interface RailAlignment {
  readonly schema: typeof RAIL_ALIGNMENT_SCHEMA;
  readonly cityId: string;
  readonly epsg: number;
  readonly corridorId: string;
  /** Elevated viaduct/at-grade platforms or underground tunnel/station kit. Defaults to elevated. */
  readonly platformEnvironment?: PlatformEnvironment;
  /** Underground architectural style parameters when `platformEnvironment === 'underground'`. */
  readonly undergroundStyle?: UndergroundStationStyle;
  readonly provenance: {
    readonly osmSnapshot: string;
    readonly osmUrl: string;
    readonly attributionIds: readonly string[];
    readonly notes: string;
  };
  readonly tracks: readonly AlignmentTrack[];
  readonly platforms: readonly AlignmentPlatform[];
  /**
   * Stations above ground whose platforms are roofed over by a hall. The eye adapts to the hall
   * there, as it does under the street, not to the sunlit city outside.
   */
  readonly stationHalls?: readonly string[];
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

export interface CorridorAlignmentSpec {
  readonly corridorId?: string;
  readonly platformEnvironment: PlatformEnvironment;
  readonly undergroundStyle?: UndergroundStationStyle;
  /** Orthometric ground height baseline (T.P. metres) for corridor elevation derivation. */
  readonly groundElevationM: number;
  /** Rail top offset relative to `groundElevationM` (+ elevated viaduct, - underground tunnel). */
  readonly railOffsetM: number;
  /** Platform length in metres (default 144 m = 12 bays × 12 m). */
  readonly platformLengthM?: number;
  /** Platform width in metres (default 7.2 m island / 4.8 m side). */
  readonly platformWidthM?: number;
  readonly forwardTrackId?: string;
  readonly reverseTrackId?: string;
  readonly forwardService: AlignmentService;
  readonly reverseService?: AlignmentService;
  readonly stationCodes?: Readonly<Record<string, string>>;
  readonly trackRefs?: { readonly forward: string; readonly reverse: string };
  readonly stationSignage?: Readonly<Record<string, StationPlatformSignage>>;
  readonly provenanceNotes?: string;
}

const SYNTH_EDGE_M = 1.6;
const SYNTH_STEP_M = 10;
const SYNTH_TAIL_M = 180;

/**
 * Pure city-agnostic alignment builder that constructs a smooth double-track corridor with
 * geodetically accurate station platforms from any `CityPackConfig`'s `railCorridors` and
 * `stationHeroAnchors` when no pre-extracted OSM PBF alignment JSON is bundled.
 */
export function synthesizeCorridorAlignment(
  config: CityPackConfig,
  spec: CorridorAlignmentSpec,
): RailAlignment {
  const corridor =
    (spec.corridorId
      ? config.railCorridors.find((c) => c.corridorId === spec.corridorId)
      : config.railCorridors[0]) ?? config.railCorridors[0];
  if (!corridor || corridor.anchorSequence.length < 2) {
    invalid(`City pack ${config.cityId} has no corridor with at least two anchors.`);
  }
  const frame = createCityFrame(config);
  const anchorPts = corridor.anchorSequence.map((anchorId) => {
    const anchor = config.stationHeroAnchors.find((a) => a.anchorId === anchorId);
    if (!anchor) {
      invalid(`Corridor ${corridor.corridorId} references unknown anchor ${anchorId}.`);
    }
    const p = frame.lonLatToJprcs(anchor.lonLat[0], anchor.lonLat[1]);
    return { anchorId, easting: p.easting, northing: p.northing };
  });

  // Extend straight approach & departure tails past the first and last station anchors.
  const first = anchorPts[0] as (typeof anchorPts)[number];
  const second = anchorPts[1] as (typeof anchorPts)[number];
  const prevLast = anchorPts[anchorPts.length - 2] as (typeof anchorPts)[number];
  const last = anchorPts[anchorPts.length - 1] as (typeof anchorPts)[number];
  const startLen = Math.max(
    1e-3,
    Math.hypot(second.easting - first.easting, second.northing - first.northing),
  );
  const endLen = Math.max(
    1e-3,
    Math.hypot(last.easting - prevLast.easting, last.northing - prevLast.northing),
  );
  const startTail = {
    easting: first.easting - ((second.easting - first.easting) / startLen) * SYNTH_TAIL_M,
    northing: first.northing - ((second.northing - first.northing) / startLen) * SYNTH_TAIL_M,
  };
  const endTail = {
    easting: last.easting + ((last.easting - prevLast.easting) / endLen) * SYNTH_TAIL_M,
    northing: last.northing + ((last.northing - prevLast.northing) / endLen) * SYNTH_TAIL_M,
  };
  const rawNodes = [
    startTail,
    ...anchorPts.map(({ easting, northing }) => ({ easting, northing })),
    endTail,
  ];

  // Sample centreline every ~10 m in JPRCS easting/northing, recording anchor chainages.
  const center: { readonly e: number; readonly n: number; readonly s: number }[] = [];
  const anchorChainage = new Map<string, number>();
  let accumS = 0;
  for (let i = 0; i < rawNodes.length - 1; i += 1) {
    const a = rawNodes[i] as { easting: number; northing: number };
    const b = rawNodes[i + 1] as { easting: number; northing: number };
    const segLen = Math.hypot(b.easting - a.easting, b.northing - a.northing);
    const steps = Math.max(1, Math.round(segLen / SYNTH_STEP_M));
    if (i > 0 && i <= anchorPts.length) {
      anchorChainage.set((anchorPts[i - 1] as (typeof anchorPts)[number]).anchorId, accumS);
    }
    for (let k = i === 0 ? 0 : 1; k <= steps; k += 1) {
      const t = k / steps;
      center.push({
        e: a.easting + (b.easting - a.easting) * t,
        n: a.northing + (b.northing - a.northing) * t,
        s: accumS + segLen * t,
      });
    }
    accumS += segLen;
  }
  const totalLengthM = accumS;
  const platformKind = spec.undergroundStyle?.platformKind ?? 'island';
  const platformWidthM = spec.platformWidthM ?? (platformKind === 'side' ? 4.8 : 7.2);
  const halfTrackSepM = platformKind === 'side' ? 2.2 : SYNTH_EDGE_M + platformWidthM / 2;
  const platformLengthM = spec.platformLengthM ?? 144;
  const railY = spec.groundElevationM + spec.railOffsetM;

  // Offset right/left from centreline (right = (+dn, -de) in easting/northing).
  const offsetAt = (idx: number, rightOffsetM: number): readonly [number, number, number] => {
    const p0 = center[Math.max(0, idx - 1)] as (typeof center)[number];
    const p1 = center[Math.min(center.length - 1, idx + 1)] as (typeof center)[number];
    const de = p1.e - p0.e;
    const dn = p1.n - p0.n;
    const len = Math.max(1e-6, Math.hypot(de, dn));
    const re = dn / len;
    const rn = -de / len;
    const c = center[idx] as (typeof center)[number];
    return [c.e + re * rightOffsetM, c.n + rn * rightOffsetM, railY];
  };

  const forwardTrackId = spec.forwardTrackId ?? `${corridor.corridorId}-inbound`;
  const reverseTrackId = spec.reverseTrackId ?? `${corridor.corridorId}-outbound`;

  // Forward track sits to the LEFT of centreline (-halfTrackSepM); island platform is on its RIGHT.
  // For side platforms, forward track sits left (-2.2 m) with platform on its LEFT.
  const forwardPts = center.map((_, i) => offsetAt(i, -halfTrackSepM));
  const reversePts = [...center].reverse().map((_, revIdx) => {
    const origIdx = center.length - 1 - revIdx;
    return offsetAt(origIdx, halfTrackSepM);
  });
  const groundM = center.map(() => spec.groundElevationM);

  const forwardStops: AlignmentStop[] = anchorPts.map((a, idx) => ({
    anchorId: a.anchorId,
    osmNodeId: 1000 + idx,
    chainageM: anchorChainage.get(a.anchorId) ?? 0,
    anchorDistanceM: 0,
    trackRef: spec.trackRefs?.forward ?? '1',
    stationCode: spec.stationCodes?.[a.anchorId] ?? null,
  }));
  const reverseStops: AlignmentStop[] = [...anchorPts].reverse().map((a, idx) => ({
    anchorId: a.anchorId,
    osmNodeId: 2000 + idx,
    chainageM: Math.max(0, totalLengthM - (anchorChainage.get(a.anchorId) ?? 0)),
    anchorDistanceM: 0,
    trackRef: spec.trackRefs?.reverse ?? '2',
    stationCode: spec.stationCodes?.[a.anchorId] ?? null,
  }));

  const tracks: AlignmentTrack[] = [
    {
      trackId: forwardTrackId,
      name: {
        ja: `${spec.forwardService.lineNameJa}（${spec.forwardService.directionJa}）`,
        en: `${spec.forwardService.lineNameEn} (${spec.forwardService.directionEn})`,
      },
      relationId: 1,
      lengthM: totalLengthM,
      maxFillM: 0,
      points: forwardPts,
      groundM,
      service: spec.forwardService,
      structures: [],
      stops: forwardStops,
    },
  ];
  if (spec.reverseService) {
    tracks.push({
      trackId: reverseTrackId,
      name: {
        ja: `${spec.reverseService.lineNameJa}（${spec.reverseService.directionJa}）`,
        en: `${spec.reverseService.lineNameEn} (${spec.reverseService.directionEn})`,
      },
      relationId: 2,
      lengthM: totalLengthM,
      maxFillM: 0,
      points: reversePts,
      groundM,
      service: spec.reverseService,
      structures: [],
      stops: reverseStops,
    });
  }

  // Construct platform outline polygons aligned cleanly to the corridor centreline at each anchor.
  const sampleCenter = (s: number) => {
    let idx = 0;
    while (idx < center.length - 1 && (center[idx + 1] as (typeof center)[number]).s < s) {
      idx += 1;
    }
    const p0 = center[Math.max(0, idx - 1)] as (typeof center)[number];
    const p1 = center[Math.min(center.length - 1, idx + 1)] as (typeof center)[number];
    const de = p1.e - p0.e;
    const dn = p1.n - p0.n;
    const len = Math.max(1e-6, Math.hypot(de, dn));
    const c = center[idx] as (typeof center)[number];
    return { e: c.e, n: c.n, re: dn / len, rn: -de / len };
  };

  const platforms: AlignmentPlatform[] = anchorPts.map((a, idx) => {
    const midS = anchorChainage.get(a.anchorId) ?? SYNTH_TAIL_M;
    const fromM = Math.max(12, midS - platformLengthM / 2);
    const toM = Math.min(totalLengthM - 12, midS + platformLengthM / 2);
    const revFromM = Math.max(12, totalLengthM - toM);
    const revToM = Math.min(totalLengthM - 12, totalLengthM - fromM);

    // For island: spans centreline ± (platformWidthM / 2).
    // For side (left of forward track): spans -(halfTrackSepM + edge + width) .. -(halfTrackSepM + edge).
    const uMin =
      platformKind === 'side'
        ? -(halfTrackSepM + SYNTH_EDGE_M + platformWidthM)
        : -platformWidthM / 2;
    const uMax = platformKind === 'side' ? -(halfTrackSepM + SYNTH_EDGE_M) : platformWidthM / 2;

    const polySamples = 8;
    const leftEdge: (readonly [number, number])[] = [];
    const rightEdge: (readonly [number, number])[] = [];
    for (let k = 0; k <= polySamples; k += 1) {
      const s = fromM + ((toM - fromM) * k) / polySamples;
      const c = sampleCenter(s);
      leftEdge.push([c.e + c.re * uMin, c.n + c.rn * uMin]);
      rightEdge.push([c.e + c.re * uMax, c.n + c.rn * uMax]);
    }
    const outline = [...leftEdge, ...rightEdge.reverse()];
    const faces: PlatformFace[] = [
      {
        trackId: forwardTrackId,
        side: platformKind === 'side' ? 'left' : 'right',
        fromM,
        toM,
        edgeOffsetM: SYNTH_EDGE_M,
      },
      ...(spec.reverseService && platformKind === 'island'
        ? [
            {
              trackId: reverseTrackId,
              side: 'right' as const,
              fromM: revFromM,
              toM: revToM,
              edgeOffsetM: SYNTH_EDGE_M,
            },
          ]
        : []),
    ];
    return {
      wayId: 9000 + idx,
      ref: spec.trackRefs ? `${spec.trackRefs.forward}・${spec.trackRefs.reverse}` : '1・2',
      outline,
      faces,
    };
  });

  const attrIds = config.attributions.slice(0, 3).map((a) => a.id);
  return parseRailAlignment(
    {
      schema: RAIL_ALIGNMENT_SCHEMA,
      cityId: config.cityId,
      epsg: config.epsgZone,
      corridorId: corridor.corridorId,
      platformEnvironment: spec.platformEnvironment,
      ...(spec.undergroundStyle ? { undergroundStyle: spec.undergroundStyle } : {}),
      provenance: {
        osmSnapshot: config.sourceSnapshot.retrievedAt,
        osmUrl: config.osmSources[0]?.url ?? config.sourceSnapshot.plateauCatalogApiUrl,
        attributionIds: attrIds,
        notes:
          spec.provenanceNotes ??
          'Corridor alignment synthesized from city pack station anchors and DEM baseline elevation; representative platform geometry.',
      },
      tracks,
      platforms,
      ...(spec.stationSignage ? { stationSignage: spec.stationSignage } : {}),
    },
    config,
  );
}
