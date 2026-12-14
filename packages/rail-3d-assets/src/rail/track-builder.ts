import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import * as THREE from 'three';

import { corridorHeroAssets } from '../manifests/corridor-hero.ts';
import { buildFrameMatrix, sampleTrackFrame, sampleTrackFramesRange } from './frames.ts';
import {
  type SweepProfilePoint,
  type SweepProfileSpec,
  type SweptGeometryResult,
  sweepProfileAlongFrames,
} from './sweep.ts';
import {
  CATENARY_PORTAL_SPAN_M,
  CONTACT_WIRE_HEIGHT_M,
  DEFAULT_RAIL_CHUNK_LENGTH_M,
  HALF_GAUGE_M,
  MESSENGER_WIRE_BASE_HEIGHT_M,
  MESSENGER_WIRE_SAG_M,
  NARROW_GAUGE_M,
  type ParallelBackgroundTrackSpec,
  RAIL_BASE_WIDTH_M,
  RAIL_HEAD_WIDTH_M,
  RAIL_HEIGHT_M,
  RAIL_MATERIAL_SPECS,
  type RailMaterialSlotName,
  type RailStructureZone,
  type SharedRailMaterialLibrary,
  SLEEPER_HEIGHT_M,
  SLEEPER_LENGTH_M,
  SLEEPER_PITCH_M,
  SLEEPER_WIDTH_M,
  type TrackSweepFrame,
} from './types.ts';

/**
 * Procedural railway corridor builder (M1):
 * - Ballast bed & embankment slopes
 * - 1,067 mm narrow-gauge dual JIS 50kgN rail profiles (railhead top strictly at y = 0)
 * - Instanced concrete sleepers & elastic rail fasteners
 * - Overhead catenary contact wire (strictly 5.18 m matching E235 raised pantograph),
 *   messenger wire with parabolic span sag, and instanced droppers
 * - Viaduct box deck, guardrails, noise barriers, and bridge approach framing
 * - Lightweight parallel background tracks (Yamanote outer loop, Shonan-Shinjuku/Saikyo
 *   freight lines, Seibu-Shinjuku elevated, Chuo rapid/Sobu underpass) with zero fabricated switches
 * - W1-S4 corridor-hero placement matrices for portals, O-Guard, Okubo bridges, piers, signals,
 *   and schematic stop markers
 */

export function createSharedRailMaterialLibrary(): SharedRailMaterialLibrary {
  const entries = {} as Record<RailMaterialSlotName, THREE.MeshStandardMaterial>;
  for (const spec of Object.values(RAIL_MATERIAL_SPECS)) {
    entries[spec.slot] = new THREE.MeshStandardMaterial({
      name: spec.slot,
      color: spec.colorHex,
      roughness: spec.roughness,
      metalness: spec.metalness,
      toneMapped: spec.toneMapped ?? true,
      side: spec.side === 'double' ? THREE.DoubleSide : THREE.FrontSide,
    });
  }
  return {
    materials: Object.freeze(entries),
    dispose() {
      for (const mat of Object.values(entries)) {
        mat.dispose();
      }
    },
  };
}

/**
 * Generates an exact JIS-50kgN-proportioned rail cross-section whose inner running face
 * lies strictly at `u = ±HALF_GAUGE_M` (`±0.5335 m`, exact 1,067 mm gauge) and whose
 * running surface lies strictly at `v = 0.000 m`.
 */
export function createNarrowGaugeRailProfile(side: 'left' | 'right'): SweepProfileSpec {
  // Inner gauge edge at ±0.5335 m; rail head extends outward by RAIL_HEAD_WIDTH_M (0.065 m)
  const dir = side === 'right' ? 1 : -1;
  const innerHead = dir * HALF_GAUGE_M;
  const outerHead = dir * (HALF_GAUGE_M + RAIL_HEAD_WIDTH_M);
  const center = dir * (HALF_GAUGE_M + RAIL_HEAD_WIDTH_M * 0.5);
  const halfWeb = 0.009;
  const halfBase = RAIL_BASE_WIDTH_M * 0.5;

  const headBottom = -0.044;
  const baseTop = -0.132;
  const baseBottom = -RAIL_HEIGHT_M;

  // Ordered CCW in (u, v) for right rail; mirrored order keeps positive area for left rail
  const raw: SweepProfilePoint[] =
    side === 'right'
      ? [
          { u: center - halfBase, v: baseBottom },
          { u: center + halfBase, v: baseBottom },
          { u: center + halfBase, v: baseTop },
          { u: center + halfWeb, v: baseTop + 0.012 },
          { u: center + halfWeb, v: headBottom },
          { u: outerHead, v: headBottom },
          { u: outerHead, v: 0 },
          { u: innerHead, v: 0 },
          { u: innerHead, v: headBottom },
          { u: center - halfWeb, v: headBottom },
          { u: center - halfWeb, v: baseTop + 0.012 },
          { u: center - halfBase, v: baseTop },
        ]
      : [
          { u: center - halfBase, v: baseBottom },
          { u: center + halfBase, v: baseBottom },
          { u: center + halfBase, v: baseTop },
          { u: center + halfWeb, v: baseTop + 0.012 },
          { u: center + halfWeb, v: headBottom },
          { u: innerHead, v: headBottom },
          { u: innerHead, v: 0 },
          { u: outerHead, v: 0 },
          { u: outerHead, v: headBottom },
          { u: center - halfWeb, v: headBottom },
          { u: center - halfWeb, v: baseTop + 0.012 },
          { u: center - halfBase, v: baseTop },
        ];

  return {
    name: `rail_1067mm_${side}`,
    points: raw,
    closed: true,
    vTileLengthM: 4.0,
    uTileLengthM: 0.5,
    splitHardEdges: true,
  };
}

