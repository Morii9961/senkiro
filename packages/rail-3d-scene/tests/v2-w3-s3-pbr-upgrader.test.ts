import { readFileSync } from 'node:fs';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  createDefaultHeroCutoutVolumes,
  evaluateHeroCutoutVisibilityFactor,
  getHeroBoxSpec,
  heroCutoutVolumeToLocalBox,
  zone9ToFloatingLocal,
} from '../src/plateau/index.ts';
import {
  classifyHeroMaterial,
  createTokyoV2SceneEngine,
  createV2HeroDioramaLoader,
  isProtectedDynamicSlotMaterial,
  synthesizeMetricBoxUvs,
  upgradeHeroDioramaMaterials,
  V2_HERO_DIORAMA_SPECS,
  type V2MountedHeroDiorama,
} from '../src/v2-engine/index.ts';

const ZERO_COUNTS = {
  geometries: 0,
  materials: 0,
  textures: 0,
  renderTargets: 0,
  timerQueries: 0,
  domListeners: 0,
  inFlightJobs: 0,
};

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const corridors = {
  yamanote: buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations),
  chuoRapid: buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations),
  shinkansenVista: buildCleanedCorridor(TOKAIDO_SHINKANSEN_VISTA_PLAN, segments, kantoStations),
};

interface GlbJson {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: { name: string; mesh?: number; children?: number[] }[];
  meshes: { primitives: { material: number; attributes: Record<string, number> }[] }[];
  materials: {
    name: string;
    alphaMode?: string;
    emissiveFactor?: number[];
    emissiveTexture?: { index: number };
    pbrMetallicRoughness?: {
      baseColorFactor?: number[];
      baseColorTexture?: { index: number };
      metallicRoughnessTexture?: { index: number };
      roughnessFactor?: number;
      metallicFactor?: number;
    };
    extensions?: { KHR_materials_emissive_strength?: { emissiveStrength: number } };
  }[];
}

const assetUrl = (glbPath: string) => new URL(`../../rail-3d-assets/${glbPath}`, import.meta.url);

/** Build a Three.js scene graph preserving real GLB material names, baked-map flags and UV presence. */
function buildHeroSkeletonFromGlb(glbPath: string): {
  readonly root: THREE.Group;
  readonly bakedTextures: THREE.DataTexture[];
} {
  const bytes = readFileSync(assetUrl(glbPath));
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))) as GlbJson;
  const bakedTextures: THREE.DataTexture[] = [];

  const makeBakedTex = (label: string): THREE.DataTexture => {
    const tex = new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat);
    tex.name = label;
    tex.needsUpdate = true;
    bakedTextures.push(tex);
    return tex;
  };

  const materials = doc.materials.map((m) => {
    const pbr = m.pbrMetallicRoughness ?? {};
    const mat = new THREE.MeshStandardMaterial({
      name: m.name,
      roughness: pbr.roughnessFactor ?? 0.6,
      metalness: pbr.metallicFactor ?? 0.0,
      transparent: m.alphaMode === 'BLEND',
    });
    if (pbr.baseColorFactor) {
      mat.color.setRGB(
        pbr.baseColorFactor[0] ?? 1,
        pbr.baseColorFactor[1] ?? 1,
        pbr.baseColorFactor[2] ?? 1,
      );
    }
    if (pbr.baseColorTexture) {
      mat.map = makeBakedTex(`baked_albedo_${m.name}`);
    }
    if (pbr.metallicRoughnessTexture) {
      mat.roughnessMap = makeBakedTex(`baked_mr_${m.name}`);
    }
    if (m.emissiveTexture) {
      mat.emissiveMap = makeBakedTex(`baked_emissive_${m.name}`);
    }
    if (m.emissiveFactor) {
      mat.emissive.setRGB(
        m.emissiveFactor[0] ?? 0,
        m.emissiveFactor[1] ?? 0,
        m.emissiveFactor[2] ?? 0,
      );
    }
    mat.emissiveIntensity = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return mat;
  });

  const buildNode = (idx: number): THREE.Object3D => {
    const n = doc.nodes[idx];
    if (!n) {
      throw new Error(`Missing node ${idx}`);
    }
    let obj: THREE.Object3D;
    if (n.mesh === undefined) {
      obj = new THREE.Object3D();
    } else {
      const prims = doc.meshes[n.mesh]?.primitives ?? [];
      obj = new THREE.Group();
      for (const [k, pr] of prims.entries()) {
        const geom = new THREE.BoxGeometry(4, 4, 4);
        if (pr.attributes.TEXCOORD_0 === undefined) {
          geom.deleteAttribute('uv');
        }
        const mesh = new THREE.Mesh(geom, materials[pr.material]);
        mesh.name = prims.length === 1 ? n.name : `${n.name}_${k}`;
        obj.add(mesh);
      }
    }
    obj.name = n.name;
    for (const child of n.children ?? []) {
      obj.add(buildNode(child));
    }
    return obj;
  };

  const root = new THREE.Group();
  root.name = 'Scene';
  for (const idx of doc.scenes[doc.scene ?? 0]?.nodes ?? []) {
    root.add(buildNode(idx));
  }
  return { root, bakedTextures };
}

