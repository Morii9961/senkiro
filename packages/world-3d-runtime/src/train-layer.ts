import {
  applyRailV4SunOcclusion,
  type CarPose,
  createSunOcclusionUniforms,
  DOOR_LEAF_NAMES,
  type DoorLeafName,
  type DoorLeafRest,
  type DoorSide,
  doorLeafRestsFromNodes,
  type SunOccluder,
  SunOcclusionTracker,
  TrainDoorDriver,
} from '@senkiro/world-3d-motion';
import {
  createClearcoatPaint,
  type GpuResourceRegistry,
  keepClearcoatOffMetal,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import {
  disposeTemplateGeometry,
  type MergedPart,
  type ModelSource,
  mergeByMaterial,
  mergePlainPaints,
  readSurfaceAttribute,
  requireNode,
  trackParts,
} from './glb-kit.ts';
import { applyLedDots } from './led-surface.ts';
import type { FleetPackRef } from './rail-alignment.ts';
import { DETAIL_LAYER } from './reflection-buffers.ts';
import { TrainDisplays } from './train-displays.ts';
import { consistIndexOfCar } from './train-run.ts';
import { TrainSigns } from './train-signs.ts';
import {
  applyWorldLighting,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

const INTERIOR_NODES = new Set([
  'saloon_benches',
  'tsurikawa',
  'luggage_racks',
  'saloon_ceiling',
  'cab_partition',
  'cab_sliding_door',
  'cab_partition_desk_seat',
  'cab_master_controller',
]);
const SCREEN_NODES = [
  'cab_mfd_left',
  'cab_mfd_right',
  'saloon_lcd_left',
  'saloon_lcd_right',
] as const;
type ScreenNode = (typeof SCREEN_NODES)[number];
/** All untextured paints and bare metals of a car, joined into one draw. */
const PAINT = 'senk-car-paint';
/** The outer green of the nose is recoloured in the driver's view, so it stays on its own. */
const NOSE_GREEN = 'mat_v3_green';
/** Destination signs baked into the models; the running train draws its own. */
const NOSE_SIGN = 'mat_v3_destination';
const SIDE_SIGN = 'mat_v3_side_led';
const SIGN_DOTS = {
  front: new THREE.Vector2(576, 96),
  side: new THREE.Vector2(256, 64),
} as const;
/** What a glass front or a puddle can show of a passing car. */
const REFLECTED = new Set([PAINT, 'mat_v3_brushed', 'mat_v3_dull', 'mat_v3_front']);
const BOGIE_NODES = new Set(['bogie_front', 'bogie_rear']);
/** Cars with a pantograph in the 11-car formation (docs/3d-research, E235-000). */
const PANTOGRAPH_CARS = new Set([3, 6, 9]);
const INTERIOR_DISTANCE_M = 70;
const BOGIE_X = 6.9;

type ModelKey = 'lead' | 'mid' | 'car10' | 'leadRear';

interface CarModel {
  readonly exterior: readonly MergedPart[];
  readonly interior: readonly MergedPart[];
  readonly pantograph: readonly MergedPart[];
  readonly screens: readonly { readonly node: ScreenNode; readonly parts: readonly MergedPart[] }[];
  readonly rests: readonly DoorLeafRest[];
}

interface Car {
  readonly number: number;
  /** Turned half round against the direction of travel. */
  readonly flipped: boolean;
  readonly group: THREE.Group;
  readonly interior: THREE.Group;
  readonly rests: readonly DoorLeafRest[];
  readonly doorDx: { value: Float32Array };
  readonly inverse: { value: THREE.Matrix4 };
  readonly headLights: THREE.MeshStandardMaterial[];
  readonly tailLights: THREE.MeshStandardMaterial[];
  readonly cabGlass: THREE.MeshStandardMaterial[];
  readonly noseGreen: THREE.MeshStandardMaterial[];
  /** Printed film on the outside of the door leaves. */
  readonly doorFilm: THREE.MeshStandardMaterial[];
  readonly signs: THREE.MeshStandardMaterial[];
}

export interface TrainLayerOptions {
  readonly carCount: number;
  readonly headCarNumber: number;
  readonly models: ModelSource;
  readonly registry: GpuResourceRegistry;
  readonly lighting: WorldLightingContext;
  readonly gi: SwitchableGi;
  readonly occluders: readonly SunOccluder[];
  /** Optional external P4 fleet pack (`p4-fleet/<series>/<version>`); defaults to the built-in fleet. */
  readonly fleetPack?: FleetPackRef;
}

const NOSE_PAINT = new THREE.Color(0.2462, 0.5647, 0.0252);
const CAB_TRIM = new THREE.Color(0.03, 0.033, 0.036);
const TURN = new THREE.Matrix4().makeRotationY(Math.PI);

/** The complete consist: body, doors, bogies, wheels, screens and cabin light. */
export class TrainLayer {
  readonly group = new THREE.Group();
  readonly cars: Car[] = [];
  readonly doors: TrainDoorDriver;
  readonly sun: SunOcclusionTracker;
  readonly displays: TrainDisplays | null;
  readonly signs: TrainSigns | null;
  /** Middle of one door pane at each of the four doors, where a passenger looks out. */
  readonly doorPaneCentersX: readonly number[];
  /** A wide cone with no visible rim: a narrow one draws arcs on every wall beside the track. */
  readonly headlight = new THREE.SpotLight(0xfff1dc, 0, 190, 0.36, 1, 1.4);
  readonly #registry: GpuResourceRegistry;
  readonly #cabinLight = { value: new THREE.Color(1.5, 1.42, 1.28) };
  readonly #bogies: THREE.InstancedMesh[];
  readonly #wheels: THREE.InstancedMesh[];
  readonly #scratch = new THREE.Matrix4();
  readonly #spin = new THREE.Matrix4();
  readonly #axles: readonly number[];

  static async load(options: TrainLayerOptions): Promise<TrainLayer> {
    const pack = options.fleetPack;
    if (pack) {
      const prefix = `p4-fleet/${pack.series}/${pack.version}`;
      const hasLeadRear = pack.hasLeadRear === true;
      const hasMidPanto = pack.hasMidPantograph !== false;
      const leadFile = `${prefix}/lead.glb`;
      const midFile = `${prefix}/mid.glb`;
      const pantoFile = hasMidPanto ? `${prefix}/mid-pantograph.glb` : midFile;
      const rearFile = hasLeadRear ? `${prefix}/lead-rear.glb` : leadFile;
      const uniqueFiles = [...new Set([leadFile, midFile, pantoFile, rearFile])];
      const loadedRoots = await Promise.all(uniqueFiles.map((f) => options.models.load(f)));
      const byFile = new Map<string, THREE.Object3D>(
        uniqueFiles.map((f, i) => [f, loadedRoots[i] as THREE.Object3D]),
      );
      const leadRoot = byFile.get(leadFile) as THREE.Object3D;
      const midRoot = byFile.get(midFile) as THREE.Object3D;
      const pantoRoot = byFile.get(pantoFile) as THREE.Object3D;
      const rearRoot = byFile.get(rearFile) as THREE.Object3D;
      const models: Record<ModelKey, CarModel> = {
        lead: bakeCar(leadRoot, leadFile, false),
        mid: bakeCar(midRoot, midFile, false),
        car10: bakeCar(pantoRoot, pantoFile, false),
        leadRear: bakeCar(rearRoot, rearFile, false),
      };
      const layer = new TrainLayer(options, models, midRoot);
      for (const root of loadedRoots) {
        disposeTemplateGeometry(root);
      }
      return layer;
    }

    const keys = ['lead', 'mid', 'car10'] as const;
    const roots = await Promise.all(
      keys.map((k) => options.models.load(`v3-fleet/e235-v3-${k}.glb`)),
    );
    const models = {} as Record<ModelKey, CarModel>;
    keys.forEach((k, i) => {
      models[k] = bakeCar(roots[i] as THREE.Object3D, `e235-v3-${k}.glb`, true);
    });
    models.leadRear = models.lead;
    const layer = new TrainLayer(options, models, roots[1] as THREE.Object3D);
    for (const root of roots) {
      disposeTemplateGeometry(root);
    }
    return layer;
  }

  private constructor(
    options: TrainLayerOptions,
    models: Record<ModelKey, CarModel>,
    midRoot: THREE.Object3D,
  ) {
    const { carCount, registry } = options;
    this.#registry = registry;
    this.group.name = 'senk-train';
    this.displays = typeof document === 'undefined' ? null : new TrainDisplays();
    if (this.displays) {
      registry.trackDisposable(this.displays);
    }
    this.signs = typeof document === 'undefined' ? null : new TrainSigns();
    if (this.signs) {
      registry.trackDisposable(this.signs);
    }
    this.sun = new SunOcclusionTracker(carCount, options.occluders);
    const sunUniforms = createSunOcclusionUniforms(this.sun);

    for (let i = 0; i < carCount; i += 1) {
      const number = consistIndexOfCar(i + 1, options.headCarNumber, carCount);
      this.cars.push(this.#buildCar(number + 1, i, options, models, sunUniforms));
    }
    const foundDoors = [1, 2, 3, 4]
      .map((n) => models.mid.rests.find((r) => r.name === `door_L${n}_b`)?.x0)
      .filter((x): x is number => x !== undefined);
    // SixViewCamera requires four door window positions; pad 3-door cars by repeating the last door.
    while (foundDoors.length > 0 && foundDoors.length < 4) {
      foundDoors.push(foundDoors[foundDoors.length - 1] as number);
    }
    this.doorPaneCentersX = foundDoors.length === 4 ? foundDoors : [-7.2, -2.4, 2.4, 7.2];
    this.doors = new TrainDoorDriver({ cars: this.cars.map((c) => c.rests) });

    const lit = (parts: readonly MergedPart[], count: number, name: string) => {
      trackParts(parts, registry);
      return parts.map((p) => {
        applyWorldLighting(p.material, options.lighting, options.gi.uniforms, {
          stationProbe: true,
        });
        const mesh = new THREE.InstancedMesh(p.geometry, p.material, count);
        mesh.name = name;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        registry.trackDisposable(mesh);
        this.group.add(mesh);
        return mesh;
      });
    };
    const bogie = requireNode(
      midRoot,
      'bogie_front',
      options.fleetPack ? `${options.fleetPack.series}/mid.glb` : 'e235-v3-mid.glb',
    );
    const wheelsets = bogie.children.filter((c) => c.name.startsWith('wheelset_'));
    const fallbackAxles = [-1.05, 1.05];
    this.#axles = wheelsets.length > 0 ? wheelsets.map((w) => w.position.x) : fallbackAxles;
    const wheel = wheelsets[0] ?? midRoot.getObjectByName('wheelset_L1');
    if (!wheel) {
      throw new Error('mid car has no wheelset.');
    }
    this.#wheelY = wheel.position.y;
    this.#bogies = lit(
      mergeByMaterial(bogie, { include: (n) => !n.name.startsWith('wheelset_') }),
      carCount * 2,
      'senk-bogies',
    );
    this.#wheels = lit(
      mergeByMaterial(wheel),
      carCount * 2 * Math.max(1, this.#axles.length),
      'senk-wheelsets',
    );
    this.headlight.name = 'senk-headlight';
    this.group.add(this.headlight, this.headlight.target);
  }

  readonly #wheelY: number;

  #buildCar(
    number: number,
    index: number,
    options: TrainLayerOptions,
    models: Record<ModelKey, CarModel>,
    sunUniforms: ReturnType<typeof createSunOcclusionUniforms>,
  ): Car {
    const { carCount, registry, lighting, gi } = options;
    const model =
      models[
        number === 1
          ? 'lead'
          : number === carCount
            ? 'leadRear'
            : number === carCount - 1
              ? 'car10'
              : 'mid'
      ];
    // Models point towards the car with the highest number, except car 1, which faces outwards.
    const travelIsUp = options.headCarNumber !== 1;
    const flipped = number === 1 ? travelIsUp : !travelIsUp;
    const group = new THREE.Group();
    group.name = `senk-car-${number}`;
    group.matrixAutoUpdate = false;
    const interior = new THREE.Group();
    interior.name = 'interior';
    group.add(interior);
    const car: Car = {
      number,
      flipped,
      group,
      interior,
      rests: model.rests,
      doorDx: { value: new Float32Array(DOOR_LEAF_NAMES.length + 1) },
      inverse: { value: new THREE.Matrix4() },
      headLights: [],
      tailLights: [],
      cabGlass: [],
      noseGreen: [],
      doorFilm: [],
      signs: [],
    };
    const own = new Map<THREE.Material, THREE.Material>();
    const material = (source: THREE.Material): THREE.Material => {
      const done = own.get(source);
      if (done) {
        return done;
      }
      const lacquered = source.name === PAINT || source.name === NOSE_GREEN;
      const m = lacquered
        ? createClearcoatPaint(source as THREE.MeshStandardMaterial)
        : (source.clone() as THREE.MeshStandardMaterial);
      own.set(source, m);
      if (this.signs && (source.name === NOSE_SIGN || source.name === SIDE_SIGN)) {
        const role = source.name === SIDE_SIGN ? 'side' : index === 0 ? 'front' : 'rear';
        m.name = `senk-sign-${role}`;
        m.map = null;
        m.color.setHex(0x040404);
        m.emissive.setHex(0xffffff);
        m.emissiveMap = this.signs.texture(role);
        m.emissiveIntensity = 1.5;
        car.signs.push(m);
      }
      // Sun occlusion replaces the compile hook, so it goes first and the others chain onto it.
      applyRailV4SunOcclusion(m, sunUniforms, index);
      if (car.signs.includes(m)) {
        applyLedDots(m, source.name === SIDE_SIGN ? SIGN_DOTS.side : SIGN_DOTS.front);
      }
      if (source.name === PAINT) {
        readSurfaceAttribute(m);
      }
      if (m instanceof THREE.MeshPhysicalMaterial) {
        keepClearcoatOffMetal(m);
      }
      applyWorldLighting(m, lighting, gi.uniforms, { stationProbe: true });
      this.#applyCar(m, car);
      registry.trackMaterial(m);
      if (source.name === 'mat_v3_head') {
        car.headLights.push(m);
      } else if (source.name === 'mat_v3_tail') {
        m.emissive.setRGB(1, 0.06, 0.03);
        car.tailLights.push(m);
      } else if (source.name === 'mat_v3_cab_glass') {
        car.cabGlass.push(m);
      } else if (source.name === NOSE_GREEN) {
        car.noseGreen.push(m);
      } else if (source.name === 'mat_v3_door') {
        car.doorFilm.push(m);
      }
      return m;
    };
    const add = (parent: THREE.Object3D, parts: readonly MergedPart[], shadow: boolean) => {
      trackParts(parts, registry);
      for (const p of parts) {
        const mesh = new THREE.Mesh(p.geometry, material(p.material));
        mesh.name = p.materialName;
        mesh.castShadow = shadow && !mesh.material.transparent;
        mesh.receiveShadow = true;
        if (parent === interior || !REFLECTED.has(p.materialName)) {
          mesh.layers.set(DETAIL_LAYER);
        }
        parent.add(mesh);
      }
    };
    add(group, model.exterior, true);
    add(interior, model.interior, false);
    if (PANTOGRAPH_CARS.has(number)) {
      add(group, model.pantograph, true);
    }
    for (const { node, parts } of model.screens) {
      trackParts(parts, registry);
      for (const p of parts) {
        const live = this.displays?.textures[node];
        const mesh = new THREE.Mesh(p.geometry, p.material);
        mesh.name = node;
        if (live) {
          const m = new THREE.MeshStandardMaterial({
            name: `senk-${node}`,
            color: 0x050505,
            emissive: 0xffffff,
            emissiveMap: live,
            emissiveIntensity: 0.85,
            roughness: 0.25,
            side: THREE.DoubleSide,
          });
          registry.trackMaterial(m);
          mesh.material = m;
        }
        mesh.layers.set(DETAIL_LAYER);
        interior.add(mesh);
      }
    }
    this.group.add(group);
    return car;
  }

  /**
   * Takes the cars out of a picture without the headlight: a scene with another number of lights
   * makes three compile every material again, which freezes the picture for seconds.
   */
  without<T>(draw: () => T): T {
    const { intensity } = this.headlight;
    const shown = this.cars.map((c) => c.group.visible);
    this.headlight.intensity = 0;
    for (const c of this.cars) {
      c.group.visible = false;
    }
    try {
      return draw();
    } finally {
      this.headlight.intensity = intensity;
      this.cars.forEach((c, i) => {
        c.group.visible = shown[i] as boolean;
      });
    }
  }

  /** Door leaves slide in the vertex stage; saloon lamps light only what is inside this car. */
  #applyCar(material: THREE.Material, car: Car): void {
    const previous = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey.call(material);
    const cabin = this.#cabinLight;
    const slots = DOOR_LEAF_NAMES.length + 1;
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.uSenkDoorDx = car.doorDx;
      shader.uniforms.uSenkCarInverse = car.inverse;
      shader.uniforms.uSenkCabinLight = cabin;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nattribute float aPart;\nuniform float uSenkDoorDx[${slots}];`,
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.x += uSenkDoorDx[int(aPart + 0.5)];',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform mat4 uSenkCarInverse;\nuniform vec3 uSenkCabinLight;',
        )
        .replace(
          '#include <lights_fragment_end>',
          `#if defined( STANDARD )
{
  vec3 senkCar = (uSenkCarInverse * vec4(vSenkLightWorldPos, 1.0)).xyz;
  float senkInside = step(abs(senkCar.x), 9.72) *
    (1.0 - smoothstep(1.41, 1.44, abs(senkCar.z))) *
    smoothstep(1.08, 1.14, senkCar.y) * (1.0 - smoothstep(3.36, 3.42, senkCar.y));
  if (senkInside > 0.001) {
    vec3 senkCabinN = inverseTransformDirection(normal, viewMatrix);
    #if SENK_HAS_CAB
      // Saloon lamps stop at the cab partition; drivers run with the cab light off.
      float senkSaloon = 1.0 - smoothstep(7.5, 7.75, senkCar.x);
    #else
      float senkSaloon = 1.0;
    #endif
    #if defined( USE_ENVMAP )
      iblIrradiance *= mix(1.0, 0.4, senkInside);
      radiance *= mix(1.0, 0.45, senkInside);
    #endif
    reflectedLight.indirectDiffuse += uSenkCabinLight * (senkInside * mix(0.06, 1.0, senkSaloon) *
      (0.62 + 0.38 * senkCabinN.y)) * BRDF_Lambert(material.diffuseContribution);
  }
}
#endif
#include <lights_fragment_end>`,
        )
        .replace(
          '#include <common>',
          `#define SENK_HAS_CAB ${this.#hasCab(car) ? 1 : 0}\n#include <common>`,
        );
    };
    material.customProgramCacheKey = () =>
      `${previousKey}|senk-car-${this.#hasCab(car) ? 'cab' : 'saloon'}`;
  }

  #hasCab(car: Car): boolean {
    return car.number === 1 || car.number === this.#carCount;
  }

  get #carCount(): number {
    return this.sun.carCount;
  }

  /** Consist index of a painted car number. */
  indexOf(carNumber: number): number {
    return this.cars.findIndex((c) => c.number === carNumber);
  }

  /** Door offset of one leaf, metres from closed. */
  leafOffset(index: number, name: DoorLeafName, clockS: number): number {
    const car = this.cars[index] as Car;
    const rest = car.rests.find((r) => r.name === name);
    if (!rest) {
      return 0;
    }
    const local = name.charAt(5) as DoorSide;
    const travel: DoorSide = car.flipped ? (local === 'L' ? 'R' : 'L') : local;
    return rest.strokeX * this.doors.progress(travel, clockS);
  }

  update(input: {
    readonly poses: readonly CarPose[];
    readonly doorClockS: number;
    readonly eye: THREE.Vector3;
    readonly sunDirection: THREE.Vector3;
    readonly dt: number;
    readonly insideIndex: number | null;
    readonly cabView: boolean;
    /** Looking out of a door of the car at `insideIndex`. */
    readonly doorView: boolean;
    readonly night: number;
  }): void {
    const { poses, eye } = input;
    const m = this.#scratch;
    let bogie = 0;
    let wheel = 0;
    poses.forEach((pose, i) => {
      const car = this.cars[i];
      if (!car) {
        return;
      }
      car.group.matrix.copy(pose.matrix);
      if (car.flipped) {
        car.group.matrix.multiply(TURN);
      }
      car.group.matrixWorldNeedsUpdate = true;
      car.inverse.value.copy(car.group.matrix).invert();
      DOOR_LEAF_NAMES.forEach((name, k) => {
        car.doorDx.value[k + 1] = this.leafOffset(i, name, input.doorClockS);
      });
      const e = pose.matrix.elements;
      const d = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z);
      car.interior.visible =
        d < INTERIOR_DISTANCE_M ||
        (input.insideIndex !== null && Math.abs(input.insideIndex - i) <= 1);
      const front = i === 0;
      const rear = i === poses.length - 1;
      for (const h of car.headLights) {
        h.emissiveIntensity = front ? 8 : 0;
      }
      for (const t of car.tailLights) {
        t.emissiveIntensity = rear ? 5 : 0;
      }
      // From a cab or a door one looks past the inside of the shell: dark trim, not the livery.
      for (const g of car.noseGreen) {
        g.color.copy(front && input.cabView ? CAB_TRIM : NOSE_PAINT);
      }
      for (const sign of car.signs) {
        sign.emissiveIntensity = 2.6 - 1.2 * input.night;
      }
      for (const f of car.doorFilm) {
        f.color.setScalar(input.doorView && input.insideIndex === i ? 0.04 : 1);
      }
      for (const g of car.cabGlass) {
        g.opacity = front && input.cabView ? 0.06 : 0.61;
      }
      for (const [x, yaw] of [
        [BOGIE_X, pose.frontBogieYawRad],
        [-BOGIE_X, pose.rearBogieYawRad],
      ] as const) {
        m.copy(pose.matrix)
          .multiply(this.#spin.makeTranslation(x, 0, 0))
          .multiply(this.#spin.makeRotationY(yaw));
        for (const mesh of this.#bogies) {
          mesh.setMatrixAt(bogie, m);
        }
        bogie += 1;
        for (const axle of this.#axles) {
          const w = m
            .clone()
            .multiply(this.#spin.makeTranslation(axle, this.#wheelY, 0))
            .multiply(this.#spin.makeRotationZ(-pose.wheelSpinRad));
          for (const mesh of this.#wheels) {
            mesh.setMatrixAt(wheel, w);
          }
          wheel += 1;
        }
      }
    });
    for (const mesh of [...this.#bogies, ...this.#wheels]) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.sun.update(poses, input.sunDirection, input.dt);
    const head = poses[0];
    if (head) {
      this.headlight.position.set(9.9, 2.9, 0).applyMatrix4(head.matrix);
      this.headlight.target.position.set(60, 0, 0).applyMatrix4(head.matrix);
      this.headlight.intensity = 620 * input.night;
    }
    this.#cabinLight.value.setRGB(1.5, 1.42, 1.28).multiplyScalar(0.55 + 0.45 * input.night);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.headlight.dispose();
    if (this.displays) {
      this.#registry.untrackAndDispose(this.displays);
    }
    if (this.signs) {
      this.#registry.untrackAndDispose(this.signs);
    }
  }
}

function bakeCar(root: THREE.Object3D, file: string, requireAllDoors: boolean): CarModel {
  const closed: Record<string, number> = {};
  for (const name of DOOR_LEAF_NAMES) {
    if (requireAllDoors) {
      closed[name] = requireNode(root, name, file).position.x;
    } else {
      const node = root.getObjectByName(name);
      if (node) {
        closed[name] = node.position.x;
      }
    }
  }
  const partIndex = (n: THREE.Object3D) => DOOR_LEAF_NAMES.indexOf(n.name as DoorLeafName) + 1;
  const isScreen = (n: THREE.Object3D) => SCREEN_NODES.includes(n.name as ScreenNode);
  const top = (n: THREE.Object3D): string => {
    let node = n;
    while (node.parent && node.parent !== root) {
      node = node.parent;
    }
    return node.name;
  };
  const skip = (n: THREE.Object3D) =>
    n !== root && (isScreen(n) || BOGIE_NODES.has(n.name) || n.name === 'pantograph_main');
  const special = (name: string) =>
    name === NOSE_GREEN || name === 'mat_v3_head' || name === 'mat_v3_tail';
  const baked: CarModel = {
    exterior: mergePlainPaints(
      mergeByMaterial(root, {
        include: (n) => !skip(n) && (n === root || !INTERIOR_NODES.has(top(n))),
        partIndex,
      }),
      PAINT,
      special,
    ),
    interior: mergePlainPaints(
      mergeByMaterial(root, {
        include: (n) => !skip(n) && (n === root || INTERIOR_NODES.has(top(n))),
      }),
      PAINT,
      special,
    ),
    pantograph: root.getObjectByName('pantograph_main')
      ? mergeByMaterial(root, { include: (n) => n === root || top(n) === 'pantograph_main' })
      : [],
    screens: SCREEN_NODES.flatMap((node) =>
      root.getObjectByName(node)
        ? [
            {
              node,
              parts: mergeByMaterial(root, { include: (n) => n === root || top(n) === node }),
            },
          ]
        : [],
    ),
    rests:
      Object.keys(closed).length === DOOR_LEAF_NAMES.length
        ? doorLeafRestsFromNodes(closed)
        : Object.entries(closed).map(([name, x0]) => ({
            name: name as DoorLeafName,
            x0,
            strokeX: name.endsWith('_a') ? 0.65 : -0.65,
          })),
  };
  if (baked.exterior.length === 0 || (requireAllDoors && baked.screens.length < 2)) {
    throw new Error(`${file} has no body or no saloon displays.`);
  }
  return baked;
}
