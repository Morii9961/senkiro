import type { OpeningSide } from '@senkiro/contracts';
import { e235Assets, e235Formation } from '@senkiro/rail-3d-assets';
import type { CarPose, E235Pose } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';

export type E235LodLevel = 0 | 1 | 2;

export interface E235TemplateSet {
  readonly sourceKind: 'glb_draco' | 'parametric_fallback';
  readonly leadLod0: THREE.Object3D;
  readonly leadLod1: THREE.Object3D;
  readonly midLod0: THREE.Object3D;
  readonly midLod0Car10Side: THREE.Object3D | null;
  readonly midLod1: THREE.Object3D;
  readonly midLod1Car10Side: THREE.Object3D | null;
  readonly consistLod2: THREE.Object3D;
  readonly cabinBay: THREE.Object3D;
}

export interface DoorLeafBinding {
  readonly node: THREE.Object3D;
  readonly localSide: 'L' | 'R';
  readonly doorIndex: 1 | 2 | 3 | 4;
  readonly leaf: 'a' | 'b';
  readonly baseClosedX: number;
  readonly slideX: number;
}

export interface AssembledE235Car {
  readonly carNumber: number;
  readonly orderIndex: number;
  readonly isLead: boolean;
  readonly isTail: boolean;
  readonly yawOffsetRad: 0 | typeof Math.PI;
  readonly root: THREE.Group;
  readonly lod0Group: THREE.Object3D;
  readonly lod1Group: THREE.Object3D;
  readonly doors: readonly DoorLeafBinding[];
  readonly exteriorGlassMeshes: readonly THREE.Mesh[];
  readonly pantographMain: THREE.Object3D | null;
  readonly pantographReserve: THREE.Object3D | null;
  readonly headLamps: readonly THREE.Object3D[];
  readonly tailLamps: readonly THREE.Object3D[];
  readonly wheelsets: readonly THREE.Object3D[];
  readonly sideStandardVisible: boolean;
  readonly sideCar10Visible: boolean;
}

export interface E235AssetLoaderOptions {
  readonly baseUrl: string;
  readonly dracoDecoderPath?: string;
}

const DOOR_NAME_RE = /^door_([LR])([1-4])_([ab])$/;
const FLIP_Y_QUAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

/** Soft warm-white Tokyo Yamanote Line saloon lighting tint (~3900K) for night/blue_hour windows. */
export const E235_CABIN_WINDOW_GLOW_HEX = 0xffe8c2;
/** Peak exterior window emissive intensity at night (below bloom threshold 1.0, AgX-safe). */
export const E235_CABIN_WINDOW_NIGHT_EMISSIVE = 0.28;

function buildSharedMaterialPalette(
  registry: GpuResourceRegistry,
): ReadonlyMap<string, THREE.MeshStandardMaterial> {
  const specs: ReadonlyArray<readonly [string, THREE.MeshStandardMaterialParameters]> = [
    ['mat_e235_stainless_body', { color: 0xd4d9df, metalness: 0.78, roughness: 0.28 }],
    ['mat_e235_stainless_matte', { color: 0xbcc2c9, metalness: 0.55, roughness: 0.45 }],
    ['mat_e235_cab_mask_black', { color: 0x1d2025, metalness: 0.2, roughness: 0.35 }],
    ['mat_e235_roof_grey', { color: 0x7a7e82, metalness: 0.1, roughness: 0.78 }],
    ['mat_e235_bogie_dark', { color: 0x2a2d32, metalness: 0.4, roughness: 0.65 }],
    ['mat_e235_yamanote_green', { color: 0x80c342, metalness: 0.15, roughness: 0.42 }],
    ['mat_e235_wheel_steel', { color: 0x45494f, metalness: 0.85, roughness: 0.32 }],
    ['mat_e235_rubber_seal', { color: 0x202226, metalness: 0.0, roughness: 0.85 }],
    [
      'mat_e235_glass_ext',
      {
        color: 0x1b2b34,
        metalness: 0.1,
        roughness: 0.08,
        transparent: true,
        opacity: 0.68,
      },
    ],
    ['mat_e235_hvac_shell', { color: 0xc2c6cb, metalness: 0.3, roughness: 0.55 }],
    ['mat_e235_skirt_silver', { color: 0x9fa5ad, metalness: 0.65, roughness: 0.38 }],
    [
      'mat_e235_lamp_head',
      { color: 0xfff6e0, emissive: 0xfff4d6, emissiveIntensity: 0.6, roughness: 0.2 },
    ],
    [
      'mat_e235_lamp_tail',
      { color: 0xd92828, emissive: 0xff2222, emissiveIntensity: 0.5, roughness: 0.25 },
    ],
    [
      'mat_e235_led_dest',
      { color: 0x181c20, emissive: 0x80c342, emissiveIntensity: 0.85, roughness: 0.35 },
    ],
    // Cabin bay materials
    ['mat_cabin_wall_ivory', { color: 0xdcd9d0, metalness: 0.05, roughness: 0.68 }],
    ['mat_cabin_pole_steel', { color: 0xcfd4da, metalness: 0.82, roughness: 0.24 }],
    [
      'mat_cabin_light_emissive',
      { color: 0xf7f5ee, emissive: 0xfff6e8, emissiveIntensity: 0.75, roughness: 0.3 },
    ],
    ['mat_cabin_floor_grey', { color: 0x676b70, metalness: 0.05, roughness: 0.82 }],
    [
      'mat_cabin_glass_inner',
      {
        color: 0xdbe7ee,
        metalness: 0.05,
        roughness: 0.08,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        depthTest: true,
        side: THREE.FrontSide,
      },
    ],
    ['mat_cabin_seat_fabric', { color: 0x5c8a36, metalness: 0.0, roughness: 0.88 }],
    ['mat_cabin_strap_green', { color: 0x7fb62e, metalness: 0.05, roughness: 0.6 }],
    [
      'mat_cabin_sign_screen',
      { color: 0x1a1e24, emissive: 0xdce6e0, emissiveIntensity: 0.55, roughness: 0.35 },
    ],
  ];

  const map = new Map<string, THREE.MeshStandardMaterial>();
  for (const [name, params] of specs) {
    const mat = registry.trackMaterial(new THREE.MeshStandardMaterial({ ...params, name }));
    map.set(name, mat);
  }
  return map;
}

