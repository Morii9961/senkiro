import {
  DOOR_LEAF_NAMES,
  type DoorLeafName,
  type DoorLeafRest,
  doorLeafRestsFromNodes,
} from '@senkiro/world-3d-motion';
import * as THREE from 'three';
import { WorldRuntimeError } from './errors.ts';
import {
  type FleetPlate,
  type FleetSpec,
  fleetModelPath,
  loadFleetSpec,
  packCarFlipped,
} from './fleet.ts';
import { FleetLevels } from './fleet-levels.ts';
import { LETTERING } from './fleet-plates.ts';
import {
  disposeTemplateGeometry,
  finish,
  type ImagePool,
  type MergedPart,
  type ModelSource,
  mergeByMaterial,
  mergePlainPaints,
  mergeSteps,
  requireNode,
  type Steps,
} from './glb-kit.ts';
import type { FleetPackRef } from './rail-alignment.ts';

/** All untextured paints and bare metals of a car, joined into one draw. */
export const PAINT = 'senk-car-paint';
/** All paints of a bogie of a pack in one, colour by colour in its vertices. */
export const BOGIE_PAINT = 'senk-bogie-paint';
/** The outer green of the nose is recoloured in the driver's view, so it stays on its own. */
export const NOSE_GREEN = 'mat_v3_green';

export const SCREEN_NODES = [
  'cab_mfd_left',
  'cab_mfd_right',
  'saloon_lcd_left',
  'saloon_lcd_right',
] as const;
export type ScreenNode = (typeof SCREEN_NODES)[number];

/** Drawn only for cars close to the eye. */
const INTERIOR_NODES = new Set([
  'saloon_benches',
  'saloon_seats',
  'saloon_fittings',
  'tsurikawa',
  'luggage_racks',
  'saloon_ceiling',
  'cab_partition',
  'cab_partition_door',
  'cab_sliding_door',
  'cab_partition_desk_seat',
  'cab_seat',
  'cab_reverser',
  'cab_reverser_gate',
  'cab_master_controller',
  'toilet_interior',
  'toilet_module',
]);
const BOGIE_NODES = new Set(['bogie_front', 'bogie_rear']);
/** Cars with a pantograph in the built-in 11-car formation (docs/3d-research, E235-000). */
const PANTOGRAPH_CARS = new Set([3, 6, 9]);

export interface BogieModel {
  /** Equal for bogies with the same meshes. */
  readonly key: string;
  readonly frame: readonly MergedPart[];
  readonly wheelset: readonly MergedPart[];
  /** Pivot, metres from the middle of the car. */
  readonly x: number;
  readonly axles: readonly number[];
  readonly wheelY: number;
}

export interface CarModel {
  readonly exterior: readonly MergedPart[];
  readonly interior: readonly MergedPart[];
  /** Apart only where one model serves cars with and without it. */
  readonly pantograph: readonly MergedPart[];
  readonly screens: readonly { readonly node: ScreenNode; readonly parts: readonly MergedPart[] }[];
  readonly rests: readonly DoorLeafRest[];
  readonly bogie: BogieModel;
  /** Half the length of the saloon the lamps light. */
  readonly halfLengthM: number;
  /** Where the destination signs sit, for a look at them; only cars of a pack say so. */
  readonly signs: { readonly front: THREE.Vector3 | null; readonly side: THREE.Vector3 | null };
  /** Picture with the lettering of all cars, for the plates of cars that share a file. */
  readonly lettering: CanvasImageSource | null;
}

export interface TrainCarPlan {
  readonly number: number;
  /** Model file of a pack car, without extension. */
  readonly file: string | null;
  /** What the car is drawn with first, and for good where the train has no levels. */
  readonly model: CarModel;
  readonly flipped: boolean;
  readonly pantograph: boolean;
  readonly lampsM: readonly [number, number];
  readonly plates: readonly FleetPlate[];
}

/** The models of one train and the place of each car in it. */
export interface TrainSet {
  /** Null for the train that comes with the runtime. */
  readonly spec: FleetSpec | null;
  /** Car 1 first. */
  readonly cars: readonly TrainCarPlan[];
  /** Middle car the views from the doors are measured on. */
  readonly middle: CarModel;
  readonly noseM: number;
  readonly partitionM: readonly [number, number];
  readonly wallM: readonly [number, number];
  /** The same cars nearer by and farther off; null where only the originals are there. */
  readonly levels: FleetLevels | null;
}

export interface TrainSetOptions {
  readonly carCount: number;
  readonly headCarNumber: number;
  readonly models: ModelSource;
  readonly fleetPack?: FleetPackRef;
}

const LAMPS_M = [1.08, 3.42] as const;

export async function loadTrainSet(options: TrainSetOptions): Promise<TrainSet> {
  return options.fleetPack ? loadPackTrain(options, options.fleetPack) : loadOwnTrain(options);
}