export const BALLAST_BED_PROFILE: SweepProfileSpec = Object.freeze({
  name: 'rail_ballast_bed',
  points: [
    { u: -2.45, v: -0.56 },
    { u: 2.45, v: -0.56 },
    { u: 1.62, v: -0.17 },
    { u: -1.62, v: -0.17 },
  ],
  closed: true,
  vTileLengthM: 2.0,
  uTileLengthM: 2.0,
  splitHardEdges: true,
});

export const EMBANKMENT_SLOPE_PROFILE: SweepProfileSpec = Object.freeze({
  name: 'rail_embankment_slope',
  points: [
    { u: -4.4, v: -4.2 },
    { u: 4.4, v: -4.2 },
    { u: 2.45, v: -0.56 },
    { u: -2.45, v: -0.56 },
  ],
  closed: true,
  vTileLengthM: 4.0,
  uTileLengthM: 4.0,
  splitHardEdges: true,
});

export const VIADUCT_DECK_PROFILE: SweepProfileSpec = Object.freeze({
  name: 'rail_viaduct_deck',
  points: [
    { u: -2.35, v: -1.35 },
    { u: 2.35, v: -1.35 },
    { u: 2.55, v: -0.56 },
    { u: -2.55, v: -0.56 },
  ],
  closed: true,
  vTileLengthM: 4.0,
  uTileLengthM: 4.0,
  splitHardEdges: true,
});

function createSideWallProfile(
  name: string,
  side: 'left' | 'right',
  innerU: number,
  outerU: number,
  bottomV: number,
  topV: number,
): SweepProfileSpec {
  const minU = side === 'right' ? innerU : -outerU;
  const maxU = side === 'right' ? outerU : -innerU;
  return {
    name,
    points: [
      { u: minU, v: bottomV },
      { u: maxU, v: bottomV },
      { u: maxU, v: topV },
      { u: minU, v: topV },
    ],
    closed: true,
    vTileLengthM: 4.0,
    uTileLengthM: 2.0,
    splitHardEdges: true,
  };
}

function createCircularWireProfile(
  name: string,
  radiusM: number,
  sides = 6,
  verticalOffsetM = 0,
  frameOffset?: SweepProfileSpec['frameOffset'],
): SweepProfileSpec {
  const points: SweepProfilePoint[] = [];
  for (let i = 0; i < sides; i += 1) {
    const theta = (i / sides) * Math.PI * 2;
    points.push({
      u: Math.cos(theta) * radiusM,
      v: Math.sin(theta) * radiusM,
    });
  }
  return {
    name,
    points,
    closed: true,
    vTileLengthM: 2.0,
    uTileLengthM: 0.25,
    splitHardEdges: false,
    verticalOffsetM,
    ...(frameOffset ? { frameOffset } : {}),
  };
}

/**
 * Evaluates messenger wire height at absolute `arcSM`, yielding smooth parabolic sag
 * between 45 m catenary portals and exact seam continuity across chunk boundaries.
 */
export function evaluateMessengerWireHeightM(
  arcSM: number,
  portalSpanM = CATENARY_PORTAL_SPAN_M,
): number {
  const span = Math.max(10, portalSpanM);
  const phase = (((arcSM % span) + span) % span) / span; // [0, 1)
  const sagFactor = 4 * phase * (1 - phase); // 0 at portals, 1 at midspan
  return MESSENGER_WIRE_BASE_HEIGHT_M - MESSENGER_WIRE_SAG_M * sagFactor;
}

export interface RailHeroPlacement {
  readonly assetKey: 'oguard' | 'okubo' | 'pier' | 'portal' | 'signal' | 'stopMarker';
  readonly assetId: string;
  readonly glbPath: string;
  readonly arcSM: number;
  readonly matrix: THREE.Matrix4;
  readonly surveyed: boolean;
  readonly note?: string;
}

export interface RailChunkBuildResult {
  readonly chunkIndex: number;
  readonly startSM: number;
  readonly endSM: number;
  readonly group: THREE.Group;
  readonly sweptGeometries: {
    readonly leftRail: SweptGeometryResult;
    readonly rightRail: SweptGeometryResult;
    readonly ballast: SweptGeometryResult;
    readonly contactWire: SweptGeometryResult;
    readonly messengerWire: SweptGeometryResult;
  };
  readonly sleeperCount: number;
  readonly fastenerCount: number;
  readonly dropperCount: number;
  readonly backgroundTrackCount: number;
}

