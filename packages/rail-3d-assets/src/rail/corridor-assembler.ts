import type { LocalMetricPosition, PhysicalTrack, StoppingAnchor } from '@senkiro/contracts';
import * as THREE from 'three';

import {
  type AssembledStationPlatform,
  assembleProceduralStationPlatform,
  type PlatformCanopyLamp,
  type SignClearanceReport,
} from '../station/hero-assembler.ts';
import {
  createShinjukuTrack14PlatformSpec,
  createShinOkuboTrack2PlatformSpec,
  type PlatformTemplateSpec,
} from '../station/types.ts';
import {
  batchRailGeometry,
  measureObjectCpuGeometryBytes,
  type RailBatchResult,
  type RailBatchStats,
} from './batch.ts';
import { sampleTrackFrame } from './frames.ts';
import { measureSweepSeamContinuity } from './sweep.ts';
import {
  type BuiltRailCorridorTracks,
  buildProceduralRailCorridorTracks,
  createSharedRailMaterialLibrary,
} from './track-builder.ts';
import {
  CONTACT_WIRE_HEIGHT_M,
  DEFAULT_RAIL_CHUNK_LENGTH_M,
  NARROW_GAUGE_M,
  type ParallelBackgroundTrackSpec,
  type RailStructureZone,
  type SharedRailMaterialLibrary,
} from './types.ts';

/**
 * Integrated corridor assembler & W2-S3 `ProceduralRailAdapter`-compatible factory (M3).
 *
 * Combines M1 swept tracks/catenary/viaducts/background lines, M2 Shin-Okubo (Tier 2) &
 * Shinjuku Track 14 (Tier 3) platforms + Astra hero anchor matrices + dynamic un-tone-mapped
 * signs, and M3 material-bucketed batching into a single low-draw-call corridor root.
 */

export interface ProceduralRailCorridorOptions {
  readonly track: PhysicalTrack;
  readonly departureStop?: StoppingAnchor | undefined;
  readonly arrivalStop?: StoppingAnchor | undefined;
  readonly chunkLengthM?: number | undefined;
  readonly sweepStepM?: number | undefined;
  readonly northBufferShiftM?: number | undefined;
  readonly zones?: readonly RailStructureZone[] | undefined;
  readonly backgroundTracks?: readonly ParallelBackgroundTrackSpec[] | undefined;
  readonly extraPlatforms?: readonly PlatformTemplateSpec[] | undefined;
  readonly origin?: LocalMetricPosition | undefined;
  readonly enableBatching?: boolean | undefined;
  readonly enableOpaquePaintVertexColorBatching?: boolean | undefined;
}

export interface CorridorRailSubMetrics {
  readonly trackChunks: number;
  readonly maxSeamPositionErrorM: number;
  readonly maxSeamUvVError: number;
  readonly bridgeSpanPlacements: number;
  readonly bridgePierPlacements: number;
  readonly catenaryPortalPlacements: number;
  readonly trackBatchStats: RailBatchStats;
  readonly shinOkuboBatchStats: RailBatchStats;
  readonly shinjukuTrack14BatchStats: RailBatchStats;
  readonly totalBeforeDrawCalls: number;
  readonly totalAfterDrawCalls: number;
  readonly totalDrawCallReductionRatio: number;
  readonly totalTriangles: number;
  readonly totalCpuBackingBytes: number;
  readonly shinOkuboSignClearance: SignClearanceReport;
  readonly shinjukuSignClearance: SignClearanceReport;
  readonly shinOkuboPlatformDoorCount: number;
  readonly shinjukuPlatformDoorCount: number;
}

export interface ProceduralRailCorridorAssembly {
  readonly root: THREE.Group;
  readonly materials: SharedRailMaterialLibrary;
  readonly tracks: BuiltRailCorridorTracks;
  readonly shinOkubo: AssembledStationPlatform;
  readonly shinjukuTrack14: AssembledStationPlatform;
  readonly extraStations: readonly AssembledStationPlatform[];
  readonly batches: readonly RailBatchResult[];
  readonly lamps: readonly PlatformCanopyLamp[];
  readonly metrics: CorridorRailSubMetrics;
  updateCanopyLighting(emissiveIntensity: number): void;
  dispose(): void;
}

/**
 * Builds and batches the complete Shin-Okubo (JY16) -> Shinjuku (JY17 Track 14) procedural
 * railway & station exterior assembly with full draw-call and seam telemetry.
 */
