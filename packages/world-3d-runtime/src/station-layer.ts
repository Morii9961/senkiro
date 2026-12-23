import type {
  SmoothTrack,
  StationExplorerSocket,
  SunOccluder,
  WalkableSurface,
} from '@senkiro/world-3d-motion';
import { DEFAULT_CONSIST_LAYOUT, trackSpanOccluders } from '@senkiro/world-3d-motion';
import type {
  DualLayerLampSource,
  GpuResourceRegistry,
  RealWorldPbrLibrary,
  StationCanopyProbeAnchor,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type BoardingDoor, BoardingMarks, planBoardingDoors } from './boarding-marks.ts';
import { DepartureBoard } from './departure-board.ts';
import {
  disposeTemplateGeometry,
  type MergedPart,
  type ModelSource,
  mergeByMaterial,
  requireNode,
  trackParts,
} from './glb-kit.ts';
import {
  BAY_PITCH_M,
  BAY_WIDTH_M,
  PLATFORM_HEIGHT_M,
  type PlatformBay,
  type PlatformRun,
  type StationStopPlan,
} from './platform-plan.ts';
import { type InstancePart, ProximityInstances } from './proximity-instances.ts';
import type { AlignmentService } from './rail-alignment.ts';
import { DETAIL_LAYER, MIRROR_CLASS, MIRROR_LAYER } from './reflection-buffers.ts';
import { type BoardContent, boardContent } from './signage.ts';
import { calmFarNormals, polishStone, reflectCanopyTubes } from './station-materials.ts';
import { RibbonBuilder } from './track-layer.ts';
import {
  applyWorldLighting,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

/** Fine floor geometry (individual pavers, tactile domes, grates) is only drawn this close. */
const FLOOR_DETAIL_M = 30;
const FIXTURE_M = 130;
const CANOPY_M = 900;
const FLOOR_NODES = new Set(['paving', 'tactile_tiles', 'edge_grates']);
const ROOF_NODE = 'standing_seam_roof';
/** The models' pavers are nearly white; platforms are laid with grey granite, honed to a satin. */
const GRANITE = new THREE.Color(0.31, 0.322, 0.35);
const PAVER_MATERIALS = new Set(['mat_v3_paver', 'mat_v3_clay', 'mat_v3_sand']);

export interface StationNames {
  readonly ja: string;
  readonly en: string;
}

export interface StationLayerOptions {
  readonly runs: readonly PlatformRun[];
  readonly tracks: ReadonlyMap<string, SmoothTrack>;
  readonly services: ReadonlyMap<string, AlignmentService>;
  readonly stationCodes: ReadonlyMap<string, string>;
  readonly names: ReadonlyMap<string, StationNames>;
  /** Station order along the corridor, for the neighbours on the name boards. */
  readonly order: readonly string[];
  readonly models: ModelSource;
  readonly library: RealWorldPbrLibrary;
  readonly registry: GpuResourceRegistry;
  readonly lighting: WorldLightingContext;
  readonly gi: SwitchableGi;
}

export interface TrackApproach {
  readonly trackId: string;
  readonly anchorId: string | null;
  readonly phase: 'idle' | 'approaching' | 'dwelling' | 'departed';
  readonly distanceM: number | null;
  readonly dwellRemainingS: number | null;
}

interface BoardTrack {
  readonly anchorId: string;
  readonly trackId: string;
  readonly trackRef: string | null;
}

interface Board {
  readonly track: BoardTrack;
  readonly live: DepartureBoard;
  /** Where the housings hang; each has two faces. */
  readonly places: readonly THREE.Matrix4[];
}

interface ClockFace {
  readonly root: THREE.Object3D;
  readonly hour: THREE.Object3D;
  readonly minute: THREE.Object3D;
  readonly second: THREE.Object3D;
}

interface SignalSet {
  readonly run: PlatformRun;
  readonly red: THREE.MeshStandardMaterial;
  readonly green: THREE.MeshStandardMaterial;
  readonly repeater: THREE.MeshStandardMaterial;
}

/** Frame of a bay: X along the track, Y up, Z right; `widthScale` stretches it to the map width. */
function bayMatrix(
  track: SmoothTrack,
  run: PlatformRun,
  bay: PlatformBay,
  stretch: boolean,
): THREE.Matrix4 {
  const p = track.sample(bay.chainageM);
  const k = (run.side === 'left' ? 1 : -1) * (bay.edgeM + bay.widthM / 2);
  const t = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const right = new THREE.Vector3(-p.lx, 0, -p.lz);
  const up = new THREE.Vector3().crossVectors(right, t).normalize();
  const m = new THREE.Matrix4().makeBasis(t, up, right);
  m.setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
  if (stretch) {
    m.multiply(new THREE.Matrix4().makeScale(1, 1, bay.widthM / BAY_WIDTH_M));
  }
  return m;
}

/** Platforms, canopies, boards, clocks and signals placed on the mapped platform faces. */
export class StationLayer {
  readonly group = new THREE.Group();
  readonly walkable: readonly WalkableSurface[];
  readonly explorerSockets: readonly StationExplorerSocket[];
  readonly probeAnchors: readonly StationCanopyProbeAnchor[];
  readonly occluders: readonly SunOccluder[];
  readonly #o: StationLayerOptions;
  readonly #fields: ProximityInstances[] = [];
  readonly #boards: Board[] = [];
  readonly #clocks: ClockFace[] = [];
  readonly #signals: SignalSet[] = [];
  readonly #lampMaterials: THREE.MeshStandardMaterial[] = [];
  readonly #detail: { readonly object: THREE.Object3D; readonly maxM: number }[] = [];
  /** Brightness of the canopy tubes as the floor mirrors them. */
  readonly #tubeGlow = { value: 0 };

  constructor(options: StationLayerOptions) {
    this.#o = options;
    this.group.name = 'senk-stations';
    const walkable: WalkableSurface[] = [];
    const sockets: StationExplorerSocket[] = [];
    const anchors: StationCanopyProbeAnchor[] = [];
    const occluders: SunOccluder[] = [];
    for (const run of options.runs) {
      const track = this.#track(run);
      run.bays.forEach((bay, i) => {
        const m = bayMatrix(track, run, bay, false).elements;
        walkable.push({
          id: `${run.platformId}:${i}`,
          centerX: m[12],
          centerZ: m[14],
          axisX: m[0],
          axisZ: m[2],
          halfLength: BAY_PITCH_M / 2 + 0.05,
          halfWidth: bay.widthM / 2 - 0.15,
          heightY: m[13],
        });
        if (i === run.stairBay) {
          sockets.push({
            stationId: run.anchorId,
            position: new THREE.Vector3(m[12], m[13], m[14]),
            radiusM: 3.2,
          });
        }
      });
      const middle = run.bays[run.bays.length >> 1] as PlatformBay;
      const c = bayMatrix(track, run, middle, false).elements;
      anchors.push({
        id: `${run.anchorId}:${run.platformId}`,
        centerScene: [c[12], c[13] + 2.2, c[14]],
        innerRadiusM: 90,
        outerRadiusM: 150,
      });
      occluders.push(
        ...trackSpanOccluders(track, {
          id: `canopy:${run.platformId}`,
          kind: 'canopy',
          fromM: run.fromM,
          toM: run.toM,
          bottomAboveRailM: PLATFORM_HEIGHT_M + 4,
          topAboveRailM: PLATFORM_HEIGHT_M + 4.4,
          widthM: middle.widthM,
          offsetM: (run.side === 'left' ? -1 : 1) * (middle.edgeM + middle.widthM / 2),
          segmentM: 24,
        }),
      );
    }
    this.walkable = walkable;
    this.explorerSockets = sockets;
    this.probeAnchors = anchors;
    this.occluders = occluders;
  }

  #track(run: PlatformRun): SmoothTrack {
    return this.#o.tracks.get(run.trackId) as SmoothTrack;
  }

  #lit<T extends THREE.Material>(material: T, prepare?: (material: T) => void): T {
    prepare?.(material);
    applyWorldLighting(material, this.#o.lighting, this.#o.gi.uniforms);
    return this.#o.registry.trackMaterial(material);
  }

  async load(): Promise<void> {
    const { models } = this.#o;
    const names = [
      'v3-station/jp-platform-bay-v3',
      'v3-station/jp-platform-stair-escalator-v3',
      'v2-shared/atos-24-full',
      'v2-shared/station-clock',
      'v2-shared/timing-display',
      'v2-shared/conductor-repeater',
      'v2-shared/signal-mast',
      'v2-shared/telespi-box',
      'v2-shared/stop-button',
      'v2-shared/vending-machine',
      'v2-shared/trash-bins',
      'v2-shared/cable-rack',
    ];
    const loaded = await Promise.all(names.map((n) => models.load(`${n}.glb`)));
    const root = (i: number) => loaded[i] as THREE.Object3D;

    this.#addBody();
    this.#addBays(root(0), root(1));
    this.#addFixtures(root(0), {
      telespi: root(7),
      stop_button: root(8),
      vending: root(9),
      bins: root(10),
      rack: root(11),
    });
    this.#addBoards(root(0), root(2));
    this.#addClocks(root(0), root(3), root(4));
    this.#addSignals(root(0), root(5), root(6));
    this.#addNameSigns(root(0));
    for (const r of loaded) {
      disposeTemplateGeometry(r);
    }
  }

  /** Slab and side walls: always drawn, so a platform never thins out into nothing far away. */
  #addBody(): void {
    const pavers = this.#o.library.groundSets.pavers_tactile;
    const top = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-slab',
        map: pavers.diffuseMap,
        normalMap: pavers.normalMap,
        color: GRANITE,
        roughness: 0.34,
      }),
      polishStone,
    );
    const side = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-side',
        color: 0x77736b,
        roughness: 0.9,
      }),
    );
    const line = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-line',
        color: 0xe0a400,
        roughness: 0.6,
      }),
    );
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const slab = new RibbonBuilder();
      const wall = new RibbonBuilder();
      const strip = new RibbonBuilder();
      run.bays.forEach((bay, i) => {
        const m = bayMatrix(track, run, bay, false);
        const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(m);
        const h = BAY_PITCH_M / 2;
        const w = bay.widthM / 2;
        if (i !== run.stairBay) {
          slab.quad(v(-h, -0.06, -w), v(h, -0.06, -w), v(h, -0.06, w), v(-h, -0.06, w));
          for (const z of [-w + 0.95, w - 0.95]) {
            strip.quad(
              v(-h, -0.045, z - 0.15),
              v(h, -0.045, z - 0.15),
              v(h, -0.045, z + 0.15),
              v(-h, -0.045, z + 0.15),
            );
          }
        }
        wall.quad(v(-h, -1.75, -w + 0.1), v(h, -1.75, -w + 0.1), v(h, -0.06, -w), v(-h, -0.06, -w));
        wall.quad(v(h, -1.75, w - 0.1), v(-h, -1.75, w - 0.1), v(-h, -0.06, w), v(h, -0.06, w));
        if (i === 0) {
          wall.quad(v(-h, -1.75, w), v(-h, -1.75, -w), v(-h, -0.06, -w), v(-h, -0.06, w));
        }
        if (i === run.bays.length - 1) {
          wall.quad(v(h, -1.75, -w), v(h, -1.75, w), v(h, -0.06, w), v(h, -0.06, -w));
        }
      });
      for (const [builder, material] of [
        [slab, top],
        [strip, line],
        [wall, side],
      ] as const) {
        const geometry = this.#o.registry.trackGeometry(builder.build());
        const mesh = new THREE.Mesh(geometry, material);
        mesh.receiveShadow = true;
        mesh.castShadow = builder === slab;
        if (builder === slab) {
          const count = geometry.getAttribute('position').count;
          geometry.setAttribute(
            'aFacade',
            new THREE.BufferAttribute(new Float32Array(count).fill(MIRROR_CLASS.satinFloor), 1),
          );
          mesh.layers.enable(MIRROR_LAYER);
        }
        this.group.add(mesh);
      }
    }
  }

  #addBays(bay: THREE.Object3D, stair: THREE.Object3D): void {
    const build = (
      root: THREE.Object3D,
      name: string,
      pick: (run: PlatformRun, i: number) => boolean,
    ) => {
      const floor = mergeByMaterial(root, {
        include: (n) => n === root || !n.name || this.#isFloor(n, root),
      });
      const rest = mergeByMaterial(root, {
        include: (n) => n === root || (!this.#isFloor(n, root) && n.name !== ROOF_NODE),
      });
      // The roof shares its paints with the trusses but needs its own treatment far away.
      const own = new Map<THREE.Material, THREE.Material>();
      const roof = mergeByMaterial(root, {
        include: (n) => n === root || n.name === ROOF_NODE || n.parent?.name === ROOF_NODE,
      }).map((p) => {
        const material = own.get(p.material) ?? p.material.clone();
        own.set(p.material, material);
        calmFarNormals(material as THREE.MeshStandardMaterial);
        return { ...p, material };
      });
      for (const p of floor) {
        if (PAVER_MATERIALS.has(p.materialName) && !own.has(p.material)) {
          own.set(p.material, p.material);
          const m = p.material as THREE.MeshStandardMaterial;
          m.color.multiply(GRANITE);
          m.roughness = 0.34;
          m.roughnessMap = null;
          polishStone(m);
          reflectCanopyTubes(m, this.#tubeGlow);
        }
      }
      trackParts([...floor, ...rest, ...roof], this.#o.registry);
      const litOnce = new Map<THREE.Material, THREE.Material>();
      const lit = (p: MergedPart) => {
        if (!litOnce.has(p.material)) {
          litOnce.set(p.material, this.#lit(p.material));
          if (p.materialName === 'mat_v3_lamp') {
            this.#lampMaterials.push(p.material as THREE.MeshStandardMaterial);
          }
        }
        return p.material;
      };
      const parts: InstancePart[] = [
        ...floor.map((p) => ({
          geometry: p.geometry,
          material: lit(p),
          maxDistanceM: FLOOR_DETAIL_M,
          layer: DETAIL_LAYER,
        })),
        ...[...rest, ...roof].map((p) => ({
          geometry: p.geometry,
          material: lit(p),
          maxDistanceM: CANOPY_M,
          castShadow: p.materialName !== 'mat_v3_lamp',
        })),
      ];
      const field = new ProximityInstances(name, parts, this.#o.registry, 4);
      for (const run of this.#o.runs) {
        const track = this.#track(run);
        field.set(
          String(run.platformId),
          run.bays.flatMap((b, i) => (pick(run, i) ? [bayMatrix(track, run, b, true)] : [])),
        );
      }
      this.#fields.push(field);
      this.group.add(field.group);
    };
    build(bay, 'senk-bays', (run, i) => i !== run.stairBay);
    build(stair, 'senk-stairs', (run, i) => i === run.stairBay);
  }

  /** Marks in front of the doors of a standing train; called once its stops are known. */
  addBoardingMarks(options: {
    readonly stops: ReadonlyMap<string, readonly StationStopPlan[]>;
    readonly doorCentersM: readonly number[];
    readonly anisotropy: number;
  }): void {
    const { runs, tracks, services, registry } = this.#o;
    const marks = new BoardingMarks({
      doors: planBoardingDoors({
        runs,
        tracks,
        services,
        stops: options.stops,
        carPitchM: DEFAULT_CONSIST_LAYOUT.couplerPitchM,
        doorCentersM: options.doorCentersM,
      }),
      services,
      doorsPerCar: options.doorCentersM.length,
      frame: (d: BoardingDoor) =>
        bayMatrix(this.#track(d.run), d.run, { ...d.bay, chainageM: d.chainageM }, false),
      registry,
      anisotropy: options.anisotropy,
      lit: (m) => this.#lit(m),
    });
    this.#marks = marks;
    if (marks.mesh) {
      marks.mesh.layers.set(DETAIL_LAYER);
      this.group.add(marks.mesh);
    }
  }

  #marks: BoardingMarks | null = null;

  #isFloor(node: THREE.Object3D, root: THREE.Object3D): boolean {
    for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) {
      if (FLOOR_NODES.has(n.name)) {
        return true;
      }
    }
    return false;
  }

  /** Socket frame in the scene. Sockets follow the stretched bay; what hangs on them does not. */
  #socket(bayRoot: THREE.Object3D, name: string, run: PlatformRun, i: number): THREE.Matrix4 {
    const bay = run.bays[i] as PlatformBay;
    const p = requireNode(bayRoot, name, 'jp-platform-bay-v3.glb').position;
    const m = bayMatrix(this.#track(run), run, bay, false);
    return m.multiply(
      new THREE.Matrix4().makeTranslation(p.x, p.y, (p.z * bay.widthM) / BAY_WIDTH_M),
    );
  }

  #eachBay(
    every: number,
    phase: number,
    visit: (run: PlatformRun, i: number) => void,
    runs = this.#o.runs,
  ): void {
    for (const run of runs) {
      for (let i = phase % every; i < run.bays.length; i += every) {
        if (i !== run.stairBay) {
          visit(run, i);
        }
      }
    }
  }

  #addFixtures(bay: THREE.Object3D, roots: Record<string, THREE.Object3D>): void {
    const layout: Record<string, readonly [number, number]> = {
      telespi: [5, 2],
      stop_button: [3, 1],
      vending: [6, 3],
      bins: [6, 4],
      rack: [2, 0],
    };
    for (const [name, root] of Object.entries(roots)) {
      const [every, phase] = layout[name] as readonly [number, number];
      const parts = mergeByMaterial(root);
      trackParts(parts, this.#o.registry);
      const field = new ProximityInstances(
        `senk-fixture-${name}`,
        parts.map((p) => ({
          geometry: p.geometry,
          material: this.#lit(p.material),
          maxDistanceM: FIXTURE_M,
          layer: DETAIL_LAYER,
        })),
        this.#o.registry,
        8,
      );
      const byRun = new Map<PlatformRun, THREE.Matrix4[]>();
      this.#eachBay(every, phase, (run, i) => {
        const list = byRun.get(run) ?? [];
        list.push(this.#socket(bay, `socket_${name}`, run, i));
        byRun.set(run, list);
      });
      for (const [run, list] of byRun) {
        field.set(String(run.platformId), list);
      }
      this.#fields.push(field);
      this.group.add(field.group);
    }
  }

  #place(root: THREE.Object3D, matrix: THREE.Matrix4, maxM: number): void {
    root.matrixAutoUpdate = false;
    root.matrix.copy(matrix);
    root.matrixWorldNeedsUpdate = true;
    root.traverse((n) => n.layers.set(DETAIL_LAYER));
    this.group.add(root);
    this.#detail.push({ object: root, maxM });
  }

  /** A copy that shares lit materials between instances and is owned by the registry. */
  #prepare(root: THREE.Object3D): THREE.Object3D {
    const seen = new Map<THREE.Material, THREE.Material>();
    const copy = root.clone(true);
    copy.traverse((n) => {
      if (n instanceof THREE.Mesh) {
        const source = n.material as THREE.Material;
        n.geometry = this.#o.registry.trackGeometry(n.geometry.clone());
        if (!seen.has(source)) {
          const own = source.clone();
          seen.set(source, own);
          this.#lit(own);
        }
        n.material = seen.get(source) as THREE.Material;
        n.receiveShadow = true;
        this.#o.registry.trackObject3D(n);
      }
    });
    return copy;
  }

  #addBoards(bay: THREE.Object3D, board: THREE.Object3D): void {
    if (typeof document === 'undefined') {
      return;
    }
    const template = this.#prepare(board);
    // The model's own window panes make way for the live header and LED panel.
    for (const n of ['atos_window_front', 'atos_window_back']) {
      requireNode(template, n, 'atos-24-full.glb').visible = false;
    }
    // An island between two tracks has boards for both, by turns along the platform.
    const shown = this.#o.runs.flatMap((run) => [
      { run, trackId: run.trackId, trackRef: run.trackRef, turn: 0 },
      ...(run.shared ? [{ run, ...run.shared, turn: 1 }] : []),
    ]);
    for (const { run, trackId, trackRef, turn } of shown) {
      const track = { anchorId: run.anchorId, trackId, trackRef };
      const live = new DepartureBoard(this.#o.registry, this.#boardContent(track, 12, null), (m) =>
        this.#lit(m),
      );
      const faces = live.faces();
      const places: THREE.Matrix4[] = [];
      this.#eachBay(
        4,
        1,
        (_, i) => {
          if (run.shared && (i >> 2) % 2 !== turn) {
            return;
          }
          const copy = template.clone(true);
          copy.add(faces.clone(true));
          // The board reads across the platform axis, so passengers walking along it can see it.
          const m = this.#socket(bay, 'socket_atos', run, i);
          m.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
          places.push(m);
          this.#place(copy, m, FIXTURE_M);
        },
        [run],
      );
      this.#boards.push({ track, live, places });
    }
  }

  #boardContent(track: BoardTrack, hour: number, approach: TrackApproach | null): BoardContent {
    const service = this.#o.services.get(track.trackId) as AlignmentService;
    const here = approach?.anchorId === track.anchorId ? approach : null;
    return boardContent(service, track.anchorId, track.trackRef, hour, here?.phase ?? 'idle');
  }

  #addClocks(bay: THREE.Object3D, clock: THREE.Object3D, timing: THREE.Object3D): void {
    const clockTemplate = this.#prepare(clock);
    const timingTemplate = this.#prepare(timing);
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    this.#eachBay(4, 3, (run, i) => {
      const copy = clockTemplate.clone(true);
      this.#clocks.push({
        root: copy,
        hour: requireNode(copy, 'clock_hour', 'station-clock.glb'),
        minute: requireNode(copy, 'clock_minute', 'station-clock.glb'),
        second: requireNode(copy, 'clock_second', 'station-clock.glb'),
      });
      this.#place(copy, this.#socket(bay, 'socket_clock', run, i).multiply(turn), 90);
    });
    for (const run of this.#o.runs) {
      const copy = timingTemplate.clone(true);
      this.#place(
        copy,
        this.#socket(bay, 'socket_timing', run, run.bays.length - 1).multiply(turn),
        90,
      );
    }
  }

  #addSignals(bay: THREE.Object3D, repeater: THREE.Object3D, mast: THREE.Object3D): void {
    const lampOf = (
      root: THREE.Object3D,
      node: string,
      colour: number,
    ): THREE.MeshStandardMaterial => {
      const material = this.#lit(
        new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0 }),
      );
      requireNode(root, node, 'signal').traverse((n) => {
        if (n instanceof THREE.Mesh) {
          n.material = material;
        }
      });
      return material;
    };
    const mastTemplate = this.#prepare(mast);
    const repeaterTemplate = this.#prepare(repeater);
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const signal = mastTemplate.clone(true);
      const s = Math.min(track.lengthM - 2, run.toM + 14);
      const p = track.sample(s);
      const k = run.side === 'left' ? -2.5 : 2.5;
      // The lamps face +Z of the mast; drivers look along +X, so the mast turns to face them.
      const facing = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(-p.lx, 0, -p.lz),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-p.hx, 0, -p.hz),
      );
      facing.setPosition(p.x + p.lx * k, p.y - 0.6, p.z + p.lz * k);
      this.#place(signal, facing, 500);
      const copy = repeaterTemplate.clone(true);
      this.#place(
        copy,
        this.#socket(bay, 'socket_repeater', run, Math.min(1, run.bays.length - 1)),
        FIXTURE_M,
      );
      this.#signals.push({
        run,
        red: lampOf(signal, 'signal_lamp_red_mesh', 0xff2412),
        green: lampOf(signal, 'signal_lamp_green_mesh', 0x21ff8a),
        repeater: lampOf(copy, 'repeater_lamp_panel', 0xffa21f),
      });
    }
  }

  #addNameSigns(bay: THREE.Object3D): void {
    if (typeof document === 'undefined') {
      return;
    }
    const frame = this.#lit(
      new THREE.MeshStandardMaterial({ color: 0x2b2f32, metalness: 0.5, roughness: 0.5 }),
    );
    const box = this.#o.registry.trackGeometry(new THREE.BoxGeometry(2.5, 0.74, 0.09));
    const face = this.#o.registry.trackGeometry(new THREE.PlaneGeometry(2.42, 0.66));
    for (const run of this.#o.runs) {
      const texture = this.#o.registry.trackTexture(this.#drawNameSign(run));
      const material = this.#lit(
        new THREE.MeshStandardMaterial({
          map: texture,
          emissiveMap: texture,
          emissive: 0xffffff,
          emissiveIntensity: 0.55,
          roughness: 0.4,
        }),
      );
      this.#eachBay(
        3,
        2,
        (_, i) => {
          const sign = new THREE.Group();
          sign.add(new THREE.Mesh(box, frame));
          for (const turn of [0, Math.PI]) {
            const plane = new THREE.Mesh(face, material);
            plane.rotation.y = turn;
            plane.position.z = turn === 0 ? 0.048 : -0.048;
            sign.add(plane);
          }
          const m = this.#socket(bay, 'socket_station_sign', run, i);
          this.#place(sign, m.multiply(new THREE.Matrix4().makeTranslation(0, -0.75, 0)), 160);
        },
        [run],
      );
    }
  }

  #drawNameSign(run: PlatformRun): THREE.CanvasTexture {
    const service = this.#o.services.get(run.trackId) as AlignmentService;
    const name = this.#o.names.get(run.anchorId) ?? { ja: run.anchorId, en: run.anchorId };
    const at = this.#o.order.indexOf(run.anchorId);
    const near = (d: number) => this.#o.names.get(this.#o.order[at + d] ?? '');
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 280;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    c.fillStyle = '#f6f6f2';
    c.fillRect(0, 0, 1024, 280);
    c.fillStyle = service.lineColorHex;
    c.fillRect(0, 186, 1024, 34);
    c.fillStyle = '#16191b';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const family = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif';
    c.font = `700 96px ${family}`;
    c.fillText(name.ja, 512, 112);
    c.font = `600 34px ${family}`;
    c.fillText(name.en, 512, 162);
    c.font = `500 30px ${family}`;
    c.textAlign = 'left';
    c.fillText(near(-1)?.ja ?? '', 26, 256);
    c.textAlign = 'right';
    c.fillText(near(1)?.ja ?? '', 998, 256);
    const code = this.#o.stationCodes.get(run.anchorId);
    if (code) {
      c.strokeStyle = service.lineColorHex;
      c.lineWidth = 9;
      c.strokeRect(40, 38, 104, 104);
      c.textAlign = 'center';
      c.font = `700 36px ${family}`;
      c.fillText(code.slice(0, 2), 92, 84);
      c.fillText(code.slice(2), 92, 126);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  /** Canopy luminaires for the elevated layer of the lamp map; heights are the lit floor. */
  *lamps(): IterableIterator<DualLayerLampSource> {
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      for (const bay of run.bays) {
        const m = bayMatrix(track, run, bay, false).elements;
        for (const k of [-3, 3]) {
          yield {
            positionScene: [m[12] + m[0] * k, m[13] + 0.4, m[14] + m[2] * k],
            radiusM: 13,
            colorLinear: [1, 0.95, 0.86],
            intensity: 0.046,
            layer: 'elevated',
          };
        }
      }
    }
  }

  setTimeOfDay(sunAltitudeDeg: number): void {
    const on = sunAltitudeDeg < 12;
    for (const m of this.#lampMaterials) {
      m.emissiveIntensity = on ? 5 : 1.1;
    }
    this.#tubeGlow.value = on ? 1 : 0.25;
    for (const b of this.#boards) {
      b.live.setGlow(on ? 1.5 : 3.4, on ? 0.16 : 0.12);
    }
  }

  update(eye: THREE.Vector3, dt: number, hour: number, approaches: readonly TrackApproach[]): void {
    for (const f of this.#fields) {
      f.update(eye);
    }
    for (const { object, maxM } of this.#detail) {
      const e = object.matrix.elements;
      object.visible = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z) < maxM;
    }
    const seconds = (((hour % 24) + 24) % 24) * 3600;
    for (const c of this.#clocks) {
      if (c.root.visible) {
        c.second.rotation.z = -((Math.floor(seconds) % 60) / 60) * Math.PI * 2;
        c.minute.rotation.z = -((seconds % 3600) / 3600) * Math.PI * 2;
        c.hour.rotation.z = -((seconds % 43200) / 43200) * Math.PI * 2;
        for (const hand of [c.second, c.minute, c.hour]) {
          hand.updateMatrix();
        }
      }
    }
    for (const board of this.#boards) {
      const approach = approaches.find((a) => a.trackId === board.track.trackId) ?? null;
      board.live.update(dt, this.#boardContent(board.track, hour, approach));
    }
    for (const s of this.#signals) {
      const a = approaches.find((x) => x.trackId === s.run.trackId);
      const occupied = a?.anchorId === s.run.anchorId && a.phase === 'dwelling';
      const clear = !occupied || (a?.dwellRemainingS ?? 99) < 12;
      s.red.emissiveIntensity = clear ? 0 : 9;
      s.green.emissiveIntensity = clear ? 9 : 0;
      s.repeater.emissiveIntensity = clear ? 6 : 0;
    }
  }

  /** What every platform's board says now. */
  boardContents(): readonly { readonly track: BoardTrack; readonly content: BoardContent }[] {
    return this.#boards.map((b) => ({ track: b.track, content: b.live.content }));
  }

  get boardCount(): number {
    return this.#boards.reduce((n, b) => n + b.places.length * 2, 0);
  }

  /** Frame of one departure board of a station, for a close look at it. */
  boardPlace(anchorId: string, trackId: string): THREE.Matrix4 | null {
    const board = this.#boards.find(
      (b) => b.track.anchorId === anchorId && b.track.trackId === trackId,
    );
    return board?.places[board.places.length >> 1] ?? null;
  }

  dispose(): void {
    this.#marks?.dispose();
    for (const f of this.#fields) {
      f.dispose();
    }
    for (const b of this.#boards) {
      b.live.dispose();
    }
    this.group.removeFromParent();
    this.group.clear();
  }
}
