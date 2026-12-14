import type { LocalMetricPosition } from '@senkiro/contracts';
import type * as THREE from 'three';

/**
 * Shared constants, material slot registry (`mat_rail_*`), and structural types
 * for W2-S1 procedural railway & viaduct geometry.
 *
 * All dimensions are in SI metres (right-handed world: +X east, +Y up TP, +Z south).
 * Physical albedos stay strictly inside linear [0.03, 0.82] (no pure #FFFFFF).
 */

/** JR East narrow-gauge standard (1,067 mm between inner running edges). */
export const NARROW_GAUGE_M = 1.067;
export const HALF_GAUGE_M = NARROW_GAUGE_M * 0.5;

/** JIS 50kgN rail head width and height (m). */
export const RAIL_HEAD_WIDTH_M = 0.065;
export const RAIL_HEIGHT_M = 0.153;
export const RAIL_BASE_WIDTH_M = 0.127;

/** Contact wire height matching W1-S3 E235-000 R1 raised pantograph (5.18 m). */
export const CONTACT_WIRE_HEIGHT_M = 5.18;
export const MESSENGER_WIRE_BASE_HEIGHT_M = 6.18;
export const MESSENGER_WIRE_SAG_M = 0.2;
export const CATENARY_PORTAL_SPAN_M = 45.0;

/** Concrete sleeper nominal dimensions and pitch. */
export const SLEEPER_PITCH_M = 0.6;
export const SLEEPER_LENGTH_M = 2.0;
export const SLEEPER_WIDTH_M = 0.24;
export const SLEEPER_HEIGHT_M = 0.16;

/** E235-000 body half-width (2,950 mm / 2) and standard platform clearance setback. */
export const E235_BODY_HALF_WIDTH_M = 1.475;
export const PLATFORM_EDGE_SETBACK_M = 0.05;
export const PLATFORM_EDGE_OFFSET_FROM_CENTER_M = E235_BODY_HALF_WIDTH_M + PLATFORM_EDGE_SETBACK_M;
export const PLATFORM_HEIGHT_ABOVE_RAIL_M = 1.1;

/** Standard 256 m spatial chunk span matching W1-S2 compiled corridor tiles. */
export const DEFAULT_RAIL_CHUNK_LENGTH_M = 256;

/** North staging buffer ahead of Shin-Okubo CP-02 maintained continuously with W1-S2. */
export const NORTH_STAGING_BUFFER_FROM_CP02_M = 240;

/** Official Yamanote line identity green isolated from 3D tone mapping on signs/stripes. */
export const YAMANOTE_SIGN_GREEN_HEX = '#80C241';
export const YAMANOTE_UI_GREEN_HEX = '#9ACD32';

/**
 * Exhaustive `mat_rail_*` material slot names owned by W2-S1.
 * Astra hero GLBs keep `mat_stn_*` and `mat_bridge_*`; city keeps `mat_city_*`.
 */
export const RAIL_MATERIAL_SLOTS = Object.freeze({
  ballast: 'mat_rail_ballast',
  embankment: 'mat_rail_embankment',
  steel: 'mat_rail_steel',
  sleeper: 'mat_rail_sleeper',
  fastener: 'mat_rail_fastener',
  catenaryWire: 'mat_rail_catenary_wire',
  viaductConcrete: 'mat_rail_viaduct_concrete',
  viaductGuardrail: 'mat_rail_viaduct_guardrail',
  noiseBarrier: 'mat_rail_noise_barrier',
  backgroundTrack: 'mat_rail_background_track',
  backgroundSteel: 'mat_rail_background_steel',
  platformBody: 'mat_rail_platform_body',
  platformPaving: 'mat_rail_platform_paving',
  platformCoping: 'mat_rail_platform_coping',
  platformTactile: 'mat_rail_platform_tactile',
  platformWarning: 'mat_rail_platform_warning',
  platformOcclusion: 'mat_rail_platform_occlusion',
  platformLineStripe: 'mat_rail_platform_line_stripe',
  batchedPaint: 'mat_rail_batched_paint',
} as const);

export type RailMaterialSlotName = (typeof RAIL_MATERIAL_SLOTS)[keyof typeof RAIL_MATERIAL_SLOTS];

export interface RailMaterialSpec {
  readonly slot: RailMaterialSlotName;
  readonly colorHex: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly toneMapped?: boolean;
  readonly side?: 'front' | 'double';
}

/**
 * Physically plausible low-saturation PBR albedos per `visual-lighting-camera-spec.md` §1.1.
 */