export function buildProceduralRailCorridorAssembly(
  options: ProceduralRailCorridorOptions,
): ProceduralRailCorridorAssembly {
  const { track, departureStop, arrivalStop, origin } = options;
  const materials = createSharedRailMaterialLibrary();
  const northShift = options.northBufferShiftM ?? 0;

  // 1. M1 tracks, ballast, sleepers, 5.18 m catenary, viaducts, background lines, bridge heroes
  const tracks = buildProceduralRailCorridorTracks({
    track,
    materials,
    chunkLengthM: options.chunkLengthM ?? DEFAULT_RAIL_CHUNK_LENGTH_M,
    sweepStepM: options.sweepStepM ?? 2.0,
    northBufferShiftM: northShift,
    ...(options.zones ? { zones: options.zones } : {}),
    ...(options.backgroundTracks ? { backgroundTracks: options.backgroundTracks } : {}),
    ...(origin ? { origin } : {}),
    ...(arrivalStop ? { arrivalStopSM: arrivalStop.arcSM } : {}),
  });

  // Measure cross-chunk seam continuity across all adjacent rail chunks
  let maxSeamPositionErrorM = 0;
  let maxSeamUvVError = 0;
  for (let i = 0; i < tracks.chunks.length - 1; i += 1) {
    const a = tracks.chunks[i];
    const b = tracks.chunks[i + 1];
    if (!a || !b) {
      continue;
    }
    for (const key of [
      'leftRail',
      'rightRail',
      'ballast',
      'contactWire',
      'messengerWire',
    ] as const) {
      const seam = measureSweepSeamContinuity(a.sweptGeometries[key], b.sweptGeometries[key]);
      maxSeamPositionErrorM = Math.max(maxSeamPositionErrorM, seam.maxPositionErrorM);
      maxSeamUvVError = Math.max(maxSeamUvVError, seam.maxUvVError);
    }
  }

  // 2. M2 Shin-Okubo Track 2 (Tier 2) & Shinjuku Track 14 (Tier 3)
  const shinOkuboSpec = createShinOkuboTrack2PlatformSpec(track.lengthM, departureStop, northShift);
  const shinjukuSpec = createShinjukuTrack14PlatformSpec(track.lengthM, arrivalStop, northShift);

  const shinOkubo = assembleProceduralStationPlatform({
    track,
    spec: shinOkuboSpec,
    materials,
    origin,
  });
  const shinjukuTrack14 = assembleProceduralStationPlatform({
    track,
    spec: shinjukuSpec,
    materials,
    origin,
  });
  const extraStations = (options.extraPlatforms ?? []).map((spec) =>
    assembleProceduralStationPlatform({ track, spec, materials, origin }),
  );

  // 3. M3 Material-bucketed static & instanced batching per subsystem
  const enableBatching = options.enableBatching ?? true;
  const paintBatch = options.enableOpaquePaintVertexColorBatching ?? true;

  const trackBatch = batchRailGeometry(tracks.root, {
    groupName: 'rail_corridor_tracks_batched',
    enableOpaquePaintVertexColorBatching: paintBatch,
    mergeIdenticalInstancedMeshes: true,
  });
  const shinOkuboBatch = batchRailGeometry(shinOkubo.root, {
    groupName: 'station_shin_okubo_batched',
    enableOpaquePaintVertexColorBatching: paintBatch,
    mergeIdenticalInstancedMeshes: true,
  });
  const shinjukuBatch = batchRailGeometry(shinjukuTrack14.root, {
    groupName: 'station_shinjuku_track14_batched',
    enableOpaquePaintVertexColorBatching: paintBatch,
    mergeIdenticalInstancedMeshes: true,
  });
  const extraBatches = extraStations.map((st) =>
    batchRailGeometry(st.root, {
      groupName: `station_${st.spec.id}_batched`,
      enableOpaquePaintVertexColorBatching: paintBatch,
      mergeIdenticalInstancedMeshes: true,
    }),
  );

  const batches: RailBatchResult[] = [trackBatch, shinOkuboBatch, shinjukuBatch, ...extraBatches];

  const root = new THREE.Group();
  root.name = 'senkiro_procedural_rail_corridor';
  if (enableBatching) {
    for (const batch of batches) {
      root.add(batch.root);
    }
  } else {
    root.add(tracks.root);
    root.add(shinOkubo.root);
    root.add(shinjukuTrack14.root);
    for (const st of extraStations) {
      root.add(st.root);
    }
  }

  // Collect canopy lamps + underpass road lamps (O-Guard 31.5 m & Daiichi-Okubo 34.0 m)
  // for W2-S3 height-encoded lamplight map isolation
  const lamps: PlatformCanopyLamp[] = [
    ...shinOkubo.canopyLamps,
    ...shinjukuTrack14.canopyLamps,
    ...extraStations.flatMap((s) => s.canopyLamps),
  ];
  for (const zone of tracks.zones) {
    if (zone.kind === 'steel_bridge_over_road') {
      const midS = (zone.startSM + zone.endSM) * 0.5;
      const frame = sampleTrackFrame(track, midS);
      const roadY = zone.heroBridgeAsset === 'oguard' ? 31.5 : 34.0;
      lamps.push({
        position: {
          x: frame.position.x - (origin?.x ?? 0),
          y: roadY - (origin?.y ?? 0),
          z: frame.position.z - (origin?.z ?? 0),
        },
        radiusM: 26,
        colorHex: 0xffaa55,
        intensity: 1.0,
      });
    }
  }

  const totalBeforeDrawCalls = batches.reduce((sum, b) => sum + b.stats.beforeDrawCalls, 0);
  const totalAfterDrawCalls = batches.reduce((sum, b) => sum + b.stats.afterDrawCalls, 0);
  const totalTriangles = batches.reduce((sum, b) => sum + b.stats.afterTriangles, 0);
  const totalCpuBackingBytes = measureObjectCpuGeometryBytes(root);
  const totalDrawCallReductionRatio =
    totalBeforeDrawCalls > 0
      ? Number(((totalBeforeDrawCalls - totalAfterDrawCalls) / totalBeforeDrawCalls).toFixed(4))
      : 0;

  const bridgeSpanPlacements = tracks.heroPlacements.filter(
    (p) => p.assetKey === 'oguard' || p.assetKey === 'okubo',
  ).length;
  const bridgePierPlacements = tracks.heroPlacements.filter((p) => p.assetKey === 'pier').length;
  const catenaryPortalPlacements = tracks.heroPlacements.filter(
    (p) => p.assetKey === 'portal',
  ).length;

  const updateCanopyLighting = (emissiveIntensity: number) => {
    if (shinOkubo.canopyEmissiveMaterial) {
      shinOkubo.canopyEmissiveMaterial.emissiveIntensity = emissiveIntensity;
    }
    if (shinjukuTrack14.canopyEmissiveMaterial) {
      shinjukuTrack14.canopyEmissiveMaterial.emissiveIntensity = emissiveIntensity;
    }
    for (const st of extraStations) {
      if (st.canopyEmissiveMaterial) {
        st.canopyEmissiveMaterial.emissiveIntensity = emissiveIntensity;
      }
    }
  };

  return {
    root,
    materials,
    tracks,
    shinOkubo,
    shinjukuTrack14,
    extraStations,
    batches,
    lamps,
    metrics: {
      trackChunks: tracks.chunks.length,
      maxSeamPositionErrorM,
      maxSeamUvVError,
      bridgeSpanPlacements,
      bridgePierPlacements,
      catenaryPortalPlacements,
      trackBatchStats: trackBatch.stats,
      shinOkuboBatchStats: shinOkuboBatch.stats,
      shinjukuTrack14BatchStats: shinjukuBatch.stats,
      totalBeforeDrawCalls,
      totalAfterDrawCalls,
      totalDrawCallReductionRatio,
      totalTriangles,
      totalCpuBackingBytes,
      shinOkuboSignClearance: shinOkubo.signClearance,
      shinjukuSignClearance: shinjukuTrack14.signClearance,
      shinOkuboPlatformDoorCount: shinOkubo.platformDoorCount,
      shinjukuPlatformDoorCount: shinjukuTrack14.platformDoorCount,
    },
    updateCanopyLighting,
    dispose() {
      for (const batch of batches) {
        batch.dispose();
      }
      tracks.root.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      tracks.root.clear();
      shinOkubo.dispose();
      shinjukuTrack14.dispose();
      for (const st of extraStations) {
        st.dispose();
      }
      materials.dispose();
      root.clear();
    },
  };
}

