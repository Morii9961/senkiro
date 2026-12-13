import type { LocalMetricPosition, PhysicalTrack, StoppingAnchor } from '@senkiro/contracts';
import { sampleTrack } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { HeightEncodedLamplightMap, StreetLampSource } from '../lighting/lamplight-map.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';

export type WorldAdapterSourceKind = 'greybox_placeholder' | 'procedural_real';

export interface RailAdapterBuildContext {
  readonly track: PhysicalTrack;
  readonly departureStop: StoppingAnchor;
  readonly arrivalStop: StoppingAnchor;
  readonly registry: GpuResourceRegistry;
}

export interface RailAdapterStats {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly cpuBackingBytes: number;
}

/**
 * Pluggable adapter contract for W2-S1 (Procedural Rail, Viaduct, O-Guard & 3-Tier Platforms).
 * Stage 1 mounts the greybox fixture; W2-S1 plugs in without modifying engine internals.
 */
export interface ProceduralRailAdapter {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly root: THREE.Group;
  build(context: RailAdapterBuildContext): void;
  updateLighting(params: LightingLookbookParams): void;
  getStreetLamps(): readonly StreetLampSource[];
  getStats(): RailAdapterStats;
  dispose(): void;
}

export interface CityAdapterBuildContext {
  readonly track: PhysicalTrack;
  readonly seed: number;
  readonly registry: GpuResourceRegistry;
}

export interface CityAdapterStats {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly seed: number;
  readonly tileCount: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly cpuBackingBytes: number;
}

/**
 * Pluggable adapter contract for W2-S2 (Procedural Tokyo Cityscape, Facades & Draped Ground).
 * Stage 1 mounts the honest greybox fixture; W2-S2 plugs in without modifying engine internals.
 */
export interface ProceduralCityAdapter {
  readonly sourceKind: WorldAdapterSourceKind;
  readonly root: THREE.Group;
  readonly seed: number;
  build(context: CityAdapterBuildContext): void;
  updateLighting(params: LightingLookbookParams, lamplightMap: HeightEncodedLamplightMap): void;
  getStreetLamps(): readonly StreetLampSource[];
  getStats(): CityAdapterStats;
  dispose(): void;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function countObjectStats(root: THREE.Object3D): {
  readonly drawCalls: number;
  readonly triangles: number;
} {
  let drawCalls = 0;
  let triangles = 0;
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) {
      return;
    }
    drawCalls += 1;
    const idx = mesh.geometry.index;
    const pos = mesh.geometry.attributes.position;
    const baseTris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
    const inst = obj as Partial<THREE.InstancedMesh>;
    const count = inst.isInstancedMesh ? (inst.count ?? 1) : 1;
    triangles += Math.floor(baseTris) * count;
  });
  return { drawCalls, triangles };
}

/**
 * Honest greybox fixture for W2-S1 (1,067 mm dual rail indicator, ballast ribbon,
 * Shin-Okubo & Shinjuku Track 14 schematic platform slabs, O-Guard bridge frame).
 * Uses low-saturation physical albedo (never pure white #FFFFFF).
 */