function makeFallbackCarTemplate(
  kind: 'lead' | 'mid',
  lod: 0 | 1,
  mats: ReadonlyMap<string, THREE.MeshStandardMaterial>,
  registry: GpuResourceRegistry,
): { readonly root: THREE.Group; readonly car10Side: THREE.Object3D | null } {
  const root = new THREE.Group();
  root.name = `e235_${kind}_lod${lod}`;
  const bodyLen = kind === 'lead' ? 19.57 : 19.5;
  const bodyMat = mats.get('mat_e235_stainless_body');
  const greenMat = mats.get('mat_e235_yamanote_green');
  const glassMat = mats.get('mat_e235_glass_ext');
  const bogieMat = mats.get('mat_e235_bogie_dark');
  const wheelMat = mats.get('mat_e235_wheel_steel');
  const hvacMat = mats.get('mat_e235_hvac_shell');
  const headMat = mats.get('mat_e235_lamp_head');
  const tailMat = mats.get('mat_e235_lamp_tail');
  const roofMat = mats.get('mat_e235_roof_grey');

  const bodyGeo = registry.trackGeometry(new THREE.BoxGeometry(bodyLen, 2.49, 2.95));
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'body_shell';
  bodyMesh.position.set(0, 1.13 + 2.49 * 0.5, 0);
  bodyMesh.castShadow = lod === 0;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  let car10Side: THREE.Object3D | null = null;
  if (kind === 'mid') {
    const sideGeo = registry.trackGeometry(new THREE.BoxGeometry(bodyLen * 0.96, 0.28, 2.97));
    const sideStd = new THREE.Mesh(sideGeo, greenMat);
    sideStd.name = 'side_standard';
    sideStd.position.set(0, 2.85, 0);
    root.add(sideStd);

    const side10Geo = registry.trackGeometry(new THREE.BoxGeometry(bodyLen * 0.96, 0.28, 2.97));
    const side10 = new THREE.Mesh(side10Geo, greenMat);
    side10.name = 'side_car10';
    side10.position.set(0, 2.85, 0);
    car10Side = side10;

    const pantoGeo = registry.trackGeometry(new THREE.BoxGeometry(1.4, 0.65, 1.6));
    const pantoMain = new THREE.Mesh(pantoGeo, roofMat);
    pantoMain.name = 'pantograph_main';
    pantoMain.position.set(5.2, 3.95, 0);
    root.add(pantoMain);

    const pantoRes = new THREE.Mesh(pantoGeo, roofMat);
    pantoRes.name = 'pantograph_reserve';
    pantoRes.position.set(-5.2, 3.95, 0);
    root.add(pantoRes);
  }

  if (lod === 0) {
    // Exterior glass strips (hidden when cabin bay is active in side_window camera)
    const glassGeo = registry.trackGeometry(new THREE.BoxGeometry(bodyLen * 0.88, 1.02, 2.96));
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.name = 'exterior_glass_strip';
    glassMesh.position.set(0, 2.38, 0);
    root.add(glassMesh);

    const hvacGeo = registry.trackGeometry(new THREE.BoxGeometry(5.2, 0.416, 1.85));
    const hvac = new THREE.Mesh(hvacGeo, hvacMat);
    hvac.name = 'hvac_au737_center';
    hvac.position.set(0, 3.62 + 0.208, 0);
    root.add(hvac);

    // Bogies & wheelsets at ±6.9 m (exact E235 bogieCenterDistanceMm = 13800)
    const bogieGeo = registry.trackGeometry(new THREE.BoxGeometry(2.6, 0.55, 2.1));
    const wheelGeo = registry.trackGeometry(new THREE.CylinderGeometry(0.43, 0.43, 1.35, 12));
    wheelGeo.rotateX(Math.PI / 2);
    for (const [bName, bx] of [
      ['bogie_front', 6.9],
      ['bogie_rear', -6.9],
    ] as const) {
      const bogie = new THREE.Group();
      bogie.name = bName;
      bogie.position.set(bx, 0, 0);
      const frameMesh = new THREE.Mesh(bogieGeo, bogieMat);
      frameMesh.position.set(0, 0.52, 0);
      bogie.add(frameMesh);
      for (const [wName, wx] of [
        ['wheelset_1', 1.05],
        ['wheelset_2', -1.05],
      ] as const) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.name = wName;
        wheel.position.set(wx, 0.43, 0);
        bogie.add(wheel);
      }
      root.add(bogie);
    }

    // Doors group with exact E235 door centers & extras.slideX (+/- 0.65 m)
    const doorsGroup = new THREE.Group();
    doorsGroup.name = 'doors_group';
    const centersMm = kind === 'lead' ? [6720, 2470, -2470, -7410] : [7410, 2470, -2470, -7410];
    const leafGeo = registry.trackGeometry(new THREE.BoxGeometry(0.65, 1.86, 0.04));

    for (const side of ['L', 'R'] as const) {
      const z = (side === 'L' ? -1 : 1) * 1.435;
      for (let i = 0; i < centersMm.length; i += 1) {
        const cx = (centersMm[i] ?? 0) / 1000;
        for (const leaf of ['a', 'b'] as const) {
          const dir = leaf === 'a' ? 1 : -1;
          const doorMesh = new THREE.Mesh(leafGeo, bodyMat);
          doorMesh.name = `door_${side}${i + 1}_${leaf}`;
          doorMesh.position.set(cx + dir * 0.325, 1.13 + 0.93, z);
          doorMesh.userData = { slideX: dir * e235Formation.doorMotion.leafADeltaM };
          doorsGroup.add(doorMesh);
        }
      }
    }
    root.add(doorsGroup);

    if (kind === 'lead') {
      const lampGeo = registry.trackGeometry(new THREE.BoxGeometry(0.18, 0.16, 0.1));
      for (const [name, z, mat] of [
        ['light_head_L', -0.95, headMat],
        ['light_head_R', 0.95, headMat],
        ['light_tail_L', -0.95, tailMat],
        ['light_tail_R', 0.95, tailMat],
      ] as const) {
        const lamp = new THREE.Mesh(lampGeo, mat);
        lamp.name = name;
        lamp.position.set(9.82, 3.05, z);
        root.add(lamp);
      }
    }
  }

  return { root, car10Side };
}

