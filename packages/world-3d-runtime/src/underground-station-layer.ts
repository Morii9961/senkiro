import {
  type UndergroundModuleKey,
  type UndergroundOpening,
  undergroundPlatformKit,
} from '@senkiro/rail-3d-assets';
import {
  DEFAULT_CONSIST_LAYOUT,
  type SmoothTrack,
  type StationExplorerSocket,
  type SunOccluder,
  type WalkableSurface,
} from '@senkiro/world-3d-motion';
import type { DualLayerLampSource, StationCanopyProbeAnchor } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type BoardingDoor, BoardingMarks, planBoardingDoors } from './boarding-marks.ts';
import {
  type AnalogClockHands,
  BOARD_LAYOUTS,
  BoardingLampBar,
  buildBoardFields,
  buildGuideSignFields,
  buildNameSignFields,
  contentKey,
  FIVE_COLOR_BOARDING_LAMPS,
  FOUR_COLOR_BOARDING_LAMPS,
  GuideSign,
  housingMeshes,
  type PlatformDoorSink,
  type PlatformDoorState,
  paintPanel,
  panelInputs,
  resolveBoardLayout,
  resolveGuideSignLayout,
  resolveNameSignLayout,
  StationBoard,
  syncStationFacilities,
} from './boards/index.ts';
import { createSignFaceMaterial, hangerMeshes } from './boards/name-sign.ts';
import { disposeTemplateGeometry, mergeByMaterial, requireNode, trackParts } from './glb-kit.ts';
import { whenSignFontReady } from './led-surface.ts';
import {
  BAY_PITCH_M,
  PLATFORM_HEIGHT_M,
  type PlatformBay,
  type PlatformRun,
  type StationStopPlan,
} from './platform-plan.ts';
import { ProximityInstances } from './proximity-instances.ts';
import type {
  AlignmentService,
  UndergroundScreenDoorKind,
  UndergroundStationStyle,
} from './rail-alignment.ts';
import { DETAIL_LAYER } from './reflection-buffers.ts';
import { type BoardContent, boardContent } from './signage.ts';
import type {
  StairApproachZone,
  StationLayerLike,
  StationLayerOptions,
  TrackApproach,
} from './station-layer.ts';
import {
  interpolateBay,
  type PlatformPlace,
  planUnderground,
  platformExtent,
  type UndergroundPlan,
} from './underground-plan.ts';
import {
  bayFrameOf,
  bayShiftM,
  buildUndergroundStructure,
  modulesFor,
  placeColumns,
  type StructureContext,
  trackFrame,
} from './underground-structure.ts';
import { applyWorldLighting } from './world-lighting.ts';

export { scaleSweptUvs } from './underground-structure.ts';

const FIXTURE_M = 160;
const VENDING_DEPTH_M = 0.72;
/** Name signs on the wall across the track: spacing, upper edge over the rail, face of the wall. */
const WALL_SIGN_PITCH_M = 30;
const WALL_SIGN_TOP_M = 2.52;
const WALL_FACE_M = 2.33;
const CEILING_M = 3.05;
/** Height of the hanger rails above the platform; signs of all layouts are hung from there. */
const HANGER_M = 3.5895;
/** The kit's fence stands this far from the end of a platform. */
const END_FENCE_M = 2.4;
/** Nobody stands closer to the edge than the back of the screen doors. */
const PSD_DEPTH_M = 0.55;
const TUNNEL_LAMP_INTENSITY = 2.4;
const PLATFORM_LAMP_INTENSITY = 4.2;

export interface UndergroundStationLayerOptions extends StationLayerOptions {
  readonly style?: UndergroundStationStyle;
}

interface UndergroundBoard {
  readonly track: {
    readonly anchorId: string;
    readonly trackId: string;
    readonly trackRef: string | null;
  };
  readonly layoutId: string;
  readonly service: AlignmentService;
  readonly live: StationBoard;
  content: BoardContent;
  readonly places: readonly THREE.Matrix4[];
}

interface PsdTemplates {
  readonly unit: THREE.Object3D;
  readonly filler: THREE.Object3D;
  readonly key: 'psd-half' | 'psd-full';
}

/** One leaf of every door in a bank, and how far it slides. */
export interface PsdLeaf {
  readonly mesh: THREE.InstancedMesh;
  readonly strokeX: number;
}

