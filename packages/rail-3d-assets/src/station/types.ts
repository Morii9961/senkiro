import type { StoppingAnchor } from '@senkiro/contracts';

import {
  PLATFORM_EDGE_SETBACK_M,
  PLATFORM_HEIGHT_ABOVE_RAIL_M,
  YAMANOTE_SIGN_GREEN_HEX,
} from '../rail/types.ts';

/**
 * Three-tier procedural platform templates and strict platform-door gating (M2).
 *
 * Implements Technical Research §5.4 and W0-S2 / W1-S4 hard rulings:
 * - Tier 1 (passing): silhouette + 1.10 m height + coping + line stripe (<= 4 draw calls)
 * - Tier 2 (standard stop, e.g. Shin-Okubo JY16): swept platform + metric paving + tactile strip
 *   + warning line + standard canopy/signs/benches (<= 20 draw calls)
 * - Tier 3 (major hub exterior fragment, e.g. Shinjuku JY17 Track 14): full island deck +
 *   stair openings + underpass/canopy occlusion shell + full W1-S4 hero fittings
 * - Hard gate: Shinjuku Track 14 (`none`) and Shin-Okubo Track 2 (`unverified`) MUST NOT mount
 *   platform doors in the launch corridor; generic reserve slot remains available for future
 *   verified stations only.
 */

export type PlatformTier = 1 | 2 | 3;

export type PlatformSide = 'left' | 'right';

export interface PlatformStairOpeningSpec {
  readonly id: string;
  readonly centerSM: number;
  readonly lengthM: number;
  readonly widthM: number;
  /** Offset from platform center toward opposite side (0 = centered on island). */
  readonly lateralOffsetFromCenterM?: number | undefined;
}

export interface PlatformTemplateSpec {
  readonly id: string;
  readonly tier: PlatformTier;
  readonly stationId: string;
  readonly stationNameJa: string;
  readonly stationNameEn: string;
  readonly stationCode: string;
  readonly trackNumber: string;
  readonly lineNameJa: string;
  readonly lineNameEn: string;
  readonly lineColorHex: string;
  readonly prevStationJa?: string | undefined;
  readonly nextStationJa?: string | undefined;
  readonly directionSummaryJa?: string | undefined;
  readonly directionSummaryEn?: string | undefined;
  /** Arc-length interval along the compiled PhysicalTrack (m). */
  readonly startSM: number;
  readonly endSM: number;
  /**
   * Side of the train where this platform stands in the direction of travel:
   * - Shin-Okubo Track 2 (southbound): `'right'` (west of track, rotated 180°, no negative scale)
   * - Shinjuku Track 14 (southbound): `'left'` (east of track, +Z faces west track)
   */
  readonly platformSide: PlatformSide;
  /** Whether the opposite edge also borders an active track (island platform). */
  readonly isIsland: boolean;
  /** Total platform width (m). */
  readonly widthM: number;
  /** Platform deck elevation above railhead (default 1.10 m). */
  readonly heightAboveRailM?: number | undefined;
  /** Safety setback outside E235 body half-width (default 0.05 m -> edge at 1.525 m from rail center). */
  readonly edgeSetbackM?: number | undefined;
  /** Optional canopy coverage along arc length (defaults to full length for Tier 2/3). */
  readonly canopyRangeSM?: readonly [number, number] | undefined;
  /** Staircase openings carved/guarded on the island platform. */
  readonly stairOpenings?: readonly PlatformStairOpeningSpec[] | undefined;
  /** Include dark underpass/canopy transition occlusion shell (Tier 3 Shinjuku). */
  readonly underpassTransitionShell?: boolean | undefined;
  /** Authoritative stopping anchor controlling platform-door gate. */
  readonly stoppingAnchor?: StoppingAnchor | undefined;
  /**
   * Optional explicitly surveyed door-center arc lengths (m).
   * Reserved strictly for future verified stations; ignored if stoppingAnchor fails verification.
   */
  readonly verifiedDoorCentersSM?: readonly number[] | undefined;
  /** Even if a caller requests platform doors, the hard gate checks W0-S2/W1-S4 rules first. */
  readonly requestPlatformDoors?: boolean | undefined;
}

