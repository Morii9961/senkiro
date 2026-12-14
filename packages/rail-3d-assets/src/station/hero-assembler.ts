import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import * as THREE from 'three';

import { corridorHeroAssets } from '../manifests/corridor-hero.ts';
import { buildFrameMatrix, sampleTrackFrame } from '../rail/frames.ts';
import type { SharedRailMaterialLibrary } from '../rail/types.ts';
import { type BuiltPlatformDeck, buildProceduralPlatformDeck } from './platform-builder.ts';
import { createStationSignSurfaceSet, type StationSignSurfaceSet } from './sign-texture.ts';
import {
  evaluatePlatformDoorGate,
  type PlatformDoorGateDecision,
  type PlatformTemplateSpec,
} from './types.ts';

/**
 * Station hero fitting assembler (M2 + W1-S4 R1 adaptation):
 * - Consumes `corridorHeroAssets` (W1-S4 R1 Astra GLB metadata) to compute exact rigid
 *   instancing matrices (`det === +1`, strictly no negative scale).
 * - Mounts canopy bays on exact 6 m pitch (`corridorHeroAssets.canopy.pitchM`, H-section column at
 *   bay local `X = 0, Z = 0, Y = 0`), attaches matching `column` (Shinjuku JY17) / `columnJy16`
 *   (Shin-Okubo JY16) column fittings at the exact same platform-level origin (`Y = 0`).
 * - Mounts Shin-Okubo Track 2 with dedicated `stationSignJy16` / `trackSignJy16` and Shinjuku
 *   Track 14 with `stationSign` / `trackSign` + `wayfinding`, suspended at `Y = +3.42 m`,
 *   `Z = +2.3 m` (facing active track) at mid-span between canopy columns (`+3.0 m` offset) so
 *   columns & column fittings NEVER occlude signage and asymmetric clocked ATOS signs
 *   (`X in [-1.7375, +1.105] m`) NEVER overlap adjacent boards.
 * - Verifies sign visibility/clearance against canopy pillars, column fittings, adjacent signs,
 *   and platform furniture.
 * - Enforces the hard platform-door gate (Shinjuku Track 14 & Shin-Okubo Track 2 = 0 doors).
 * - Exposes platform canopy lamp sources for W2-S3 lighting/lamplight integration.
 */

export type StationHeroAssetKey =
  | 'canopy'
  | 'column'
  | 'columnJy16'
  | 'stationSign'
  | 'stationSignJy16'
  | 'trackSign'
  | 'trackSignJy16'
  | 'wayfinding'
  | 'bench'
  | 'information'
  | 'stairGuard'
  | 'platformDoor';

export interface StationHeroPlacement {
  readonly assetKey: StationHeroAssetKey;
  readonly assetId: string;
  readonly glbPath: string;
  readonly arcSM: number;
  readonly matrix: THREE.Matrix4;
  readonly worldBounds: THREE.Box3;
  readonly label?: string | undefined;
}

export interface SignClearanceIssue {
  readonly signLabel: string;
  readonly blockerLabel: string;
  readonly distanceM: number;
  readonly reason: 'overlap' | 'pillar_too_close' | 'headroom_too_low' | 'sign_overlap';
}

export interface SignClearanceReport {
  readonly passed: boolean;
  readonly checkedSignCount: number;
  readonly minPillarClearanceM: number;
  readonly minHeadroomM: number;
  readonly minAdjacentSignGapM: number;
  readonly issues: readonly SignClearanceIssue[];
}

export interface PlatformCanopyLamp {
  readonly position: LocalMetricPosition;
  readonly radiusM: number;
  readonly colorHex: number;
  readonly intensity: number;
}

export interface AssembleStationOptions {
  readonly track: PhysicalTrack;
  readonly spec: PlatformTemplateSpec;
  readonly materials: SharedRailMaterialLibrary;
  readonly sweepStepM?: number | undefined;
  readonly origin?: LocalMetricPosition | undefined;
  /** Emit lightweight instanced proxy meshes for W1-S4 hero placements (default true). */
  readonly includeHeroProxies?: boolean | undefined;
}