describe('P3.5-3D-V2-W3-S3 · hero-pbr-upgrader classification & UV synthesis', () => {
  it('strictly isolates frozen dynamic slots and classifies real hero materials accurately', () => {
    for (const slot of [
      'ATOS_window_off',
      'ATOS_window_off.001',
      'timing_window_off',
      'signal_lamp_red',
      'signal_lamp_green',
      'signal_lamp_amber',
      'repeater_lamp_active',
      'luminaire_emitter',
      'vending_display_emissive',
    ]) {
      expect(isProtectedDynamicSlotMaterial(slot), slot).toBe(true);
      expect(classifyHeroMaterial(slot), slot).toBe('protected_dynamic');
    }

    expect(classifyHeroMaterial('asphalt')).toBe('asphalt_road');
    expect(classifyHeroMaterial('stripe')).toBe('asphalt_road');
    expect(classifyHeroMaterial('concrete')).toBe('concrete_masonry');
    expect(classifyHeroMaterial('granite')).toBe('concrete_masonry');
    expect(classifyHeroMaterial('tactile')).toBe('concrete_masonry');
    expect(classifyHeroMaterial('glazing')).toBe('architectural_glass');
    expect(classifyHeroMaterial('spandrel')).toBe('architectural_glass');
    expect(classifyHeroMaterial('office_0')).toBe('architectural_glass');
    expect(classifyHeroMaterial('warm_window')).toBe('architectural_glass');
    expect(classifyHeroMaterial('cool_window')).toBe('architectural_glass');
    expect(classifyHeroMaterial('steel')).toBe('metal_bronze');
    expect(classifyHeroMaterial('girder')).toBe('metal_bronze');
    expect(classifyHeroMaterial('bronze')).toBe('metal_bronze');
    expect(classifyHeroMaterial('verdigris')).toBe('metal_bronze');
    expect(classifyHeroMaterial('QFRONT_media_6500K')).toBe('emissive_signage');
    expect(classifyHeroMaterial('crown_neon')).toBe('emissive_signage');
    expect(classifyHeroMaterial('lantern')).toBe('emissive_signage');
    expect(classifyHeroMaterial('walk_diffuser')).toBe('emissive_signage');
    expect(classifyHeroMaterial('street_lettering')).toBe('emissive_signage');
    expect(classifyHeroMaterial('cutout_fade')).toBe('passthrough');
  });

  it('synthesizes metric box-projected UVs only on geometries lacking TEXCOORD_0', () => {
    const withUv = new THREE.BoxGeometry(2, 2, 2);
    const originalUv = withUv.getAttribute('uv');
    expect(synthesizeMetricBoxUvs(withUv, 3)).toBe(false);
    expect(withUv.getAttribute('uv')).toBe(originalUv);
    withUv.dispose();

    const withoutUv = new THREE.BoxGeometry(6, 3, 6);
    withoutUv.deleteAttribute('uv');
    expect(withoutUv.getAttribute('uv')).toBeUndefined();
    expect(synthesizeMetricBoxUvs(withoutUv, 3)).toBe(true);
    const uv = withoutUv.getAttribute('uv');
    expect(uv).toBeDefined();
    expect(uv.count).toBe(withoutUv.getAttribute('position').count);
    withoutUv.dispose();
  });
});