export function createGreyboxRailAdapter(): ProceduralRailAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_greybox_rail_adapter';
  let canopyLightMat: THREE.MeshStandardMaterial | null = null;
  let registryRef: GpuResourceRegistry | null = null;
  let lamps: StreetLampSource[] = [];

  return {
    sourceKind: 'greybox_placeholder',
    root,
    build({ track, departureStop, arrivalStop, registry }) {
      registryRef = registry;
      root.clear();
      lamps = [];

      const ballastMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_ballast',
          color: 0x544f4b,
          roughness: 0.92,
          metalness: 0.0,
        }),
      );
      const railMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_steel',
          color: 0x62666b,
          roughness: 0.42,
          metalness: 0.85,
        }),
      );
      const platformMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_platform',
          color: 0x6b6e70,
          roughness: 0.84,
          metalness: 0.05,
        }),
      );
      const bridgeMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_oguard',
          color: 0x3b444e,
          roughness: 0.65,
          metalness: 0.45,
        }),
      );
      canopyLightMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_rail_greybox_canopy_light',
          color: 0xf4f0e4,
          emissive: 0xfff1d6,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      );

      // Instanced ballast + twin 1,067 mm rail segments along compiled PhysicalTrack
      const stepM = 10;
      const segCount = Math.max(1, Math.floor(track.lengthM / stepM));
      const ballastGeo = registry.trackGeometry(new THREE.BoxGeometry(3.8, 0.35, stepM + 0.1));
      const railGeo = registry.trackGeometry(new THREE.BoxGeometry(0.08, 0.14, stepM + 0.05));
      const ballastInst = new THREE.InstancedMesh(ballastGeo, ballastMat, segCount);
      ballastInst.name = 'greybox_ballast_instanced';
      ballastInst.receiveShadow = true;

      const railInst = new THREE.InstancedMesh(railGeo, railMat, segCount * 2);
      railInst.name = 'greybox_rails_1067mm_instanced';

      const dummy = new THREE.Object3D();
      const halfGauge = 1.067 * 0.5;
      for (let i = 0; i < segCount; i += 1) {
        const s0 = i * stepM;
        const s1 = Math.min(track.lengthM, (i + 1) * stepM);
        const p0 = sampleTrack(track, s0).position;
        const p1 = sampleTrack(track, s1).position;
        const midX = (p0.x + p1.x) * 0.5;
        const midY = (p0.y + p1.y) * 0.5;
        const midZ = (p0.z + p1.z) * 0.5;
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const yaw = Math.atan2(dx, dz);

        dummy.position.set(midX, midY - 0.18, midZ);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        ballastInst.setMatrixAt(i, dummy.matrix);

        const lenXZ = Math.max(1e-6, Math.hypot(dx, dz));
        const rx = -dz / lenXZ;
        const rz = dx / lenXZ;
        for (const [rIdx, sign] of [
          [0, -1],
          [1, 1],
        ] as const) {
          dummy.position.set(
            midX + rx * halfGauge * sign,
            midY - 0.02,
            midZ + rz * halfGauge * sign,
          );
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          railInst.setMatrixAt(i * 2 + rIdx, dummy.matrix);
        }
      }
      ballastInst.instanceMatrix.needsUpdate = true;
      railInst.instanceMatrix.needsUpdate = true;
      root.add(ballastInst);
      root.add(railInst);

      // Schematic platforms at departure (Shin-Okubo Track 2, right side) and arrival (Shinjuku Track 14, left side)
      const addPlatform = (name: string, stop: StoppingAnchor, lengthM: number) => {
        const centerS = Math.max(
          lengthM * 0.5,
          Math.min(track.lengthM - 5, stop.arcSM - lengthM * 0.45),
        );
        const pt = sampleTrack(track, centerS).position;
        const ahead = sampleTrack(track, Math.min(track.lengthM, centerS + 5)).position;
        const dx = ahead.x - pt.x;
        const dz = ahead.z - pt.z;
        const lenXZ = Math.max(1e-6, Math.hypot(dx, dz));
        const rightX = -dz / lenXZ;
        const rightZ = dx / lenXZ;
        const sideSign = stop.openingSide === 'left' ? -1 : 1;
        const widthM = 7.5;
        const offset = (1.525 + widthM * 0.5) * sideSign;

        const platGeo = registry.trackGeometry(new THREE.BoxGeometry(widthM, 1.1, lengthM));
        const platMesh = new THREE.Mesh(platGeo, platformMat);
        platMesh.name = name;
        platMesh.position.set(pt.x + rightX * offset, pt.y + 0.55, pt.z + rightZ * offset);
        platMesh.rotation.y = Math.atan2(dx, dz);
        platMesh.receiveShadow = true;
        root.add(platMesh);

        // Canopy lighting strip for Shinjuku Track 14
        if (stop.trackNumber === '14' && canopyLightMat) {
          const stripGeo = registry.trackGeometry(new THREE.BoxGeometry(1.2, 0.14, lengthM * 0.85));
          const strip = new THREE.Mesh(stripGeo, canopyLightMat);
          strip.name = 'greybox_shinjuku_track14_canopy_strip';
          strip.position.set(pt.x + rightX * offset, pt.y + 4.9, pt.z + rightZ * offset);
          strip.rotation.y = Math.atan2(dx, dz);
          root.add(strip);

          // Platform illumination lamps at platform height (+1.1 m above railhead)
          for (let k = -3; k <= 3; k += 1) {
            lamps.push({
              position: {
                x: pt.x + rightX * offset + (dx / lenXZ) * (k * 28),
                y: pt.y + 1.1,
                z: pt.z + rightZ * offset + (dz / lenXZ) * (k * 28),
              },
              radiusM: 22,
              colorHex: 0xdce8ff,
              intensity: 0.9,
            });
          }
        }
      };

      addPlatform('greybox_shin_okubo_platform_2', departureStop, 210);
      addPlatform('greybox_shinjuku_platform_14', arrivalStop, 225);

      // O-Guard overpass placeholder (~833 m) + ground-level Ome-kaido road lamp (~31.5 m Y)
      if (track.lengthM > 840) {
        const og = sampleTrack(track, 833).position;
        const ogGeo = registry.trackGeometry(new THREE.BoxGeometry(18, 1.4, 34));
        const ogMesh = new THREE.Mesh(ogGeo, bridgeMat);
        ogMesh.name = 'greybox_shinjuku_oguard_bridge';
        ogMesh.position.set(og.x, og.y - 1.1, og.z);
        root.add(ogMesh);

        lamps.push({
          position: { x: og.x, y: 31.5, z: og.z },
          radiusM: 26,
          colorHex: 0xffaa55,
          intensity: 1.0,
        });
      }
    },
    updateLighting(params) {
      if (canopyLightMat) {
        canopyLightMat.emissiveIntensity = params.canopyEmissiveIntensity;
      }
    },
    getStreetLamps() {
      return lamps;
    },
    getStats() {
      const { drawCalls, triangles } = countObjectStats(root);
      return {
        sourceKind: 'greybox_placeholder',
        drawCalls,
        triangles,
        cpuBackingBytes: registryRef ? Math.floor(registryRef.measureGeometryCpuBytes() * 0.25) : 0,
      };
    },
    dispose() {
      root.clear();
      root.removeFromParent();
      lamps = [];
      canopyLightMat = null;
    },
  };
}

