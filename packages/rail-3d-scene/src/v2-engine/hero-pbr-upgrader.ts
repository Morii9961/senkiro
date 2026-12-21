/**
 * P3.5-3D-V2-W3-S3 · Runtime WebGL2 PBR material upgrader for the Wave 2 hero dioramas
 * (`shinjuku-hero.glb` & `shibuya-hero.glb`).
 *
 * Eliminates flat CG plastic surfaces purely at runtime (zero GLB edits, zero Blender rebuilds):
 * - Preserves every frozen dynamic material slot (`ATOS_window_off`, `timing_window_off`,
 *   `signal_lamp_*`, `repeater_lamp_active`, `luminaire_emitter`, `vending_display_emissive`)
 *   and every baked texture (`map` / `emissiveMap` such as lettering, QFRONT media, clock dial).
 * - Synthesizes metric box-projected UVs only on geometries lacking `TEXCOORD_0` so detail
 *   micro-normal / roughness / AO maps render at physical scale across all Shibuya & Shinjuku meshes.
 * - Layers W1-S2 procedural micro-detail maps (`asphalt_02` + tire-wear sheen, `concrete_wall_007`,
 *   `concrete_pavement`, `granite_tile`, `rusty_metal_02`, `anti_slip_concrete` JIS tactile dots)
 *   and architectural glazing micro-warp + continuous `solarAltitudeDeg` night-glow curves.
 * - Registers every created GPU texture in `GpuResourceRegistry` so 10× mount/dispose hits 0.
 */
import {
  createJisTactilePavingTextureSet,
  createV2ProceduralFallbackTextureSet,
  type V2PbrMaterialId,
} from '@senkiro/rail-3d-assets/materials-v2';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { QualityTier } from '../types.ts';
import { matchesSlotName } from './shared-fixture-provider.ts';
import type { TokyoV2DioramaId } from './types.ts';

export type HeroPbrMaterialCategory =
  | 'protected_dynamic'
  | 'asphalt_road'
  | 'concrete_masonry'
  | 'architectural_glass'
  | 'metal_bronze'
  | 'emissive_signage'
  | 'passthrough';

export type HeroPbrEmissiveSubrole =
  | 'warm_lantern'
  | 'cool_diffuser'
  | 'qfront_screen'
  | 'neon_sign'
  | 'signal_static'
  | 'none';

export interface HeroPbrUpgradeContext {
  readonly dioramaId: TokyoV2DioramaId;
  readonly qualityTier: QualityTier;
  readonly registry: GpuResourceRegistry;
  /** Initial solar altitude in degrees (defaults to daytime 35° until engine syncs). */
  readonly initialSolarAltitudeDeg?: number;
}

export interface HeroPbrUpgradeSummary {
  readonly dioramaId: TokyoV2DioramaId;
  readonly upgradedMaterials: number;
  readonly preservedDynamicSlots: number;
  readonly preservedBakedTextures: number;
  readonly synthesizedUvGeometries: number;
  readonly trackedTextures: number;
  readonly categoryCounts: Readonly<Record<HeroPbrMaterialCategory, number>>;
}

export interface HeroPbrUpgradeHandle {
  readonly summary: HeroPbrUpgradeSummary;
  updateSolarAltitude(solarAltitudeDeg: number): void;
  dispose(): void;
}

const PROTECTED_DYNAMIC_SLOTS = [
  'ATOS_window_off',
  'timing_window_off',
  'signal_lamp_red',
  'signal_lamp_green',
  'signal_lamp_amber',
  'repeater_lamp_active',
  'luminaire_emitter',
  'vending_display_emissive',
] as const;

const SIGNAL_LAMP_PREFIX_RE = /^signal_lamp_/i;

/** Returns `true` when `materialName` belongs to a frozen W2/W3 dynamic runtime slot. */
export function isProtectedDynamicSlotMaterial(materialName: string): boolean {
  if (!materialName) {
    return false;
  }
  if (SIGNAL_LAMP_PREFIX_RE.test(materialName)) {
    return true;
  }
  return PROTECTED_DYNAMIC_SLOTS.some((slot) => matchesSlotName(materialName, slot));
}

const PASSTHROUGH_RE =
  /(?:^|[_\-.])(cutout_fade|sprays|clock_face|timing_tag|cable_rubber|lens_unlit)(?:$|[_\-.]|\d)/i;
const EMISSIVE_SIGN_RE =
  /(screen|led|sign|neon|lantern|lamp|marquee|bulb|billboard|qfront|lightbox|diffuser|paper|portal|edge_6500k|street_lettering|signal_green|signal_amber|signal_red)/i;
const GLASS_RE =
  /(glass|window|glazing|curtain|facade|spandrel|tinted|office_[0-3]|shop_2800k|shop_reflection|lens_cover|screen_off)/i;
const ASPHALT_RE = /(asphalt|road|street|crosswalk|zebra|lane|stripe|wheel_wear|red_surfacing)/i;
const METAL_RE =
  /(steel|girder|metal|iron|rail|canopy|bronze|hachiko|brass|zinc|verdigris|conduit|gasket|cabinet|bezel|cctv|clock_case|clock_hand|timing_body|hood_black|enamel_blue|gold_sign)/i;
const CONCRETE_RE =
  /(concrete|pier|wall|plaza|stone|granite|curb|roof|slab|paving|pave|brick|ivory|ochre|enamel|tactile|cedar|bark|bridge_paint|bridge_edge|entry_green|g_study|jy_study)/i;

const UNDERPASS_MESH_RE = /(ome_underpass|pier_lines|skew_plate|underpass|o_guard|bridge)/i;
const HACHIKO_MESH_RE = /(hachiko_statue|hachiko)/i;

/**
 * Classifies a hero diorama material by material name (with mesh-name context fallback)
 * while strictly isolating frozen dynamic slots and passthrough alpha skirts.
 */
export function classifyHeroMaterial(
  materialName: string,
  meshNames: readonly string[] = [],
): HeroPbrMaterialCategory {
  if (isProtectedDynamicSlotMaterial(materialName)) {
    return 'protected_dynamic';
  }
  const mat = materialName.toLowerCase();
  if (PASSTHROUGH_RE.test(mat)) {
    return 'passthrough';
  }
  // `gold_sign` is metallic signage trim; `screen_off` is dark unlit glass.
  if (mat === 'gold_sign') {
    return 'metal_bronze';
  }
  if (mat === 'screen_off') {
    return 'architectural_glass';
  }
  if (EMISSIVE_SIGN_RE.test(mat)) {
    return 'emissive_signage';
  }
  if (GLASS_RE.test(mat)) {
    return 'architectural_glass';
  }
  if (METAL_RE.test(mat)) {
    return 'metal_bronze';
  }
  if (ASPHALT_RE.test(mat)) {
    return 'asphalt_road';
  }
  if (CONCRETE_RE.test(mat)) {
    return 'concrete_masonry';
  }

  // Fallback to attached mesh names when a material has a generic name.
  const joinedMeshes = meshNames.join(' ').toLowerCase();
  if (HACHIKO_MESH_RE.test(joinedMeshes)) {
    return 'metal_bronze';
  }
  if (/(road_surface|lane_markings|diagonal|crosswalk)/.test(joinedMeshes)) {
    return 'asphalt_road';
  }
  if (/(plaza_paving|granite|hachiko_square|platform14|concrete|pier)/.test(joinedMeshes)) {
    return 'concrete_masonry';
  }
  if (/(qfront_veil|scramble_square|109_peripheral|storefronts)/.test(joinedMeshes)) {
    return 'architectural_glass';
  }
  if (/(overhead_steel|skew_plate|street_ironwork|canopy_bay|yamanote|ginza)/.test(joinedMeshes)) {
    return 'metal_bronze';
  }
  return 'passthrough';
}