export interface AssembledStationPlatform {
  readonly spec: PlatformTemplateSpec;
  readonly root: THREE.Group;
  readonly deck: BuiltPlatformDeck;
  readonly signSurfaces: StationSignSurfaceSet | null;
  readonly heroPlacements: readonly StationHeroPlacement[];
  readonly platformDoorGate: PlatformDoorGateDecision;
  readonly platformDoorCount: number;
  readonly signClearance: SignClearanceReport;
  readonly canopyLamps: readonly PlatformCanopyLamp[];
  readonly canopyEmissiveMaterial: THREE.MeshStandardMaterial | null;
  dispose(): void;
}

function computeWorldBox(
  localMin: readonly [number, number, number],
  localMax: readonly [number, number, number],
  matrix: THREE.Matrix4,
): THREE.Box3 {
  const box = new THREE.Box3(
    new THREE.Vector3(localMin[0], localMin[1], localMin[2]),
    new THREE.Vector3(localMax[0], localMax[1], localMax[2]),
  );
  box.applyMatrix4(matrix);
  return box;
}

/**
 * Computes minimum 3D Euclidean gap between two axis-aligned boxes (`0` if touching/overlapping).
 */
function boxGapDistanceM(a: THREE.Box3, b: THREE.Box3): number {
  const dx = Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x);
  const dy = Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y);
  const dz = Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
  return Math.hypot(dx, dy, dz);
}

/**
 * Verifies that every suspended station sign (`station-sign`, `station-sign-jy16`,
 * `track-sign`, `track-sign-jy16`, `wayfinding`) clears canopy columns, column fittings
 * (`column`, `column-jy16`), ground furniture (`information`, `stair-guard`, `bench`),
 * neighboring suspended signs (including asymmetric clocked ATOS spans `X in [-1.7375, +1.105]`),
 * and minimum pedestrian headroom (> 2.3 m above platform top).
 */
export function verifyStationSignClearance(
  placements: readonly StationHeroPlacement[],
  platformTopOffsetM: number,
  canopyPillarPoints: readonly THREE.Vector3[],
): SignClearanceReport {
  const signKeys = new Set<StationHeroAssetKey>([
    'stationSign',
    'stationSignJy16',
    'trackSign',
    'trackSignJy16',
    'wayfinding',
  ]);
  const blockerKeys = new Set<StationHeroAssetKey>([
    'column',
    'columnJy16',
    'information',
    'stairGuard',
    'bench',
  ]);

  const signs = placements.filter((p) => signKeys.has(p.assetKey));
  const blockers = placements.filter((p) => blockerKeys.has(p.assetKey));

  const issues: SignClearanceIssue[] = [];
  let minPillarClearanceM = Number.POSITIVE_INFINITY;
  let minHeadroomM = Number.POSITIVE_INFINITY;
  let minAdjacentSignGapM = Number.POSITIVE_INFINITY;
  const signCenter = new THREE.Vector3();

  for (let sIdx = 0; sIdx < signs.length; sIdx += 1) {
    const sign = signs[sIdx] as StationHeroPlacement;
    sign.worldBounds.getCenter(signCenter);
    const signLabel = sign.label ?? `${sign.assetId}@${sign.arcSM.toFixed(1)}m`;

    // Headroom check relative to platform surface (bounding box bottom Y vs pillar base Y)
    const asset = corridorHeroAssets[sign.assetKey];
    if ('heightAbovePlatformM' in asset) {
      const headroom = asset.heightAbovePlatformM + asset.boundingBoxM.min[1];
      minHeadroomM = Math.min(minHeadroomM, headroom);
      if (headroom <= 2.3) {
        issues.push({
          signLabel,
          blockerLabel: 'platform_deck',
          distanceM: headroom,
          reason: 'headroom_too_low',
        });
      }
    }

    // Check horizontal distance from every canopy column center (must stay clear >= 1.2 m)
    for (let i = 0; i < canopyPillarPoints.length; i += 1) {
      const pillar = canopyPillarPoints[i] as THREE.Vector3;
      const horizDist = Math.hypot(signCenter.x - pillar.x, signCenter.z - pillar.z);
      if (horizDist < minPillarClearanceM) {
        minPillarClearanceM = horizDist;
      }
      if (horizDist < 1.2) {
        issues.push({
          signLabel,
          blockerLabel: `canopy_pillar_${i}`,
          distanceM: horizDist,
          reason: 'pillar_too_close',
        });
      }
    }

    // Check 3D AABB non-overlap with column fittings & ground fittings
    for (const blocker of blockers) {
      if (sign.worldBounds.intersectsBox(blocker.worldBounds)) {
        issues.push({
          signLabel,
          blockerLabel: blocker.label ?? blocker.assetId,
          distanceM: 0,
          reason: 'overlap',
        });
      }
    }

    // Pairwise non-overlap & safe clearance check between suspended signs (guards clocked ATOS span)
    for (let j = sIdx + 1; j < signs.length; j += 1) {
      const other = signs[j] as StationHeroPlacement;
      const gapM = boxGapDistanceM(sign.worldBounds, other.worldBounds);
      if (gapM < minAdjacentSignGapM) {
        minAdjacentSignGapM = gapM;
      }
      if (sign.worldBounds.intersectsBox(other.worldBounds) || gapM < 0.5) {
        issues.push({
          signLabel,
          blockerLabel: other.label ?? `${other.assetId}@${other.arcSM.toFixed(1)}m`,
          distanceM: gapM,
          reason: 'sign_overlap',
        });
      }
    }
  }

  return {
    passed: issues.length === 0,
    checkedSignCount: signs.length,
    minPillarClearanceM:
      signs.length > 0 && Number.isFinite(minPillarClearanceM)
        ? Number(minPillarClearanceM.toFixed(3))
        : platformTopOffsetM,
    minHeadroomM:
      signs.length > 0 && Number.isFinite(minHeadroomM) ? Number(minHeadroomM.toFixed(3)) : 0,
    minAdjacentSignGapM:
      signs.length > 1 && Number.isFinite(minAdjacentSignGapM)
        ? Number(minAdjacentSignGapM.toFixed(3))
        : 0,
    issues,
  };
}