export const RAIL_MATERIAL_SPECS: Readonly<Record<RailMaterialSlotName, RailMaterialSpec>> =
  Object.freeze({
    [RAIL_MATERIAL_SLOTS.ballast]: {
      slot: RAIL_MATERIAL_SLOTS.ballast,
      colorHex: 0x544f4b,
      roughness: 0.92,
      metalness: 0.0,
    },
    [RAIL_MATERIAL_SLOTS.embankment]: {
      slot: RAIL_MATERIAL_SLOTS.embankment,
      colorHex: 0x67645e,
      roughness: 0.88,
      metalness: 0.02,
    },
    [RAIL_MATERIAL_SLOTS.steel]: {
      slot: RAIL_MATERIAL_SLOTS.steel,
      colorHex: 0x686c72,
      roughness: 0.36,
      metalness: 0.86,
    },
    [RAIL_MATERIAL_SLOTS.sleeper]: {
      slot: RAIL_MATERIAL_SLOTS.sleeper,
      colorHex: 0x7f8184,
      roughness: 0.86,
      metalness: 0.02,
    },
    [RAIL_MATERIAL_SLOTS.fastener]: {
      slot: RAIL_MATERIAL_SLOTS.fastener,
      colorHex: 0x3b3e42,
      roughness: 0.55,
      metalness: 0.65,
    },
    [RAIL_MATERIAL_SLOTS.catenaryWire]: {
      slot: RAIL_MATERIAL_SLOTS.catenaryWire,
      colorHex: 0x454a50,
      roughness: 0.42,
      metalness: 0.78,
    },
    [RAIL_MATERIAL_SLOTS.viaductConcrete]: {
      slot: RAIL_MATERIAL_SLOTS.viaductConcrete,
      colorHex: 0x7d8084,
      roughness: 0.85,
      metalness: 0.03,
    },
    [RAIL_MATERIAL_SLOTS.viaductGuardrail]: {
      slot: RAIL_MATERIAL_SLOTS.viaductGuardrail,
      colorHex: 0x50565d,
      roughness: 0.52,
      metalness: 0.68,
    },
    [RAIL_MATERIAL_SLOTS.noiseBarrier]: {
      slot: RAIL_MATERIAL_SLOTS.noiseBarrier,
      colorHex: 0x6d7379,
      roughness: 0.72,
      metalness: 0.14,
    },
    [RAIL_MATERIAL_SLOTS.backgroundTrack]: {
      slot: RAIL_MATERIAL_SLOTS.backgroundTrack,
      colorHex: 0x57534f,
      roughness: 0.9,
      metalness: 0.04,
    },
    [RAIL_MATERIAL_SLOTS.backgroundSteel]: {
      slot: RAIL_MATERIAL_SLOTS.backgroundSteel,
      colorHex: 0x62666c,
      roughness: 0.44,
      metalness: 0.78,
    },
    [RAIL_MATERIAL_SLOTS.platformBody]: {
      slot: RAIL_MATERIAL_SLOTS.platformBody,
      colorHex: 0x727579,
      roughness: 0.86,
      metalness: 0.03,
    },
    [RAIL_MATERIAL_SLOTS.platformPaving]: {
      slot: RAIL_MATERIAL_SLOTS.platformPaving,
      colorHex: 0x7d8084,
      roughness: 0.82,
      metalness: 0.04,
    },
    [RAIL_MATERIAL_SLOTS.platformCoping]: {
      slot: RAIL_MATERIAL_SLOTS.platformCoping,
      colorHex: 0x464a4f,
      roughness: 0.8,
      metalness: 0.05,
    },
    [RAIL_MATERIAL_SLOTS.platformTactile]: {
      slot: RAIL_MATERIAL_SLOTS.platformTactile,
      colorHex: 0xc9a428,
      roughness: 0.76,
      metalness: 0.02,
    },
    [RAIL_MATERIAL_SLOTS.platformWarning]: {
      slot: RAIL_MATERIAL_SLOTS.platformWarning,
      colorHex: 0x3b3e42,
      roughness: 0.78,
      metalness: 0.02,
    },
    [RAIL_MATERIAL_SLOTS.platformOcclusion]: {
      slot: RAIL_MATERIAL_SLOTS.platformOcclusion,
      colorHex: 0x22262c,
      roughness: 0.94,
      metalness: 0.0,
      side: 'double',
    },
    [RAIL_MATERIAL_SLOTS.platformLineStripe]: {
      slot: RAIL_MATERIAL_SLOTS.platformLineStripe,
      colorHex: 0x80c241,
      roughness: 0.62,
      metalness: 0.04,
      toneMapped: false,
    },
    [RAIL_MATERIAL_SLOTS.batchedPaint]: {
      slot: RAIL_MATERIAL_SLOTS.batchedPaint,
      colorHex: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
    },
  });

export type RailStructureZoneKind =
  | 'embankment'
  | 'viaduct'
  | 'steel_bridge_over_road'
  | 'rail_overpass_bridge'
  | 'at_grade_approach'
  | 'station_yard';

export interface RailStructureZone {
  readonly id: string;
  readonly kind: RailStructureZoneKind;
  readonly startSM: number;
  readonly endSM: number;
  /** Optional bridge asset kind for steel_bridge_over_road spans. */
  readonly heroBridgeAsset?: 'oguard' | 'okubo';
  /** Include viaduct noise barrier along elevated sides. */
  readonly hasNoiseBarrier?: boolean;
}

export interface ParallelBackgroundTrackSpec {
  readonly id: string;
  readonly label: string;
  /** Signed lateral offset along track right (+ = west when southbound, - = east). */
  readonly lateralOffsetM: number;
  /** Optional vertical offset relative to main railhead (e.g. Chuo underpass below Yodobashi). */
  readonly verticalOffsetM?: number;
  /** Arc-length interval where this parallel track runs (never fabricates unverified switches). */
  readonly startSM: number;
  readonly endSM: number;
  /** Optional vertical dip profile (e.g. Chuo lines crossing under Yodobashi overpass). */
  readonly underpassDip?: {
    readonly centerSM: number;
    readonly halfSpanM: number;
    readonly depthM: number;
  };
}

export interface TrackSweepFrame {
  readonly arcSM: number;
  readonly position: LocalMetricPosition;
  readonly forward: LocalMetricPosition;
  readonly right: LocalMetricPosition;
  readonly up: LocalMetricPosition;
  readonly cantRad: number;
}

export interface SharedRailMaterialLibrary {
  readonly materials: Readonly<Record<RailMaterialSlotName, THREE.MeshStandardMaterial>>;
  dispose(): void;
}