function classifyEmissiveSubrole(materialName: string): HeroPbrEmissiveSubrole {
  const mat = materialName.toLowerCase();
  if (/(qfront|edge_6500k|screen|billboard|led)/.test(mat)) {
    return 'qfront_screen';
  }
  if (/(walk_diffuser|concourse_diffuser)/.test(mat)) {
    return 'cool_diffuser';
  }
  if (/(lantern|paper|lamp_diffuser|lamp|bulb)/.test(mat)) {
    return 'warm_lantern';
  }
  if (/(signal_green|signal_amber|signal_red)/.test(mat)) {
    return 'signal_static';
  }
  if (/(neon|lightbox|street_lettering|portal|sign|marquee)/.test(mat)) {
    return 'neon_sign';
  }
  return 'none';
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Generates deterministic metric box-projected UVs (`1 UV unit = tileMeters`) on a geometry
 * that lacks `TEXCOORD_0`, never overwriting existing authored UVs.
 */
export function synthesizeMetricBoxUvs(geometry: THREE.BufferGeometry, tileMeters = 3.0): boolean {
  if (geometry.getAttribute('uv')) {
    return false;
  }
  const posAttr = geometry.getAttribute('position');
  if (!posAttr || posAttr.count === 0) {
    return false;
  }
  let normAttr = geometry.getAttribute('normal');
  if (!normAttr) {
    geometry.computeVertexNormals();
    normAttr = geometry.getAttribute('normal');
  }
  const invScale = 1 / Math.max(0.25, tileMeters);
  const uvArray = new Float32Array(posAttr.count * 2);

  for (let i = 0; i < posAttr.count; i += 1) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = Math.abs(normAttr ? normAttr.getX(i) : 0);
    const ny = Math.abs(normAttr ? normAttr.getY(i) : 1);
    const nz = Math.abs(normAttr ? normAttr.getZ(i) : 0);

    let u: number;
    let v: number;
    if (ny >= nx && ny >= nz) {
      // Horizontal surfaces (roads, plazas, roofs, platform decks)
      u = px * invScale;
      v = pz * invScale;
    } else if (nx >= nz) {
      // East/west facing facades & piers
      u = pz * invScale;
      v = py * invScale;
    } else {
      // North/south facing facades & girders
      u = px * invScale;
      v = py * invScale;
    }
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  return true;
}

function detailResolutionForTier(tier: QualityTier): number {
  if (tier === 'high') {
    return 256;
  }
  if (tier === 'compat') {
    return 64;
  }
  return 128;
}

function anisotropyForTier(tier: QualityTier): number {
  if (tier === 'high') {
    return 8;
  }
  if (tier === 'compat') {
    return 2;
  }
  return 4;
}

interface DetailTexturePair {
  readonly normalMap: THREE.DataTexture;
  readonly armMap: THREE.DataTexture;
}

type DetailPresetKey =
  | 'asphalt_fine'
  | 'asphalt_tire'
  | 'concrete_wall'
  | 'concrete_pavement'
  | 'granite_tile'
  | 'industrial_metal'
  | 'jis_tactile';

function applyTireWearModulation(armMap: THREE.DataTexture): void {
  const img = armMap.image as { width?: number; height?: number; data?: Uint8Array };
  const data = img.data;
  const size = img.width ?? 0;
  if (!data || size <= 0) {
    return;
  }
  // Two longitudinal wheel tracks polish roughness slightly while center oil strip & edges stay matte.
  for (let y = 0; y < size; y += 1) {
    const v = (y + 0.5) / size;
    const wave = Math.sin(v * Math.PI * 2) * 0.03;
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const trackA = Math.exp(-(((u - 0.28 + wave) / 0.11) ** 2));
      const trackB = Math.exp(-(((u - 0.72 - wave) / 0.11) ** 2));
      const tirePolish = Math.max(trackA, trackB);
      const idx = (y * size + x) * 4;
      const curRough = (data[idx + 1] ?? 200) / 255;
      const nextRough = clamp(curRough - tirePolish * 0.2 + (1 - tirePolish) * 0.04, 0.44, 0.96);
      data[idx + 1] = Math.round(nextRough * 255);
    }
  }
  armMap.needsUpdate = true;
}