export interface PlatformDoorGateDecision {
  readonly allowed: boolean;
  readonly reason:
    | 'allowed_verified_future_station'
    | 'disabled_by_default'
    | 'shinjuku_track14_no_platform_doors'
    | 'shin_okubo_track2_unverified_door_table'
    | 'missing_stopping_anchor'
    | 'platform_doors_not_installed'
    | 'door_alignment_unverified_or_sync_disallowed'
    | 'missing_verified_door_centers';
}

const SHINJUKU_STATION_ID = 'sk:station:kanto:jr-east-shinjuku';
const SHIN_OKUBO_STATION_ID = 'sk:station:kanto:jr-east-shin-okubo';

/**
 * Enforces W0-S2 and `corridorHeroAssets.platformDoor` hard rulings.
 *
 * Guarantees that Shinjuku Track 14 (`platformDoors: 'none'`) and Shin-Okubo Track 2
 * (missing surveyed door coordinates) NEVER place unverified platform doors, while preserving
 * the optional mounting hook for future verified stations.
 */
export function evaluatePlatformDoorGate(spec: PlatformTemplateSpec): PlatformDoorGateDecision {
  if (spec.stationId === SHINJUKU_STATION_ID && spec.trackNumber === '14') {
    return { allowed: false, reason: 'shinjuku_track14_no_platform_doors' };
  }
  if (!spec.requestPlatformDoors) {
    return { allowed: false, reason: 'disabled_by_default' };
  }
  const anchor = spec.stoppingAnchor;
  if (!anchor) {
    return { allowed: false, reason: 'missing_stopping_anchor' };
  }
  if (anchor.platformDoors !== 'installed') {
    return { allowed: false, reason: 'platform_doors_not_installed' };
  }
  if (anchor.doorAlignmentStatus !== 'aligned' || !anchor.doorSyncAllowed) {
    if (spec.stationId === SHIN_OKUBO_STATION_ID && spec.trackNumber === '2') {
      return { allowed: false, reason: 'shin_okubo_track2_unverified_door_table' };
    }
    return { allowed: false, reason: 'door_alignment_unverified_or_sync_disallowed' };
  }
  if (!spec.verifiedDoorCentersSM || spec.verifiedDoorCentersSM.length === 0) {
    return { allowed: false, reason: 'missing_verified_door_centers' };
  }
  return { allowed: true, reason: 'allowed_verified_future_station' };
}

/**
 * Default Tier 2 template for Shin-Okubo (JY16, Track 2 Yamanote inner loop).
 * Platform stands on the west (right) side of the southbound train; doors strictly omitted.
 */
export function createShinOkuboTrack2PlatformSpec(
  trackLengthM: number,
  stoppingAnchor?: StoppingAnchor,
  northBufferShiftM = 0,
): PlatformTemplateSpec {
  // CP-02 center is ~50.1 m after CP-01; island platform spans ~220 m around CP-02
  const centerSM = Math.min(trackLengthM - 120, Math.max(115, 50.1 + northBufferShiftM));
  const halfLen = 110;
  const startSM = Math.max(2, centerSM - halfLen);
  const endSM = Math.min(trackLengthM - 2, centerSM + halfLen);

  return {
    id: 'platform:shin-okubo-track-2',
    tier: 2,
    stationId: SHIN_OKUBO_STATION_ID,
    stationNameJa: '新大久保',
    stationNameEn: 'Shin-Okubo',
    stationCode: 'JY16',
    trackNumber: '2',
    lineNameJa: '山手線（内回り）',
    lineNameEn: 'Yamanote Line (Inner)',
    lineColorHex: YAMANOTE_SIGN_GREEN_HEX,
    prevStationJa: '高田馬場',
    nextStationJa: '新宿',
    directionSummaryJa: '新宿・渋谷・品川方面',
    directionSummaryEn: 'for Shinjuku, Shibuya & Shinagawa',
    startSM,
    endSM,
    platformSide: 'right',
    isIsland: true,
    widthM: 7.4,
    heightAboveRailM: PLATFORM_HEIGHT_ABOVE_RAIL_M,
    edgeSetbackM: PLATFORM_EDGE_SETBACK_M,
    canopyRangeSM: [startSM + 12, endSM - 12],
    stairOpenings: [
      {
        id: 'shin-okubo-north-gate-stair',
        centerSM: startSM + 26,
        lengthM: 12,
        widthM: 2.6,
      },
    ],
    underpassTransitionShell: false,
    ...(stoppingAnchor ? { stoppingAnchor } : {}),
    requestPlatformDoors: false,
  };
}