function makeFallbackCabinBayTemplate(
  mats: ReadonlyMap<string, THREE.MeshStandardMaterial>,
  registry: GpuResourceRegistry,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'e235_cabin_bay';
  const bayRoot = new THREE.Group();
  bayRoot.name = 'cabin_bay_root';
  root.add(bayRoot);

  const wallMat = mats.get('mat_cabin_wall_ivory');
  const floorMat = mats.get('mat_cabin_floor_grey');
  const glassMat = mats.get('mat_cabin_glass_inner');
  const lightMat = mats.get('mat_cabin_light_emissive');
  const seatMat = mats.get('mat_cabin_seat_fabric');
  const strapMat = mats.get('mat_cabin_strap_green');
  const signMat = mats.get('mat_cabin_sign_screen');

  // Floor & ceiling inside X ∈ [-3.6, +3.6]
  const floorGeo = registry.trackGeometry(new THREE.BoxGeometry(7.2, 0.08, 2.8));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'cabin_floor';
  floor.position.set(0, 1.09, 0);
  bayRoot.add(floor);

  const lightsGeo = registry.trackGeometry(new THREE.BoxGeometry(7.0, 0.08, 0.45));
  const lights = new THREE.Mesh(lightsGeo, lightMat);
  lights.name = 'cabin_ceiling_lights';
  lights.position.set(0, 3.33, 0);
  bayRoot.add(lights);

  // End bulkheads at X = ±3.60 m to prevent exterior void bleed within 54° FOV
  const bulkheadGeo = registry.trackGeometry(new THREE.BoxGeometry(0.06, 2.28, 2.8));
  for (const [name, x] of [
    ['cabin_bulkhead_front', 3.57],
    ['cabin_bulkhead_rear', -3.57],
  ] as const) {
    const bulkhead = new THREE.Mesh(bulkheadGeo, wallMat);
    bulkhead.name = name;
    bulkhead.position.set(x, 2.23, 0);
    bayRoot.add(bulkhead);
  }

  // Side walls (lower wainscot + header) leaving central bay_2_3 window open
  const wainscotGeo = registry.trackGeometry(new THREE.BoxGeometry(7.2, 0.82, 0.08));
  for (const [name, z] of [
    ['cabin_wall_L', -1.36],
    ['cabin_wall_R', 1.36],
  ] as const) {
    const wall = new THREE.Mesh(wainscotGeo, wallMat);
    wall.name = name;
    wall.position.set(0, 1.5, z);
    bayRoot.add(wall);
  }

  // Single-layer inner cabin window panes (explicit depthWrite:false, renderOrder:10 applied by controller)
  const innerGlassGeo = registry.trackGeometry(new THREE.PlaneGeometry(3.4, 1.04));
  const glassL = new THREE.Mesh(innerGlassGeo, glassMat);
  glassL.name = 'cabin_glass_inner_L';
  glassL.position.set(0, 2.43, -1.34);
  bayRoot.add(glassL);

  const glassR = new THREE.Mesh(innerGlassGeo, glassMat);
  glassR.name = 'cabin_glass_inner_R';
  glassR.position.set(0, 2.43, 1.34);
  glassR.rotation.y = Math.PI;
  bayRoot.add(glassR);

  const seatGeo = registry.trackGeometry(new THREE.BoxGeometry(3.1, 0.45, 0.5));
  const seats = new THREE.Mesh(seatGeo, seatMat);
  seats.name = 'cabin_seats_and_poles';
  seats.position.set(0, 1.48, -1.05);
  bayRoot.add(seats);

  const strapGeo = registry.trackGeometry(new THREE.TorusGeometry(0.055, 0.012, 8, 12));
  const straps = new THREE.InstancedMesh(strapGeo, strapMat, 10);
  straps.name = 'cabin_straps_instanced';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 10; i += 1) {
    const side = i < 5 ? -0.78 : 0.78;
    const x = -1.6 + (i % 5) * 0.8;
    dummy.position.set(x, 2.72, side);
    dummy.updateMatrix();
    straps.setMatrixAt(i, dummy.matrix);
  }
  straps.instanceMatrix.needsUpdate = true;
  bayRoot.add(straps);

  const screenGeo = registry.trackGeometry(new THREE.PlaneGeometry(0.45, 0.22));
  for (const [name, z] of [
    ['cabin_sign_screen_L', -1.31],
    ['cabin_sign_screen_R', 1.31],
  ] as const) {
    const screen = new THREE.Mesh(screenGeo, signMat);
    screen.name = name;
    screen.position.set(2.47, 3.04, z);
    bayRoot.add(screen);
  }

  // Cabin inner door leaves for D2 (+2.47 m) and D3 (-2.47 m)
  const doorGeo = registry.trackGeometry(new THREE.BoxGeometry(0.65, 1.86, 0.03));
  for (const side of ['L', 'R'] as const) {
    const z = side === 'L' ? -1.33 : 1.33;
    for (const [doorIdx, cx] of [
      [2, 2.47],
      [3, -2.47],
    ] as const) {
      for (const leaf of ['a', 'b'] as const) {
        const dir = leaf === 'a' ? 1 : -1;
        const mesh = new THREE.Mesh(doorGeo, wallMat);
        mesh.name = `cabin_door_${side}${doorIdx}_${leaf}`;
        mesh.position.set(cx + dir * 0.325, 1.13 + 0.93, z);
        mesh.userData = { slideX: dir * e235Formation.doorMotion.leafADeltaM };
        bayRoot.add(mesh);
      }
    }
  }

  return root;
}