describe('P3.5-3D-V2-W3-S3 · PBR runtime upgrade on real Shinjuku & Shibuya GLB schemas', () => {
  it('upgrades Shinjuku materials with underpass IBL fill, preserves baked maps & dynamic slots, and drives solar glow', () => {
    const { root } = buildHeroSkeletonFromGlb(V2_HERO_DIORAMA_SPECS.shinjuku.glbPath);
    const registry = new GpuResourceRegistry();

    const findMat = (name: string): THREE.MeshStandardMaterial => {
      let found: THREE.MeshStandardMaterial | null = null;
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) {
          return;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m.name === name && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            found = m as THREE.MeshStandardMaterial;
          }
        }
      });
      if (!found) {
        throw new Error(`Material not found: ${name}`);
      }
      return found;
    };

    const atosBefore = findMat('ATOS_window_off');
    const timingBefore = findMat('timing_window_off');
    const letteringBefore = findMat('street_lettering');
    const letteringMapBefore = letteringBefore.map;
    const letteringEmMapBefore = letteringBefore.emissiveMap;

    const handle = upgradeHeroDioramaMaterials(root, {
      dioramaId: 'shinjuku',
      qualityTier: 'default',
      registry,
      initialSolarAltitudeDeg: 45,
    });

    expect(handle.summary.preservedDynamicSlots).toBe(2);
    expect(handle.summary.upgradedMaterials).toBeGreaterThan(35);
    expect(handle.summary.trackedTextures).toBeGreaterThan(0);
    expect(registry.getCounts().textures).toBe(handle.summary.trackedTextures);

    // Dynamic slots & baked textures remain untouched.
    expect(atosBefore.normalMap).toBeNull();
    expect(timingBefore.normalMap).toBeNull();
    expect(letteringBefore.map).toBe(letteringMapBefore);
    expect(letteringBefore.emissiveMap).toBe(letteringEmMapBefore);

    // Asphalt micro-normal + tire-wear roughness + night specular response.
    const asphalt = findMat('asphalt');
    expect(asphalt.normalMap).not.toBeNull();
    expect(asphalt.roughnessMap).not.toBeNull();
    const dayAsphaltRough = asphalt.roughness;
    const dayAsphaltEnv = asphalt.envMapIntensity;

    // Shinjuku O-Guard underpass concrete keeps anti-crush IBL boost (>= 1.15 daytime).
    const concrete = findMat('concrete');
    expect(concrete.normalMap).not.toBeNull();
    expect(concrete.envMapIntensity).toBeGreaterThanOrEqual(1.15);

    // Warm lanterns & underpass diffusers vs solar altitude.
    const lantern = findMat('lantern');
    const walkDiffuser = findMat('walk_diffuser');
    const warmWindow = findMat('warm_window');
    const dayLantern = lantern.emissiveIntensity;
    const dayWarmWin = warmWindow.emissiveIntensity;
    expect(warmWindow.roughness).toBeGreaterThanOrEqual(0.08);
    expect(warmWindow.roughness).toBeLessThanOrEqual(0.2);
    expect(warmWindow.envMapIntensity).toBeGreaterThanOrEqual(1.3);
    expect(warmWindow.envMapIntensity).toBeLessThanOrEqual(1.8);

    // Switch to blue hour (-5°) and deep night (-15°).
    handle.updateSolarAltitude(-5);
    expect(lantern.emissiveIntensity).toBeGreaterThan(dayLantern);
    expect(lantern.emissiveIntensity).toBeLessThanOrEqual(1.9);
    expect(walkDiffuser.emissiveIntensity).toBeGreaterThan(1.0);
    expect(walkDiffuser.emissiveIntensity).toBeLessThanOrEqual(1.6);
    expect(warmWindow.emissiveIntensity).toBeGreaterThan(dayWarmWin);

    handle.updateSolarAltitude(-15);
    expect(asphalt.roughness).toBeLessThan(dayAsphaltRough);
    expect(asphalt.envMapIntensity).toBeGreaterThan(dayAsphaltEnv);
    expect(lantern.emissiveIntensity).toBeLessThanOrEqual(1.9);

    handle.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
    expect(asphalt.normalMap).toBeNull();
    expect(concrete.normalMap).toBeNull();
  });

  it('upgrades Shibuya materials (glazing, bronze Hachiko, QFRONT 6500K, UV-less meshes) cleanly', () => {
    const { root } = buildHeroSkeletonFromGlb(V2_HERO_DIORAMA_SPECS.shibuya.glbPath);
    const registry = new GpuResourceRegistry();

    const findMat = (name: string): THREE.MeshStandardMaterial => {
      let found: THREE.MeshStandardMaterial | null = null;
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) {
          return;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m.name === name && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            found = m as THREE.MeshStandardMaterial;
          }
        }
      });
      if (!found) {
        throw new Error(`Material not found: ${name}`);
      }
      return found;
    };

    const qfront = findMat('QFRONT_media_6500K');
    const qfrontEmMapBefore = qfront.emissiveMap;
    const asphalt = findMat('asphalt');
    const asphaltMrBefore = asphalt.roughnessMap;

    const handle = upgradeHeroDioramaMaterials(root, {
      dioramaId: 'shibuya',
      qualityTier: 'high',
      registry,
      initialSolarAltitudeDeg: 45,
    });

    expect(handle.summary.synthesizedUvGeometries).toBeGreaterThan(50);
    expect(qfront.emissiveMap).toBe(qfrontEmMapBefore);
    // Preserve Shibuya asphalt's authored metallicRoughness texture while adding normalMap.
    expect(asphalt.roughnessMap).toBe(asphaltMrBefore);
    expect(asphalt.normalMap).not.toBeNull();

    // Glazing reflection bounds + solar interior depth glow
    const glazing = findMat('glazing');
    expect(glazing.roughness).toBeGreaterThanOrEqual(0.08);
    expect(glazing.roughness).toBeLessThanOrEqual(0.2);
    expect(glazing.envMapIntensity).toBeGreaterThanOrEqual(1.3);
    expect(glazing.envMapIntensity).toBeLessThanOrEqual(1.8);

    // Hachiko bronze & verdigris metal calibration
    const bronze = findMat('bronze');
    expect(bronze.metalness).toBeGreaterThanOrEqual(0.8);
    expect(bronze.envMapIntensity).toBeGreaterThanOrEqual(1.4);
    expect(bronze.normalMap).not.toBeNull();

    // QFRONT 6500K restrained HDR intensity across noon -> blue hour -> night (never blown out)
    const qfrontDay = qfront.emissiveIntensity;
    expect(qfrontDay).toBeGreaterThan(0.5);
    expect(qfrontDay).toBeLessThan(1.0);
    handle.updateSolarAltitude(-5);
    expect(qfront.emissiveIntensity).toBeGreaterThan(qfrontDay);
    expect(qfront.emissiveIntensity).toBeLessThanOrEqual(1.6);
    handle.updateSolarAltitude(-15);
    expect(qfront.emissiveIntensity).toBeLessThanOrEqual(1.65);

    handle.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });

  it('keeps 10x hero diorama mount/dispose cycles at exact zero GPU resources in engine', async () => {
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const dioramaId = cycle % 2 === 0 ? 'shinjuku' : 'shibuya';
      const loader = createV2HeroDioramaLoader({
        loadGlb: async (glbPath) => {
          if (glbPath.includes('v2-hero-')) {
            return buildHeroSkeletonFromGlb(glbPath).root;
          }
          return null;
        },
      });
      const engine = createTokyoV2SceneEngine({
        corridors,
        headless: true,
        reducedMotion: true,
        initialMode: 'diorama',
        initialDiorama: dioramaId,
        heroDioramaLoader: loader,
      });
      engine.mount();
      await new Promise((r) => setTimeout(r, 10));
      engine.setSolarMinutesJst(17 * 60 + 27); // blue hour
      engine.step(cycle * 1000 + 200);
      expect(engine.getState().heroAssetState).toBe('mounted');

      engine.dispose();
      expect(engine.getState().resourceCounts).toEqual(ZERO_COUNTS);
    }
  });

  it('exposes pbrUpgrade summary on V2MountedHeroDiorama directly from loader', async () => {
    const registry = new GpuResourceRegistry();
    const loader = createV2HeroDioramaLoader({
      loadGlb: async (glbPath) =>
        glbPath.includes('v2-hero-') ? buildHeroSkeletonFromGlb(glbPath).root : null,
    });
    const mounted = (await loader.load({
      dioramaId: 'shibuya',
      qualityTier: 'default',
      registry,
      signal: new AbortController().signal,
    })) as V2MountedHeroDiorama;
    expect(mounted).not.toBeNull();
    expect(mounted.pbrUpgrade.dioramaId).toBe('shibuya');
    expect(mounted.pbrUpgrade.upgradedMaterials).toBeGreaterThan(30);
    expect(mounted.pbrUpgrade.preservedDynamicSlots).toBe(2);
    mounted.updateSolarAltitude?.(-12);
    mounted.dispose();
    expect(registry.getCounts()).toEqual(ZERO_COUNTS);
  });
});

