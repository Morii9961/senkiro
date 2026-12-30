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
import { betterLevels, type FleetLevels, type FleetLodLevel, isFiner } from './fleet-levels.ts';
import { applyPlateSwaps, FleetPlates, LETTERING } from './fleet-plates.ts';
import { FleetScreens } from './fleet-screens.ts';
import {
  freeParts,
  type MergedPart,
  type ModelSource,
  readSurfaceAttribute,
  trackParts,
} from './glb-kit.ts';
import { applyLedDots } from './led-surface.ts';
import type { StationStopPlan } from './platform-plan.ts';
import type { FleetPackRef } from './rail-alignment.ts';
import { DETAIL_LAYER } from './reflection-buffers.ts';
import { TrainDisplays } from './train-displays.ts';
import {
  BOGIE_PAINT,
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
/** Vertices handed to the graphics card per frame before a finer level is shown; a texture counts
 * as much. */
const UPLOAD_STEP = 60_000;
/** Signs of a pack car: lit panels, so daylight and lamps hardly change their colours. */
const PACK_SIGNS = /^mat_v3_(?:destination|side_led|(?:front|side)_(?:dest|type))$/;

/** The plan of a car without the model it began with, which may have been given back since. */
type CarPlace = Omit<TrainCarPlan, 'model'>;

interface Car {
  readonly plan: CarPlace;
  readonly number: number;
  /** Place in the train, the leading car first. */
  readonly index: number;
  /** Turned half round against the direction of travel. */
  readonly flipped: boolean;
  readonly group: THREE.Group;
  readonly rests: readonly DoorLeafRest[];
  readonly doorDx: { value: Float32Array };
  readonly inverse: { value: THREE.Matrix4 };
  /** Length, floor, ceiling and walls of the space the saloon lamps light. */
  readonly lamps: { readonly value: THREE.Matrix3 };
  /** Middles of the destination signs of a pack car, in the car's own axes. */
  readonly signPlaces: CarModel['signs'];
  /** What is on show. */
  skin: CarSkin;
  /** The level that will replace it, hidden until the graphics card has all of it. */
  next: CarSkin | null;
}

/** A car's own meshes and materials at one level of detail. */
interface CarSkin {
  /** Null for a train without levels. */
  readonly level: FleetLodLevel | null;
  readonly body: Body;
  readonly root: THREE.Group;
  readonly interior: THREE.Group;
  readonly meshes: THREE.Mesh[];
  readonly materials: Set<THREE.Material>;
  readonly headLights: THREE.MeshStandardMaterial[];
  readonly tailLights: THREE.MeshStandardMaterial[];
  readonly cabGlass: THREE.MeshStandardMaterial[];
  readonly noseGreen: THREE.MeshStandardMaterial[];
  /** Printed film on the outside of the door leaves. */
  readonly doorFilm: THREE.MeshStandardMaterial[];
  readonly signs: THREE.MeshStandardMaterial[];
  compiled: boolean;
}

/** What all cars drawn with one model share. */
interface Body {
  readonly model: CarModel;
  readonly bogies: BogieSet;
  /** The graphics card has all of it. */
  uploaded: boolean;
  /** The one car whose meshes take it there, and those still to come. */
  uploader: CarSkin | null;
  waiting: THREE.Mesh[];
}

/** All bogies of one kind; motor and trailer bogies of a pack differ, and so do its levels. */
interface BogieSet {
  readonly model: BogieModel;
  readonly group: THREE.Group;
  readonly frames: THREE.InstancedMesh[];
  readonly wheels: THREE.InstancedMesh[];
  /** Bogies placed in this frame. */
  used: number;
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
  readonly boardingCentersX: readonly number[];
  /** A wide cone with no visible rim: a narrow one draws arcs on every wall beside the track. */
  readonly headlight = new THREE.SpotLight(0xfff1dc, 0, 190, 0.36, 1, 1.4);
  readonly #registry: GpuResourceRegistry;
  readonly #cabinLight = { value: new THREE.Color(1.5, 1.42, 1.28) };
  readonly #options: TrainLayerOptions;
  readonly #sunUniforms: ReturnType<typeof createSunOcclusionUniforms>;
  readonly #bogies = new Map<string, BogieSet>();
  readonly #bodies = new Map<CarModel, Body>();
  readonly #levels: FleetLevels | null;
  readonly #plates: FleetPlates | null;
  readonly #set: Omit<TrainSet, 'cars' | 'middle' | 'levels'>;
  /** Cars that ride on the same bogies: by file where these come in levels, else by their shape. */
  readonly #riders = new Map<string, number>();
  readonly #scratch = new THREE.Matrix4();
  readonly #spin = new THREE.Matrix4();
  /** Bogie pivots of these cars, metres from the middle. */
  readonly bogieX: number;
  /** Has the driver build the shaders of something hidden; without it they are built when drawn. */
  compile: ((object: THREE.Object3D) => Promise<unknown>) | null = null;
  /** Every car is on show at the level its distance asks for, or that level cannot be had. */
  settled = false;

  static async load(options: TrainLayerOptions): Promise<TrainLayer> {
    return new TrainLayer(options, await loadTrainSet(options));
  }

  private constructor(options: TrainLayerOptions, set: TrainSet) {
    const { registry } = options;
    const carCount = set.cars.length;
    this.#options = options;
    this.#registry = registry;
    const { cars, middle, levels, ...rest } = set;
    this.#set = rest;
    this.#levels = levels;
    for (const { model, ...plan } of cars) {
      const key = this.#ride(plan, model);
      this.#riders.set(key, (this.#riders.get(key) ?? 0) + 1);
    }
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
      this.#plates = track(own ? null : new FleetPlates(spec, middle.lettering));
    }
    this.sun = new SunOcclusionTracker(carCount, options.occluders);
    this.#sunUniforms = createSunOcclusionUniforms(this.sun);

    for (let i = 0; i < carCount; i += 1) {
      const number = consistIndexOfCar(i + 1, options.headCarNumber, carCount);
      const car = this.#buildCar(cars[number] as TrainCarPlan, i);
      this.cars.push(car);
      this.group.add(car.group);
    }
    const { rests, bogie } = middle;
    const foundDoors = [1, 2, 3, 4]
      .map((n) => rests.find((r) => r.name === `door_L${n}_b`)?.x0)
      .filter((x): x is number => x !== undefined);
    // Boarding marks belong at the meeting edges of the leaves, not the camera pane.
    this.boardingCentersX =
      spec?.series === 'jr-west-323'
        ? rests
            .filter((r) => r.name.startsWith('door_L') && r.name.endsWith('_b'))
            .map((r) => r.x0 - r.strokeX / 2)
        : [...foundDoors];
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

  #ride({ file }: CarPlace, { bogie }: CarModel): string {
    return (this.#levels && file) ?? bogie.key;
  }

  #buildCar({ model, ...plan }: TrainCarPlan, index: number): Car {
    const { number, flipped } = plan;
    const { wallM, partitionM } = this.#set;
    const group = new THREE.Group();
    group.name = `senk-car-${number}`;
    group.matrixAutoUpdate = false;
    const car: Omit<Car, 'skin'> = {
      plan,
      number,
      index,
      flipped,
      group,
      rests: model.rests,
      doorDx: { value: new Float32Array(DOOR_LEAF_NAMES.length + 1) },
      inverse: { value: new THREE.Matrix4() },
      lamps: {
        value: new THREE.Matrix3().fromArray([
          model.halfLengthM,
          ...plan.lampsM,
          ...wallM,
          0,
          ...partitionM,
          0,
        ]),
      },
      signPlaces: model.signs,
      next: null,
    };
    const skin = this.#buildSkin(car, model, this.#levels ? 'mid' : null);
    skin.body.uploaded = true;
    skin.root.visible = true;
    skin.body.bogies.group.visible = true;
    return Object.assign(car, { skin });
  }

  /** Bogies of one kind stand in one instanced mesh, as many as are drawn at that level. */
  #bogiesOf(plan: CarPlace, model: CarModel): BogieSet {
    const { bogie } = model;
    const known = this.#bogies.get(bogie.key);
    if (known) {
      return known;
    }
    const { registry, lighting, gi } = this.#options;
    const count = (this.#riders.get(this.#ride(plan, model)) as number) * 2;
    const group = new THREE.Group();
    group.visible = false;
    const lit = (parts: readonly MergedPart[], instances: number, name: string) => {
      trackParts(parts, registry);
      return parts.map((p) => {
        if (p.materialName === BOGIE_PAINT) {
          readSurfaceAttribute(p.material);
        }
        applyWorldLighting(p.material, lighting, gi.uniforms, { stationProbe: true });
        const mesh = new THREE.InstancedMesh(p.geometry, p.material, instances);
        mesh.name = name;
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        registry.trackDisposable(mesh);
        group.add(mesh);
        return mesh;
      });
    };
    const set: BogieSet = {
      model: bogie,
      group,
      frames: lit(bogie.frame, count, 'senk-bogies'),
      wheels: lit(bogie.wheelset, count * bogie.axles.length, 'senk-wheelsets'),
      used: 0,
    };
    this.group.add(group);
    this.#bogies.set(bogie.key, set);
    return set;
  }

  #bodyOf(plan: CarPlace, model: CarModel): Body {
    let body = this.#bodies.get(model);
    if (!body) {
      const bogies = this.#bogiesOf(plan, model);
      body = { model, bogies, uploaded: false, uploader: null, waiting: [] };
      this.#bodies.set(model, body);
      this.#plates?.sharpen(model.lettering);
    }
    return body;
  }

  /** A model nobody shows any more leaves the graphics card with everything it brought. */
  #freeBody(model: CarModel): void {
    const body = this.#bodies.get(model);
    if (!body) {
      return;
    }
    this.#bodies.delete(model);
    const { bogies } = body;
    this.#bogies.delete(bogies.model.key);
    bogies.group.removeFromParent();
    for (const mesh of [...bogies.frames, ...bogies.wheels]) {
      this.#registry.untrackAndDispose(mesh);
    }
    freeParts(
      [...model.exterior, ...model.interior, ...bogies.model.frame, ...bogies.model.wheelset],
      this.#registry,
    );
  }

  #freeSkin(skin: CarSkin): void {
    skin.root.removeFromParent();
    this.screens?.unmount(skin.materials);
    for (const m of skin.materials) {
      this.#registry.untrackAndDisposeMaterial(m);
    }
  }

  #buildSkin(car: Omit<Car, 'skin'>, model: CarModel, level: FleetLodLevel | null): CarSkin {
    const { registry, lighting, gi } = this.#options;
    const { plan, number, index } = car;
    const { spec } = this.#set;
    const body = this.#bodyOf(plan, model);
    const root = new THREE.Group();
    root.name = level ?? 'body';
    root.visible = false;
    const interior = new THREE.Group();
    interior.name = 'interior';
    root.add(interior);
    car.group.add(root);
    const skin: CarSkin = {
      level,
      body,
      root,
      interior,
      meshes: [],
      materials: new Set(),
      headLights: [],
      tailLights: [],
      cabGlass: [],
      noseGreen: [],
      doorFilm: [],
      signs: [],
      compiled: false,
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
      skin.materials.add(m);
      const gauge = spec?.gauges[source.name];
      if (gauge && this.displays) {
        const live = this.displays.textures[gauge === 'speed' ? 'cab_mfd_left' : 'cab_mfd_right'];
        m.map = live;
        m.emissiveMap = live;
      }
      this.screens?.mount(source.name, m);
      if (spec && PACK_SIGNS.test(source.name)) {
        m.color.setScalar(0.1);
        skin.signs.push(m);
      }
      if (this.signs && (source.name === NOSE_SIGN || source.name === SIDE_SIGN)) {
        const role = source.name === SIDE_SIGN ? 'side' : index === 0 ? 'front' : 'rear';
        m.name = `senk-sign-${role}`;
        m.map = null;
        m.color.setHex(0x040404);
        m.emissive.setHex(0xffffff);
        m.emissiveMap = this.signs.texture(role);
        m.emissiveIntensity = 1.5;
        skin.signs.push(m);
      }
      // Sun occlusion replaces the compile hook, so it goes first and the others chain onto it.
      applyRailV4SunOcclusion(m, this.#sunUniforms, index);
      if (!spec && skin.signs.includes(m)) {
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
        skin.headLights.push(m);
      } else if (source.name === 'mat_v3_tail') {
        m.emissive.setRGB(1, 0.06, 0.03);
        skin.tailLights.push(m);
      } else if (source.name === 'mat_v3_cab_glass') {
        skin.cabGlass.push(m);
      } else if (source.name === NOSE_GREEN && !spec) {
        skin.noseGreen.push(m);
      } else if (source.name === 'mat_v3_door') {
        skin.doorFilm.push(m);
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
        skin.meshes.push(mesh);
      }
    };
    add(root, model.exterior, true);
    add(interior, model.interior, false);
    if (plan.pantograph) {
      add(root, model.pantograph, true);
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
          skin.materials.add(m);
          mesh.material = m;
        }
        mesh.layers.set(DETAIL_LAYER);
        interior.add(mesh);
        skin.meshes.push(mesh);
      }
    }
    return skin;
  }

  /**
   * Brings a car closer to the level of its distance. What is on show stays until the other level is
   * loaded, compiled and uploaded; then one takes the place of the other between two frames.
   */
  #chooseSkin(car: Car, distanceM: number, mayBuild: boolean): 'settled' | 'waiting' | 'built' {
    const levels = this.#levels as FleetLevels;
    const file = car.plan.file as string;
    const shown = car.skin.level as FleetLodLevel;
    const better = betterLevels(distanceM, shown, car.next?.level ?? shown);
    levels.want(file, shown);
    if (car.next && !better.includes(car.next.level as FleetLodLevel)) {
      this.#abandon(car.next);
      car.next = null;
    }
    let found: { level: FleetLodLevel; model: CarModel } | null = null;
    let hopeless = true;
    for (const level of better) {
      const model = levels.want(file, level);
      if (model) {
        found ??= { level, model };
      }
      if (!levels.failed(file, level)) {
        hopeless = false;
        // Coming nearer, the middle level is worth showing while the original is on its way. Going
        // away, what is on show is good enough until then.
        if (!isFiner(level, shown)) {
          break;
        }
      }
    }
    if (hopeless) {
      return 'settled';
    }
    if (car.next) {
      if (this.#uploaded(car.next)) {
        this.#freeSkin(car.skin);
        car.skin = car.next;
        car.next = null;
      }
      return 'waiting';
    }
    if (!found || !mayBuild) {
      return 'waiting';
    }
    const next = this.#buildSkin(car, found.model, found.level);
    car.next = next;
    const compiled = () => {
      next.compiled = true;
    };
    void Promise.all(
      [next.root, next.body.bogies.group].map((o) => this.compile?.(o) ?? null),
    ).then(compiled, compiled);
    return 'built';
  }

  /**
   * Shows the new meshes to the graphics card a few at a time without drawing a triangle of them:
   * all at once, the buffers and pictures of a car would hold up a frame.
   */
  #uploaded(skin: CarSkin): boolean {
    const { root, meshes, body } = skin;
    const { bogies } = body;
    if (!skin.compiled || (body.uploader && body.uploader !== skin)) {
      return false;
    }
    if (!body.uploaded) {
      if (!body.uploader) {
        body.uploader = skin;
        body.waiting = [...meshes, ...bogies.frames, ...bogies.wheels];
        for (const mesh of body.waiting) {
          mesh.visible = false;
        }
      } else if (body.waiting.length === 0) {
        this.#endUpload(body);
        body.uploaded = true;
      }
    }
    root.visible = true;
    bogies.group.visible = true;
    const step = this.#levels?.live ? UPLOAD_STEP : Number.POSITIVE_INFINITY;
    for (let load = 0; load < step && body.waiting.length > 0; ) {
      const mesh = body.waiting.pop() as THREE.Mesh;
      mesh.visible = true;
      if (!(mesh instanceof THREE.InstancedMesh)) {
        mesh.frustumCulled = false;
        mesh.geometry.setDrawRange(0, 0);
      }
      const { map } = mesh.material as THREE.MeshStandardMaterial;
      load += mesh.geometry.getAttribute('position').count + (map ? UPLOAD_STEP : 0);
    }
    return body.uploaded;
  }

  #endUpload(body: Body): void {
    const { uploader, bogies } = body;
    body.uploader = null;
    body.waiting = [];
    for (const mesh of uploader?.meshes ?? []) {
      mesh.visible = true;
      mesh.frustumCulled = true;
      mesh.geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
    }
    for (const mesh of [...bogies.frames, ...bogies.wheels]) {
      mesh.visible = true;
    }
  }

  /** Takes back a level that is not wanted any more before it was shown. */
  #abandon(skin: CarSkin): void {
    if (skin.body.uploader === skin) {
      this.#endUpload(skin.body);
      skin.body.bogies.group.visible = false;
    }
    this.#freeSkin(skin);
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
  #applyCar(
    material: THREE.Material,
    car: Pick<Car, 'number' | 'doorDx' | 'inverse' | 'lamps'>,
  ): void {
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

  #hasCab(car: Pick<Car, 'number'>): boolean {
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
  leafOffset(
    index: number,
    name: DoorLeafName,
    clockS: number,
    stop?: StationStopPlan | null,
    middleM = 0,
  ): number {
    const car = this.cars[index] as Car;
    const rest = car.rests.find((r) => r.name === name);
    if (!rest) {
      return 0;
    }
    const local = name.charAt(5) as DoorSide;
    const travel: DoorSide = car.flipped ? (local === 'L' ? 'R' : 'L') : local;
    if (stop && this.#set.spec?.series === 'jr-west-323') {
      // Both leaves stay shut if any of the 1.30 m opening lies beyond the surveyed face.
      const x = rest.x0 - rest.strokeX / 2;
      const at = middleM + (car.flipped ? -x : x);
      const half = Math.abs(rest.strokeX);
      if (
        travel !== stop.doorSide ||
        at - half < stop.platformFromM ||
        at + half > stop.platformToM
      ) {
        return 0;
      }
    }
    return rest.strokeX * this.doors.progress(travel, clockS);
  }

  update(input: {
    readonly poses: readonly CarPose[];
    readonly doorClockS: number;
    readonly stop?: StationStopPlan | null;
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
    for (const set of this.#bogies.values()) {
      set.used = 0;
    }
    let mayBuild = true;
    this.settled = true;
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
      const middleM = (pose.frontBogieChainageM + pose.rearBogieChainageM) / 2;
      DOOR_LEAF_NAMES.forEach((name, k) => {
        car.doorDx.value[k + 1] = this.leafOffset(i, name, input.doorClockS, input.stop, middleM);
      });
      const e = pose.matrix.elements;
      const d = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z);
      if (this.#levels) {
        const state = this.#chooseSkin(car, d, mayBuild);
        // Building materials takes a few milliseconds a car; one car a frame is soon enough.
        mayBuild &&= state !== 'built' || !this.#levels.live;
        this.settled &&= state === 'settled';
      }
      const { skin } = car;
      // The coarser levels have little inside, made to be seen from where they are shown.
      skin.interior.visible =
        d < reach ||
        (skin.level !== null && skin.level !== 'near') ||
        (input.insideIndex !== null && Math.abs(input.insideIndex - i) <= 1);
      const front = i === 0;
      const rear = i === poses.length - 1;
      for (const h of skin.headLights) {
        h.emissiveIntensity = front ? 8 : 0;
      }
      for (const t of skin.tailLights) {
        t.emissiveIntensity = rear ? tail : 0;
      }
      // From a cab or a door one looks past the inside of the shell: dark trim, not the livery.
      for (const g of skin.noseGreen) {
        g.color.copy(front && input.cabView ? CAB_TRIM : NOSE_PAINT);
      }
      for (const sign of skin.signs) {
        sign.emissiveIntensity = this.#set.spec ? 2.2 - 1.2 * input.night : 2.6 - 1.2 * input.night;
      }
      for (const f of skin.doorFilm) {
        f.color.setScalar(input.doorView && input.insideIndex === i ? 0.04 : 1);
      }
      for (const g of skin.cabGlass) {
        g.opacity = front && input.cabView ? 0.06 : 0.61;
      }
      const set = skin.body.bogies;
      const { model, frames, wheels } = set;
      const { axles, wheelY } = model;
      for (const [x, yaw] of [
        [model.x, pose.frontBogieYawRad],
        [-model.x, pose.rearBogieYawRad],
      ] as const) {
        const slot = set.used;
        set.used += 1;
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
      }
    });
    for (const { frames, wheels, used, model } of this.#bogies.values()) {
      for (const mesh of frames) {
        mesh.count = used;
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const mesh of wheels) {
        mesh.count = used * model.axles.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (const model of this.#levels?.sweep(input.dt) ?? []) {
      this.#freeBody(model);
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

  /** Level on show in each car, the leading one first; null for a train without levels. */
  get levels(): readonly FleetLodLevel[] | null {
    return this.#levels && this.cars.map((c) => c.skin.level as FleetLodLevel);
  }

  /** From now on models are prepared a little at a time, beside the running picture. */
  goLive(): void {
    if (this.#levels) {
      this.#levels.live = true;
    }
  }

  dispose(): void {
    this.#levels?.dispose();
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