function createGlassMullionNormalMap(size: number, anisotropy: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      // Gentle thermal glass pillowing per curtain-wall bay (2x3 panes per tile)
      const px = (u * 2) % 1;
      const py = (v * 3) % 1;
      const dx = Math.cos(px * Math.PI) * 0.16;
      const dy = Math.cos(py * Math.PI) * 0.14;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const offset = (y * size + x) * 4;
      data[offset] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[offset + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[offset + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[offset + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.repeat.set(2, 2);
  tex.name = 'v2_hero_glass_curtain_normal';
  tex.needsUpdate = true;
  return tex;
}

function configureDetailTexture(
  tex: THREE.DataTexture,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.DataTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.channel = 0;
  tex.needsUpdate = true;
  return tex;
}

function isStandardMaterial(material: THREE.Material): material is THREE.MeshStandardMaterial {
  return (material as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;
}

interface MaterialSnapshot {
  readonly material: THREE.MeshStandardMaterial;
  readonly color: THREE.Color;
  readonly roughness: number;
  readonly metalness: number;
  readonly envMapIntensity: number;
  readonly normalMap: THREE.Texture | null;
  readonly normalScale: THREE.Vector2;
  readonly roughnessMap: THREE.Texture | null;
  readonly aoMap: THREE.Texture | null;
  readonly aoMapIntensity: number;
  readonly emissive: THREE.Color;
  readonly emissiveIntensity: number;
}

function captureSnapshot(material: THREE.MeshStandardMaterial): MaterialSnapshot {
  return {
    material,
    color: material.color.clone(),
    roughness: material.roughness,
    metalness: material.metalness,
    envMapIntensity: material.envMapIntensity,
    normalMap: material.normalMap,
    normalScale: material.normalScale.clone(),
    roughnessMap: material.roughnessMap,
    aoMap: material.aoMap,
    aoMapIntensity: material.aoMapIntensity,
    emissive: material.emissive.clone(),
    emissiveIntensity: material.emissiveIntensity,
  };
}

function restoreSnapshot(snap: MaterialSnapshot): void {
  const m = snap.material;
  m.color.copy(snap.color);
  m.roughness = snap.roughness;
  m.metalness = snap.metalness;
  m.envMapIntensity = snap.envMapIntensity;
  m.normalMap = snap.normalMap;
  m.normalScale.copy(snap.normalScale);
  m.roughnessMap = snap.roughnessMap;
  m.aoMap = snap.aoMap;
  m.aoMapIntensity = snap.aoMapIntensity;
  m.emissive.copy(snap.emissive);
  m.emissiveIntensity = snap.emissiveIntensity;
  m.needsUpdate = true;
}

interface SolarDriverEntry {
  readonly kind: 'asphalt' | 'glass' | 'emissive' | 'underpass_concrete';
  readonly material: THREE.MeshStandardMaterial;
  readonly baseRoughness: number;
  readonly nightRoughness: number;
  readonly dayEnvIntensity: number;
  readonly nightEnvIntensity: number;
  readonly dayEmissiveIntensity: number;
  readonly sunsetEmissiveIntensity: number;
  readonly blueHourEmissiveIntensity: number;
  readonly nightEmissiveIntensity: number;
  readonly emissiveColor?: THREE.Color;
}

const WARM_INTERIOR_COLOR = new THREE.Color(0xffb463); // ~2700K-3000K Tokyo interior/lantern warm
const COOL_INTERIOR_COLOR = new THREE.Color(0xa6ceef); // ~5200K Tokyo office cool white
const DIM_INTERIOR_COLOR = new THREE.Color(0x283a54); // subtle dark-window depth
const WARM_LANTERN_COLOR = new THREE.Color(0xffa64d); // ~2700K Omoide Yokocho lantern
const COOL_UNDERPASS_COLOR = new THREE.Color(0xebf3ff); // ~5000K underpass fluorescent
const QFRONT_6500K_COLOR = new THREE.Color(0xeef6ff); // ~6500K QFRONT media daylight white

function evaluateEmissiveCurve(
  altDeg: number,
  day: number,
  sunset: number,
  blueHour: number,
  night: number,
): number {
  if (altDeg >= 14) {
    return day;
  }
  if (altDeg >= 2) {
    const t = smoothstep(2, 14, altDeg);
    return lerp(sunset, day, t);
  }
  if (altDeg >= -5) {
    const t = smoothstep(-5, 2, altDeg);
    return lerp(blueHour, sunset, t);
  }
  if (altDeg >= -14) {
    const t = smoothstep(-14, -5, altDeg);
    return lerp(night, blueHour, t);
  }
  return night;
}

/** Minimum area (m²) of a near-vertical `gasket` triangle treated as a signboard panel. */
export const HERO_SIGN_PANEL_MIN_TRIANGLE_AREA_M2 = 4;
/** Material name given to the upgraded signboard panels split out of merged `gasket` meshes. */
export const HERO_SIGN_PANEL_MATERIAL_NAME = 'facade_glass_panel';
/** Material name of the dedicated Shibuya 109 rear-wing concrete façade. */
export const HERO_109_WING_MATERIAL_NAME = 'ivory_109_wing_concrete';

function hasAncestorNamed(obj: THREE.Object3D, pattern: RegExp): boolean {
  for (let node: THREE.Object3D | null = obj; node; node = node.parent) {
    if (pattern.test(node.name)) {
      return true;
    }
  }
  return false;
}

/**
 * Splits large near-vertical triangles of a merged `gasket` mesh into a second geometry group.
 * Returns the cloned geometry (small trims in group 0, panels in group 1) or `null` when the mesh
 * holds no signboard-sized faces.
 */
export function splitLargeVerticalTriangles(
  geometry: THREE.BufferGeometry,
  minAreaM2 = HERO_SIGN_PANEL_MIN_TRIANGLE_AREA_M2,
): THREE.BufferGeometry | null {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!position) {
    return null;
  }
  const source = geometry.index
    ? Array.from(geometry.index.array as ArrayLike<number>)
    : Array.from({ length: position.count }, (_, i) => i);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const small: number[] = [];
  const big: number[] = [];
  for (let t = 0; t + 2 < source.length; t += 3) {
    const i0 = source[t] ?? 0;
    const i1 = source[t + 1] ?? 0;
    const i2 = source[t + 2] ?? 0;
    a.fromBufferAttribute(position, i0);
    b.fromBufferAttribute(position, i1);
    c.fromBufferAttribute(position, i2);
    n.subVectors(c, b).cross(a.clone().sub(b));
    const area = n.length() * 0.5;
    const vertical = area > 1e-6 && Math.abs(n.y / (area * 2)) < 0.3;
    (area >= minAreaM2 && vertical ? big : small).push(i0, i1, i2);
  }
  if (big.length === 0) {
    return null;
  }
  const clone = geometry.clone();
  clone.setIndex([...small, ...big]);
  clone.clearGroups();
  clone.addGroup(0, small.length, 0);
  clone.addGroup(small.length, big.length, 1);
  clone.name = `${geometry.name || 'gasket'}#sign_panels`;
  return clone;
}

/** A ground footprint (hero-root local metres) that receives a soft contact-shadow blob. */
export interface HeroContactFootprint {
  readonly x: number;
  readonly z: number;
  readonly groundY: number;
  readonly halfX: number;
  readonly halfZ: number;
}

/**
 * Clusters the near-ground vertices of a mesh (hero-root local space) on a coarse XZ grid and
 * returns one footprint per connected cluster — trunk bases, planter boxes, bench legs, plinths.
 */
export function collectGroundContactFootprints(
  mesh: THREE.Mesh,
  root: THREE.Object3D,
  options: { readonly maxHeightAboveGroundM?: number; readonly cellM?: number } = {},
): HeroContactFootprint[] {
  const position = mesh.geometry?.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!position || position.count === 0) {
    return [];
  }
  const maxAbove = options.maxHeightAboveGroundM ?? 0.6;
  const cell = options.cellM ?? 1.0;
  root.updateWorldMatrix(true, true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  const v = new THREE.Vector3();
  let minY = Number.POSITIVE_INFINITY;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i).applyMatrix4(toRoot);
    pts.push(v.clone());
    minY = Math.min(minY, v.y);
  }
  const cells = new Map<
    string,
    { minX: number; maxX: number; minZ: number; maxZ: number; y: number }
  >();
  for (const p of pts) {
    if (p.y > minY + maxAbove + 0.6) {
      continue;
    }
    const key = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
    const c = cells.get(key);
    if (c) {
      c.minX = Math.min(c.minX, p.x);
      c.maxX = Math.max(c.maxX, p.x);
      c.minZ = Math.min(c.minZ, p.z);
      c.maxZ = Math.max(c.maxZ, p.z);
      c.y = Math.min(c.y, p.y);
    } else {
      cells.set(key, { minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z, y: p.y });
    }
  }
  const seen = new Set<string>();
  const out: HeroContactFootprint[] = [];
  for (const key of cells.keys()) {
    if (seen.has(key)) {
      continue;
    }
    const stack = [key];
    seen.add(key);
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    let groundY = Number.POSITIVE_INFINITY;
    while (stack.length > 0) {
      const k = stack.pop() as string;
      const c = cells.get(k);
      if (!c) {
        continue;
      }
      minX = Math.min(minX, c.minX);
      maxX = Math.max(maxX, c.maxX);
      minZ = Math.min(minZ, c.minZ);
      maxZ = Math.max(maxZ, c.maxZ);
      groundY = Math.min(groundY, c.y);
      const [cx, cz] = k.split(',').map(Number) as [number, number];
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nk = `${cx + dx},${cz + dz}`;
        if (cells.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          stack.push(nk);
        }
      }
    }
    const halfX = (maxX - minX) / 2;
    const halfZ = (maxZ - minZ) / 2;
    // Skip paving-sized slabs: contact blobs are for objects standing on the ground.
    if (halfX > 9 || halfZ > 9) {
      continue;
    }
    out.push({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, groundY, halfX, halfZ });
  }
  return out;
}