describe('P3.5-3D-V2-W3-S3 · Shibuya 109 west cutout alignment', () => {
  it('encloses Shibuya 109 (SB-08) and its western apron inside the cutout while preserving 12 m feather', () => {
    const shibuyaSpec = getHeroBoxSpec('shibuya');
    expect(shibuyaSpec.extent6677.eastMin).toBeLessThanOrEqual(-12240);

    const volumes = createDefaultHeroCutoutVolumes({ activeIds: ['shibuya'] });
    const shibuyaVol = volumes.find((v) => v.id === 'shibuya');
    expect(shibuyaVol).toBeDefined();
    if (!shibuyaVol) {
      return;
    }
    expect(shibuyaVol.featherM).toBe(12);

    const localBox = heroCutoutVolumeToLocalBox(shibuyaVol);
    // SB-08 (Shibuya 109 cylinder): eastM ≈ -12184.4, northM ≈ -37766.12
    const sb08Local = zone9ToFloatingLocal(
      { eastM: -12184.4, northM: -37766.12 },
      { heightKind: 'orthometric_tp', heightM: 20, geoidModelApplied: null },
    );
    // Western apron of 109_peripheral: eastM ≈ -12229.0
    const westApronLocal = zone9ToFloatingLocal(
      { eastM: -12229.0, northM: -37766.12 },
      { heightKind: 'orthometric_tp', heightM: 20, geoidModelApplied: null },
    );
    // Beyond west edge + 12 m feather: eastM = -12260.0
    const outsideWestLocal = zone9ToFloatingLocal(
      { eastM: -12260.0, northM: -37766.12 },
      { heightKind: 'orthometric_tp', heightM: 20, geoidModelApplied: null },
    );

    expect(evaluateHeroCutoutVisibilityFactor(sb08Local, [localBox])).toBe(0);
    expect(evaluateHeroCutoutVisibilityFactor(westApronLocal, [localBox])).toBe(0);
    expect(evaluateHeroCutoutVisibilityFactor(outsideWestLocal, [localBox])).toBe(1);
  });
});