/** The screen doors of one platform face, moved together through the `PlatformDoorSink` contract. */
export class UndergroundPsdBank implements PlatformDoorSink {
  readonly trackId: string;
  readonly anchorId: string;
  readonly #units: readonly THREE.Matrix4[];
  readonly #leaves: readonly PsdLeaf[];
  #lastProgress = -1;
  #lastState: PlatformDoorState = {
    status: 'closed',
    progress: 0,
    installed: true,
    syncedTrainId: null,
  };

  constructor(
    trackId: string,
    anchorId: string,
    units: readonly THREE.Matrix4[],
    leaves: readonly PsdLeaf[],
  ) {
    this.trackId = trackId;
    this.anchorId = anchorId;
    this.#units = units;
    this.#leaves = leaves;
    this.#slide(0);
  }

  get state(): PlatformDoorState {
    return this.#lastState;
  }

  get unitCount(): number {
    return this.#units.length;
  }

  applyDoorState(state: PlatformDoorState): void {
    this.#lastState = state;
    this.#slide(state.installed === true ? Math.max(0, Math.min(1, state.progress)) : 0);
  }

  #slide(progress: number): void {
    if (Math.abs(progress - this.#lastProgress) < 1e-4) {
      return;
    }
    this.#lastProgress = progress;
    const m = new THREE.Matrix4();
    for (const { mesh, strokeX } of this.#leaves) {
      const slide = new THREE.Matrix4().makeTranslation(strokeX * progress, 0, 0);
      this.#units.forEach((unit, i) => {
        mesh.setMatrixAt(i, m.multiplyMatrices(unit, slide));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Checks whether a local bay coordinate `(x, z)` lies inside an opening/footprint rectangle. */
export function insideUndergroundOpening(
  opening: UndergroundOpening | null,
  x: number,
  z: number,
): boolean {
  if (!opening) {
    return false;
  }
  return x >= opening.fromX && x <= opening.toX && Math.abs(z) <= opening.halfWidthM;
}

/** Frame of the platform edge for screen doors: Y up from the surface, +Z towards the track. */
function edgeFrame(
  track: SmoothTrack,
  run: PlatformRun,
  chainageM: number,
  ownEdge: boolean,
): THREE.Matrix4 {
  const { edgeM, widthM } = interpolateBay(run.bays, chainageM);
  const p = track.sample(chainageM);
  const sign = run.side === 'left' ? 1 : -1;
  const x = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const z = new THREE.Vector3(-p.lx, 0, -p.lz);
  // The run's own track lies right of a platform on its left; the far edge faces the other way.
  if ((run.side === 'left') !== ownEdge) {
    x.negate();
    z.negate();
  }
  const k = sign * (ownEdge ? edgeM : edgeM + widthM);
  return new THREE.Matrix4()
    .makeBasis(x, new THREE.Vector3().crossVectors(z, x).normalize(), z)
    .setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
}

function isWithin(node: THREE.Object3D, name: string): boolean {
  for (let n: THREE.Object3D | null = node; n; n = n.parent) {
    if (n.name === name) {
      return true;
    }
  }
  return false;
}

/** Ensures every texture attached to a shared `mat_ug_*` material uses `RepeatWrapping`. */
function enableRepeatWrapping(material: THREE.Material): void {
  const std = material as THREE.MeshStandardMaterial;
  for (const map of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap]) {
    if (map) {
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.needsUpdate = true;
    }
  }
}

/** Disposes duplicate textures on a discarded clone material when deduplicating by `mat_ug_*`. */
function disposeDuplicateMaterial(material: THREE.Material): void {
  const std = material as THREE.MeshStandardMaterial;
  for (const map of [
    std.map,
    std.normalMap,
    std.roughnessMap,
    std.metalnessMap,
    std.aoMap,
    std.emissiveMap,
  ]) {
    map?.dispose();
  }
  material.dispose();
}

/**
 * Underground stations and the tunnels between them, from the `p4-station-kit/underground` pack.
 * `buildUndergroundStructure` lays out what is built; this layer adds what is mounted in it: boards,
 * signs, screen doors, clocks and machines, and keeps them running.
 */
export class UndergroundStationLayer implements StationLayerLike {
  readonly group = new THREE.Group();
  readonly walkable: readonly WalkableSurface[];
  readonly explorerSockets: readonly StationExplorerSocket[];
  readonly stairZones: readonly StairApproachZone[];
  readonly probeAnchors: readonly StationCanopyProbeAnchor[];
  readonly occluders: readonly SunOccluder[] = [];
  readonly #o: UndergroundStationLayerOptions;
  readonly #style: Required<UndergroundStationStyle>;
  readonly #sharedMaterials = new Map<string, THREE.Material>();
  readonly #fields: ProximityInstances[] = [];
  readonly #boards: UndergroundBoard[] = [];
  readonly #clocks: AnalogClockHands[] = [];
  readonly #lampRacks: {
    readonly trackId: string;
    readonly anchorId: string;
    readonly bar: BoardingLampBar;
  }[] = [];
  readonly #psdBanks: UndergroundPsdBank[] = [];
  readonly #lampMaterials: THREE.MeshStandardMaterial[] = [];
  readonly #signMaterials: THREE.MeshStandardMaterial[] = [];
  readonly #nameSignPlaces = new Map<string, THREE.Matrix4>();
  readonly #detail: { readonly object: THREE.Object3D; readonly maxM: number }[] = [];
  readonly #guideSigns: GuideSign[] = [];
  readonly #places = new Map<PlatformRun, PlatformPlace>();
  /** The corridor as built, also for whoever needs to know where its walls are. */
  readonly plan: UndergroundPlan;
  readonly #psdTemplates = new Map<PsdTemplates['key'], PsdTemplates>();
  #marks: BoardingMarks | null = null;
  #elapsedS = 0;

  constructor(options: UndergroundStationLayerOptions) {
    this.#o = options;
    this.#style = {
      platformKind: options.style?.platformKind ?? 'island',
      columnVariant: options.style?.columnVariant ?? 'column-steel',
      screenDoors: options.style?.screenDoors ?? 'half',
      tunnelKind: options.style?.tunnelKind ?? 'circle',
      accentColorHex: options.style?.accentColorHex ?? '#c92a2a',
      surfaceColors: options.style?.surfaceColors ?? {},
      screenDoorLeafHex: options.style?.screenDoorLeafHex ?? '',
      kitVersion: options.style?.kitVersion ?? undergroundPlatformKit.version,
    };
    this.group.name = 'senk-underground-stations';
    this.plan = planUnderground(options.runs, options.tracks, this.#style.tunnelKind);
    for (const station of this.plan.stations) {
      for (const place of station.platforms) {
        this.#places.set(place.run, place);
      }
    }
    const walkable: WalkableSurface[] = [];
    const sockets: StationExplorerSocket[] = [];
    const stairZones: StairApproachZone[] = [];
    const anchors: StationCanopyProbeAnchor[] = [];
    const stairFootprint = undergroundPlatformKit.openings['island-stair'].footprint;
    for (const run of options.runs) {
      const last = run.bays.length - 1;
      run.bays.forEach((bay, i) => {
        // Behind the fence at either end only staff may go.
        const cut = i === 0 || i === last ? END_FENCE_M + 0.3 : 0;
        const middle = this.#middleFrame(run, bay, i === last ? -cut / 2 : cut / 2);
        const m = middle.elements;
        const fromEdge = this.#screenDoors(run) === 'none' ? 0.15 : PSD_DEPTH_M;
        walkable.push({
          id: `${run.platformId}:${i}`,
          centerX: m[12],
          centerZ: m[14],
          axisX: m[0],
          axisZ: m[2],
          halfLength: (BAY_PITCH_M - cut) / 2 + 0.05,
          halfWidth: bay.widthM / 2 - fromEdge,
          heightY: m[13],
        });
        const frame = this.#bay(run, bay);
        if (i === run.stairBay && this.#kind(run) === 'island') {
          const fromX = stairFootprint?.fromX ?? -4.95;
          const innerCenter = new THREE.Vector3(fromX + 2.2, 0, 0).applyMatrix4(frame);
          const mouthPosition = new THREE.Vector3(fromX, 0, 0).applyMatrix4(frame);
          sockets.push({
            stationId: run.anchorId,
            position: innerCenter,
            radiusM: 1.25,
          });
          stairZones.push({
            stationId: run.anchorId,
            mouthPosition,
            innerCenter,
            innerRadiusM: 1.25,
            outerRadiusM: 6.5,
          });
        }
      });
      const middle = run.bays[run.bays.length >> 1] as PlatformBay;
      const c = this.#middleFrame(run, middle).elements;
      anchors.push({
        id: `${run.anchorId}:${run.platformId}`,
        centerScene: [c[12], c[13] + 2.2, c[14]],
        innerRadiusM: 90,
        outerRadiusM: 150,
      });
    }
    this.walkable = walkable;
    this.explorerSockets = sockets;
    this.stairZones = stairZones;
    this.probeAnchors = anchors;
  }

  /** Exposes all animated platform screen door banks for inspection & tests. */
  get psdBanks(): readonly UndergroundPsdBank[] {
    return this.#psdBanks;
  }

  /** Number of unique shared `mat_ug_*` materials uploaded to the GPU. */
  get sharedMaterialCount(): number {
    return this.#sharedMaterials.size;
  }

  #track(run: PlatformRun): SmoothTrack {
    return this.#o.tracks.get(run.trackId) as SmoothTrack;
  }

  #kind(run: PlatformRun): PlatformPlace['kind'] {
    return (this.#places.get(run) as PlatformPlace).kind;
  }

  #screenDoors(run: PlatformRun): UndergroundScreenDoorKind {
    return run.screenDoors ?? this.#style.screenDoors;
  }

  /** Kit frame of a bay; the sockets of the kit are measured in it. */
  #bay(run: PlatformRun, bay: PlatformBay): THREE.Matrix4 {
    return bayFrameOf(this.plan, this.#places.get(run) as PlatformPlace, bay);
  }

  /** Middle of the platform: X along the run's track, Y up from the surface, Z to its right. */
  #middleFrame(run: PlatformRun, bay: PlatformBay, alongM = 0): THREE.Matrix4 {
    const p = this.#track(run).sample(bay.chainageM + alongM);
    const k = (run.side === 'left' ? 1 : -1) * (bay.edgeM + bay.widthM / 2);
    const x = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
    const z = new THREE.Vector3(-p.lx, 0, -p.lz);
    return new THREE.Matrix4()
      .makeBasis(x, new THREE.Vector3().crossVectors(z, x).normalize(), z)
      .setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
  }

  #lit<T extends THREE.Material>(material: T): T {
    applyWorldLighting(material, this.#o.lighting, this.#o.gi.uniforms);
    return this.#o.registry.trackMaterial(material);
  }

  #kitPath(key: UndergroundModuleKey): string {
    const file = undergroundPlatformKit.modules[key].file;
    return `p4-station-kit/underground/${this.#style.kitVersion}/${file}`;
  }

  /**
   * Registers every material inside a loaded underground GLB into the shared `mat_ug_*` cache so
   * identical textures are never uploaded twice. Duplicate materials/textures are freed immediately.
   */
  #deduplicateMaterials(root: THREE.Object3D): void {
    const accent = new THREE.Color(this.#style.accentColorHex);
    const lampNames = new Set<string>(undergroundPlatformKit.lampMaterials);
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) {
        return;
      }
      const source = node.material as THREE.Material;
      const name = source.name;
      if (!name) {
        return;
      }
      const existing = this.#sharedMaterials.get(name);
      if (existing) {
        if (existing !== source) {
          disposeDuplicateMaterial(source);
        }
        node.material = existing;
        return;
      }
      enableRepeatWrapping(source);
      const std = source as THREE.MeshStandardMaterial;
      if (name === undergroundPlatformKit.accentMaterial && std.color) {
        std.color.copy(accent);
      }
      const painted = this.#style.surfaceColors[name];
      if (painted && std.color) {
        if (typeof painted === 'string') {
          std.color.set(painted);
        } else {
          std.color.setRGB(...painted);
        }
      }
      if (lampNames.has(name) && std.emissive) {
        std.emissive.setHex(0xfff6e8);
        std.emissiveIntensity =
          name === 'mat_ug_lamp_tunnel' ? TUNNEL_LAMP_INTENSITY : PLATFORM_LAMP_INTENSITY;
        this.#lampMaterials.push(std);
      }
      this.#lit(source);
      this.#sharedMaterials.set(name, source);
    });
  }

  /** Returns the shared `mat_ug_*` material, or creates a fallback tracked material if absent. */
  #materialByName(name: string): THREE.Material {
    const found = this.#sharedMaterials.get(name);
    if (found) {
      return found;
    }
    const fallback = this.#lit(
      new THREE.MeshStandardMaterial({
        name,
        color:
          name === undergroundPlatformKit.accentMaterial
            ? new THREE.Color(this.#style.accentColorHex)
            : 0x80848a,
        roughness: 0.45,
      }),
    );
    this.#sharedMaterials.set(name, fallback);
    return fallback;
  }

  /** Sliding panels are painted apart from the fixed ones on some lines. */
  #leafMaterial(name: string): THREE.Material {
    const { screenDoorLeafHex } = this.#style;
    if (name !== 'mat_ug_psd_white' || !screenDoorLeafHex) {
      return this.#materialByName(name);
    }
    const own = 'mat_ug_psd_leaf';
    let leaf = this.#sharedMaterials.get(own);
    if (!leaf) {
      const painted = this.#lit((this.#materialByName(name) as THREE.MeshStandardMaterial).clone());
      painted.name = own;
      painted.color.set(screenDoorLeafHex);
      this.#sharedMaterials.set(own, painted);
      leaf = painted;
    }
    return leaf;
  }

  async load(): Promise<void> {
    const { models } = this.#o;
    const doorKinds = new Set(this.#o.runs.map((run) => this.#screenDoors(run)));
    const keys = modulesFor(this.plan);
    if (this.#style.columnVariant !== 'none') {
      keys.push(this.#style.columnVariant);
    }
    for (const kind of ['half', 'full'] as const) {
      if (doorKinds.has(kind)) {
        keys.push(`psd-${kind}`, `psd-${kind}-filler`);
      }
    }
    const modules = new Map<UndergroundModuleKey, THREE.Object3D>();
    const [kitRoots, clockRoot, vendingRoot, binsRoot] = await Promise.all([
      Promise.all(keys.map((k) => models.load(this.#kitPath(k)))),
      models.load('v2-shared/station-clock.glb'),
      models.load('v2-shared/vending-machine.glb'),
      models.load('v2-shared/trash-bins.glb'),
    ]);
    keys.forEach((k, i) => {
      const root = kitRoots[i] as THREE.Object3D;
      this.#deduplicateMaterials(root);
      modules.set(k, root);
    });

    const structure: StructureContext = {
      plan: this.plan,
      modules,
      registry: this.#o.registry,
      materialOf: (name) => this.#materialByName(name),
      group: this.group,
      fields: this.#fields,
    };
    buildUndergroundStructure(structure);
    const column =
      this.#style.columnVariant === 'none' ? undefined : modules.get(this.#style.columnVariant);
    if (column) {
      placeColumns(structure, column, () => undefined);
    }

    // Screen doors wait for `addBoardingMarks`: only then is it known where the train's doors are.
    for (const key of ['psd-half', 'psd-full'] as const) {
      const unit = modules.get(key);
      const filler = modules.get(`${key}-filler`);
      if (unit && filler) {
        this.#psdTemplates.set(key, {
          unit: this.#cloneTemplate(unit),
          filler: this.#cloneTemplate(filler),
          key,
        });
      }
    }

    this.#addFixtures({ vending: vendingRoot, bins: binsRoot });
    this.#addBoards();
    this.#addBoardingLamps();
    this.#addClocks(clockRoot);
    this.#addNameSigns();
    this.#addGuideSigns();

    for (const root of [...kitRoots, clockRoot, vendingRoot, binsRoot]) {
      disposeTemplateGeometry(root);
    }
  }

  /** Clones geometry of a template while preserving references to shared `mat_ug_*` materials. */
  #cloneTemplate(root: THREE.Object3D): THREE.Object3D {
    const copy = root.clone(true);
    copy.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry = this.#o.registry.trackGeometry(node.geometry.clone());
        node.receiveShadow = true;
        this.#o.registry.trackObject3D(node);
      }
    });
    return copy;
  }

  /**
   * Places boarding marks and animated platform screen doors (`psd-half` / `psd-full` + fillers)
   * aligned to `planBoardingDoors`, wiring each platform's PSD bank to `PlatformDoorSink`.
   */
  addBoardingMarks(options: {
    readonly stops: ReadonlyMap<string, readonly StationStopPlan[]>;
    readonly doorCentersM: readonly number[];
    readonly anisotropy: number;
    readonly carPitchM?: number;
  }): void {
    const { runs, tracks, services, registry } = this.#o;
    const allDoors = planBoardingDoors({
      runs,
      tracks,
      services,
      stops: options.stops,
      carPitchM: options.carPitchM ?? DEFAULT_CONSIST_LAYOUT.couplerPitchM,
      doorCentersM: options.doorCentersM,
      besideStairs: true,
    });
    // Beside the stairs there is a screen door, but no room to queue.
    const stairFootprint = undergroundPlatformKit.openings['island-stair'].footprint;
    const doors = allDoors.filter((d) => {
      const stair = d.run.bays[d.run.stairBay];
      return (
        !stair ||
        this.#kind(d.run) !== 'island' ||
        !insideUndergroundOpening(stairFootprint, d.chainageM - stair.chainageM, 0)
      );
    });
    const marks = new BoardingMarks({
      doors,
      services,
      doorsPerCar: options.doorCentersM.length,
      plateOnly: true,
      frame: (d: BoardingDoor) => this.#middleFrame(d.run, { ...d.bay, chainageM: d.chainageM }),
      registry,
      anisotropy: options.anisotropy,
      lit: (m) => this.#lit(m),
    });
    this.#marks = marks;
    if (marks.mesh) {
      marks.mesh.layers.set(DETAIL_LAYER);
      this.group.add(marks.mesh);
    }

    for (const templates of this.#psdTemplates.values()) {
      this.#placeScreenDoors(
        allDoors.filter((d) => `psd-${this.#screenDoors(d.run)}` === templates.key),
        templates,
      );
    }
  }

  #placeScreenDoors(doors: readonly BoardingDoor[], templates: PsdTemplates): void {
    if (doors.length === 0) {
      return;
    }
    const { registry } = this.#o;
    const { moving } = undergroundPlatformKit.modules[templates.key];
    const { unitLengthM, fillerNominalM } = undergroundPlatformKit.screenDoors;
    const movingNodes = new Set(moving.map((m) => m.node));
    const instanced = (parts: ReturnType<typeof mergeByMaterial>, name: string) => {
      trackParts(parts, registry);
      const field = new ProximityInstances(
        name,
        parts.map((p) => ({
          geometry: p.geometry,
          material: this.#materialByName(p.materialName),
          maxDistanceM: FIXTURE_M,
          layer: DETAIL_LAYER,
        })),
        registry,
        16,
      );
      this.#fields.push(field);
      this.group.add(field.group);
      return field;
    };
    const bodies = instanced(
      mergeByMaterial(templates.unit, { include: (n) => !movingNodes.has(n.name) }),
      `senk-ug-${templates.key}`,
    );
    const fillers = instanced(mergeByMaterial(templates.filler), `senk-ug-${templates.key}-filler`);
    // Baked in the coordinates of the whole door, so a leaf only has to slide along X.
    const leaves = moving.map(({ node, strokeX = 0 }) => {
      const parts = mergeByMaterial(templates.unit, {
        include: (n) =>
          n === templates.unit || isWithin(n, node) || n.getObjectByName(node) !== undefined,
      });
      trackParts(parts, registry);
      return { parts, strokeX };
    });

    const faces = new Map<string, { trackId: string; ownEdge: boolean; doors: BoardingDoor[] }>();
    for (const d of doors) {
      const trackId = d.ownEdge ? d.run.trackId : (d.run.shared?.trackId ?? d.run.trackId);
      const key = `${d.run.platformId}:${trackId}`;
      const face = faces.get(key) ?? { trackId, ownEdge: d.ownEdge, doors: [] };
      face.doors.push(d);
      faces.set(key, face);
    }

    for (const [key, { trackId, ownEdge, doors: list }] of faces) {
      const { run } = list[0] as BoardingDoor;
      const track = this.#track(run);
      const at = (chainageM: number) => edgeFrame(track, run, chainageM, ownEdge);
      const sorted = [...list].sort((a, b) => a.chainageM - b.chainageM);
      const units = sorted.map((d) => at(d.chainageM));
      // Panels close every gap from the fence at one end of the platform to the fence at the other.
      const panels: THREE.Matrix4[] = [];
      let from = run.fromM + END_FENCE_M;
      for (const next of [...sorted.map((d) => d.chainageM), null]) {
        const to = next === null ? run.toM - END_FENCE_M : next - unitLengthM / 2;
        const gap = to - from;
        if (gap > 0.04) {
          const n = Math.max(1, Math.round(gap / fillerNominalM));
          for (let i = 0; i < n; i += 1) {
            panels.push(
              at(from + ((i + 0.5) * gap) / n).multiply(
                new THREE.Matrix4().makeScale(gap / n / fillerNominalM, 1, 1),
              ),
            );
          }
        }
        from = next === null ? from : next + unitLengthM / 2;
      }
      bodies.set(key, units);
      fillers.set(key, panels);
      const slides = leaves.flatMap(({ parts, strokeX }) =>
        parts.map((p): PsdLeaf => {
          const mesh = new THREE.InstancedMesh(
            p.geometry,
            this.#leafMaterial(p.materialName),
            units.length,
          );
          mesh.name = `senk-ug-psd-leaf-${key}`;
          mesh.layers.set(DETAIL_LAYER);
          mesh.receiveShadow = true;
          registry.trackDisposable(mesh);
          this.group.add(mesh);
          return { mesh, strokeX };
        }),
      );
      this.#psdBanks.push(new UndergroundPsdBank(trackId, run.anchorId, units, slides));
      for (const { mesh } of slides) {
        mesh.computeBoundingSphere();
      }
    }
  }

  /** Frame of a kit socket in a bay, moved with the part of the platform it belongs to. */
  #socket(run: PlatformRun, bayIndex: number, name: string): THREE.Matrix4 {
    const place = this.#places.get(run) as PlatformPlace;
    const bay = run.bays[bayIndex] as PlatformBay;
    const { sockets } =
      undergroundPlatformKit.modules[place.kind === 'island' ? 'island-bay' : 'side-bay'];
    const [x = 0, y = CEILING_M, z = 0] = sockets[name]?.at ?? [];
    // On a side platform what hangs over its middle keeps to the middle; the wall stays.
    const follow = place.kind === 'side' && z > -1 ? bayShiftM(place, bay.widthM) / 2 : 0;
    return bayFrameOf(this.plan, place, bay).multiply(
      new THREE.Matrix4().makeTranslation(x, y, z + follow),
    );
  }

  /** The same, with the origin on the hanger rails above the ceiling. */
  #hanger(run: PlatformRun, bayIndex: number, name: string): THREE.Matrix4 {
    const m = this.#socket(run, bayIndex, name);
    const surface = this.#bay(run, run.bays[bayIndex] as PlatformBay).elements[13];
    m.elements[13] = surface + HANGER_M;
    return m;
  }

  #eachBay(
    every: number,
    phase: number,
    visit: (run: PlatformRun, i: number) => void,
    runs = this.#o.runs,
  ): void {
    for (const run of runs) {
      for (let i = phase % every; i < run.bays.length; i += every) {
        if (i !== run.stairBay && i !== 0 && i !== run.bays.length - 1) {
          visit(run, i);
        }
      }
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

  #prepareSharedGlb(root: THREE.Object3D): THREE.Object3D {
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

  #addFixtures(roots: Record<'vending' | 'bins', THREE.Object3D>): void {
    const layout: Record<'vending' | 'bins', readonly [number, number]> = {
      vending: [6, 3],
      bins: [6, 4],
    };
    const turned = new THREE.Matrix4().makeRotationY(Math.PI);
    for (const [name, root] of Object.entries(roots) as ['vending' | 'bins', THREE.Object3D][]) {
      const [every, phase] = layout[name];
      const parts = mergeByMaterial(root);
      trackParts(parts, this.#o.registry);
      const field = new ProximityInstances(
        `senk-ug-fixture-${name}`,
        parts.map((p) => ({
          geometry: p.geometry,
          material: this.#lit(p.material),
          maxDistanceM: FIXTURE_M,
          layer: DETAIL_LAYER,
        })),
        this.#o.registry,
        8,
      );
      const matrices: THREE.Matrix4[] = [];
      this.#eachBay(every, phase, (run, i) => {
        const at = this.#socket(run, i, `socket_${name}`);
        if (name === 'bins' || this.#kind(run) === 'side') {
          matrices.push(at);
          return;
        }
        // In the middle of an island two machines stand back to back.
        const half = new THREE.Matrix4().makeTranslation(0, 0, VENDING_DEPTH_M / 2 + 0.01);
        matrices.push(at.clone().multiply(half), at.clone().multiply(turned).multiply(half));
      });
      field.set('all', matrices);
      this.#fields.push(field);
      this.group.add(field.group);
    }
  }

  #boardNeighbours(anchorId: string) {
    const at = this.#o.order.indexOf(anchorId);
    const entry = (idx: number) => {
      const id = this.#o.order[idx];
      if (!id) {
        return undefined;
      }
      const name = this.#o.names.get(id);
      if (!name) {
        return undefined;
      }
      return { name, code: this.#o.stationCodes.get(id) ?? null };
    };
    return {
      currentStation: at >= 0 ? entry(at) : undefined,
      previousStation: at > 0 ? entry(at - 1) : undefined,
      earlierStation: at > 1 ? entry(at - 2) : undefined,
    };
  }

  #boardContent(
    track: UndergroundBoard['track'],
    hour: number,
    approach: TrackApproach | null,
  ): BoardContent {
    const service = this.#o.services.get(track.trackId) as AlignmentService;
    const here = approach?.anchorId === track.anchorId ? approach : null;
    return boardContent(service, track.anchorId, track.trackRef, hour, here?.phase ?? 'idle');
  }

  #addBoards(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const shown = this.#o.runs.flatMap((run) => [
      { run, trackId: run.trackId, trackRef: run.trackRef, turn: 0 },
      ...(run.shared ? [{ run, ...run.shared, turn: 1 }] : []),
    ]);
    for (const { run, trackId, trackRef, turn } of shown) {
      const track = { anchorId: run.anchorId, trackId, trackRef };
      const service = this.#o.services.get(trackId) as AlignmentService;
      const layout = resolveBoardLayout(BOARD_LAYOUTS, service.boardLayoutId);
      const initialContent = this.#boardContent(track, 12, null);
      const neighbours = this.#boardNeighbours(run.anchorId);
      const live = new StationBoard(
        this.#o.registry,
        layout,
        buildBoardFields({
          layoutId: layout.id,
          content: initialContent,
          service,
          hour: 12,
          ...neighbours,
        }),
        (m) => this.#lit(m),
      );
      const faces = live.faces();
      const makeHousing =
        layout.housing !== null
          ? housingMeshes(layout.housing, this.#o.registry, (m) => this.#lit(m))
          : null;
      const places: THREE.Matrix4[] = [];
      this.#eachBay(
        4,
        1,
        (_, i) => {
          if (run.shared && (i >> 2) % 2 !== turn) {
            return;
          }
          const copy = new THREE.Group();
          if (makeHousing) {
            copy.add(...makeHousing());
          }
          copy.add(faces.clone(true));
          const m = this.#hanger(run, i, 'socket_atos')
            .multiply(new THREE.Matrix4().makeTranslation(0, -0.78, 0))
            .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
          places.push(m);
          this.#place(copy, m, FIXTURE_M);
        },
        [run],
      );
      this.#boards.push({
        track,
        layoutId: layout.id,
        service,
        live,
        content: initialContent,
        places,
      });
    }
  }

  #addBoardingLamps(): void {
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    for (const run of this.#o.runs) {
      const service = this.#o.services.get(run.trackId);
      const mode = service?.boardingLamps;
      if (!mode || mode === 'none') {
        continue;
      }
      const specs = mode === 'five' ? FIVE_COLOR_BOARDING_LAMPS : FOUR_COLOR_BOARDING_LAMPS;
      const bar = new BoardingLampBar(this.#o.registry, specs, (m) => this.#lit(m));
      const body = bar.body();
      this.#eachBay(
        4,
        2,
        (_, i) => {
          const m = this.#hanger(run, i, 'socket_atos')
            .multiply(new THREE.Matrix4().makeTranslation(0, -0.58, 0))
            .multiply(turn);
          this.#place(body.clone(true), m, FIXTURE_M);
        },
        [run],
      );
      this.#lampRacks.push({ trackId: run.trackId, anchorId: run.anchorId, bar });
    }
  }

  #addClocks(clockRoot: THREE.Object3D): void {
    const template = this.#prepareSharedGlb(clockRoot);
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    this.#eachBay(4, 3, (run, i) => {
      // The model has one face; people come from both ends of the platform.
      const copy = new THREE.Group();
      for (const yaw of [0, Math.PI]) {
        const face = template.clone(true);
        face.rotation.y = yaw;
        copy.add(face);
        this.#clocks.push({
          root: copy,
          hour: requireNode(face, 'clock_hour', 'station-clock.glb'),
          minute: requireNode(face, 'clock_minute', 'station-clock.glb'),
          second: requireNode(face, 'clock_second', 'station-clock.glb'),
        });
      }
      const m = this.#hanger(run, i, 'socket_clock')
        .multiply(new THREE.Matrix4().makeTranslation(0, -0.55, 0))
        .multiply(turn);
      this.#place(copy, m, 120);
    });
  }

  #renderSignTexture(
    panel: ReturnType<typeof resolveNameSignLayout>['panel'],
    fields: object,
    anisotropy: number,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = panel.px[0];
    canvas.height = panel.px[1];
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const paint = () =>
      paintPanel(ctx, panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 });
    paint();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = anisotropy;
    const inputs = panelInputs(panel);
    whenSignFontReady(inputs.literals + contentKey(inputs, fields), () => {
      paint();
      texture.needsUpdate = true;
    });
    return this.#o.registry.trackTexture(texture);
  }

  /**
   * Name signs hung over an island or fixed to the wall of a side platform, and on the wall across
   * the track, where a passenger reads them from the train.
   */
  #addNameSigns(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const anisotropy = this.#o.anisotropy ?? 8;
    const defaultRodMat = this.#lit(
      new THREE.MeshStandardMaterial({ color: 0x8b9297, metalness: 0.72, roughness: 0.35 }),
    );
    const defaultRod = this.#o.registry.trackGeometry(
      new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
    );
    for (const run of this.#o.runs) {
      const service = this.#o.services.get(run.trackId) as AlignmentService;
      const layout = resolveNameSignLayout(service.nameSignLayoutId);
      const makeHousing = housingMeshes(layout.housing, this.#o.registry, (m) => this.#lit(m));
      const makeHangers = hangerMeshes(layout.hangers, this.#o.registry, (m) => this.#lit(m));
      const face = this.#o.registry.trackGeometry(new THREE.PlaneGeometry(...layout.sizeM));
      const fallbackName = this.#o.names.get(run.anchorId) ?? {
        ja: run.anchorId,
        en: run.anchorId,
      };
      const at = this.#o.order.indexOf(run.anchorId);
      const near = (d: number) => this.#o.names.get(this.#o.order[at + d] ?? '') ?? null;
      const reverseDirection = run.trackId !== this.plan.pair.forwardId;
      const spec = this.#o.stationSignage?.[run.anchorId] ?? null;
      const baseParams = {
        layoutId: layout.id,
        spec,
        service,
        fallbackName,
        fallbackCode: this.#o.stationCodes.get(run.anchorId) ?? null,
        fallbackPrev: near(-1),
        fallbackNext: near(1),
        reverseDirection,
      };
      const frontTex = this.#renderSignTexture(
        layout.panel,
        buildNameSignFields({ ...baseParams, arrowDirection: 'right' }),
        anisotropy,
      );
      const backTex = this.#renderSignTexture(
        layout.panel,
        buildNameSignFields({ ...baseParams, arrowDirection: 'left' }),
        anisotropy,
      );
      const makeFaceMat = (texture: THREE.CanvasTexture) => {
        const mat = createSignFaceMaterial(this.#o.registry, layout, texture, (m) => this.#lit(m));
        this.#signMaterials.push(mat);
        return mat;
      };
      const frontMat = makeFaceMat(frontTex);
      const backMat = makeFaceMat(backTex);
      const useFallbackRods = !layout.hangers?.length;
      const onWall = () => {
        const sign = new THREE.Group();
        const plate = new THREE.Mesh(face, frontMat);
        plate.position.z = layout.faceZ;
        sign.add(...makeHousing(), plate);
        return sign;
      };
      for (const m of this.#wallSigns(run, layout.sizeM[1], layout.faceZ)) {
        this.#place(onWall(), m, 160);
      }
      if (this.#kind(run) === 'side') {
        this.#eachBay(
          3,
          1,
          (_, i) => {
            const m = this.#socket(run, i, 'socket_station_sign').multiply(
              new THREE.Matrix4().makeTranslation(0, 0, layout.faceZ),
            );
            this.#nameSignPlaces.set(`${run.anchorId}:${run.trackId}`, m.clone());
            this.#place(onWall(), m, 160);
          },
          [run],
        );
        continue;
      }
      this.#eachBay(
        3,
        2,
        (_, i) => {
          const sign = new THREE.Group();
          sign.add(...makeHousing(), ...makeHangers());
          if (useFallbackRods) {
            for (const rx of [-0.95, 0.95]) {
              const hanger = new THREE.Mesh(defaultRod, defaultRodMat);
              hanger.position.set(rx, 0.56, 0);
              sign.add(hanger);
            }
          }
          const front = new THREE.Mesh(face, frontMat);
          front.position.z = layout.faceZ;
          const back = new THREE.Mesh(face, backMat);
          back.rotation.y = Math.PI;
          back.position.z = -layout.faceZ;
          sign.add(front, back);
          const m = this.#hanger(run, i, 'socket_station_sign').multiply(
            new THREE.Matrix4().makeTranslation(0, -layout.dropM, 0),
          );
          const key = `${run.anchorId}:${run.trackId}`;
          if (!this.#nameSignPlaces.has(key) || i >= Math.floor(run.bays.length / 3)) {
            this.#nameSignPlaces.set(key, m.clone());
          }
          this.#place(sign, m, 160);
        },
        [run],
      );
    }
  }

  /** Places on the walls across the tracks an island platform looks at, front towards it. */
  #wallSigns(run: PlatformRun, heightM: number, depthM: number): THREE.Matrix4[] {
    const { pair } = this.plan;
    const place = this.#places.get(run) as PlatformPlace;
    if (place.kind !== 'island') {
      return [];
    }
    const n = Math.max(1, Math.round((place.toM - place.fromM) / WALL_SIGN_PITCH_M));
    return Array.from({ length: n }, (_, i) =>
      pair.at(place.fromM + ((i + 0.5) * (place.toM - place.fromM)) / n),
    ).flatMap((cut) =>
      [pair.forwardId, pair.reverseId].map((trackId) => {
        const u = pair.trackU(trackId, cut);
        return trackFrame(this.plan, cut, u, u > 0).multiply(
          new THREE.Matrix4().makeTranslation(
            0,
            WALL_SIGN_TOP_M - heightM / 2,
            depthM - WALL_FACE_M,
          ),
        );
      }),
    );
  }

  /** Suspended exit and transfer signs: before the stairs and behind them, across the platform. */
  #addGuideSigns(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const across = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    for (const run of this.#o.runs) {
      const spec = this.#o.stationSignage?.[run.anchorId];
      const service = this.#o.services.get(run.trackId) as AlignmentService;
      if (!spec) {
        continue;
      }
      const layout = resolveGuideSignLayout(service.guideSignLayoutId);
      const sign = new GuideSign(
        this.#o.registry,
        layout,
        buildGuideSignFields({ layoutId: layout.id, spec, service }),
        (m) => this.#lit(m),
        this.#o.anisotropy ?? 8,
      );
      this.#guideSigns.push(sign);
      this.#signMaterials.push(sign.faceMaterial);
      const last = run.bays.length - 1;
      const hang = (bay: number, socket: 'socket_guide_exit' | 'socket_guide_transfer') => {
        if (bay > 0 && bay < last && bay !== run.stairBay) {
          const m = this.#hanger(run, bay, socket)
            .multiply(new THREE.Matrix4().makeTranslation(0, -layout.dropM, 0))
            .multiply(across);
          this.#place(sign.body(), m, FIXTURE_M);
        }
      };
      hang(run.stairBay - 1, 'socket_guide_exit');
      hang(run.stairBay + 1, 'socket_guide_transfer');
      hang(Math.round(last * 0.75), 'socket_guide_exit');
    }
  }

  /** Ceiling tubes of the platforms and the lamps along the tunnel walls. */
  *lamps(): IterableIterator<DualLayerLampSource> {
    const { pair, stations, tunnels } = this.plan;
    const put = (
      cut: ReturnType<typeof pair.at>,
      u: number,
      v: number,
      radiusM: number,
      intensity: number,
    ): DualLayerLampSource => ({
      positionScene: [cut.x + cut.rx * u, cut.y + v, cut.z + cut.rz * u],
      radiusM,
      colorLinear: [1, 0.975, 0.94],
      intensity,
      layer: 'elevated',
    });
    for (const station of stations) {
      for (const place of station.platforms) {
        for (let m = place.fromM + 1.5; m < place.toM; m += 3) {
          const cut = pair.at(m);
          const { nearU, farU } = platformExtent(pair, place, cut);
          for (const t of [0.09, 0.91]) {
            yield put(cut, nearU + (farU - nearU) * t, PLATFORM_HEIGHT_M + CEILING_M, 7.5, 0.13);
          }
        }
      }
    }
    for (const span of tunnels) {
      for (let m = span.fromM + 6; m < span.toM; m += BAY_PITCH_M) {
        const cut = pair.at(m);
        for (const side of [-1, 1]) {
          yield put(cut, side * (cut.halfM + 1.6), 3, 6.5, 0.1);
        }
      }
    }
  }

  setTimeOfDay(_sunAltitudeDeg: number): void {
    // Underground stations maintain constant bright interior lighting day and night.
    for (const m of this.#lampMaterials) {
      m.emissiveIntensity =
        m.name === 'mat_ug_lamp_tunnel' ? TUNNEL_LAMP_INTENSITY : PLATFORM_LAMP_INTENSITY;
    }
    for (const m of this.#signMaterials) {
      m.emissiveIntensity = 0.92;
    }
    for (const b of this.#boards) {
      b.live.setGlow({ led: 2.2, lcd: 2.0, lightbox: 0.25, print: 0.2 });
    }
  }

  update(eye: THREE.Vector3, dt: number, hour: number, approaches: readonly TrackApproach[]): void {
    this.#elapsedS += dt;
    for (const f of this.#fields) {
      f.update(eye);
    }
    for (const { object, maxM } of this.#detail) {
      const e = object.matrix.elements;
      object.visible = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z) < maxM;
    }
    for (const c of this.#clocks) {
      if (c.root.visible) {
        syncStationFacilities(
          {
            trainId: null,
            hour,
            elapsedS: this.#elapsedS,
            phase: 'idle',
            activeLampId: null,
            platformDoorsInstalled: null,
            doorProgress: 0,
          },
          { clock: c },
        );
      }
    }
    for (const rack of this.#lampRacks) {
      const approach = approaches.find((a) => a.trackId === rack.trackId) ?? null;
      const here = approach?.anchorId === rack.anchorId ? approach : null;
      syncStationFacilities(
        {
          trainId: here?.trainId ?? null,
          hour,
          elapsedS: this.#elapsedS,
          phase: here?.phase ?? 'idle',
          activeLampId: rack.bar.specs[0]?.id ?? null,
          platformDoorsInstalled: false,
          doorProgress: 0,
        },
        { lamps: rack.bar },
      );
    }
    for (const bank of this.#psdBanks) {
      const approach = approaches.find((a) => a.trackId === bank.trackId) ?? null;
      const here = approach?.anchorId === bank.anchorId ? approach : null;
      syncStationFacilities(
        {
          trainId: here?.trainId ?? null,
          hour,
          elapsedS: this.#elapsedS,
          phase: here?.phase ?? 'idle',
          activeLampId: null,
          platformDoorsInstalled: true,
          doorProgress: here?.doorProgress ?? 0,
          ...(here?.doorClosing !== undefined ? { doorClosing: here.doorClosing } : {}),
        },
        { doors: bank },
      );
    }
    for (const board of this.#boards) {
      const approach = approaches.find((a) => a.trackId === board.track.trackId) ?? null;
      const content = this.#boardContent(board.track, hour, approach);
      board.content = content;
      const neighbours = this.#boardNeighbours(board.track.anchorId);
      board.live.update(
        dt,
        buildBoardFields({
          layoutId: board.layoutId,
          content,
          service: board.service,
          hour,
          ...neighbours,
        }),
      );
    }
  }

  boardContents(): readonly {
    readonly track: UndergroundBoard['track'];
    readonly content: BoardContent;
  }[] {
    return this.#boards.map((b) => ({ track: b.track, content: b.content }));
  }

  get boardCount(): number {
    return this.#boards.reduce((n, b) => n + b.places.length * 2, 0);
  }

  boardPlace(anchorId: string, trackId: string): THREE.Matrix4 | null {
    const board = this.#boards.find(
      (b) => b.track.anchorId === anchorId && b.track.trackId === trackId,
    );
    return board?.places[board.places.length >> 1] ?? null;
  }

  nameSignPlace(anchorId: string, trackId: string): THREE.Matrix4 | null {
    // An island is one run for both tracks; its sign serves either.
    return (
      this.#nameSignPlaces.get(`${anchorId}:${trackId}`) ??
      [...this.#nameSignPlaces].find(([key]) => key.startsWith(`${anchorId}:`))?.[1] ??
      null
    );
  }

  stairApproachSpot(
    anchorId: string,
    preferredTrackId?: string,
  ): { readonly position: THREE.Vector3; readonly yawRad: number } | null {
    const here = this.#o.runs.filter((r) => r.anchorId === anchorId && this.#kind(r) === 'island');
    const run = here.find((r) => r.trackId === preferredTrackId) ?? here[0];
    const stair = run?.bays[run.stairBay];
    if (!run || !stair) {
      return null;
    }
    const frame = this.#bay(run, stair);
    const fromX = undergroundPlatformKit.openings['island-stair'].footprint?.fromX ?? -4.95;
    const pos = new THREE.Vector3(fromX - 4.0, 0, 0).applyMatrix4(frame);
    const mouth = new THREE.Vector3(fromX, 0, 0).applyMatrix4(frame);
    return {
      position: pos,
      yawRad: Math.atan2(-(mouth.x - pos.x), -(mouth.z - pos.z)),
    };
  }

  dispose(): void {
    this.#marks?.dispose();
    for (const f of this.#fields) {
      f.dispose();
    }
    for (const b of this.#boards) {
      b.live.dispose();
    }
    for (const rack of this.#lampRacks) {
      rack.bar.dispose();
    }
    for (const sign of this.#guideSigns) {
      sign.dispose();
    }
    this.#psdTemplates.clear();
    this.group.removeFromParent();
    this.group.clear();
  }
}