export interface BuildRailCorridorTracksOptions {
  readonly track: PhysicalTrack;
  readonly materials: SharedRailMaterialLibrary;
  readonly chunkLengthM?: number;
  readonly sweepStepM?: number;
  readonly zones?: readonly RailStructureZone[];
  readonly backgroundTracks?: readonly ParallelBackgroundTrackSpec[];
  readonly origin?: LocalMetricPosition;
  /** Optional north buffer shift from original CP-01 (e.g. 190 m when CP-02 has 240 m north buffer). */
  readonly northBufferShiftM?: number;
  /** Include lightweight procedural fallback proxies for W1-S4 bridge/portal heroes (default true). */
  readonly includeHeroProxies?: boolean;
  /** Arrival stop arcSM for schematic stop marker placement (never marked surveyed). */
  readonly arrivalStopSM?: number;
}

export interface BuiltRailCorridorTracks {
  readonly root: THREE.Group;
  readonly chunks: readonly RailChunkBuildResult[];
  readonly heroPlacements: readonly RailHeroPlacement[];
  readonly zones: readonly RailStructureZone[];
  readonly backgroundTracks: readonly ParallelBackgroundTrackSpec[];
  readonly contactWireHeightM: number;
  readonly gaugeM: number;
}

/**
 * Default Shin-Okubo (CP-01..CP-03) -> Daiichi-Okubo (CP-04) -> Yodobashi Summit (CP-05)
 * -> Shinjuku O-Guard (CP-06) -> Omoide Yokocho (CP-07) -> Shinjuku Track 14 (CP-08..CP-09)
 * structure zones calibrated to `shinjuku-anchor-control-points.json` + optional north buffer.
 */
export function createDefaultShinjukuCorridorZones(
  trackLengthM: number,
  northBufferShiftM = 0,
): RailStructureZone[] {
  const s = (raw: number) => Math.max(0, Math.min(trackLengthM, raw + northBufferShiftM));
  const zones: RailStructureZone[] = [];

  if (northBufferShiftM > 2) {
    zones.push({
      id: 'zone:north-staging-embankment',
      kind: 'embankment',
      startSM: 0,
      endSM: s(-6),
    });
  }

  const rawSpans: readonly RailStructureZone[] = [
    {
      id: 'zone:cp01-daisan-okubo-bridge',
      kind: 'steel_bridge_over_road',
      startSM: s(-6),
      endSM: s(6),
      heroBridgeAsset: 'okubo',
    },
    {
      id: 'zone:cp02-shin-okubo-embankment',
      kind: 'embankment',
      startSM: s(6),
      endSM: s(442),
    },
    {
      id: 'zone:cp04-daiichi-okubo-bridge',
      kind: 'steel_bridge_over_road',
      startSM: s(442),
      endSM: s(466),
      heroBridgeAsset: 'okubo',
    },
    {
      id: 'zone:cp05-yodobashi-overpass-viaduct',
      kind: 'rail_overpass_bridge',
      startSM: s(466),
      endSM: s(817),
      hasNoiseBarrier: true,
    },
    {
      id: 'zone:cp06-shinjuku-oguard-bridge',
      kind: 'steel_bridge_over_road',
      startSM: s(817),
      endSM: s(849),
      heroBridgeAsset: 'oguard',
    },
    {
      id: 'zone:cp07-omoide-yokocho-approach',
      kind: 'at_grade_approach',
      startSM: s(849),
      endSM: s(1030),
    },
    {
      id: 'zone:cp08-09-shinjuku-yard',
      kind: 'station_yard',
      startSM: s(1030),
      endSM: trackLengthM,
    },
  ];

  for (const span of rawSpans) {
    if (span.endSM > span.startSM + 0.5) {
      zones.push(span);
    }
  }
  return zones;
}

/**
 * Default parallel background tracks per `corridor-track-evidence.md` §1.2 (4 cross-sections).
 * Strictly background parallel geometry only — never fabricates unverified turnouts/switches.
 */