async function loadOwnTrain({ carCount, headCarNumber, models }: TrainSetOptions) {
  const keys = ['lead', 'mid', 'car10'] as const;
  const roots = await Promise.all(keys.map((k) => models.load(`v3-fleet/e235-v3-${k}.glb`)));
  const bogie = readBogie(roots[1] as THREE.Object3D, 'e235-v3-mid.glb');
  const [lead, mid, car10] = keys.map((k, i) =>
    finish(bakeCar(roots[i] as THREE.Object3D, `e235-v3-${k}.glb`, { screens: true, bogie })),
  ) as [CarModel, CarModel, CarModel];
  roots.forEach(disposeTemplateGeometry);
  const travelIsUp = headCarNumber !== 1;
  const cars = Array.from({ length: carCount }, (_, i): TrainCarPlan => {
    const number = i + 1;
    return {
      number,
      file: null,
      model: number === 1 || number === carCount ? lead : number === carCount - 1 ? car10 : mid,
      // Models point towards the car with the highest number, except car 1, which faces outwards.
      flipped: number === 1 ? travelIsUp : !travelIsUp,
      pantograph: PANTOGRAPH_CARS.has(number),
      lampsM: LAMPS_M,
      plates: [],
    };
  });
  return {
    spec: null,
    cars,
    middle: mid,
    noseM: 9.8,
    partitionM: [7.5, 7.75],
    wallM: [1.41, 1.44],
    levels: null,
  } satisfies TrainSet;
}

async function loadPackTrain(
  { carCount, headCarNumber, models }: TrainSetOptions,
  pack: FleetPackRef,
): Promise<TrainSet> {
  const spec = await loadFleetSpec(pack.series);
  if (spec.cars.length !== carCount) {
    throw new WorldRuntimeError(
      'ALIGNMENT_INVALID',
      `${pack.series} runs with ${spec.cars.length} cars, not ${carCount}.`,
      pack.series,
    );
  }
  const files = [...new Set(spec.cars.map((c) => c.file))];
  const levels = await FleetLevels.open({
    pack,
    files,
    models,
    bake: (file, root, level) => bakePackCar(spec, file, root, level),
  });
  const baked = new Map<string, CarModel>();
  if (levels) {
    for (const file of files) {
      baked.set(file, levels.want(file, 'mid') as CarModel);
    }
  } else {
    const pool: ImagePool = new Map();
    const roots = await Promise.all(files.map((f) => models.load(fleetModelPath(pack, f), pool)));
    files.forEach((f, i) => {
      baked.set(f, finish(bakePackCar(spec, f, roots[i] as THREE.Object3D)));
    });
  }
  const cars = spec.cars.map(
    (c, i): TrainCarPlan => ({
      number: i + 1,
      file: c.file,
      model: baked.get(c.file) as CarModel,
      flipped: packCarFlipped(i + 1, carCount, headCarNumber),
      pantograph: false,
      lampsM: c.lampsM ?? LAMPS_M,
      plates: c.plates ?? [],
    }),
  );
  const doors = Math.max(...cars.map((c) => c.model.rests.length));
  const middle = cars.find((c) => c.number > 1 && c.model.rests.length === doors);
  return {
    spec,
    cars,
    middle: (middle ?? (cars[0] as TrainCarPlan)).model,
    noseM: spec.noseM,
    partitionM: spec.partitionM,
    wallM: spec.wallM,
    levels,
  };
}

/** A car of a pack, at any level; its template is used up. `level` keeps bogies of levels apart. */
function* bakePackCar(
  spec: FleetSpec,
  file: string,
  root: THREE.Object3D,
  level?: string,
): Steps<CarModel> {
  const name = `${spec.series}/${file}.glb`;
  const singleLeafM = spec.cars.find((c) => c.file === file)?.singleLeafM;
  const bogie = readBogie(root, name);
  // Eight plain paints: one draw instead of eight for every kind of bogie, in every pass.
  const frame = yield* mergePlainPaints(bogie.frame, BOGIE_PAINT, () => false);
  const wheelset = yield* mergePlainPaints(bogie.wheelset, BOGIE_PAINT, () => false);
  const model = yield* bakeCar(root, name, {
    screens: false,
    bogie: { ...bogie, frame, wheelset, key: level ? `${level}/${file}` : bogie.key },
    ...(singleLeafM ? { singleLeafM } : {}),
  });
  disposeTemplateGeometry(root);
  return model;
}

function findImage(root: THREE.Object3D, materialName: string): CanvasImageSource | null {
  let image: CanvasImageSource | null = null;
  root.traverse((node) => {
    const m = node instanceof THREE.Mesh ? (node.material as THREE.MeshStandardMaterial) : null;
    if (!image && m?.name === materialName && m.map) {
      image = m.map.image as CanvasImageSource;
    }
  });
  return image;
}

