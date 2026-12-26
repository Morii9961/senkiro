import {
  applyRailV4SunOcclusion,
  type CarPose,
  createSunOcclusionUniforms,
  DOOR_LEAF_NAMES,
  type DoorLeafName,
  type DoorLeafRest,
  type DoorSide,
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
import type { FleetSpec } from './fleet.ts';
import { applyPlateSwaps, FleetPlates, LETTERING } from './fleet-plates.ts';
import { FleetScreens } from './fleet-screens.ts';
import { type MergedPart, type ModelSource, readSurfaceAttribute, trackParts } from './glb-kit.ts';
import { applyLedDots } from './led-surface.ts';
import type { FleetPackRef } from './rail-alignment.ts';
import { DETAIL_LAYER } from './reflection-buffers.ts';
import { TrainDisplays } from './train-displays.ts';
import {
  type BogieModel,
  type CarModel,
  loadTrainSet,
  NOSE_GREEN,
  PAINT,
  type TrainCarPlan,
  type TrainSet,
} from './train-models.ts';
import { consistIndexOfCar } from './train-run.ts';
import { TrainSigns } from './train-signs.ts';
import {
  applyWorldLighting,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

/** Destination signs baked into the models; the running train draws its own. */
const NOSE_SIGN = 'mat_v3_destination';
const SIDE_SIGN = 'mat_v3_side_led';
const SIGN_DOTS = {
  front: new THREE.Vector2(576, 96),
  side: new THREE.Vector2(256, 64),
} as const;
/** What a glass front or a puddle can show of a passing car. */
const REFLECTED = new Set([
  PAINT,
  'mat_v3_brushed',
  'mat_v3_dull',
  'mat_v3_front',
  'mat_v3_maroon',
]);
const INTERIOR_DISTANCE_M = 70;
/** Cars of the pack hold up to 700,000 triangles, two thirds of them inside. */
const PACK_INTERIOR_DISTANCE_M = 40;
/** Signs of a pack car: lit panels, so daylight and lamps hardly change their colours. */
const PACK_SIGNS = /^mat_v3_(?:destination|side_led|(?:front|side)_(?:dest|type))$/;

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
  /** Length, floor, ceiling and walls of the space the saloon lamps light. */
  readonly lamps: { readonly value: THREE.Matrix3 };
  /** Middles of the destination signs of a pack car, in the car's own axes. */
  readonly signPlaces: CarModel['signs'];
  readonly bogies: BogieSet;
  readonly bogieX: number;
  /** Which of the bogies of its set are this car's: two from here on. */
  readonly bogieSlot: number;
}

/** All bogies of one kind; motor and trailer bogies of a pack differ. */
interface BogieSet {
  readonly model: BogieModel;
  readonly frames: THREE.InstancedMesh[];
  readonly wheels: THREE.InstancedMesh[];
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
  /** Signs and displays of a train from the pack. */
  readonly screens: FleetScreens | null;
  /** Middle of one door pane at each of the four doors, where a passenger looks out. */
  readonly doorPaneCentersX: readonly number[];
  /** A wide cone with no visible rim: a narrow one draws arcs on every wall beside the track. */
  readonly headlight = new THREE.SpotLight(0xfff1dc, 0, 190, 0.36, 1, 1.4);
  readonly #registry: GpuResourceRegistry;
  readonly #cabinLight = { value: new THREE.Color(1.5, 1.42, 1.28) };
  readonly #bogies: BogieSet[] = [];
  readonly #plates: FleetPlates | null;
  readonly #set: TrainSet;
  readonly #scratch = new THREE.Matrix4();
  readonly #spin = new THREE.Matrix4();
  /** Bogie pivots of these cars, metres from the middle. */
  readonly bogieX: number;

  static async load(options: TrainLayerOptions): Promise<TrainLayer> {
    return new TrainLayer(options, await loadTrainSet(options));
  }

  private constructor(options: TrainLayerOptions, set: TrainSet) {
    const { registry } = options;
    const carCount = set.cars.length;
    this.#registry = registry;
    this.#set = set;
    this.group.name = 'senk-train';
    const { spec } = set;
    if (typeof document === 'undefined') {
      this.displays = null;
      this.signs = null;
      this.screens = null;
      this.#plates = null;
    } else {
      const own = spec === null;
      const track = <T extends { dispose(): void } | null>(disposable: T): T => {
        if (disposable) {
          registry.trackDisposable(disposable);
        }
        return disposable;
      };
      const gauges = own || Object.keys(spec.gauges).length > 0;
      this.displays = track(gauges ? new TrainDisplays() : null);
      this.signs = track(own ? new TrainSigns() : null);
      this.screens = track(own ? null : new FleetScreens(spec));
      this.#plates = track(own ? null : new FleetPlates(spec, set.lettering));
    }
    this.sun = new SunOcclusionTracker(carCount, options.occluders);
    const sunUniforms = createSunOcclusionUniforms(this.sun);

    const bogies = new Map<string, { set: BogieSet; count: number }>();
    for (const { model } of set.cars) {
      const { bogie } = model;
      const known = bogies.get(bogie.key);
      if (known) {
        known.count += 1;
      } else {
        bogies.set(bogie.key, { set: { model: bogie, frames: [], wheels: [] }, count: 1 });
      }
    }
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
    for (const { set: b, count } of bogies.values()) {
      b.frames.push(...lit(b.model.frame, count * 2, 'senk-bogies'));
      b.wheels.push(...lit(b.model.wheelset, count * 2 * b.model.axles.length, 'senk-wheelsets'));
      this.#bogies.push(b);
    }

    const used = new Map<BogieSet, number>();
    for (let i = 0; i < carCount; i += 1) {
      const number = consistIndexOfCar(i + 1, options.headCarNumber, carCount);
      const plan = set.cars[number] as TrainCarPlan;
      const own = bogies.get(plan.model.bogie.key)?.set as BogieSet;
      const slot = used.get(own) ?? 0;
      used.set(own, slot + 2);
      this.cars.push(this.#buildCar(plan, i, options, sunUniforms, own, slot));
    }
    const { rests, bogie } = set.middle;
    const foundDoors = [1, 2, 3, 4]
      .map((n) => rests.find((r) => r.name === `door_L${n}_b`)?.x0)
      .filter((x): x is number => x !== undefined);
    // The views from the doors need four of them: a car with three lists its last one twice.
    while (foundDoors.length > 0 && foundDoors.length < 4) {
      foundDoors.push(foundDoors[foundDoors.length - 1] as number);
    }
    this.doorPaneCentersX = foundDoors.length === 4 ? foundDoors : [-7.2, -2.4, 2.4, 7.2];
    this.doors = new TrainDoorDriver({ cars: this.cars.map((c) => allLeaves(c.rests)) });
    this.bogieX = bogie.x;
    this.headlight.name = 'senk-headlight';
    this.group.add(this.headlight, this.headlight.target);
  }

  #buildCar(
    plan: TrainCarPlan,
    index: number,
    options: TrainLayerOptions,
    sunUniforms: ReturnType<typeof createSunOcclusionUniforms>,
    bogies: BogieSet,
    bogieSlot: number,
  ): Car {
    const { registry, lighting, gi } = options;
    const { number, model, flipped } = plan;
    const { spec, wallM } = this.#set;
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
      lamps: {
        value: new THREE.Matrix3().fromArray([
          model.halfLengthM,
          ...plan.lampsM,
          ...wallM,
          0,
          ...this.#set.partitionM,
          0,
        ]),
      },
      signPlaces: model.signs,
      bogies,
      bogieX: model.bogie.x,
      bogieSlot,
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
      const gauge = spec?.gauges[source.name];
      if (gauge && this.displays) {
        const live = this.displays.textures[gauge === 'speed' ? 'cab_mfd_left' : 'cab_mfd_right'];
        m.map = live;
        m.emissiveMap = live;
      }
      this.screens?.mount(source.name, m);
      if (spec && PACK_SIGNS.test(source.name)) {
        m.color.setScalar(0.1);
        car.signs.push(m);
      }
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
      if (!spec && car.signs.includes(m)) {
        applyLedDots(m, source.name === SIDE_SIGN ? SIGN_DOTS.side : SIGN_DOTS.front);
      }
      if (source.name === PAINT) {
        readSurfaceAttribute(m);
      }
      if (m instanceof THREE.MeshPhysicalMaterial) {
        keepClearcoatOffMetal(m);
      }
      if (this.#plates) {
        applyPlateSwaps(
          m,
          this.#plates.texture,
          this.#plates.swaps(number, source.name),
          source.name !== LETTERING,
        );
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
      } else if (source.name === NOSE_GREEN && !spec) {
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
    if (plan.pantograph) {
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
      shader.uniforms.uSenkLamps = car.lamps;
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
          '#include <common>\nuniform mat4 uSenkCarInverse;\nuniform vec3 uSenkCabinLight;\nuniform mat3 uSenkLamps;',
        )
        .replace(
          '#include <lights_fragment_end>',
          `#if defined( STANDARD )
{
  vec3 senkCar = (uSenkCarInverse * vec4(vSenkLightWorldPos, 1.0)).xyz;
  // Columns: half length, floor, ceiling; the two faces of the wall; the two of the partition.
  vec3 senkRoom = uSenkLamps[0];
  float senkInside = step(abs(senkCar.x), senkRoom.x) *
    (1.0 - smoothstep(uSenkLamps[1].x, uSenkLamps[1].y, abs(senkCar.z))) *
    smoothstep(senkRoom.y, senkRoom.y + 0.06, senkCar.y) *
    (1.0 - smoothstep(senkRoom.z - 0.06, senkRoom.z, senkCar.y));
  if (senkInside > 0.001) {
    vec3 senkCabinN = inverseTransformDirection(normal, viewMatrix);
    #if SENK_HAS_CAB
      // Saloon lamps stop at the cab partition; drivers run with the cab light off.
      float senkSaloon = 1.0 - smoothstep(uSenkLamps[2].x, uSenkLamps[2].y, senkCar.x);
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

  /** Eyes of the driver and of a seated passenger, where they differ from the built-in train. */
  get eyes(): Pick<FleetSpec, 'cabEyeM' | 'seatEyeM'> | null {
    return this.#set.spec;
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
    // The lamps of the pack are flat discs in their true size; the built-in ones need more.
    const tail = this.#set.spec ? 2 : 5;
    const reach = this.#set.spec ? PACK_INTERIOR_DISTANCE_M : INTERIOR_DISTANCE_M;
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
        d < reach || (input.insideIndex !== null && Math.abs(input.insideIndex - i) <= 1);
      const front = i === 0;
      const rear = i === poses.length - 1;
      for (const h of car.headLights) {
        h.emissiveIntensity = front ? 8 : 0;
      }
      for (const t of car.tailLights) {
        t.emissiveIntensity = rear ? tail : 0;
      }
      // From a cab or a door one looks past the inside of the shell: dark trim, not the livery.
      for (const g of car.noseGreen) {
        g.color.copy(front && input.cabView ? CAB_TRIM : NOSE_PAINT);
      }
      for (const sign of car.signs) {
        sign.emissiveIntensity = this.#set.spec ? 2.2 - 1.2 * input.night : 2.6 - 1.2 * input.night;
      }
      for (const f of car.doorFilm) {
        f.color.setScalar(input.doorView && input.insideIndex === i ? 0.04 : 1);
      }
      for (const g of car.cabGlass) {
        g.opacity = front && input.cabView ? 0.06 : 0.61;
      }
      const { model, frames, wheels } = car.bogies;
      const { axles, wheelY } = model;
      [
        [car.bogieX, pose.frontBogieYawRad] as const,
        [-car.bogieX, pose.rearBogieYawRad] as const,
      ].forEach(([x, yaw], k) => {
        const slot = car.bogieSlot + k;
        m.copy(pose.matrix)
          .multiply(this.#spin.makeTranslation(x, 0, 0))
          .multiply(this.#spin.makeRotationY(yaw));
        for (const mesh of frames) {
          mesh.setMatrixAt(slot, m);
        }
        axles.forEach((axle, n) => {
          const w = m
            .clone()
            .multiply(this.#spin.makeTranslation(axle, wheelY, 0))
            .multiply(this.#spin.makeRotationZ(-pose.wheelSpinRad));
          for (const mesh of wheels) {
            mesh.setMatrixAt(slot * axles.length + n, w);
          }
        });
      });
    });
    for (const { frames, wheels } of this.#bogies) {
      for (const mesh of [...frames, ...wheels]) {
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    this.sun.update(poses, input.sunDirection, input.dt);
    const head = poses[0];
    if (head) {
      this.headlight.position.set(this.#set.noseM + 0.1, 2.9, 0).applyMatrix4(head.matrix);
      this.headlight.target.position.set(60, 0, 0).applyMatrix4(head.matrix);
      this.headlight.intensity = 620 * input.night;
    }
    this.#cabinLight.value.setRGB(1.5, 1.42, 1.28).multiplyScalar(0.55 + 0.45 * input.night);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.headlight.dispose();
    for (const own of [this.displays, this.signs, this.screens, this.#plates]) {
      if (own) {
        this.#registry.untrackAndDispose(own);
      }
    }
  }
}

/** The driver only times the sides, but wants a car with all its leaves. */
function allLeaves(rests: readonly DoorLeafRest[]): DoorLeafRest[] {
  return DOOR_LEAF_NAMES.map(
    (name) => rests.find((r) => r.name === name) ?? { name, x0: 0, strokeX: 0 },
  );
}