export function createDefaultParallelBackgroundTracks(
  trackLengthM: number,
  northBufferShiftM = 0,
): ParallelBackgroundTrackSpec[] {
  const s = (raw: number) => Math.max(0, Math.min(trackLengthM, raw + northBufferShiftM));
  const candidates: ParallelBackgroundTrackSpec[] = [
    {
      id: 'bg:yamanote-outer-loop',
      label: '山手线外环（1番线/15番线）',
      lateralOffsetM: 3.85,
      startSM: 0,
      endSM: trackLengthM,
    },
    {
      id: 'bg:yamanote-freight-saikyo-sb',
      label: '山手货物线（埼京/湘南新宿 南行背景轨）',
      lateralOffsetM: -4.4,
      startSM: 0,
      endSM: s(960),
    },
    {
      id: 'bg:yamanote-freight-saikyo-nb',
      label: '山手货物线（埼京/湘南新宿 北行背景轨）',
      lateralOffsetM: -8.2,
      startSM: 0,
      endSM: s(960),
    },
    {
      id: 'bg:seibu-shinjuku-elevated',
      label: '西武新宿线（东侧高架复线背景轨，止于大ガード北）',
      lateralOffsetM: -13.2,
      verticalOffsetM: 0.4,
      startSM: 0,
      endSM: s(780),
    },
    {
      id: 'bg:chuo-rapid-underpass',
      label: '中央线快速/总武（淀桥跨线桥下穿背景轨）',
      lateralOffsetM: 8.6,
      verticalOffsetM: 0,
      startSM: s(420),
      endSM: trackLengthM,
      underpassDip: {
        centerSM: s(653.1),
        halfSpanM: 120,
        depthM: 5.6,
      },
    },
  ];
  return candidates.filter((t) => t.endSM > t.startSM + 5);
}

function zoneAtArcS(
  zones: readonly RailStructureZone[],
  arcSM: number,
): RailStructureZone | undefined {
  return zones.find((z) => arcSM >= z.startSM && arcSM <= z.endSM);
}

function addSweptMesh(
  parent: THREE.Group,
  swept: SweptGeometryResult,
  material: THREE.MeshStandardMaterial,
  name: string,
  receiveShadow = true,
  castShadow = false,
): THREE.Mesh {
  const mesh = new THREE.Mesh(swept.geometry, material);
  mesh.name = name;
  mesh.receiveShadow = receiveShadow;
  mesh.castShadow = castShadow;
  parent.add(mesh);
  return mesh;
}

function buildBackgroundTrackGeometry(
  frames: readonly TrackSweepFrame[],
  spec: ParallelBackgroundTrackSpec,
  origin?: LocalMetricPosition,
): { readonly bed: SweptGeometryResult; readonly rails: SweptGeometryResult } {
  const computeOffset = (frame: TrackSweepFrame) => {
    let vert = spec.verticalOffsetM ?? 0;
    if (spec.underpassDip) {
      const dist = Math.abs(frame.arcSM - spec.underpassDip.centerSM);
      if (dist < spec.underpassDip.halfSpanM) {
        const t = 0.5 * (1 + Math.cos((Math.PI * dist) / spec.underpassDip.halfSpanM));
        vert -= spec.underpassDip.depthM * t;
      }
    }
    return { lateralM: spec.lateralOffsetM, verticalM: vert };
  };

  const bedProfile: SweepProfileSpec = {
    name: `${spec.id}_bed`,
    points: [
      { u: -1.75, v: -0.42 },
      { u: 1.75, v: -0.42 },
      { u: 1.35, v: -0.14 },
      { u: -1.35, v: -0.14 },
    ],
    closed: true,
    vTileLengthM: 4.0,
    uTileLengthM: 2.0,
    splitHardEdges: true,
    frameOffset: computeOffset,
  };

  // Single simplified double-rail crest silhouette for low-poly background tracks
  const railRibbonProfile: SweepProfileSpec = {
    name: `${spec.id}_rails`,
    points: [
      { u: -HALF_GAUGE_M - 0.08, v: -0.14 },
      { u: -HALF_GAUGE_M - 0.08, v: 0.0 },
      { u: -HALF_GAUGE_M, v: 0.0 },
      { u: -HALF_GAUGE_M, v: -0.14 },
      { u: HALF_GAUGE_M, v: -0.14 },
      { u: HALF_GAUGE_M, v: 0.0 },
      { u: HALF_GAUGE_M + 0.08, v: 0.0 },
      { u: HALF_GAUGE_M + 0.08, v: -0.14 },
    ],
    closed: false,
    vTileLengthM: 4.0,
    uTileLengthM: 1.0,
    splitHardEdges: true,
    frameOffset: computeOffset,
  };

  return {
    bed: sweepProfileAlongFrames(frames, bedProfile, { origin }),
    rails: sweepProfileAlongFrames(frames, railRibbonProfile, { origin }),
  };
}