/**
 * Default Tier 3 exterior fragment template for Shinjuku (JY17, Track 13/14 island, Track 14 side).
 * Platform stands on the east (left) side of the southbound train (+Z faces west track);
 * platform doors are strictly forbidden (`none` per W0-S2).
 */
export function createShinjukuTrack14PlatformSpec(
  trackLengthM: number,
  stoppingAnchor?: StoppingAnchor,
  northBufferShiftM = 0,
): PlatformTemplateSpec {
  // CP-08 north end (~1061.9 m) -> CP-09 mid-south (~1238.4 m), total ~230 m visible fragment
  const anchorS = stoppingAnchor?.arcSM ?? Math.min(trackLengthM - 10, 1230 + northBufferShiftM);
  const endSM = Math.min(trackLengthM - 1, Math.max(240, anchorS + 8));
  const startSM = Math.max(10, endSM - 230);

  return {
    id: 'platform:shinjuku-track-14',
    tier: 3,
    stationId: SHINJUKU_STATION_ID,
    stationNameJa: '新宿',
    stationNameEn: 'Shinjuku',
    stationCode: 'JY17',
    trackNumber: '14',
    lineNameJa: '山手線（内回り）',
    lineNameEn: 'Yamanote Line (Inner)',
    lineColorHex: YAMANOTE_SIGN_GREEN_HEX,
    prevStationJa: '新大久保',
    nextStationJa: '代々木',
    directionSummaryJa: '渋谷・品川方面',
    directionSummaryEn: 'for Shibuya & Shinagawa',
    startSM,
    endSM,
    platformSide: 'left',
    isIsland: true,
    widthM: 9.0,
    heightAboveRailM: PLATFORM_HEIGHT_ABOVE_RAIL_M,
    edgeSetbackM: PLATFORM_EDGE_SETBACK_M,
    canopyRangeSM: [startSM + 6, endSM - 6],
    stairOpenings: [
      {
        id: 'shinjuku-13-14-b1f-north-stair',
        centerSM: startSM + 68,
        lengthM: 14,
        widthM: 3.0,
      },
      {
        id: 'shinjuku-13-14-2f-south-stair',
        centerSM: endSM - 44,
        lengthM: 14,
        widthM: 3.0,
      },
    ],
    underpassTransitionShell: true,
    ...(stoppingAnchor ? { stoppingAnchor } : {}),
    requestPlatformDoors: false,
  };
}

/**
 * Helper to construct a lightweight Tier 1 passing-station template (<= 4 draw calls).
 */
export function createPassingStationPlatformSpec(options: {
  readonly id: string;
  readonly stationId: string;
  readonly stationNameJa: string;
  readonly stationNameEn: string;
  readonly stationCode: string;
  readonly trackNumber: string;
  readonly startSM: number;
  readonly endSM: number;
  readonly platformSide: PlatformSide;
  readonly widthM?: number | undefined;
}): PlatformTemplateSpec {
  return {
    id: options.id,
    tier: 1,
    stationId: options.stationId,
    stationNameJa: options.stationNameJa,
    stationNameEn: options.stationNameEn,
    stationCode: options.stationCode,
    trackNumber: options.trackNumber,
    lineNameJa: '山手線',
    lineNameEn: 'Yamanote Line',
    lineColorHex: YAMANOTE_SIGN_GREEN_HEX,
    startSM: options.startSM,
    endSM: options.endSM,
    platformSide: options.platformSide,
    isIsland: false,
    widthM: options.widthM ?? 5.5,
    heightAboveRailM: PLATFORM_HEIGHT_ABOVE_RAIL_M,
    edgeSetbackM: PLATFORM_EDGE_SETBACK_M,
    underpassTransitionShell: false,
    requestPlatformDoors: false,
  };
}