/**
 * Structural duck-type mirror of `W2-S3` `ProceduralRailAdapter` (`packages/rail-3d-scene/src/adapters/world-adapters.ts`)
 * so `W2-S3` Stage 2 can plug in `createProceduralRailWorldAdapter()` directly without circular imports.
 */
export interface ProceduralRailWorldAdapterContext {
  readonly track: PhysicalTrack;
  readonly departureStop: StoppingAnchor;
  readonly arrivalStop: StoppingAnchor;
  readonly registry?: {
    trackGeometry<T extends THREE.BufferGeometry>(geo: T): T;
    trackMaterial<T extends THREE.Material>(mat: T): T;
  };
}

export interface ProceduralRailWorldAdapterLighting {
  readonly canopyEmissiveIntensity: number;
}

export interface ProceduralRailWorldAdapter {
  readonly sourceKind: 'procedural_real';
  readonly root: THREE.Group;
  readonly contactWireHeightM: number;
  readonly gaugeM: number;
  build(context: ProceduralRailWorldAdapterContext): void;
  updateLighting(params: ProceduralRailWorldAdapterLighting): void;
  getStreetLamps(): readonly PlatformCanopyLamp[];
  getStats(): {
    readonly sourceKind: 'procedural_real';
    readonly drawCalls: number;
    readonly triangles: number;
    readonly cpuBackingBytes: number;
  };
  getAssembly(): ProceduralRailCorridorAssembly | null;
  dispose(): void;
}