function buildRailHeroPlacements(
  track: PhysicalTrack,
  zones: readonly RailStructureZone[],
  origin?: LocalMetricPosition,
  arrivalStopSM?: number,
): RailHeroPlacement[] {
  const placements: RailHeroPlacement[] = [];

  // 1. Catenary portals every CATENARY_PORTAL_SPAN_M (skip inside steel bridge spans)
  const portalStart = 20;
  for (let s = portalStart; s <= track.lengthM - 15; s += CATENARY_PORTAL_SPAN_M) {
    const zone = zoneAtArcS(zones, s);
    if (zone?.kind === 'steel_bridge_over_road') {
      continue;
    }
    const frame = sampleTrackFrame(track, s);
    placements.push({
      assetKey: 'portal',
      assetId: corridorHeroAssets.portal.id,
      glbPath: corridorHeroAssets.portal.glbPath,
      arcSM: s,
      matrix: buildFrameMatrix(frame, { origin }),
      surveyed: false,
      note: 'Standard 45 m catenary portal spacing',
    });
  }

  // 2. Steel bridges (O-Guard 16 m spans & Okubo 12 m spans) + piers at exact manifest X offsets
  for (const zone of zones) {
    if (zone.kind !== 'steel_bridge_over_road') {
      continue;
    }
    const assetKey = zone.heroBridgeAsset ?? 'okubo';
    const bridgeAsset =
      assetKey === 'oguard' ? corridorHeroAssets.oguard : corridorHeroAssets.okubo;
    const spanLengthM = bridgeAsset.boundingBoxM.max[0] - bridgeAsset.boundingBoxM.min[0];
    const zoneLen = zone.endSM - zone.startSM;
    const spanCount = Math.max(1, Math.round(zoneLen / spanLengthM));
    const step = zoneLen / spanCount;

    const pierArcs = new Set<number>();
    for (let i = 0; i < spanCount; i += 1) {
      const centerS = zone.startSM + (i + 0.5) * step;
      const frame = sampleTrackFrame(track, centerS);
      placements.push({
        assetKey,
        assetId: bridgeAsset.id,
        glbPath: bridgeAsset.glbPath,
        arcSM: centerS,
        matrix: buildFrameMatrix(frame, { origin }),
        surveyed: false,
        note: `${zone.id} span ${i + 1}/${spanCount}`,
      });

      const pierOffsets: readonly number[] =
        assetKey === 'oguard' ? corridorHeroAssets.oguard.pierXM : [-5.6, 5.6];
      for (const px of pierOffsets) {
        const pierS = Math.max(0, Math.min(track.lengthM, centerS + px));
        const key = Math.round(pierS * 10);
        if (!pierArcs.has(key)) {
          pierArcs.add(key);
          const pierFrame = sampleTrackFrame(track, pierS);
          placements.push({
            assetKey: 'pier',
            assetId: corridorHeroAssets.pier.id,
            glbPath: corridorHeroAssets.pier.glbPath,
            arcSM: pierS,
            matrix: buildFrameMatrix(pierFrame, { origin }),
            surveyed: false,
            note: `${zone.id} abutment/pier (embed -8 m)`,
          });
        }
      }
    }
  }

  // 3. Approach signal before Shinjuku yard throat
  const signalS = Math.min(track.lengthM - 60, Math.max(40, track.lengthM * 0.72));
  if (signalS > 0 && signalS < track.lengthM) {
    placements.push({
      assetKey: 'signal',
      assetId: corridorHeroAssets.signal.id,
      glbPath: corridorHeroAssets.signal.glbPath,
      arcSM: signalS,
      matrix: buildFrameMatrix(sampleTrackFrame(track, signalS), { origin }),
      surveyed: false,
      note: 'Approach home signal (unlit lens slot)',
    });
  }

  // 4. Schematic stop marker at arrivalStopSM (strictly tagged surveyed: false per manifest)
  if (arrivalStopSM !== undefined && arrivalStopSM > 0 && arrivalStopSM <= track.lengthM) {
    placements.push({
      assetKey: 'stopMarker',
      assetId: corridorHeroAssets.stopMarker.id,
      glbPath: corridorHeroAssets.stopMarker.glbPath,
      arcSM: arrivalStopSM,
      matrix: buildFrameMatrix(sampleTrackFrame(track, arrivalStopSM), { origin }),
      surveyed: corridorHeroAssets.stopMarker.surveyed,
      note: 'Schematic stop marker (non-surveyed D3D-1 baseline)',
    });
  }

  return placements;
}