function readBogie(root: THREE.Object3D, file: string): BogieModel {
  const bogie = requireNode(root, 'bogie_front', file);
  const wheelsets = bogie.children.filter((c) => c.name.startsWith('wheelset_'));
  const wheel = wheelsets[0];
  if (!wheel) {
    throw new WorldRuntimeError('GLB_CONTRACT', `${file} has no wheelset.`, 'wheelset_*');
  }
  const frame = mergeByMaterial(bogie, { include: (n) => !n.name.startsWith('wheelset_') });
  const wheelset = mergeByMaterial(wheel);
  const size = (parts: readonly MergedPart[]) =>
    parts.reduce((sum, p) => sum + (p.geometry.index?.count ?? 0), 0);
  return {
    key: `${size(frame)}|${size(wheelset)}`,
    frame,
    wheelset,
    x: Math.abs(bogie.position.x),
    axles: wheelsets.map((w) => w.position.x),
    wheelY: wheel.position.y,
  };
}

function middleOf(root: THREE.Object3D, name: RegExp): THREE.Vector3 | null {
  const box = new THREE.Box3();
  root.traverse((n) => {
    if (name.test(n.name)) {
      // The housing belongs to the node as well; only its picture glows.
      n.traverse((m) => {
        if (m instanceof THREE.Mesh && (m.material as THREE.MeshStandardMaterial).emissiveMap) {
          box.expandByObject(m);
        }
      });
    }
  });
  return box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
}

function* bakeCar(
  root: THREE.Object3D,
  file: string,
  options: {
    /** The four live displays are nodes of their own; elsewhere screens go by their material. */
    readonly screens: boolean;
    readonly bogie: BogieModel;
    readonly singleLeafM?: number;
  },
): Steps<CarModel> {
  const closed: Record<string, number> = {};
  let doorsPerSide = 0;
  for (const name of DOOR_LEAF_NAMES) {
    const node = options.screens ? requireNode(root, name, file) : root.getObjectByName(name);
    if (node) {
      closed[name] = node.position.x;
      doorsPerSide = Math.max(doorsPerSide, Number(name.charAt(6)));
    }
  }
  const partIndex = (n: THREE.Object3D) => DOOR_LEAF_NAMES.indexOf(n.name as DoorLeafName) + 1;
  const isScreen = (n: THREE.Object3D) =>
    options.screens && SCREEN_NODES.includes(n.name as ScreenNode);
  const top = (n: THREE.Object3D): string => {
    let node = n;
    while (node.parent && node.parent !== root) {
      node = node.parent;
    }
    return node.name;
  };
  const inside = (n: THREE.Object3D) => {
    const name = top(n);
    return INTERIOR_NODES.has(name) || (!options.screens && /^(?:saloon_lcd|cab_mfd)_/.test(name));
  };
  const skip = (n: THREE.Object3D) =>
    n !== root &&
    (isScreen(n) || BOGIE_NODES.has(n.name) || (options.screens && n.name === 'pantograph_main'));
  const special = (name: string) =>
    name === NOSE_GREEN || name === 'mat_v3_head' || name === 'mat_v3_tail';
  const body = root.getObjectByName('body_shell');
  const box = body ? new THREE.Box3().setFromObject(body) : null;
  const outer = yield* mergeSteps(root, {
    include: (n) => !skip(n) && (n === root || !inside(n)),
    partIndex,
  });
  const inner = yield* mergeSteps(root, {
    include: (n) => !skip(n) && (n === root || inside(n)),
  });
  const baked: CarModel = {
    exterior: yield* mergePlainPaints(outer, PAINT, special),
    interior: yield* mergePlainPaints(inner, PAINT, special),
    pantograph:
      options.screens && root.getObjectByName('pantograph_main')
        ? mergeByMaterial(root, { include: (n) => n === root || top(n) === 'pantograph_main' })
        : [],
    screens: options.screens
      ? SCREEN_NODES.flatMap((node) =>
          root.getObjectByName(node)
            ? [
                {
                  node,
                  parts: mergeByMaterial(root, { include: (n) => n === root || top(n) === node }),
                },
              ]
            : [],
        )
      : [],
    rests: options.singleLeafM
      ? Object.entries(closed).map(([name, x0]) => ({
          name: name as DoorLeafName,
          x0,
          strokeX: -Math.sign(x0) * (options.singleLeafM as number),
        }))
      : doorLeafRestsFromNodes(closed, undefined, doorsPerSide),
    bogie: options.bogie,
    halfLengthM:
      options.screens || !box ? 9.72 : Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) - 0.03,
    signs: {
      front: options.screens ? null : middleOf(root, /^sign_\w+_front$/),
      side: options.screens ? null : middleOf(root, /^sign_\w+_side_R$/),
    },
    lettering: options.screens ? null : findImage(root, LETTERING),
  };
  if (baked.exterior.length === 0 || (options.screens && baked.screens.length < 2)) {
    throw new Error(`${file} has no body or no saloon displays.`);
  }
  return baked;
}