/**
 * Creates a zero-friction `ProceduralRailAdapter` implementation (`sourceKind: 'procedural_real'`)
 * ready for direct plug-in into `@senkiro/rail-3d-scene` Stage 2 integration.
 */
export function createProceduralRailWorldAdapter(
  adapterOptions: {
    readonly chunkLengthM?: number | undefined;
    readonly sweepStepM?: number | undefined;
    readonly northBufferShiftM?: number | undefined;
  } = {},
): ProceduralRailWorldAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_procedural_rail_world_adapter';
  let assembly: ProceduralRailCorridorAssembly | null = null;

  return {
    sourceKind: 'procedural_real',
    root,
    contactWireHeightM: CONTACT_WIRE_HEIGHT_M,
    gaugeM: NARROW_GAUGE_M,
    build({ track, departureStop, arrivalStop, registry }) {
      if (assembly) {
        assembly.dispose();
        assembly = null;
      }
      root.clear();

      // Detect whether track already carries a north staging buffer ahead of CP-02 (~50.1 m)
      const inferredShift =
        adapterOptions.northBufferShiftM ??
        Math.max(0, departureStop.arcSM > 120 ? departureStop.arcSM - 50.1 : 0);

      assembly = buildProceduralRailCorridorAssembly({
        track,
        departureStop,
        arrivalStop,
        chunkLengthM: adapterOptions.chunkLengthM,
        sweepStepM: adapterOptions.sweepStepM,
        northBufferShiftM: inferredShift,
      });

      if (registry) {
        assembly.root.traverse((obj) => {
          const mesh = obj as Partial<THREE.Mesh>;
          if (!mesh.isMesh) {
            return;
          }
          if (mesh.geometry) {
            registry.trackGeometry(mesh.geometry);
          }
          if (mesh.material) {
            if (Array.isArray(mesh.material)) {
              for (const m of mesh.material) {
                registry.trackMaterial(m);
              }
            } else {
              registry.trackMaterial(mesh.material);
            }
          }
        });
      }

      root.add(assembly.root);
    },
    updateLighting(params) {
      assembly?.updateCanopyLighting(params.canopyEmissiveIntensity);
    },
    getStreetLamps() {
      return assembly ? assembly.lamps : [];
    },
    getStats() {
      if (!assembly) {
        return {
          sourceKind: 'procedural_real',
          drawCalls: 0,
          triangles: 0,
          cpuBackingBytes: 0,
        };
      }
      return {
        sourceKind: 'procedural_real',
        drawCalls: assembly.metrics.totalAfterDrawCalls,
        triangles: assembly.metrics.totalTriangles,
        cpuBackingBytes: assembly.metrics.totalCpuBackingBytes,
      };
    },
    getAssembly() {
      return assembly;
    },
    dispose() {
      assembly?.dispose();
      assembly = null;
      root.clear();
      root.removeFromParent();
    },
  };
}