export function createE235FallbackTemplates(registry: GpuResourceRegistry): E235TemplateSet {
  const mats = buildSharedMaterialPalette(registry);
  const lead0 = makeFallbackCarTemplate('lead', 0, mats, registry);
  const lead1 = makeFallbackCarTemplate('lead', 1, mats, registry);
  const mid0 = makeFallbackCarTemplate('mid', 0, mats, registry);
  const mid1 = makeFallbackCarTemplate('mid', 1, mats, registry);

  const consistLod2 = new THREE.Group();
  consistLod2.name = 'e235_consist_lod2';
  const lod2Geo = registry.trackGeometry(new THREE.BoxGeometry(19.5, 2.5, 2.95));
  const bodyMat = mats.get('mat_e235_stainless_body');
  const lod2Inst = new THREE.InstancedMesh(lod2Geo, bodyMat, 11);
  lod2Inst.name = 'e235_consist_lod2_instanced';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 11; i += 1) {
    dummy.position.set((i - 5) * 20, 2.38, 0);
    dummy.updateMatrix();
    lod2Inst.setMatrixAt(i, dummy.matrix);
  }
  lod2Inst.instanceMatrix.needsUpdate = true;
  consistLod2.add(lod2Inst);

  const cabinBay = makeFallbackCabinBayTemplate(mats, registry);

  return {
    sourceKind: 'parametric_fallback',
    leadLod0: lead0.root,
    leadLod1: lead1.root,
    midLod0: mid0.root,
    midLod0Car10Side: mid0.car10Side,
    midLod1: mid1.root,
    midLod1Car10Side: mid1.car10Side,
    consistLod2,
    cabinBay,
  };
}

/**
 * Lazy-load real Draco-compressed E235 R1 GLB assets from @senkiro/rail-3d-assets.
 * Falls back cleanly to parametric templates if any GLB fails (404 / Draco error).
 */
export async function loadE235GltfTemplates(
  registry: GpuResourceRegistry,
  options: E235AssetLoaderOptions,
): Promise<E235TemplateSet> {
  const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/loaders/DRACOLoader.js'),
  ]);

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(options.dracoDecoderPath ?? '/draco/gltf/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const base = options.baseUrl.endsWith('/') ? options.baseUrl : `${options.baseUrl}/`;
  const loadOne = (glbPath: string) => gltfLoader.loadAsync(`${base}${glbPath}`);

  try {
    const [lead0, lead1, mid0, mid1, lod2, cabin] = await Promise.all([
      loadOne(e235Assets.leadLod0.glbPath),
      loadOne(e235Assets.leadLod1.glbPath),
      loadOne(e235Assets.midLod0.glbPath),
      loadOne(e235Assets.midLod1.glbPath),
      loadOne(e235Assets.consistLod2.glbPath),
      loadOne(e235Assets.cabinBay.glbPath),
    ]);

    const sharedMaterials = new Map<string, THREE.Material>();
    const deduplicateMaterials = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        const mesh = child as Partial<THREE.Mesh>;
        if (!mesh.material) {
          return;
        }
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const existing = m.name ? sharedMaterials.get(m.name) : undefined;
            if (existing) {
              m.dispose();
              return existing;
            }
            if (m.name) {
              sharedMaterials.set(m.name, m);
            }
            return m;
          });
        } else {
          const m = mesh.material;
          const existing = m.name ? sharedMaterials.get(m.name) : undefined;
          if (existing) {
            m.dispose();
            mesh.material = existing;
          } else if (m.name) {
            sharedMaterials.set(m.name, m);
          }
        }
      });
      registry.trackObject3D(obj);
    };

    const extractCar10Side = (scenes: THREE.Group[]): THREE.Object3D | null => {
      const scene1 = scenes[1];
      if (!scene1) {
        return null;
      }
      const side10 = scene1.getObjectByName('side_car10');
      return side10 ?? null;
    };

    const mid0Car10 = extractCar10Side(mid0.scenes);
    const mid1Car10 = extractCar10Side(mid1.scenes);

    for (const root of [
      lead0.scene,
      lead1.scene,
      mid0.scene,
      mid1.scene,
      lod2.scene,
      cabin.scene,
    ]) {
      deduplicateMaterials(root);
    }
    if (mid0Car10) {
      deduplicateMaterials(mid0Car10);
    }
    if (mid1Car10) {
      deduplicateMaterials(mid1Car10);
    }

    return {
      sourceKind: 'glb_draco',
      leadLod0: lead0.scene,
      leadLod1: lead1.scene,
      midLod0: mid0.scene,
      midLod0Car10Side: mid0Car10,
      midLod1: mid1.scene,
      midLod1Car10Side: mid1Car10,
      consistLod2: lod2.scene,
      cabinBay: cabin.scene,
    };
  } finally {
    dracoLoader.dispose();
  }
}