/**
 * Assembles a complete Tier 1/2/3 station exterior platform:
 * - Swept procedural platform deck (`mat_rail_*`)
 * - Dynamic un-tone-mapped Canvas/DataTexture station sign surfaces (`mat_stn_*_canvas`)
 * - Exact W1-S4 Astra hero placement matrices (`det === +1`, zero negative scale)
 * - Strict platform door gating (Shinjuku 14 & Shin-Okubo 2 = 0 doors)
 * - Sign-vs-pillar clearance report & canopy lighting metadata
 */
export function assembleProceduralStationPlatform(
  options: AssembleStationOptions,
): AssembledStationPlatform {
  const { track, spec, materials, origin } = options;
  const root = new THREE.Group();
  root.name = `assembled_station_${spec.id}`;

  const deck = buildProceduralPlatformDeck({
    track,
    spec,
    materials,
    sweepStepM: options.sweepStepM,
    origin,
  });
  root.add(deck.group);

  const platformDoorGate = evaluatePlatformDoorGate(spec);
  const placements: StationHeroPlacement[] = [];
  const canopyPillarPoints: THREE.Vector3[] = [];
  const canopyLamps: PlatformCanopyLamp[] = [];

  // Orientation rule (zero negative scale!):
  // - Shinjuku Track 14 (`platformSide === 'left'`): platform is east, track is west (+right) -> flipHeading = false (+Z faces track)
  // - Shin-Okubo Track 2 (`platformSide === 'right'`): platform is west, track is east (-right) -> flipHeading = true (+Z faces track)
  const flipHeading = spec.platformSide === 'right';
  const sideSign = spec.platformSide === 'right' ? 1 : -1;
  const deckY = deck.platformTopHeightM;
  const centerLatM = deck.centerOffsetFromRailCenterM;

  // Tier 1 passing stations have no hero fittings or dynamic signage (keep <= 4 draw calls)
  let signSurfaces: StationSignSurfaceSet | null = null;
  let canopyEmissiveMaterial: THREE.MeshStandardMaterial | null = null;

  if (spec.tier >= 2) {
    signSurfaces = createStationSignSurfaceSet(spec);
    canopyEmissiveMaterial = new THREE.MeshStandardMaterial({
      name: 'mat_stn_light_emissive',
      color: 0xf4f0e4,
      emissive: 0xfff1d6,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.05,
    });

    const canopyPitchM = corridorHeroAssets.canopy.pitchM; // 6 m
    const hangerY = deckY + corridorHeroAssets.stationSign.heightAbovePlatformM; // +3.42 m above deck
    const hangerTowardTrackAbsM = corridorHeroAssets.canopy.hangerZM[1]; // +2.3 m in canopy local +Z (toward track)

    // Station-specific W1-S4 R1 hero variants:
    // - Shin-Okubo Track 2 (JY16): `stationSignJy16`, `trackSignJy16`, `columnJy16`
    // - Shinjuku Track 14 (JY17) & default: `stationSign`, `trackSign`, `column`
    const isShinOkuboJy16 =
      spec.stationCode === 'JY16' || spec.stationId === 'sk:station:kanto:jr-east-shin-okubo';
    const stationSignKey: 'stationSign' | 'stationSignJy16' = isShinOkuboJy16
      ? 'stationSignJy16'
      : 'stationSign';
    const trackSignKey: 'trackSign' | 'trackSignJy16' = isShinOkuboJy16
      ? 'trackSignJy16'
      : 'trackSign';
    const columnKey: 'column' | 'columnJy16' = isShinOkuboJy16 ? 'columnJy16' : 'column';
    const columnAsset = corridorHeroAssets[columnKey];

    const [canopyStart, canopyEnd] = spec.canopyRangeSM ?? [spec.startSM + 8, spec.endSM - 8];
    const canopySpanLen = Math.max(0, canopyEnd - canopyStart);
    const bayCount = Math.floor(canopySpanLen / canopyPitchM);
    const bayCenters: number[] = [];

    for (let i = 0; i < bayCount; i += 1) {
      const bayS = canopyStart + (i + 0.5) * canopyPitchM;
      bayCenters.push(bayS);
      const frame = sampleTrackFrame(track, bayS);
      const matrix = buildFrameMatrix(frame, {
        lateralOffsetM: centerLatM,
        verticalOffsetM: deckY,
        flipHeading,
        origin,
      });

      placements.push({
        assetKey: 'canopy',
        assetId: corridorHeroAssets.canopy.id,
        glbPath: corridorHeroAssets.canopy.glbPath,
        arcSM: bayS,
        matrix,
        worldBounds: computeWorldBox(
          corridorHeroAssets.canopy.boundingBoxM.min,
          corridorHeroAssets.canopy.boundingBoxM.max,
          matrix,
        ),
        label: `${spec.stationCode}_canopy_bay_${i}`,
      });

      // Canopy H-section column sits at local (0, 0, 0) in `canopy.glb`
      const pillarPos = new THREE.Vector3(0, 1.5, 0).applyMatrix4(matrix);
      canopyPillarPoints.push(pillarPos);

      // Attach W1-S4 R1 column fittings (`column` / `columnJy16`) on alternating canopy columns
      // using the exact same platform-level Y=0 matrix (det === +1, no negative scale), skipping stair wells
      const nearStairOpening = (spec.stairOpenings ?? []).some(
        (st) => Math.abs(bayS - st.centerSM) < st.lengthM * 0.5 + 1.5,
      );
      if (i % 2 === 1 && !nearStairOpening) {
        const colMatrix = matrix.clone();
        placements.push({
          assetKey: columnKey,
          assetId: columnAsset.id,
          glbPath: columnAsset.glbPath,
          arcSM: bayS,
          matrix: colMatrix,
          worldBounds: computeWorldBox(
            columnAsset.boundingBoxM.min,
            columnAsset.boundingBoxM.max,
            colMatrix,
          ),
          label: `${spec.stationCode}_${columnAsset.id}_col_${i}`,
        });
      }

      // Emit periodic canopy lamp sources (~24 m spacing) for W2-S3 height-encoded lamplight map
      if (i % 4 === 0) {
        const lampPos = new THREE.Vector3(0, 0, 0).applyMatrix4(matrix);
        canopyLamps.push({
          position: { x: lampPos.x, y: lampPos.y, z: lampPos.z },
          radiusM: 22,
          colorHex: 0xdce8ff,
          intensity: spec.tier === 3 ? 0.95 : 0.78,
        });
      }
    }

    // Place hanging signs strictly at mid-span between adjacent canopy columns (+3.0 m from bay center)
    // along the active-track hanger beam (+2.3 m in canopy local +Z -> toward track).
    // This gives 3.0 m longitudinal + 2.3 m lateral separation from every column/column fitting,
    // and >= 6.0 m spacing between distinct sign bays so clocked ATOS (X in [-1.7375, +1.105] m)
    // never overlaps neighboring signs.
    const signLatM = centerLatM - sideSign * hangerTowardTrackAbsM;
    const usedSignSpanIndices = new Set<number>();

    const addHangingSign = (
      assetKey: 'stationSign' | 'stationSignJy16' | 'trackSign' | 'trackSignJy16' | 'wayfinding',
      spanIndex: number,
      tag: string,
    ) => {
      if (
        spanIndex < 0 ||
        spanIndex >= bayCenters.length - 1 ||
        usedSignSpanIndices.has(spanIndex)
      ) {
        return;
      }
      const bayS0 = bayCenters[spanIndex];
      const bayS1 = bayCenters[spanIndex + 1];
      if (bayS0 === undefined || bayS1 === undefined) {
        return;
      }
      const midSpanS = (bayS0 + bayS1) * 0.5;
      const asset = corridorHeroAssets[assetKey];
      const frame = sampleTrackFrame(track, midSpanS);
      const matrix = buildFrameMatrix(frame, {
        lateralOffsetM: signLatM,
        verticalOffsetM: hangerY,
        flipHeading,
        origin,
      });
      const worldBounds = computeWorldBox(asset.boundingBoxM.min, asset.boundingBoxM.max, matrix);

      // Guard against any tight-curve overlap with already placed hanging signs
      const paddedBounds = worldBounds.clone().expandByScalar(0.25);
      const collidesSign = placements.some(
        (p) =>
          (p.assetKey === 'stationSign' ||
            p.assetKey === 'stationSignJy16' ||
            p.assetKey === 'trackSign' ||
            p.assetKey === 'trackSignJy16' ||
            p.assetKey === 'wayfinding') &&
          paddedBounds.intersectsBox(p.worldBounds),
      );
      if (collidesSign) {
        return;
      }

      usedSignSpanIndices.add(spanIndex);
      placements.push({
        assetKey,
        assetId: asset.id,
        glbPath: asset.glbPath,
        arcSM: midSpanS,
        matrix,
        worldBounds,
        label: `${spec.stationCode}_${tag}_span_${spanIndex}`,
      });
    };

    const spanCount = Math.max(0, bayCenters.length - 1);
    if (spanCount >= 6) {
      // Distribute station-name boards evenly along platform (always visible in K4a/K4b)
      const stationSpanIndices =
        spec.tier === 3
          ? [
              2,
              Math.floor(spanCount * 0.3),
              Math.floor(spanCount * 0.55),
              Math.floor(spanCount * 0.78),
              spanCount - 3,
            ]
          : [3, Math.floor(spanCount * 0.5), spanCount - 4];

      for (const idx of new Set(stationSpanIndices)) {
        addHangingSign(stationSignKey, idx, 'station_sign');
      }

      // Clocked ATOS / track-number boards placed in distinct non-overlapping spans
      const trackSpanIndices =
        spec.tier === 3
          ? [Math.floor(spanCount * 0.18), Math.floor(spanCount * 0.66), spanCount - 1]
          : [Math.floor(spanCount * 0.28), Math.floor(spanCount * 0.72)];
      for (const idx of new Set(trackSpanIndices)) {
        addHangingSign(trackSignKey, idx, 'track_sign');
      }

      // Wayfinding signs (Tier 3 hub concourse guidance) in unused spans
      if (spec.tier === 3) {
        const guideIndices = [Math.floor(spanCount * 0.42), Math.floor(spanCount * 0.86)];
        for (const idx of new Set(guideIndices)) {
          addHangingSign('wayfinding', idx, 'wayfinding');
        }
      }
    }

    // Platform benches (along center spine, safely clear of tactile paving & stair openings)
    const benchSpacingM = spec.tier === 3 ? 42 : 56;
    for (let s = spec.startSM + 24; s <= spec.endSM - 24; s += benchSpacingM) {
      const nearStair = (spec.stairOpenings ?? []).some(
        (st) => Math.abs(s - st.centerSM) < st.lengthM * 0.5 + 4,
      );
      if (nearStair) {
        continue;
      }
      const frame = sampleTrackFrame(track, s);
      const matrix = buildFrameMatrix(frame, {
        lateralOffsetM: centerLatM,
        verticalOffsetM: deckY,
        flipHeading,
        origin,
      });
      placements.push({
        assetKey: 'bench',
        assetId: corridorHeroAssets.bench.id,
        glbPath: corridorHeroAssets.bench.glbPath,
        arcSM: s,
        matrix,
        worldBounds: computeWorldBox(
          corridorHeroAssets.bench.boundingBoxM.min,
          corridorHeroAssets.bench.boundingBoxM.max,
          matrix,
        ),
        label: `${spec.stationCode}_bench_${Math.round(s)}`,
      });
    }

    // Information columns (Tier 3 hub only, positioned safely away from hanging signs)
    if (spec.tier === 3) {
      const infoOffsets = [0.22, 0.62];
      for (const frac of infoOffsets) {
        const s = spec.startSM + (spec.endSM - spec.startSM) * frac;
        const frame = sampleTrackFrame(track, s);
        const matrix = buildFrameMatrix(frame, {
          lateralOffsetM: centerLatM,
          verticalOffsetM: deckY,
          flipHeading,
          origin,
        });
        placements.push({
          assetKey: 'information',
          assetId: corridorHeroAssets.information.id,
          glbPath: corridorHeroAssets.information.glbPath,
          arcSM: s,
          matrix,
          worldBounds: computeWorldBox(
            corridorHeroAssets.information.boundingBoxM.min,
            corridorHeroAssets.information.boundingBoxM.max,
            matrix,
          ),
          label: `${spec.stationCode}_info_${Math.round(s)}`,
        });
      }
    }

    // Stair guards around each declared stair opening
    for (const stair of spec.stairOpenings ?? []) {
      if (stair.centerSM < spec.startSM + 2 || stair.centerSM > spec.endSM - 2) {
        continue;
      }
      const frame = sampleTrackFrame(track, stair.centerSM);
      const matrix = buildFrameMatrix(frame, {
        lateralOffsetM: centerLatM + sideSign * (stair.lateralOffsetFromCenterM ?? 0),
        verticalOffsetM: deckY,
        flipHeading,
        origin,
      });
      placements.push({
        assetKey: 'stairGuard',
        assetId: corridorHeroAssets.stairGuard.id,
        glbPath: corridorHeroAssets.stairGuard.glbPath,
        arcSM: stair.centerSM,
        matrix,
        worldBounds: computeWorldBox(
          corridorHeroAssets.stairGuard.boundingBoxM.min,
          corridorHeroAssets.stairGuard.boundingBoxM.max,
          matrix,
        ),
        label: `${stair.id}_guard`,
      });
    }

    // Platform door reserve mounting — STRICTLY gated by W0-S2 / W1-S4 rules!
    if (platformDoorGate.allowed && spec.verifiedDoorCentersSM) {
      const doorEdgeLatM = sideSign * (deck.edgeOffsetFromRailCenterM + 0.2);
      for (const doorS of spec.verifiedDoorCentersSM) {
        if (doorS < spec.startSM || doorS > spec.endSM) {
          continue;
        }
        const frame = sampleTrackFrame(track, doorS);
        const matrix = buildFrameMatrix(frame, {
          lateralOffsetM: doorEdgeLatM,
          verticalOffsetM: deckY,
          flipHeading,
          origin,
        });
        placements.push({
          assetKey: 'platformDoor',
          assetId: corridorHeroAssets.platformDoor.id,
          glbPath: corridorHeroAssets.platformDoor.glbPath,
          arcSM: doorS,
          matrix,
          worldBounds: computeWorldBox(
            corridorHeroAssets.platformDoor.boundingBoxM.min,
            corridorHeroAssets.platformDoor.boundingBoxM.max,
            matrix,
          ),
          label: `${spec.stationCode}_psd_${doorS.toFixed(1)}`,
        });
      }
    }

    // Emit instanced hero proxies + un-tone-mapped dynamic canvas sign boards when enabled
    if (options.includeHeroProxies ?? true) {
      const heroGroup = new THREE.Group();
      heroGroup.name = `${spec.id}_hero_fittings`;
      const byKey = new Map<StationHeroAssetKey, StationHeroPlacement[]>();
      for (const p of placements) {
        const list = byKey.get(p.assetKey) ?? [];
        list.push(p);
        byKey.set(p.assetKey, list);
      }

      for (const [assetKey, list] of byKey.entries()) {
        const asset = corridorHeroAssets[assetKey];
        const [minX, minY, minZ] = asset.boundingBoxM.min;
        const [maxX, maxY, maxZ] = asset.boundingBoxM.max;
        const sx = Math.max(0.08, maxX - minX);
        const sy = Math.max(0.08, maxY - minY);
        const sz = Math.max(0.08, maxZ - minZ);
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;

        const geo = new THREE.BoxGeometry(sx, sy, sz);
        geo.translate(cx, cy, cz);
        geo.name = `stn_hero_proxy_${asset.id}`;

        let mat: THREE.Material = materials.materials.mat_rail_viaduct_guardrail;
        if (assetKey === 'stationSign' || assetKey === 'stationSignJy16') {
          mat = signSurfaces.station.material;
        } else if (assetKey === 'trackSign' || assetKey === 'trackSignJy16') {
          mat = signSurfaces.track.material;
        } else if (assetKey === 'wayfinding') {
          mat = signSurfaces.wayfinding.material;
        } else if (assetKey === 'information') {
          mat = signSurfaces.information.material;
        } else if (assetKey === 'canopy') {
          mat = materials.materials.mat_rail_platform_body;
        } else if (assetKey === 'column' || assetKey === 'columnJy16') {
          mat = materials.materials.mat_rail_viaduct_guardrail;
        }

        const inst = new THREE.InstancedMesh(geo, mat, list.length);
        inst.name = `${spec.id}_instanced_${asset.id}`;
        inst.userData = {
          heroAssetKey: assetKey,
          heroAssetId: asset.id,
          glbPath: asset.glbPath,
          lodDistancesM: asset.lodDistancesM,
          materialSlots: asset.materialSlots,
        };
        for (let i = 0; i < list.length; i += 1) {
          inst.setMatrixAt(i, (list[i] as StationHeroPlacement).matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingBox();
        inst.computeBoundingSphere();
        heroGroup.add(inst);

        // Add canopy lighting strip proxy controlled by W2-S3 updateLighting()
        if (assetKey === 'canopy' && canopyEmissiveMaterial) {
          const stripGeo = new THREE.BoxGeometry(
            corridorHeroAssets.canopy.pitchM * 0.92,
            0.1,
            0.32,
          );
          stripGeo.translate(0, 3.85, 0);
          const stripInst = new THREE.InstancedMesh(stripGeo, canopyEmissiveMaterial, list.length);
          stripInst.name = `${spec.id}_canopy_light_strips`;
          for (let i = 0; i < list.length; i += 1) {
            stripInst.setMatrixAt(i, (list[i] as StationHeroPlacement).matrix);
          }
          stripInst.instanceMatrix.needsUpdate = true;
          stripInst.computeBoundingBox();
          stripInst.computeBoundingSphere();
          heroGroup.add(stripInst);
        }
      }

      root.add(heroGroup);
    }
  }

  const signClearance = verifyStationSignClearance(placements, deckY, canopyPillarPoints);
  const platformDoorCount = placements.filter((p) => p.assetKey === 'platformDoor').length;

  return {
    spec,
    root,
    deck,
    signSurfaces,
    heroPlacements: placements,
    platformDoorGate,
    platformDoorCount,
    signClearance,
    canopyLamps,
    canopyEmissiveMaterial,
    dispose() {
      root.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      signSurfaces?.dispose();
      canopyEmissiveMaterial?.dispose();
      root.clear();
    },
  };
}