function appendHeroProxyMeshes(
  parent: THREE.Group,
  placements: readonly RailHeroPlacement[],
  materials: SharedRailMaterialLibrary,
): void {
  const byKey = new Map<RailHeroPlacement['assetKey'], RailHeroPlacement[]>();
  for (const p of placements) {
    const list = byKey.get(p.assetKey) ?? [];
    list.push(p);
    byKey.set(p.assetKey, list);
  }

  for (const [assetKey, list] of byKey.entries()) {
    const asset = corridorHeroAssets[assetKey];
    const [minX, minY, minZ] = asset.boundingBoxM.min;
    const [maxX, maxY, maxZ] = asset.boundingBoxM.max;
    const sx = Math.max(0.1, maxX - minX);
    const sy = Math.max(0.1, maxY - minY);
    const sz = Math.max(0.1, maxZ - minZ);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const geo = new THREE.BoxGeometry(sx, sy, sz);
    geo.translate(cx, cy, cz);
    geo.name = `hero_proxy_${asset.id}`;

    const mat =
      assetKey === 'pier'
        ? materials.materials.mat_rail_viaduct_concrete
        : assetKey === 'oguard' || assetKey === 'okubo'
          ? materials.materials.mat_rail_viaduct_guardrail
          : materials.materials.mat_rail_fastener;

    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    inst.name = `rail_hero_instanced_${asset.id}`;
    inst.userData = {
      heroAssetKey: assetKey,
      heroAssetId: asset.id,
      glbPath: asset.glbPath,
      lodDistancesM: asset.lodDistancesM,
    };
    for (let i = 0; i < list.length; i += 1) {
      inst.setMatrixAt(i, (list[i] as RailHeroPlacement).matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingBox();
    inst.computeBoundingSphere();
    parent.add(inst);
  }
}

/**
 * Builds the full chunked procedural railway corridor along `track`:
 * - Continuous shared-end-ring chunks (`chunkLengthM` default 256 m)
 * - 1,067 mm narrow-gauge rails, ballast, embankment slopes, viaducts, guardrails, noise barriers
 * - Instanced concrete sleepers & fasteners
 * - 5.18 m contact wire, sagging messenger wire, and instanced droppers
 * - Parallel background tracks without fabricated switches
 * - W1-S4 corridor-hero rail/bridge placement matrices (plus optional instanced fallback proxies)
 */
export function buildProceduralRailCorridorTracks(
  options: BuildRailCorridorTracksOptions,
): BuiltRailCorridorTracks {
  const { track, materials, origin } = options;
  const chunkLengthM = Math.max(16, options.chunkLengthM ?? DEFAULT_RAIL_CHUNK_LENGTH_M);
  const sweepStepM = Math.max(0.5, options.sweepStepM ?? 2.0);
  const northShift = options.northBufferShiftM ?? 0;

  const zones = options.zones ?? createDefaultShinjukuCorridorZones(track.lengthM, northShift);
  const backgroundTracks =
    options.backgroundTracks ?? createDefaultParallelBackgroundTracks(track.lengthM, northShift);

  const root = new THREE.Group();
  root.name = 'procedural_rail_corridor_tracks';

  const leftRailProfile = createNarrowGaugeRailProfile('left');
  const rightRailProfile = createNarrowGaugeRailProfile('right');
  const contactWireProfile = createCircularWireProfile(
    'rail_contact_wire',
    0.011,
    6,
    CONTACT_WIRE_HEIGHT_M,
  );
  const messengerWireProfile = createCircularWireProfile(
    'rail_messenger_wire',
    0.009,
    6,
    0,
    (frame) => ({ verticalM: evaluateMessengerWireHeightM(frame.arcSM) }),
  );

  const guardrailLeftProfile = createSideWallProfile(
    'rail_viaduct_guardrail_left',
    'left',
    2.25,
    2.45,
    -0.56,
    0.95,
  );
  const guardrailRightProfile = createSideWallProfile(
    'rail_viaduct_guardrail_right',
    'right',
    2.25,
    2.45,
    -0.56,
    0.95,
  );
  const noiseBarrierLeftProfile = createSideWallProfile(
    'rail_noise_barrier_left',
    'left',
    2.45,
    2.62,
    0.95,
    2.45,
  );
  const noiseBarrierRightProfile = createSideWallProfile(
    'rail_noise_barrier_right',
    'right',
    2.45,
    2.62,
    0.95,
    2.45,
  );

  // Shared instanced primitives reused across all chunks (low memory footprint)
  const sleeperGeo = new THREE.BoxGeometry(SLEEPER_WIDTH_M, SLEEPER_HEIGHT_M, SLEEPER_LENGTH_M);
  sleeperGeo.name = 'rail_concrete_sleeper_unit';
  const fastenerGeo = new THREE.BoxGeometry(0.12, 0.04, 0.16);
  fastenerGeo.name = 'rail_fastener_clip_unit';
  const dropperGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.0, 4, 1);
  dropperGeo.name = 'rail_catenary_dropper_unit';

  const chunkCount = Math.max(1, Math.ceil(track.lengthM / chunkLengthM));
  const chunks: RailChunkBuildResult[] = [];

  for (let c = 0; c < chunkCount; c += 1) {
    const startSM = c * chunkLengthM;
    const endSM = Math.min(track.lengthM, (c + 1) * chunkLengthM);
    if (endSM - startSM < 0.2) {
      continue;
    }

    const chunkGroup = new THREE.Group();
    chunkGroup.name = `rail_chunk_${c}`;

    const frames = sampleTrackFramesRange(track, startSM, endSM, {
      stepM: sweepStepM,
      includeTrackVertices: true,
    });

    const leftRail = sweepProfileAlongFrames(frames, leftRailProfile, { origin });
    const rightRail = sweepProfileAlongFrames(frames, rightRailProfile, { origin });
    const ballast = sweepProfileAlongFrames(frames, BALLAST_BED_PROFILE, { origin });
    const contactWire = sweepProfileAlongFrames(frames, contactWireProfile, { origin });
    const messengerWire = sweepProfileAlongFrames(frames, messengerWireProfile, { origin });

    addSweptMesh(
      chunkGroup,
      ballast,
      materials.materials.mat_rail_ballast,
      `chunk_${c}_ballast`,
      true,
      false,
    );
    addSweptMesh(
      chunkGroup,
      leftRail,
      materials.materials.mat_rail_steel,
      `chunk_${c}_rail_left`,
      true,
      false,
    );
    addSweptMesh(
      chunkGroup,
      rightRail,
      materials.materials.mat_rail_steel,
      `chunk_${c}_rail_right`,
      true,
      false,
    );
    addSweptMesh(
      chunkGroup,
      contactWire,
      materials.materials.mat_rail_catenary_wire,
      `chunk_${c}_contact_wire`,
      false,
      false,
    );
    addSweptMesh(
      chunkGroup,
      messengerWire,
      materials.materials.mat_rail_catenary_wire,
      `chunk_${c}_messenger_wire`,
      false,
      false,
    );

    // Zone-specific substructures (embankment slopes, viaduct box deck, guardrails, noise barriers)
    for (const zone of zones) {
      const zs0 = Math.max(startSM, zone.startSM);
      const zs1 = Math.min(endSM, zone.endSM);
      if (zs1 - zs0 < 0.5) {
        continue;
      }
      const zoneFrames = sampleTrackFramesRange(track, zs0, zs1, {
        stepM: sweepStepM * 1.5,
        includeTrackVertices: true,
      });

      if (zone.kind === 'embankment' || zone.kind === 'at_grade_approach') {
        const slope = sweepProfileAlongFrames(zoneFrames, EMBANKMENT_SLOPE_PROFILE, { origin });
        addSweptMesh(
          chunkGroup,
          slope,
          materials.materials.mat_rail_embankment,
          `chunk_${c}_${zone.id}_embankment`,
          true,
          false,
        );
      } else if (zone.kind === 'viaduct' || zone.kind === 'rail_overpass_bridge') {
        const deck = sweepProfileAlongFrames(zoneFrames, VIADUCT_DECK_PROFILE, { origin });
        const grL = sweepProfileAlongFrames(zoneFrames, guardrailLeftProfile, { origin });
        const grR = sweepProfileAlongFrames(zoneFrames, guardrailRightProfile, { origin });
        addSweptMesh(
          chunkGroup,
          deck,
          materials.materials.mat_rail_viaduct_concrete,
          `chunk_${c}_${zone.id}_viaduct_deck`,
          true,
          false,
        );
        addSweptMesh(
          chunkGroup,
          grL,
          materials.materials.mat_rail_viaduct_guardrail,
          `chunk_${c}_${zone.id}_guardrail_left`,
          true,
          false,
        );
        addSweptMesh(
          chunkGroup,
          grR,
          materials.materials.mat_rail_viaduct_guardrail,
          `chunk_${c}_${zone.id}_guardrail_right`,
          true,
          false,
        );
        if (zone.hasNoiseBarrier) {
          const nbL = sweepProfileAlongFrames(zoneFrames, noiseBarrierLeftProfile, { origin });
          const nbR = sweepProfileAlongFrames(zoneFrames, noiseBarrierRightProfile, { origin });
          addSweptMesh(
            chunkGroup,
            nbL,
            materials.materials.mat_rail_noise_barrier,
            `chunk_${c}_${zone.id}_noise_barrier_left`,
            true,
            false,
          );
          addSweptMesh(
            chunkGroup,
            nbR,
            materials.materials.mat_rail_noise_barrier,
            `chunk_${c}_${zone.id}_noise_barrier_right`,
            true,
            false,
          );
        }
      }
    }

    // Instanced concrete sleepers + elastic fasteners along chunk
    const firstSleeperIndex = Math.ceil(startSM / SLEEPER_PITCH_M);
    const lastSleeperIndex = Math.floor((endSM - 1e-6) / SLEEPER_PITCH_M);
    const sleeperArcs: number[] = [];
    for (let idx = firstSleeperIndex; idx <= lastSleeperIndex; idx += 1) {
      const s = idx * SLEEPER_PITCH_M;
      if (s >= startSM && s < endSM) {
        sleeperArcs.push(s);
      }
    }

    if (sleeperArcs.length > 0) {
      const sleeperInst = new THREE.InstancedMesh(
        sleeperGeo,
        materials.materials.mat_rail_sleeper,
        sleeperArcs.length,
      );
      sleeperInst.name = `chunk_${c}_sleepers_instanced`;
      sleeperInst.receiveShadow = true;

      const fastenerInst = new THREE.InstancedMesh(
        fastenerGeo,
        materials.materials.mat_rail_fastener,
        sleeperArcs.length * 2,
      );
      fastenerInst.name = `chunk_${c}_fasteners_instanced`;

      const sleeperCenterY = -(RAIL_HEIGHT_M + SLEEPER_HEIGHT_M * 0.5);
      const fastenerCenterY = -RAIL_HEIGHT_M + 0.012;
      const railCenterU = HALF_GAUGE_M + RAIL_HEAD_WIDTH_M * 0.5;

      for (let i = 0; i < sleeperArcs.length; i += 1) {
        const frame = sampleTrackFrame(track, sleeperArcs[i] as number);
        sleeperInst.setMatrixAt(
          i,
          buildFrameMatrix(frame, { verticalOffsetM: sleeperCenterY, origin }),
        );
        fastenerInst.setMatrixAt(
          i * 2,
          buildFrameMatrix(frame, {
            lateralOffsetM: -railCenterU,
            verticalOffsetM: fastenerCenterY,
            origin,
          }),
        );
        fastenerInst.setMatrixAt(
          i * 2 + 1,
          buildFrameMatrix(frame, {
            lateralOffsetM: railCenterU,
            verticalOffsetM: fastenerCenterY,
            origin,
          }),
        );
      }
      sleeperInst.instanceMatrix.needsUpdate = true;
      fastenerInst.instanceMatrix.needsUpdate = true;
      sleeperInst.computeBoundingBox();
      sleeperInst.computeBoundingSphere();
      fastenerInst.computeBoundingBox();
      fastenerInst.computeBoundingSphere();
      chunkGroup.add(sleeperInst);
      chunkGroup.add(fastenerInst);
    }

    // Instanced catenary droppers connecting contact wire (5.18 m) to sagging messenger wire
    const dropperPitchM = 6.0;
    const dropperArcs: number[] = [];
    const firstDrop = Math.ceil(startSM / dropperPitchM);
    const lastDrop = Math.floor((endSM - 1e-6) / dropperPitchM);
    for (let idx = firstDrop; idx <= lastDrop; idx += 1) {
      const s = idx * dropperPitchM;
      if (s >= startSM && s < endSM) {
        dropperArcs.push(s);
      }
    }
    if (dropperArcs.length > 0) {
      const dropperInst = new THREE.InstancedMesh(
        dropperGeo,
        materials.materials.mat_rail_catenary_wire,
        dropperArcs.length,
      );
      dropperInst.name = `chunk_${c}_catenary_droppers_instanced`;
      const scaleMat = new THREE.Matrix4();
      for (let i = 0; i < dropperArcs.length; i += 1) {
        const s = dropperArcs[i] as number;
        const frame = sampleTrackFrame(track, s);
        const topH = evaluateMessengerWireHeightM(s);
        const dropperLen = Math.max(0.15, topH - CONTACT_WIRE_HEIGHT_M);
        const midY = CONTACT_WIRE_HEIGHT_M + dropperLen * 0.5;
        const m = buildFrameMatrix(frame, { verticalOffsetM: midY, origin });
        scaleMat.makeScale(1, dropperLen, 1);
        m.multiply(scaleMat);
        dropperInst.setMatrixAt(i, m);
      }
      dropperInst.instanceMatrix.needsUpdate = true;
      dropperInst.computeBoundingBox();
      dropperInst.computeBoundingSphere();
      chunkGroup.add(dropperInst);
    }

    // Parallel background tracks overlapping this chunk (zero fabricated switches)
    let bgCount = 0;
    for (const bg of backgroundTracks) {
      const bs0 = Math.max(startSM, bg.startSM);
      const bs1 = Math.min(endSM, bg.endSM);
      if (bs1 - bs0 < 1.0) {
        continue;
      }
      const bgFrames = sampleTrackFramesRange(track, bs0, bs1, {
        stepM: Math.max(4.0, sweepStepM * 2),
        includeTrackVertices: true,
      });
      const builtBg = buildBackgroundTrackGeometry(bgFrames, bg, origin);
      addSweptMesh(
        chunkGroup,
        builtBg.bed,
        materials.materials.mat_rail_background_track,
        `chunk_${c}_${bg.id}_bed`,
        true,
        false,
      );
      addSweptMesh(
        chunkGroup,
        builtBg.rails,
        materials.materials.mat_rail_background_steel,
        `chunk_${c}_${bg.id}_rails`,
        false,
        false,
      );
      bgCount += 1;
    }

    root.add(chunkGroup);
    chunks.push({
      chunkIndex: c,
      startSM,
      endSM,
      group: chunkGroup,
      sweptGeometries: {
        leftRail,
        rightRail,
        ballast,
        contactWire,
        messengerWire,
      },
      sleeperCount: sleeperArcs.length,
      fastenerCount: sleeperArcs.length * 2,
      dropperCount: dropperArcs.length,
      backgroundTrackCount: bgCount,
    });
  }

  // W1-S4 corridor hero placements (bridges, piers, catenary portals, signals, stop marker)
  const heroPlacements = buildRailHeroPlacements(track, zones, origin, options.arrivalStopSM);
  if (options.includeHeroProxies ?? true) {
    const heroGroup = new THREE.Group();
    heroGroup.name = 'rail_corridor_hero_proxies';
    appendHeroProxyMeshes(heroGroup, heroPlacements, materials);
    root.add(heroGroup);
  }

  return {
    root,
    chunks,
    heroPlacements,
    zones,
    backgroundTracks,
    contactWireHeightM: CONTACT_WIRE_HEIGHT_M,
    gaugeM: NARROW_GAUGE_M,
  };
}