function swapCar10SidePanel(
  carRoot: THREE.Object3D,
  car10SideTemplate: THREE.Object3D | null,
): {
  readonly sideStandardVisible: boolean;
  readonly sideCar10Visible: boolean;
} {
  const std = carRoot.getObjectByName('side_standard');
  if (std) {
    std.visible = false;
  }
  const existingCar10 = carRoot.getObjectByName('side_car10');
  if (existingCar10) {
    existingCar10.visible = true;
    return { sideStandardVisible: false, sideCar10Visible: true };
  }
  if (car10SideTemplate) {
    const cloned = car10SideTemplate.clone(true);
    cloned.visible = true;
    carRoot.add(cloned);
    return { sideStandardVisible: false, sideCar10Visible: true };
  }
  return { sideStandardVisible: Boolean(std?.visible), sideCar10Visible: false };
}

function collectExteriorGlassMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.material) {
      return;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => m.name === 'mat_e235_glass_ext')) {
      found.push(mesh as THREE.Mesh);
    }
  });
  return found;
}

/**
 * Assembles the full 11-car JR East E235-0 inner-loop consist (cars 11 -> 1)
 * honoring every frozen W1-S3 / W0-S3 asset contract rule:
 * - Car 1 rotated around Y by π with mirrored local door side selection
 * - Car 10 swaps side_standard with scenes[1] side_car10 and shifts LOD0 D1 doors by -0.69 m
 * - Pantograph main on cars 3/6/9, reserve on car 6
 * - Headlamps on car 11, taillamps on car 1
 * - Door animation strictly baseClosedX + extras.slideX * openRatio gated by doorSyncAllowed
 */
export class E235ConsistRenderer {
  readonly root = new THREE.Group();
  readonly cars: readonly AssembledE235Car[];
  readonly lod2Group: THREE.Object3D;
  private activeLod: E235LodLevel = 0;
  private currentDoorRatio = 0;
  private currentDoorSyncAllowed = false;
  private currentOpeningSide: OpeningSide = 'unknown';
  private doorsSyncedOnce = false;
  private readonly headLampMaterials: readonly THREE.MeshStandardMaterial[];
  private readonly tailLampMaterials: readonly THREE.MeshStandardMaterial[];
  private readonly exteriorGlassMaterials: readonly THREE.MeshStandardMaterial[];
  private lastHeadlightEmissive = Number.NaN;
  private lastTaillightEmissive = Number.NaN;
  private lastWindowEmissive = Number.NaN;
  private readonly tmpBasis = new THREE.Matrix4();
  private readonly tmpXAxis = new THREE.Vector3();
  private readonly tmpYAxis = new THREE.Vector3();
  private readonly tmpZAxis = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpCarCenter = new THREE.Vector3();
  private readonly tmpCarSurfaceDists = new Float64Array(
    e235Formation.carsFrontToRearInnerLoop.length,
  );
  private readonly tmpProjScreen = new THREE.Matrix4();
  private readonly tmpFrustum = new THREE.Frustum();