function createContactShadowTexture(size: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dy));
      // Full strength under the footprint edge, soft fade across the skirt (the centre is hidden
      // under the object anyway, so a centre-peaked falloff left only a faint rim).
      const t = Math.min(1, Math.max(0, (r - 0.42) / 0.58));
      const a = (1 - t * t * (3 - 2 * t)) ** 1.25;
      const o = (y * size + x) * 4;
      data[o] = 0;
      data[o + 1] = 0;
      data[o + 2] = 0;
      data[o + 3] = Math.round(255 * a);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'tex_v2_hero_contact_shadow';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Soft backlit glass-panel emissive mask: bright core, gentle vignette, thin dark mullions. */
function createSignPanelEmissiveMap(size: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const mullion = x < 2 || y < 2 ? 0.12 : 1;
      const vignette = 1 - 0.38 * Math.hypot(u - 0.5, v - 0.55) * 1.6;
      const band = 0.92 + 0.08 * Math.sin(v * Math.PI * 6);
      const value = Math.round(255 * Math.max(0.1, Math.min(1, vignette * band)) * mullion);
      const o = (y * size + x) * 4;
      data[o] = value;
      data[o + 1] = value;
      data[o + 2] = value;
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'tex_v2_hero_sign_panel_emissive';
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Upgrades `shinjuku-hero.glb` or `shibuya-hero.glb` materials in place with physically
 * calibrated W1-S2 micro-textures, reflective glazing, metallic highlights, underpass IBL fill,
 * and continuous solar-altitude night glow without touching dynamic slots or baked maps.
 */
export function upgradeHeroDioramaMaterials(
  root: THREE.Object3D,
  context: HeroPbrUpgradeContext,
): HeroPbrUpgradeHandle {
  const { dioramaId, qualityTier, registry } = context;
  const resolution = detailResolutionForTier(qualityTier);
  const anisotropy = anisotropyForTier(qualityTier);

  const trackedTextures: THREE.Texture[] = [];
  const detailCache = new Map<DetailPresetKey, DetailTexturePair>();
  let glassNormalMap: THREE.DataTexture | null = null;

  const getDetailPair = (preset: DetailPresetKey): DetailTexturePair => {
    const cached = detailCache.get(preset);
    if (cached) {
      return cached;
    }
    let set: ReturnType<typeof createV2ProceduralFallbackTextureSet>;
    let repeatX = 2;
    let repeatY = 2;
    if (preset === 'jis_tactile') {
      set = createJisTactilePavingTextureSet('dots', { resolution, anisotropy });
      repeatX = 2;
      repeatY = 2;
    } else {
      const idByPreset: Record<Exclude<DetailPresetKey, 'jis_tactile'>, V2PbrMaterialId> = {
        asphalt_fine: 'asphalt_02',
        asphalt_tire: 'asphalt_02',
        concrete_wall: 'concrete_wall_007',
        concrete_pavement: 'concrete_pavement',
        granite_tile: 'granite_tile',
        industrial_metal: 'rusty_metal_02',
      };
      set = createV2ProceduralFallbackTextureSet(idByPreset[preset], { resolution, anisotropy });
      if (preset === 'asphalt_fine') {
        repeatX = 16;
        repeatY = 16;
      } else if (preset === 'asphalt_tire') {
        applyTireWearModulation(set.armMap);
        repeatX = 2;
        repeatY = 2;
      } else if (preset === 'concrete_wall') {
        repeatX = 2;
        repeatY = 2;
      } else if (preset === 'granite_tile' || preset === 'concrete_pavement') {
        repeatX = 2;
        repeatY = 2;
      } else if (preset === 'industrial_metal') {
        repeatX = 2;
        repeatY = 2;
      }
    }
    // We preserve each GLB's original albedo/map and never need the procedural albedo map.
    set.albedoMap.dispose();
    const normalMap = configureDetailTexture(set.normalMap, repeatX, repeatY, anisotropy);
    const armMap = configureDetailTexture(set.armMap, repeatX, repeatY, anisotropy);
    registry.trackTexture(normalMap);
    registry.trackTexture(armMap);
    trackedTextures.push(normalMap, armMap);
    const pair: DetailTexturePair = { normalMap, armMap };
    detailCache.set(preset, pair);
    return pair;
  };

  const getGlassNormal = (): THREE.DataTexture => {
    if (!glassNormalMap) {
      glassNormalMap = createGlassMullionNormalMap(Math.min(128, resolution), anisotropy);
      registry.trackTexture(glassNormalMap);
      trackedTextures.push(glassNormalMap);
    }
    return glassNormalMap;
  };

  // --- P3.5-3D-V2-W4 hero fix-ups: mesh geometry/material swaps, all restored on dispose ---
  const meshSwaps: {
    readonly mesh: THREE.Mesh;
    readonly geometry: THREE.BufferGeometry;
    readonly material: THREE.Mesh['material'];
  }[] = [];
  const fixupGeometries: THREE.BufferGeometry[] = [];
  const fixupMaterials: THREE.Material[] = [];
  let signPanelMaterial: THREE.MeshStandardMaterial | null = null;
  let wingMaterial: THREE.MeshStandardMaterial | null = null;
  const fixupTargets: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material && !Array.isArray(mesh.material)) {
      fixupTargets.push(mesh);
    }
  });
  for (const mesh of fixupTargets) {
    const material = mesh.material as THREE.Material;
    const matLower = material.name.toLowerCase();
    // P0-3: Shibuya 109 rear wing — bare untextured ivory read as a glowing grey block behind the
    // cylinder; give it its own weathered mid-grey concrete façade (detail maps applied below).
    if (
      dioramaId === 'shibuya' &&
      matLower === 'ivory' &&
      isStandardMaterial(material) &&
      hasAncestorNamed(mesh, /^109_peripheral/)
    ) {
      if (!wingMaterial) {
        wingMaterial = material.clone();
        wingMaterial.name = HERO_109_WING_MATERIAL_NAME;
        wingMaterial.color.set(0x6e6a63);
        wingMaterial.roughness = 0.9;
        wingMaterial.metalness = 0.02;
        registry.trackMaterial(wingMaterial);
        fixupMaterials.push(wingMaterial);
      }
      meshSwaps.push({ mesh, geometry: mesh.geometry, material: mesh.material });
      mesh.material = wingMaterial;
      continue;
    }
    // P0-4: large near-vertical faces merged into `gasket` meshes are signboard backs that
    // rendered as dead-black rectangles; split them out into a softly backlit glass panel.
    if (matLower === 'gasket' && isStandardMaterial(material) && mesh.geometry) {
      const split = splitLargeVerticalTriangles(mesh.geometry);
      if (!split) {
        continue;
      }
      if (!signPanelMaterial) {
        signPanelMaterial = new THREE.MeshStandardMaterial({
          name: HERO_SIGN_PANEL_MATERIAL_NAME,
          color: 0x4a5a70,
          roughness: 0.12,
          metalness: 0.4,
        });
        registry.trackMaterial(signPanelMaterial);
        fixupMaterials.push(signPanelMaterial);
      }
      registry.trackGeometry(split);
      fixupGeometries.push(split);
      meshSwaps.push({ mesh, geometry: mesh.geometry, material: mesh.material });
      mesh.geometry = split;
      mesh.material = [material, signPanelMaterial];
    }
  }

  // First pass: collect unique materials and their owning meshes.
  const materialMeshes = new Map<THREE.Material, THREE.Mesh[]>();
  const allMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) {
      return;
    }
    allMeshes.push(mesh);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const list = materialMeshes.get(mat) ?? [];
      list.push(mesh);
      materialMeshes.set(mat, list);
    }
  });

  const categoryCounts: Record<HeroPbrMaterialCategory, number> = {
    protected_dynamic: 0,
    asphalt_road: 0,
    concrete_masonry: 0,
    architectural_glass: 0,
    metal_bronze: 0,
    emissive_signage: 0,
    passthrough: 0,
  };

  const snapshots: MaterialSnapshot[] = [];
  const solarDrivers: SolarDriverEntry[] = [];
  const synthesizedUvGeometries: THREE.BufferGeometry[] = [];
  const seenSynthesizedGeoms = new Set<THREE.BufferGeometry>();
  const materialCategories = new Map<THREE.Material, HeroPbrMaterialCategory>();

  let upgradedMaterials = 0;
  let preservedDynamicSlots = 0;
  let preservedBakedTextures = 0;

  for (const [material, owners] of materialMeshes.entries()) {
    const meshNames = owners.map((m) => m.name).filter(Boolean);
    const category = classifyHeroMaterial(material.name, meshNames);
    materialCategories.set(material, category);
    categoryCounts[category] += 1;

    if (category === 'protected_dynamic') {
      preservedDynamicSlots += 1;
      continue;
    }
    if (!isStandardMaterial(material)) {
      continue;
    }

    const hasBakedColorMap = Boolean(material.map);
    const hasBakedEmissiveMap = Boolean(material.emissiveMap);
    if (hasBakedColorMap || hasBakedEmissiveMap) {
      preservedBakedTextures += 1;
    }

    if (category === 'passthrough') {
      // Keep foliage / clock dial / cutout feather visually clean without modifying maps.
      const matLower = material.name.toLowerCase();
      if (matLower.includes('sprays')) {
        snapshots.push(captureSnapshot(material));
        material.roughness = 0.78;
        material.envMapIntensity = 0.85;
      }
      continue;
    }

    snapshots.push(captureSnapshot(material));
    upgradedMaterials += 1;
    const matLower = material.name.toLowerCase();
    const needsUvForDetail =
      category === 'asphalt_road' ||
      category === 'concrete_masonry' ||
      category === 'architectural_glass' ||
      category === 'metal_bronze';

    if (needsUvForDetail) {
      const tileM = matLower.includes('tactile')
        ? 1.4
        : category === 'asphalt_road'
          ? 3.5
          : category === 'architectural_glass'
            ? 5.0
            : 2.2;
      for (const mesh of owners) {
        if (
          mesh.geometry &&
          !seenSynthesizedGeoms.has(mesh.geometry) &&
          synthesizeMetricBoxUvs(mesh.geometry, tileM)
        ) {
          seenSynthesizedGeoms.add(mesh.geometry);
          synthesizedUvGeometries.push(mesh.geometry);
        }
      }
    }

    switch (category) {
      case 'asphalt_road': {
        const pair = getDetailPair(hasBakedColorMap ? 'asphalt_fine' : 'asphalt_tire');
        const isStripe = /(stripe|crosswalk|zebra|red_surfacing)/.test(matLower);
        const isWheelWear = matLower.includes('wheel_wear');
        if (!material.normalMap && !isWheelWear) {
          material.normalMap = pair.normalMap;
          // W4 P1-6: stronger aggregate relief (paint lines still show the asphalt beneath).
          material.normalScale.set(isStripe ? 0.42 : 0.62, isStripe ? 0.42 : 0.62);
        }
        if (!material.roughnessMap && !isWheelWear) {
          material.roughnessMap = pair.armMap;
        }
        if (!material.aoMap && !isWheelWear) {
          material.aoMap = pair.armMap;
          material.aoMapIntensity = isStripe ? 0.26 : 0.42;
        }
        material.metalness = Math.min(material.metalness, 0.04);
        // Wider spread: polished tyre tracks vs. matte open asphalt vs. semi-gloss paint.
        const dayRough = isWheelWear ? 0.36 : isStripe ? 0.6 : material.roughnessMap ? 0.96 : 0.9;
        const nightRough = isWheelWear ? 0.24 : isStripe ? 0.38 : 0.34;
        const dayEnv = dioramaId === 'shinjuku' ? 1.05 : 0.92;
        const nightEnv = isWheelWear ? 1.75 : isStripe ? 1.35 : 1.7;
        material.roughness = dayRough;
        material.envMapIntensity = dayEnv;
        solarDrivers.push({
          kind: 'asphalt',
          material,
          baseRoughness: dayRough,
          nightRoughness: nightRough,
          dayEnvIntensity: dayEnv,
          nightEnvIntensity: nightEnv,
          dayEmissiveIntensity: 0,
          sunsetEmissiveIntensity: 0,
          blueHourEmissiveIntensity: 0,
          nightEmissiveIntensity: 0,
        });
        break;
      }

      case 'concrete_masonry': {
        const isTactile = matLower.includes('tactile');
        const isGraniteOrPlaza = /(granite|stone|plaza)/.test(matLower);
        const isPaving = /(paving|pave|curb)/.test(matLower);
        const isRoofOrFlat = /(roof|ivory|ochre|slab)/.test(matLower);
        const preset: DetailPresetKey = isTactile
          ? 'jis_tactile'
          : isGraniteOrPlaza
            ? 'granite_tile'
            : isPaving || isRoofOrFlat
              ? 'concrete_pavement'
              : 'concrete_wall';
        const pair = getDetailPair(preset);
        if (!material.normalMap) {
          material.normalMap = pair.normalMap;
          const ns = isTactile ? 0.65 : isRoofOrFlat ? 0.26 : isGraniteOrPlaza ? 0.36 : 0.4;
          material.normalScale.set(ns, ns);
        }
        if (!material.roughnessMap) {
          material.roughnessMap = pair.armMap;
        }
        if (!material.aoMap) {
          material.aoMap = pair.armMap;
          material.aoMapIntensity = isTactile ? 0.28 : isRoofOrFlat ? 0.2 : 0.3;
        }
        // Soften overly sterile untextured bright colors slightly to read as weathered urban concrete/masonry.
        if (!hasBakedColorMap) {
          const luma =
            material.color.r * 0.2126 + material.color.g * 0.7152 + material.color.b * 0.0722;
          if (luma > 0.65 && !isTactile) {
            material.color.multiplyScalar(0.88);
          }
        }
        const isUnderpassShinjuku =
          dioramaId === 'shinjuku' &&
          (owners.some((m) => UNDERPASS_MESH_RE.test(m.name)) ||
            /(concrete|paving|bridge_paint|enamel)/.test(matLower));
        material.roughness = isGraniteOrPlaza
          ? 0.72
          : isTactile
            ? 0.76
            : matLower.includes('enamel')
              ? 0.56
              : 0.86;
        material.metalness = matLower.includes('bridge_paint')
          ? 0.34
          : matLower.includes('roof')
            ? 0.22
            : Math.min(material.metalness, 0.08);
        const dayEnv = isUnderpassShinjuku ? 1.24 : 0.96;
        const nightEnv = isUnderpassShinjuku ? 1.02 : 0.75;
        material.envMapIntensity = dayEnv;
        if (isUnderpassShinjuku) {
          solarDrivers.push({
            kind: 'underpass_concrete',
            material,
            baseRoughness: material.roughness,
            nightRoughness: material.roughness,
            dayEnvIntensity: dayEnv,
            nightEnvIntensity: nightEnv,
            dayEmissiveIntensity: 0,
            sunsetEmissiveIntensity: 0,
            blueHourEmissiveIntensity: 0,
            nightEmissiveIntensity: 0,
          });
        }
        break;
      }

      case 'architectural_glass': {
        const isTransparentGlass =
          material.transparent || /(shop_reflection|clock_glass|lens_cover)/.test(matLower);
        const isScreenOff = matLower === 'screen_off';
        const isWarmInterior = /(warm_window|shop_2800k|office_0)/.test(matLower);
        const isCoolInterior = /(cool_window|office_1|office_2)/.test(matLower);
        const isDarkGlass = /(office_3|glazing|spandrel|tinted|curtain|facade|glass|window)/.test(
          matLower,
        );

        if (!material.normalMap && !isTransparentGlass) {
          material.normalMap = getGlassNormal();
          material.normalScale.set(0.1, 0.1);
        }

        // Darken opaque glass diffuse base so HDRI sky reflection dominates instead of painted matte blue.
        if (!isTransparentGlass && !hasBakedColorMap) {
          material.color.multiplyScalar(isWarmInterior || isCoolInterior ? 0.36 : 0.32);
        }

        // Real reflective Tokyo curtain wall glass: roughness ∈ [0.08, 0.20], envMapIntensity ∈ [1.3, 1.8]
        const targetRoughness = isTransparentGlass
          ? 0.08
          : isScreenOff
            ? 0.14
            : matLower.includes('spandrel')
              ? 0.16
              : isWarmInterior || isCoolInterior
                ? 0.12
                : 0.09;
        const targetEnv = isTransparentGlass
          ? 1.6
          : isScreenOff
            ? 1.45
            : matLower.includes('glazing') || matLower.includes('tinted')
              ? 1.78
              : matLower.includes('spandrel')
                ? 1.56
                : 1.65;

        material.roughness = clamp(targetRoughness, 0.08, 0.2);
        material.metalness = isTransparentGlass
          ? Math.min(material.metalness, 0.22)
          : matLower.includes('spandrel')
            ? 0.62
            : 0.58;
        material.envMapIntensity = clamp(targetEnv, 1.3, 1.8);

        if (!isTransparentGlass && !isScreenOff) {
          const authoredLuma =
            material.emissive.r * 0.2126 +
            material.emissive.g * 0.7152 +
            material.emissive.b * 0.0722;
          const interiorColor =
            authoredLuma > 0.03
              ? material.emissive.clone()
              : isWarmInterior
                ? WARM_INTERIOR_COLOR.clone()
                : isCoolInterior
                  ? COOL_INTERIOR_COLOR.clone()
                  : DIM_INTERIOR_COLOR.clone();

          const isLitWindow = isWarmInterior || isCoolInterior;
          const dayEm = isLitWindow ? 0.05 : 0.0;
          const sunsetEm = isLitWindow ? 0.55 : isDarkGlass ? 0.05 : 0.0;
          const blueEm = isWarmInterior ? 1.18 : isCoolInterior ? 1.02 : isDarkGlass ? 0.14 : 0.0;
          const nightEm = isWarmInterior ? 1.45 : isCoolInterior ? 1.24 : isDarkGlass ? 0.2 : 0.0;

          material.emissive.copy(interiorColor);
          solarDrivers.push({
            kind: 'glass',
            material,
            baseRoughness: material.roughness,
            nightRoughness: material.roughness,
            dayEnvIntensity: material.envMapIntensity,
            nightEnvIntensity: Math.max(1.32, material.envMapIntensity * 0.86),
            dayEmissiveIntensity: dayEm,
            sunsetEmissiveIntensity: sunsetEm,
            blueHourEmissiveIntensity: blueEm,
            nightEmissiveIntensity: nightEm,
            emissiveColor: interiorColor,
          });
        } else if (isScreenOff) {
          material.emissiveIntensity = 0;
        }
        break;
      }

      case 'metal_bronze': {
        const pair = getDetailPair('industrial_metal');
        const isHachikoBronze =
          /(bronze|hachiko)/.test(matLower) || owners.some((m) => HACHIKO_MESH_RE.test(m.name));
        const isVerdigris = matLower.includes('verdigris');
        const isBrassOrGold = /(brass|gold_sign)/.test(matLower);
        const isPolishedRail = matLower.includes('polished_rail');
        const isZincOrGalv = /(zinc|galv)/.test(matLower);
        const isHousing =
          /(cabinet|bezel|timing_body|clock_case|clock_hand|enamel_blue|hood_black|cctv|gasket|conduit)/.test(
            matLower,
          );

        if (!material.normalMap && !isPolishedRail && !isHousing) {
          material.normalMap = pair.normalMap;
          const ns = isHachikoBronze ? 0.28 : isVerdigris ? 0.44 : 0.36;
          material.normalScale.set(ns, ns);
        }
        if (!material.roughnessMap && !isPolishedRail && !isHousing) {
          material.roughnessMap = pair.armMap;
        }
        if (!material.aoMap && !isPolishedRail && !isHousing) {
          material.aoMap = pair.armMap;
          material.aoMapIntensity = isHachikoBronze ? 0.42 : 0.48;
        }

        if (isHachikoBronze) {
          material.metalness = 0.84;
          material.roughness = material.roughnessMap ? 0.58 : 0.34;
          material.envMapIntensity = 1.48;
        } else if (isVerdigris) {
          material.metalness = 0.48;
          material.roughness = material.roughnessMap ? 0.82 : 0.54;
          material.envMapIntensity = 1.18;
        } else if (isBrassOrGold) {
          material.metalness = 0.86;
          material.roughness = material.roughnessMap ? 0.5 : 0.28;
          material.envMapIntensity = 1.45;
        } else if (isPolishedRail) {
          material.metalness = 0.9;
          material.roughness = 0.22;
          material.envMapIntensity = 1.55;
        } else if (isZincOrGalv) {
          material.metalness = 0.78;
          material.roughness = material.roughnessMap ? 0.64 : 0.36;
          material.envMapIntensity = 1.35;
        } else if (isHousing) {
          material.metalness = clamp(material.metalness, 0.12, 0.55);
          material.roughness = clamp(material.roughness, 0.32, 0.52);
          material.envMapIntensity = 1.18;
        } else {
          // Riveted steel girders / catenary steel / dark structural ironwork
          material.metalness = Math.max(0.72, material.metalness);
          material.roughness = material.roughnessMap ? 0.62 : 0.42;
          material.envMapIntensity = dioramaId === 'shinjuku' ? 1.38 : 1.32;
        }
        break;
      }

      case 'emissive_signage': {
        const subrole = classifyEmissiveSubrole(material.name);
        const authoredLuma =
          material.emissive.r * 0.2126 +
          material.emissive.g * 0.7152 +
          material.emissive.b * 0.0722;

        // Preserve baked emissiveMap and authored vivid colors; apply color-temperature tint only if unauthored.
        let targetColor = material.emissive.clone();
        if (!hasBakedEmissiveMap && authoredLuma < 0.05) {
          targetColor =
            subrole === 'warm_lantern'
              ? WARM_LANTERN_COLOR.clone()
              : subrole === 'cool_diffuser'
                ? COOL_UNDERPASS_COLOR.clone()
                : subrole === 'qfront_screen'
                  ? QFRONT_6500K_COLOR.clone()
                  : material.color.clone();
          material.emissive.copy(targetColor);
        }

        // Calibrated intensities capped strictly below AgX white-blowout while triggering selective HDR Bloom (>1.05).
        let dayEm = 0.3;
        let sunsetEm = 0.85;
        let blueEm = 1.3;
        let nightEm = 1.55;

        switch (subrole) {
          case 'warm_lantern':
            // Omoide Yokocho ~2700K lanterns & warm street lamp diffusers
            dayEm = 0.24;
            sunsetEm = 0.92;
            blueEm = 1.42;
            nightEm = 1.72;
            break;
          case 'cool_diffuser':
            // Underpass / concourse ~5000K clean fluorescent strips (stays legible in day underpass)
            dayEm = 0.48;
            sunsetEm = 0.95;
            blueEm = 1.32;
            nightEm = 1.48;
            break;
          case 'qfront_screen':
            // QFRONT ~6500K curved LED broadcast wall (crisp in daylight, restrained HDR rim at night)
            dayEm = 0.76;
            sunsetEm = 1.08;
            blueEm = 1.36;
            nightEm = 1.52;
            break;
          case 'signal_static':
            // Crossing pedestrian/vehicle static lenses: readable all day, restrained glow at night
            dayEm = 0.65;
            sunsetEm = 0.95;
            blueEm = 1.22;
            nightEm = 1.38;
            break;
          default:
            // Crown neon, lightboxes, street lettering, alley portals (crisp lettering, never washed out)
            dayEm = hasBakedEmissiveMap ? 0.32 : 0.24;
            sunsetEm = hasBakedEmissiveMap ? 0.68 : 0.88;
            blueEm = hasBakedEmissiveMap ? 0.96 : 1.38;
            nightEm = hasBakedEmissiveMap ? 1.18 : 1.65;
            break;
        }

        material.roughness = Math.min(material.roughness, 0.46);
        solarDrivers.push({
          kind: 'emissive',
          material,
          baseRoughness: material.roughness,
          nightRoughness: material.roughness,
          dayEnvIntensity: 1.0,
          nightEnvIntensity: 1.0,
          dayEmissiveIntensity: dayEm,
          sunsetEmissiveIntensity: sunsetEm,
          blueHourEmissiveIntensity: blueEm,
          nightEmissiveIntensity: nightEm,
          emissiveColor: targetColor,
        });
        break;
      }
    }

    material.needsUpdate = true;
  }

  // P0-4: low-key commercial backlight on the split signboard panels (never dead black, never a
  // blown-out white lightbox): cool 4500K core, vignette + mullions from a small emissive mask.
  const panelMaterial = signPanelMaterial as THREE.MeshStandardMaterial | null;
  if (panelMaterial) {
    const panelMask = createSignPanelEmissiveMap(64);
    registry.trackTexture(panelMask);
    trackedTextures.push(panelMask);
    panelMaterial.emissiveMap = panelMask;
    const panelColor = new THREE.Color(0xc7d6e8);
    panelMaterial.emissive.copy(panelColor);
    const index = solarDrivers.findIndex((d) => d.material === panelMaterial);
    const panelDriver: SolarDriverEntry = {
      kind: 'glass',
      material: panelMaterial,
      baseRoughness: panelMaterial.roughness,
      nightRoughness: panelMaterial.roughness,
      dayEnvIntensity: panelMaterial.envMapIntensity,
      nightEnvIntensity: Math.max(1.0, panelMaterial.envMapIntensity * 0.8),
      dayEmissiveIntensity: 0.16,
      sunsetEmissiveIntensity: 0.42,
      blueHourEmissiveIntensity: 0.68,
      nightEmissiveIntensity: 0.82,
      emissiveColor: panelColor,
    };
    if (index >= 0) {
      solarDrivers[index] = panelDriver;
    } else {
      solarDrivers.push(panelDriver);
    }
    panelMaterial.needsUpdate = true;
  }

  // Enable crisp physical shadows on opaque hero geometry while excluding thin ground/transparent overlays.
  const shadowSnapshot: { mesh: THREE.Mesh; cast: boolean; receive: boolean }[] = [];
  for (const mesh of allMeshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const hasTransparent = mats.some((m) => m.transparent);
    const isAsphaltOnly = mats.every((m) => materialCategories.get(m) === 'asphalt_road');
    const isFeather = mats.some((m) => m.name.toLowerCase().includes('cutout_fade'));
    shadowSnapshot.push({ mesh, cast: mesh.castShadow, receive: mesh.receiveShadow });
    if (isFeather) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    } else {
      mesh.castShadow = !hasTransparent && !isAsphaltOnly;
      mesh.receiveShadow = !hasTransparent;
    }
  }

  // Lightweight non-shadowing accent PointLights for Tokyo night/blue-hour local street & lantern spill.
  const accentLights: { readonly light: THREE.PointLight; readonly nightIntensity: number }[] = [];
  const addAccentLight = (
    name: string,
    colorHex: number,
    position: readonly [number, number, number],
    distance: number,
    nightIntensity: number,
  ): void => {
    if (qualityTier === 'compat') {
      return;
    }
    const light = new THREE.PointLight(colorHex, 0, distance, 1.35);
    light.name = `v2_hero_pbr_light:${name}`;
    light.position.set(position[0], position[1], position[2]);
    light.castShadow = false;
    root.add(light);
    accentLights.push({ light, nightIntensity });
  };

  if (dioramaId === 'shinjuku') {
    addAccentLight('omoide_yokocho_warm', 0xff9436, [-25.2, 4.0, 32], 54, 48);
    addAccentLight('oguard_underpass_cool', 0xdcecff, [0, 3.8, 0], 62, 34);
    addAccentLight('platform14_canopy_cool', 0xe8f3ff, [14.5, 9.6, 224], 38, 28);
  } else {
    addAccentLight('qfront_media_cool', 0x99d0ff, [-10, 15, -14], 90, 58);
    addAccentLight('crossing_warm_pool', 0xffbe68, [4, 9.5, 6], 82, 42);
    addAccentLight('hachiko_plaza_warm', 0xffc67c, [14, 5.8, 49], 50, 32);
    // P0-3: was [-120, 22, -4], ~5 m off the glossy 109 cylinder → a blown pink/white hotspot dead
    // centre. Now a kerb-level warm pool whose 28 m range ends before the façade (~33 m away).
    addAccentLight('dogenzaka_109_neon', 0xff8a66, [-100, 3, 18], 28, 40);
  }

  // P1-6: soft contact-shadow blobs under Hachiko's plinth, planters, benches and tree trunks so
  // nothing reads as floating on the paving (works on every tier, including compat without N8AO).
  let contactShadows: THREE.InstancedMesh | null = null;
  if (dioramaId === 'shibuya') {
    const footprints: HeroContactFootprint[] = [];
    const footprintSources: THREE.Mesh[] = [];
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) {
        return;
      }
      const matLower = (mesh.material as THREE.Material).name.toLowerCase();
      const inPlaza = hasAncestorNamed(mesh, /^(hachiko_square|plaza_trees|granite)/i);
      if (inPlaza && /^(bark|concrete|cedar|steel|granite)$/.test(matLower)) {
        const found = collectGroundContactFootprints(mesh, root, {
          // Box-shaped plinths/planters only expose corner vertices at ground level: a 3 m grid
          // joins those corners into one footprint (trunks stay separate on a 2 m grid).
          cellM: matLower === 'bark' ? 2.0 : 3.0,
        });
        for (const fp of found) {
          footprints.push(fp);
          footprintSources.push(mesh);
        }
      }
    });
    if (footprints.length > 0) {
      const tex = createContactShadowTexture(64);
      registry.trackTexture(tex);
      trackedTextures.push(tex);
      const geometry = new THREE.PlaneGeometry(1, 1);
      geometry.rotateX(-Math.PI / 2);
      registry.trackGeometry(geometry);
      const material = new THREE.MeshBasicMaterial({
        name: 'v2_hero_contact_shadow',
        map: tex,
        color: 0x000000,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        toneMapped: false,
      });
      registry.trackMaterial(material);
      const blobs = new THREE.InstancedMesh(geometry, material, footprints.length);
      blobs.name = 'v2_hero_contact_shadows';
      blobs.renderOrder = 2;
      blobs.castShadow = false;
      blobs.receiveShadow = false;
      const m = new THREE.Matrix4();
      // Seat each blob on the walkable surface around the object (plaza paving can sit above an
      // object's buried base): cast down just outside the footprint, ignoring the object itself.
      const groundCandidates: THREE.Object3D[] = [];
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          if (mats.every((mat) => !mat.transparent)) {
            groundCandidates.push(mesh);
          }
        }
      });
      root.updateWorldMatrix(true, true);
      const raycaster = new THREE.Raycaster();
      const down = new THREE.Vector3(0, -1, 0);
      const surfaceYAt = (fp: HeroContactFootprint, source: THREE.Mesh | undefined): number => {
        let best = fp.groundY;
        for (const [dx, dz] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const) {
          const origin = root.localToWorld(
            new THREE.Vector3(
              fp.x + dx * (fp.halfX + 0.6),
              fp.groundY + 2.5,
              fp.z + dz * (fp.halfZ + 0.6),
            ),
          );
          raycaster.set(origin, down);
          raycaster.far = 3.5;
          const hit = raycaster
            .intersectObjects(groundCandidates, false)
            .find((h) => h.object !== source);
          if (hit) {
            const y = root.worldToLocal(hit.point.clone()).y;
            if (y <= fp.groundY + 1.2) {
              best = Math.max(best, y);
            }
          }
        }
        return best;
      };
      footprints.forEach((fp, i) => {
        const sx = Math.max(1.2, fp.halfX * 2 + 1.8);
        const sz = Math.max(1.2, fp.halfZ * 2 + 1.8);
        const surfaceY = surfaceYAt(fp, footprintSources[i]);
        m.makeScale(sx, 1, sz).setPosition(fp.x, surfaceY + 0.03, fp.z);
        blobs.setMatrixAt(i, m);
      });
      blobs.instanceMatrix.needsUpdate = true;
      root.add(blobs);
      contactShadows = blobs;
      fixupGeometries.push(geometry);
      fixupMaterials.push(material);
    }
  }

  let disposed = false;

  const updateSolarAltitude = (solarAltitudeDeg: number): void => {
    if (disposed || !Number.isFinite(solarAltitudeDeg)) {
      return;
    }
    // 0 in bright midday (>= 12°), 1 at night (<= -6°), smooth through sunset & blue hour.
    const twilightNight = 1 - smoothstep(-6, 12, solarAltitudeDeg);
    const lightRamp = 1 - smoothstep(-5, 4, solarAltitudeDeg);
    for (const entry of accentLights) {
      entry.light.intensity = entry.nightIntensity * lightRamp;
    }

    for (const driver of solarDrivers) {
      switch (driver.kind) {
        case 'asphalt': {
          driver.material.roughness = lerp(
            driver.baseRoughness,
            driver.nightRoughness,
            twilightNight,
          );
          driver.material.envMapIntensity = lerp(
            driver.dayEnvIntensity,
            driver.nightEnvIntensity,
            twilightNight,
          );
          break;
        }
        case 'underpass_concrete': {
          driver.material.envMapIntensity = lerp(
            driver.dayEnvIntensity,
            driver.nightEnvIntensity,
            twilightNight,
          );
          break;
        }
        case 'glass': {
          driver.material.envMapIntensity = lerp(
            driver.dayEnvIntensity,
            driver.nightEnvIntensity,
            twilightNight,
          );
          driver.material.emissiveIntensity = evaluateEmissiveCurve(
            solarAltitudeDeg,
            driver.dayEmissiveIntensity,
            driver.sunsetEmissiveIntensity,
            driver.blueHourEmissiveIntensity,
            driver.nightEmissiveIntensity,
          );
          break;
        }
        case 'emissive': {
          driver.material.emissiveIntensity = evaluateEmissiveCurve(
            solarAltitudeDeg,
            driver.dayEmissiveIntensity,
            driver.sunsetEmissiveIntensity,
            driver.blueHourEmissiveIntensity,
            driver.nightEmissiveIntensity,
          );
          break;
        }
      }
    }
  };

  updateSolarAltitude(context.initialSolarAltitudeDeg ?? 35);

  const summary: HeroPbrUpgradeSummary = Object.freeze({
    dioramaId,
    upgradedMaterials,
    preservedDynamicSlots,
    preservedBakedTextures,
    synthesizedUvGeometries: synthesizedUvGeometries.length,
    trackedTextures: trackedTextures.length,
    categoryCounts: Object.freeze({ ...categoryCounts }),
  });

  return {
    summary,
    updateSolarAltitude,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const snap of snapshots) {
        restoreSnapshot(snap);
      }
      for (const s of shadowSnapshot) {
        s.mesh.castShadow = s.cast;
        s.mesh.receiveShadow = s.receive;
      }
      for (const geom of synthesizedUvGeometries) {
        geom.deleteAttribute('uv');
      }
      contactShadows?.removeFromParent();
      contactShadows = null;
      for (const swap of meshSwaps) {
        swap.mesh.geometry = swap.geometry;
        swap.mesh.material = swap.material;
      }
      meshSwaps.length = 0;
      for (const geom of fixupGeometries) {
        registry.untrackAndDisposeGeometry(geom);
      }
      fixupGeometries.length = 0;
      for (const mat of fixupMaterials) {
        registry.untrackAndDisposeMaterial(mat);
      }
      fixupMaterials.length = 0;
      for (const entry of accentLights) {
        entry.light.removeFromParent();
      }
      accentLights.length = 0;
      for (const tex of trackedTextures) {
        registry.untrackAndDisposeTexture(tex);
      }
      trackedTextures.length = 0;
      detailCache.clear();
      glassNormalMap = null;
      solarDrivers.length = 0;
      snapshots.length = 0;
      shadowSnapshot.length = 0;
      synthesizedUvGeometries.length = 0;
    },
  };
}