/**
 * Honest greybox fixture for W2-S2 (low-saturation non-white ground, deterministic seeded
 * district building massing strictly respecting rail clearance, night window emissive hook).
 */
export function createGreyboxCityAdapter(initialSeed = 20261015): ProceduralCityAdapter {
  const root = new THREE.Group();
  root.name = 'senkiro_greybox_city_adapter';
  let currentSeed = initialSeed;
  let windowMat: THREE.MeshStandardMaterial | null = null;
  let tileCount = 0;
  let lamps: StreetLampSource[] = [];

  return {
    sourceKind: 'greybox_placeholder',
    root,
    get seed() {
      return currentSeed;
    },
    build({ track, seed, registry }) {
      currentSeed = seed;
      root.clear();
      lamps = [];

      // Low-saturation urban asphalt/ground albedo (#5A5D60, roughness 0.90) — strictly NO white ground!
      const groundMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_ground',
          color: 0x5a5d60,
          roughness: 0.9,
          metalness: 0.0,
        }),
      );
      const buildingMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_building',
          color: 0x8d8b84,
          roughness: 0.78,
          metalness: 0.08,
        }),
      );
      windowMat = registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          name: 'mat_city_greybox_windows',
          color: 0x2c3644,
          emissive: 0xffd599,
          emissiveIntensity: 0.0,
          roughness: 0.25,
          metalness: 0.35,
        }),
      );

      const midPt = sampleTrack(track, track.lengthM * 0.5).position;
      const groundGeo = registry.trackGeometry(new THREE.PlaneGeometry(1600, 2200));
      groundGeo.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.name = 'greybox_city_ground';
      ground.position.set(midPt.x, 31.2, midPt.z);
      ground.receiveShadow = true;
      root.add(ground);

      // Deterministic seeded instanced massing blocks outside >= 24 m rail clearance
      const rng = mulberry32(seed);
      const buildingCount = 64;
      const boxGeo = registry.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
      const buildings = new THREE.InstancedMesh(boxGeo, buildingMat, buildingCount);
      buildings.name = 'greybox_city_buildings_instanced';
      buildings.castShadow = false;
      buildings.receiveShadow = true;

      const windows = new THREE.InstancedMesh(boxGeo, windowMat, buildingCount);
      windows.name = 'greybox_city_windows_instanced';

      const dummy = new THREE.Object3D();
      const windowDummy = new THREE.Object3D();
      for (let i = 0; i < buildingCount; i += 1) {
        const s = (i / Math.max(1, buildingCount - 1)) * track.lengthM;
        const p = sampleTrack(track, s).position;
        const side = i % 2 === 0 ? -1 : 1; // -1 = east (Kabukicho/Okubo), +1 = west (West Shinjuku)
        const lateralDist = 30 + rng() * 140;
        const width = 14 + rng() * 24;
        const depth = 14 + rng() * 26;
        // West Shinjuku (side === 1 & south half) gets taller skyline massing
        const isWestSkyline = side === 1 && s > track.lengthM * 0.45;
        const height = isWestSkyline ? 95 + rng() * 115 : 18 + rng() * 34;

        const bx = p.x + side * lateralDist;
        const bz = p.z + (rng() - 0.5) * 30;
        dummy.position.set(bx, 31.2 + height * 0.5, bz);
        dummy.scale.set(width, height, depth);
        dummy.updateMatrix();
        buildings.setMatrixAt(i, dummy.matrix);

        windowDummy.position.set(bx, 31.2 + height * 0.55, bz);
        windowDummy.scale.set(width * 1.005, height * 0.62, depth * 1.005);
        windowDummy.updateMatrix();
        windows.setMatrixAt(i, windowDummy.matrix);

        if (i % 4 === 0) {
          lamps.push({
            position: { x: p.x + side * 22, y: 31.5, z: bz },
            radiusM: 20,
            colorHex: side === -1 ? 0xffaa55 : 0xdce8ff,
            intensity: 0.85,
          });
        }
      }
      buildings.instanceMatrix.needsUpdate = true;
      windows.instanceMatrix.needsUpdate = true;
      root.add(buildings);
      root.add(windows);
      tileCount = Math.max(1, Math.ceil(track.lengthM / 256) * 3);
    },
    updateLighting(params, _lamplightMap) {
      if (windowMat) {
        windowMat.emissiveIntensity = params.windowEmissive * 0.85;
      }
    },
    getStreetLamps() {
      return lamps;
    },
    getStats() {
      const { drawCalls, triangles } = countObjectStats(root);
      return {
        sourceKind: 'greybox_placeholder',
        seed: currentSeed,
        tileCount,
        drawCalls,
        triangles,
        cpuBackingBytes: 32 * 1024,
      };
    },
    dispose() {
      root.clear();
      root.removeFromParent();
      lamps = [];
      windowMat = null;
      tileCount = 0;
    },
  };
}

export function buildCorridorSamplePoints(
  track: PhysicalTrack,
  stepM = 128,
): LocalMetricPosition[] {
  const points: LocalMetricPosition[] = [];
  for (let s = 0; s <= track.lengthM; s += stepM) {
    points.push(sampleTrack(track, Math.min(track.lengthM, s)).position);
  }
  return points;
}