  constructor(
    private readonly templates: E235TemplateSet,
    private readonly registry: GpuResourceRegistry,
  ) {
    this.root.name = 'senkiro_e235_consist';
    const assembled: AssembledE235Car[] = [];

    for (const spec of e235Formation.carsFrontToRearInnerLoop) {
      const isLead = spec.carNumber === 11;
      const isTail = spec.carNumber === 1;
      const isEndCar = isLead || isTail;

      const carRoot = new THREE.Group();
      carRoot.name = `e235_car_${spec.carNumber}`;

      const lod0Group = (isEndCar ? templates.leadLod0 : templates.midLod0).clone(true);
      lod0Group.name = `e235_car_${spec.carNumber}_lod0`;
      const lod1Group = (isEndCar ? templates.leadLod1 : templates.midLod1).clone(true);
      lod1Group.name = `e235_car_${spec.carNumber}_lod1`;
      lod1Group.visible = false;

      // Car 10 special panel swap: scenes[1] side_car10 replaces side_standard
      let sideStandardVisible = !isEndCar;
      let sideCar10Visible = false;
      if (spec.carNumber === 10) {
        const swap0 = swapCar10SidePanel(lod0Group, templates.midLod0Car10Side);
        swapCar10SidePanel(lod1Group, templates.midLod1Car10Side);
        sideStandardVisible = swap0.sideStandardVisible;
        sideCar10Visible = swap0.sideCar10Visible;
      } else {
        for (const group of [lod0Group, lod1Group]) {
          const side10 = group.getObjectByName('side_car10');
          if (side10) {
            side10.visible = false;
          }
        }
      }

      // Pantograph visibility per e235Formation (main: 3, 6, 9; reserve: 6)
      let pantographMain: THREE.Object3D | null = null;
      let pantographReserve: THREE.Object3D | null = null;
      for (const group of [lod0Group, lod1Group]) {
        const pm = group.getObjectByName('pantograph_main') ?? null;
        if (pm) {
          pm.visible = spec.pantographs.main;
          if (group === lod0Group) {
            pantographMain = pm;
          }
        }
        const pr = group.getObjectByName('pantograph_reserve') ?? null;
        if (pr) {
          pr.visible = spec.pantographs.reserve;
          if (group === lod0Group) {
            pantographReserve = pr;
          }
        }
      }

      // Headlights (Car 11) and Taillights (Car 1)
      const headLamps: THREE.Object3D[] = [];
      const tailLamps: THREE.Object3D[] = [];
      if (isEndCar) {
        for (const name of ['light_head_L', 'light_head_R']) {
          const obj = lod0Group.getObjectByName(name);
          if (obj) {
            obj.visible = isLead;
            headLamps.push(obj);
          }
        }
        for (const name of ['light_tail_L', 'light_tail_R']) {
          const obj = lod0Group.getObjectByName(name);
          if (obj) {
            obj.visible = isTail;
            tailLamps.push(obj);
          }
        }
      }

      // Door leaf bindings & Car 10 LOD0 D1 closed position shift (-0.69 m)
      const doors: DoorLeafBinding[] = [];
      const wheelsets: THREE.Object3D[] = [];
      lod0Group.traverse((obj) => {
        if (obj.name.startsWith('wheelset_')) {
          wheelsets.push(obj);
        }
        const match = DOOR_NAME_RE.exec(obj.name);
        if (!match) {
          return;
        }
        const localSide = match[1] as 'L' | 'R';
        const doorIndex = Number(match[2]) as 1 | 2 | 3 | 4;
        const leaf = match[3] as 'a' | 'b';
        if (spec.carNumber === 10 && doorIndex === 1) {
          obj.position.x += spec.door1DeltaXM; // -0.69 m per e235Formation
        }
        const defaultSlide =
          leaf === 'a'
            ? e235Formation.doorMotion.leafADeltaM
            : e235Formation.doorMotion.leafBDeltaM;
        const extrasSlide =
          typeof obj.userData.slideX === 'number' ? obj.userData.slideX : defaultSlide;

        doors.push({
          node: obj,
          localSide,
          doorIndex,
          leaf,
          baseClosedX: obj.position.x,
          slideX: extrasSlide,
        });
      });

      const exteriorGlassMeshes = collectExteriorGlassMeshes(lod0Group);

      carRoot.add(lod0Group);
      carRoot.add(lod1Group);
      this.root.add(carRoot);

      assembled.push({
        carNumber: spec.carNumber,
        orderIndex: spec.orderIndex,
        isLead,
        isTail,
        yawOffsetRad: spec.yawOffsetRad,
        root: carRoot,
        lod0Group,
        lod1Group,
        doors,
        exteriorGlassMeshes,
        pantographMain,
        pantographReserve,
        headLamps,
        tailLamps,
        wheelsets,
        sideStandardVisible,
        sideCar10Visible,
      });
    }

    this.cars = assembled;
    this.lod2Group = templates.consistLod2.clone(true);
    this.lod2Group.name = 'e235_consist_lod2_active';
    this.lod2Group.visible = false;
    this.root.add(this.lod2Group);

    // Cache lighting-controlled materials once to avoid traversing the 11-car graph every frame.
    const headSet = new Set<THREE.MeshStandardMaterial>();
    const tailSet = new Set<THREE.MeshStandardMaterial>();
    const glassSet = new Set<THREE.MeshStandardMaterial>();
    this.root.traverse((obj) => {
      const mesh = obj as Partial<THREE.Mesh>;
      if (!mesh.isMesh || !mesh.material) {
        return;
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.name === 'mat_e235_lamp_head') {
            headSet.add(m);
          } else if (m.name === 'mat_e235_lamp_tail') {
            tailSet.add(m);
          } else if (m.name === 'mat_e235_glass_ext') {
            glassSet.add(m);
          }
        }
      }
    });
    this.headLampMaterials = [...headSet];
    this.tailLampMaterials = [...tailSet];
    this.exteriorGlassMaterials = [...glassSet];

    // Freeze static local matrices across all car sub-nodes; dynamic transforms (car roots,
    // active wheelsets, moving doors) update explicitly in applyPose/applyDoors.
    this.root.updateMatrixWorld(true);
    this.root.matrixAutoUpdate = false;
    this.root.traverse((obj) => {
      if (obj !== this.root) {
        obj.matrixAutoUpdate = false;
      }
    });
  }

  private static propagateMatrixWorld(node: THREE.Object3D, parentWorld: THREE.Matrix4): void {
    node.matrixWorld.multiplyMatrices(parentWorld, node.matrix);
    const children = node.children;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i] as THREE.Object3D;
      if (child.visible) {
        E235ConsistRenderer.propagateMatrixWorld(child, node.matrixWorld);
      }
    }
  }

  get templateSourceKind(): 'glb_draco' | 'parametric_fallback' {
    return this.templates.sourceKind;
  }

  get lodLevel(): E235LodLevel {
    return this.activeLod;
  }

  get doorOpenRatio(): number {
    return this.currentDoorRatio;
  }

  get doorSyncAllowed(): boolean {
    return this.currentDoorSyncAllowed;
  }

  getCar(carNumber: number): AssembledE235Car | undefined {
    return this.cars.find((car) => car.carNumber === carNumber);
  }

  /**
   * Apply real double-precision CarPose from @senkiro/rail-3d-core solveE235Pose().
   * Car 1 rotates around Y by π (modelYawOffsetRad) while keeping its world center and rail alignment.
   * Uses per-car distance LOD matching e235Assets.*.lodDistancesM ([0, 20] LOD0, [20, 100] LOD1,
   * > 100 m full-consist LOD2) to keep full-corridor draw calls strictly within <= 400.
   */
  applyPose(
    pose: E235Pose,
    cameraWorldPos?: THREE.Vector3,
    forceLod0CarNumber?: number | null,
    cullCamera?: THREE.Camera,
  ): void {
    const basis = this.tmpBasis;
    const xAxis = this.tmpXAxis;
    const yAxis = this.tmpYAxis;
    const zAxis = this.tmpZAxis;
    const quat = this.tmpQuat;
    const wheelAngle = -(pose.leadCouplerSM / (e235Formation.wheelDiameterMm / 2000));
    const carCenterVec = this.tmpCarCenter;

    let frustumPlanes: readonly THREE.Plane[] | null = null;
    if (cullCamera) {
      this.tmpProjScreen.multiplyMatrices(
        cullCamera.projectionMatrix,
        cullCamera.matrixWorldInverse,
      );
      this.tmpFrustum.setFromProjectionMatrix(this.tmpProjScreen);
      frustumPlanes = this.tmpFrustum.planes;
    }

    const lod0MaxDistM = e235Assets.midLod0.lodDistancesM[1]; // 20 m
    const lod1MaxDistM = e235Assets.midLod1.lodDistancesM[1]; // 100 m
    const halfCarLengthM = e235Formation.couplerLengthMm / 2000; // 10 m

    let minCarSurfaceDist = 0;
    const carSurfaceDists = this.tmpCarSurfaceDists;
    if (cameraWorldPos) {
      minCarSurfaceDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < this.cars.length; i += 1) {
        const carPose: CarPose | undefined = pose.cars[i];
        if (!carPose) {
          carSurfaceDists[i] = Number.POSITIVE_INFINITY;
          continue;
        }
        carCenterVec.set(carPose.center.x, carPose.center.y, carPose.center.z);
        const surfaceDist = Math.max(0, cameraWorldPos.distanceTo(carCenterVec) - halfCarLengthM);
        carSurfaceDists[i] = surfaceDist;
        if (surfaceDist < minCarSurfaceDist) {
          minCarSurfaceDist = surfaceDist;
        }
      }
    }

    const useConsistLod2 =
      cameraWorldPos !== undefined &&
      forceLod0CarNumber === undefined &&
      minCarSurfaceDist > lod1MaxDistM;
    this.activeLod = useConsistLod2 ? 2 : minCarSurfaceDist > lod0MaxDistM ? 1 : 0;
    this.lod2Group.visible = useConsistLod2;

    for (let i = 0; i < this.cars.length; i += 1) {
      const car = this.cars[i];
      const carPose: CarPose | undefined = pose.cars[i];
      if (!car || !carPose) {
        continue;
      }

      if (useConsistLod2) {
        car.root.visible = false;
        car.lod0Group.visible = false;
        car.lod1Group.visible = false;
        continue;
      }

      // Per-car frustum culling skips off-screen car matrix propagation and Three.js projectObject traversal.
      if (frustumPlanes && car.carNumber !== forceLod0CarNumber) {
        const cx = carPose.center.x;
        const cy = carPose.center.y + 2.1;
        const cz = carPose.center.z;
        const negR = -11.8;
        let inFrustum = true;
        for (let p = 0; p < 6; p += 1) {
          const plane = frustumPlanes[p] as THREE.Plane;
          if (
            plane.normal.x * cx + plane.normal.y * cy + plane.normal.z * cz + plane.constant <
            negR
          ) {
            inFrustum = false;
            break;
          }
        }
        if (!inFrustum) {
          car.root.visible = false;
          continue;
        }
      }
      car.root.visible = true;

      car.root.position.set(carPose.center.x, carPose.center.y, carPose.center.z);
      xAxis.set(carPose.forward.x, carPose.forward.y, carPose.forward.z).normalize();
      yAxis.set(carPose.up.x, carPose.up.y, carPose.up.z).normalize();
      zAxis.set(carPose.right.x, carPose.right.y, carPose.right.z).normalize();
      basis.makeBasis(xAxis, yAxis, zAxis);
      quat.setFromRotationMatrix(basis);
      if (carPose.modelYawOffsetRad === Math.PI) {
        quat.multiply(FLIP_Y_QUAT);
      }
      car.root.quaternion.copy(quat);
      car.root.updateMatrix();
      car.root.matrixWorld.copy(car.root.matrix);

      const carDist = cameraWorldPos ? (carSurfaceDists[i] ?? 0) : 0;
      const showLod0 =
        cameraWorldPos === undefined ||
        car.carNumber === forceLod0CarNumber ||
        carDist <= lod0MaxDistM;
      car.lod0Group.visible = showLod0;
      car.lod1Group.visible = !showLod0;

      if (showLod0) {
        for (const wheelset of car.wheelsets) {
          wheelset.rotation.z = wheelAngle * (car.yawOffsetRad === Math.PI ? -1 : 1);
          wheelset.updateMatrix();
        }
      }
      const carChildren = car.root.children;
      for (let c = 0; c < carChildren.length; c += 1) {
        const child = carChildren[c] as THREE.Object3D;
        if (child.visible) {
          E235ConsistRenderer.propagateMatrixWorld(child, car.root.matrixWorld);
        }
      }
    }

    if (useConsistLod2 && pose.cars[5]) {
      const centerCar = pose.cars[5];
      this.lod2Group.position.set(centerCar.center.x, centerCar.center.y, centerCar.center.z);
      xAxis.set(centerCar.forward.x, centerCar.forward.y, centerCar.forward.z).normalize();
      yAxis.set(centerCar.up.x, centerCar.up.y, centerCar.up.z).normalize();
      zAxis.set(centerCar.right.x, centerCar.right.y, centerCar.right.z).normalize();
      basis.makeBasis(xAxis, yAxis, zAxis);
      this.lod2Group.quaternion.setFromRotationMatrix(basis);
      this.lod2Group.updateMatrix();
      E235ConsistRenderer.propagateMatrixWorld(this.lod2Group, this.root.matrixWorld);
    }
  }

  /**
   * Update all car doors strictly following:
   *   position.x = baseClosedX + extras.slideX * openRatio
   * Strictly gated by doorSyncAllowed (D3D-1). When false or openingSide === 'unknown',
   * doors stay locked closed (openRatio = 0).
   * Car 1 (yawOffsetRad === π) automatically flips local L/R so world opening side stays consistent.
   */
  applyDoors(
    openingSide: OpeningSide,
    requestedFraction: number,
    doorSyncAllowed: boolean,
  ): number {
    this.currentDoorSyncAllowed = doorSyncAllowed;
    const effectiveRatio =
      doorSyncAllowed && openingSide !== 'unknown'
        ? Math.max(0, Math.min(1, requestedFraction))
        : 0;
    if (
      this.doorsSyncedOnce &&
      effectiveRatio === this.currentDoorRatio &&
      (effectiveRatio === 0 || openingSide === this.currentOpeningSide)
    ) {
      this.currentOpeningSide = openingSide;
      return effectiveRatio;
    }
    this.currentOpeningSide = openingSide;
    this.currentDoorRatio = effectiveRatio;
    this.doorsSyncedOnce = true;

    for (const car of this.cars) {
      const reversed = car.yawOffsetRad === Math.PI;
      const activeLocalSide: 'L' | 'R' | null =
        effectiveRatio <= 0 || openingSide === 'unknown'
          ? null
          : openingSide === 'left'
            ? reversed
              ? 'R'
              : 'L'
            : reversed
              ? 'L'
              : 'R';

      for (const door of car.doors) {
        const ratio = activeLocalSide === door.localSide ? effectiveRatio : 0;
        door.node.position.x = door.baseClosedX + door.slideX * ratio;
        door.node.updateMatrix();
        if (door.node.parent) {
          door.node.matrixWorld.multiplyMatrices(door.node.parent.matrixWorld, door.node.matrix);
        }
      }
    }

    return effectiveRatio;
  }

  applyLighting(params: LightingLookbookParams): void {
    if (params.headlightEmissive !== this.lastHeadlightEmissive) {
      this.lastHeadlightEmissive = params.headlightEmissive;
      for (const m of this.headLampMaterials) {
        m.emissiveIntensity = params.headlightEmissive;
      }
    }
    if (params.taillightEmissive !== this.lastTaillightEmissive) {
      this.lastTaillightEmissive = params.taillightEmissive;
      for (const m of this.tailLampMaterials) {
        m.emissiveIntensity = params.taillightEmissive;
      }
    }
    const clampedWindow = Math.max(0, Math.min(1, params.windowEmissive));
    if (clampedWindow !== this.lastWindowEmissive) {
      this.lastWindowEmissive = clampedWindow;
      const glowIntensity = clampedWindow * E235_CABIN_WINDOW_NIGHT_EMISSIVE;
      for (const m of this.exteriorGlassMaterials) {
        if (glowIntensity > 0.001) {
          m.emissive.setHex(E235_CABIN_WINDOW_GLOW_HEX);
          m.emissiveIntensity = glowIntensity;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    }
  }

  setExteriorGlassVisible(carNumber: number, visible: boolean): void {
    const car = this.getCar(carNumber);
    if (!car) {
      return;
    }
    for (const glass of car.exteriorGlassMeshes) {
      glass.visible = visible;
    }
  }

  get openingSide(): OpeningSide {
    return this.currentOpeningSide;
  }

  dispose(): void {
    this.root.removeFromParent();
    // Shared geometries/materials are owned by GpuResourceRegistry and released on registry.disposeAll()
    void this.registry;
  }
}
