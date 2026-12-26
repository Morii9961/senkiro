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
  housingMeshes,
  type jrEastNameSign,
  paintPanel,
  panelInputs,
  resolveBoardLayout,
  resolveGuideSignLayout,
  resolveNameSignLayout,
  StationBoard,
  syncStationFacilities,
  updateAnalogClockHands,
} from './boards/index.ts';
import { createSignFaceMaterial, hangerMeshes } from './boards/name-sign.ts';
import {
  disposeTemplateGeometry,
  type MergedPart,
  type ModelSource,
  mergeByMaterial,
  requireNode,
  trackParts,
} from './glb-kit.ts';
import { whenSignFontReady } from './led-surface.ts';
import {
  BAY_PITCH_M,
  BAY_WIDTH_M,
  PLATFORM_HEIGHT_M,
  type PlatformBay,
  type PlatformRun,
  type StationStopPlan,
} from './platform-plan.ts';
import { type InstancePart, ProximityInstances } from './proximity-instances.ts';
import type { AlignmentService, StationPlatformSignage } from './rail-alignment.ts';
import { DETAIL_LAYER, MIRROR_CLASS, MIRROR_LAYER } from './reflection-buffers.ts';
import { type BoardContent, boardContent } from './signage.ts';
import { calmFarNormals, polishStone, reflectCanopyTubes } from './station-materials.ts';
import {
  applyWorldLighting,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

const FIXTURE_M = 130;
const CANOPY_M = 900;
const FLOOR_NODES = new Set(['paving', 'tactile_tiles', 'edge_grates']);
const REPLACED_STAIR_NODES = new Set(['exit_lightbox']);
const ROOF_NODE = 'standing_seam_roof';
/** Continuous curved platform sweep step length (m) along SmoothTrack. */
const SWEEP_STEP_M = 2.0;
/** Edge coping + drainage grate width (m) inward from each platform edge. */
const COPING_WIDTH_M = 0.58;
/** JIS T 9251 yellow tactile paving strip width (m), two 30 cm tile rows. */
const TACTILE_WIDTH_M = 0.6;
/** Stairwell opening extents (m) matching jp-platform-stair-escalator-v3.glb. */
const STAIR_OPEN_START_M = -4.5;
const STAIR_OPEN_END_M = 3.3;
const STAIR_OPEN_HALF_Z_M = 1.5;
/** Unified honed grey granite tint applied across the entire platform length (0–220 m). */
const GRANITE = new THREE.Color(0.34, 0.352, 0.375);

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
  readonly anisotropy?: number;
  readonly stationSignage?: Readonly<Record<string, StationPlatformSignage>>;
}

export interface TrackApproach {
  readonly trackId: string;
  readonly anchorId: string | null;
  readonly phase: 'idle' | 'approaching' | 'dwelling' | 'departed';
  readonly distanceM: number | null;
  readonly dwellRemainingS: number | null;
  /** Normalised train door opening fraction `[0, 1]` for synchronized platform screen doors. */
  readonly doorProgress?: number;
  readonly doorClosing?: boolean;
  readonly trainId?: string | null;
}

/** Shared runtime contract implemented by both elevated and underground station layers. */
export interface StationLayerLike {
  readonly group: THREE.Group;
  readonly walkable: readonly WalkableSurface[];
  readonly explorerSockets: readonly StationExplorerSocket[];
  readonly stairZones: readonly StairApproachZone[];
  readonly probeAnchors: readonly StationCanopyProbeAnchor[];
  readonly occluders: readonly SunOccluder[];
  readonly boardCount: number;
  load(): Promise<void>;
  addBoardingMarks(options: {
    readonly stops: ReadonlyMap<string, readonly StationStopPlan[]>;
    readonly doorCentersM: readonly number[];
    readonly anisotropy: number;
    /** Coupler to coupler; the built-in train when absent. */
    readonly carPitchM?: number;
  }): void;
  lamps(): IterableIterator<DualLayerLampSource>;
  setTimeOfDay(sunAltitudeDeg: number): void;
  update(eye: THREE.Vector3, dt: number, hour: number, approaches: readonly TrackApproach[]): void;
  boardContents(): readonly { readonly track: BoardTrack; readonly content: BoardContent }[];
  boardPlace(anchorId: string, trackId: string): THREE.Matrix4 | null;
  nameSignPlace(anchorId: string, trackId: string): THREE.Matrix4 | null;
  stairApproachSpot(
    anchorId: string,
    preferredTrackId?: string,
  ): { readonly position: THREE.Vector3; readonly yawRad: number } | null;
  dispose(): void;
}

export interface StairApproachZone {
  readonly stationId: string;
  /** Top entrance mouth of the stair/escalator well in scene coordinates. */
  readonly mouthPosition: THREE.Vector3;
  /** Center of the inner stairwell trigger zone (strictly inside guardrails). */
  readonly innerCenter: THREE.Vector3;
  readonly innerRadiusM: number;
  readonly outerRadiusM: number;
}

interface BoardTrack {
  readonly anchorId: string;
  readonly trackId: string;
  readonly trackRef: string | null;
}

interface Board {
  readonly track: BoardTrack;
  readonly layoutId: string;
  readonly service: AlignmentService;
  readonly live: StationBoard;
  content: BoardContent;
  /** Where the housings hang; each has two faces. */
  readonly places: readonly THREE.Matrix4[];
}

interface LampRackEntry {
  readonly trackId: string;
  readonly anchorId: string;
  readonly bar: BoardingLampBar;
}

type ClockFace = AnalogClockHands;

interface SignalSet {
  readonly run: PlatformRun;
  readonly red: THREE.MeshStandardMaterial;
  readonly green: THREE.MeshStandardMaterial;
  readonly repeater: THREE.MeshStandardMaterial;
}

/** Builds curved swept platform geometry with continuous UVs and optional bay-frame attributes. */
class PlatformSweepBuilder {
  readonly #p: number[] = [];
  readonly #uv: number[] = [];
  readonly #platCoord: number[] = [];
  readonly #platTangent: number[] = [];
  readonly #i: number[] = [];
  readonly #withPlatFrame: boolean;

  constructor(withPlatFrame = false) {
    this.#withPlatFrame = withPlatFrame;
  }

  quad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    uvA: readonly [number, number],
    uvB: readonly [number, number],
    uvC: readonly [number, number],
    uvD: readonly [number, number],
    platCoords?: readonly [
      readonly [number, number, number],
      readonly [number, number, number],
      readonly [number, number, number],
      readonly [number, number, number],
    ],
    platTangents?: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
  ): void {
    const base = this.#p.length / 3;
    const verts = [a, b, c, d] as const;
    const uvs = [uvA, uvB, uvC, uvD] as const;
    for (let k = 0; k < 4; k += 1) {
      const v = verts[k] as THREE.Vector3;
      const uv = uvs[k] as readonly [number, number];
      this.#p.push(v.x, v.y, v.z);
      this.#uv.push(uv[0], uv[1]);
      if (this.#withPlatFrame && platCoords && platTangents) {
        const pc = platCoords[k] as readonly [number, number, number];
        const pt = platTangents[k] as THREE.Vector3;
        this.#platCoord.push(pc[0], pc[1], pc[2]);
        this.#platTangent.push(pt.x, pt.y, pt.z);
      }
    }
    this.#i.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  get empty(): boolean {
    return this.#i.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.#p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.#uv, 2));
    if (this.#withPlatFrame) {
      g.setAttribute('aPlatCoord', new THREE.Float32BufferAttribute(this.#platCoord, 3));
      g.setAttribute('aPlatTangent', new THREE.Float32BufferAttribute(this.#platTangent, 3));
    }
    g.setIndex(this.#i);
    g.computeVertexNormals();
    return g;
  }
}

interface PlatformSection {
  readonly s: number;
  readonly widthM: number;
  readonly halfWidthM: number;
  readonly zScale: number;
  readonly tangent: THREE.Vector3;
  readonly at: (y: number, z: number) => THREE.Vector3;
  readonly platCoord: (z: number) => readonly [number, number, number];
}

/** Smoothly interpolates `edgeM` and `widthM` between bay centres along a platform run. */
function interpolateBayProfile(
  bays: readonly PlatformBay[],
  s: number,
): { readonly edgeM: number; readonly widthM: number } {
  const first = bays[0] as PlatformBay;
  const last = bays.at(-1) as PlatformBay;
  if (s <= first.chainageM) {
    return { edgeM: first.edgeM, widthM: first.widthM };
  }
  if (s >= last.chainageM) {
    return { edgeM: last.edgeM, widthM: last.widthM };
  }
  for (let i = 0; i < bays.length - 1; i += 1) {
    const a = bays[i] as PlatformBay;
    const b = bays[i + 1] as PlatformBay;
    if (s <= b.chainageM) {
      const span = b.chainageM - a.chainageM;
      const t = span > 1e-5 ? (s - a.chainageM) / span : 0;
      return {
        edgeM: a.edgeM + (b.edgeM - a.edgeM) * t,
        widthM: a.widthM + (b.widthM - a.widthM) * t,
      };
    }
  }
  return { edgeM: last.edgeM, widthM: last.widthM };
}

function samplePlatformSection(track: SmoothTrack, run: PlatformRun, s: number): PlatformSection {
  const clampedS = Math.min(track.lengthM, Math.max(0, s));
  const p = track.sample(clampedS);
  const { edgeM, widthM } = interpolateBayProfile(run.bays, s);
  const sign = run.side === 'left' ? 1 : -1;
  const centerK = sign * (edgeM + widthM / 2);
  const zScale = widthM / BAY_WIDTH_M;
  const tangent = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  return {
    s,
    widthM,
    halfWidthM: widthM / 2,
    zScale,
    tangent,
    at: (y: number, z: number) =>
      new THREE.Vector3(
        p.x + p.lx * (centerK - z),
        p.y + PLATFORM_HEIGHT_M + y,
        p.z + p.lz * (centerK - z),
      ),
    platCoord: (z: number) => [s - run.fromM - BAY_PITCH_M / 2, z / zScale, 1 / zScale] as const,
  };
}

/** Sorted unique chainages along a platform run, including exact stairwell opening cuts. */
export function buildPlatformSlices(run: PlatformRun): number[] {
  const cuts = new Set<number>([run.fromM, run.toM]);
  const length = run.toM - run.fromM;
  const steps = Math.max(1, Math.ceil(length / SWEEP_STEP_M));
  for (let i = 1; i < steps; i += 1) {
    cuts.add(run.fromM + (length * i) / steps);
  }
  const stair = run.bays[run.stairBay];
  if (stair) {
    for (const offset of [STAIR_OPEN_START_M, STAIR_OPEN_END_M]) {
      const cut = stair.chainageM + offset;
      if (cut > run.fromM + 0.05 && cut < run.toM - 0.05) {
        cuts.add(cut);
      }
    }
  }
  const sorted = [...cuts].sort((a, b) => a - b);
  const out: number[] = [];
  for (const s of sorted) {
    const prev = out.at(-1);
    if (prev === undefined || s - prev > 0.02) {
      out.push(s);
    }
  }
  if (out.length > 0 && Math.abs((out.at(-1) as number) - run.toM) > 1e-4) {
    out[out.length - 1] = run.toM;
  }
  return out;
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
export class StationLayer implements StationLayerLike {
  readonly group = new THREE.Group();
  readonly walkable: readonly WalkableSurface[];
  readonly explorerSockets: readonly StationExplorerSocket[];
  readonly stairZones: readonly StairApproachZone[];
  readonly probeAnchors: readonly StationCanopyProbeAnchor[];
  readonly occluders: readonly SunOccluder[];
  readonly #o: StationLayerOptions;
  readonly #fields: ProximityInstances[] = [];
  readonly #boards: Board[] = [];
  readonly #clocks: ClockFace[] = [];
  readonly #lampRacks: LampRackEntry[] = [];
  readonly #signals: SignalSet[] = [];
  readonly #lampMaterials: THREE.MeshStandardMaterial[] = [];
  readonly #signMaterials: THREE.MeshStandardMaterial[] = [];
  readonly #nameSignPlaces = new Map<string, THREE.Matrix4>();
  readonly #detail: { readonly object: THREE.Object3D; readonly maxM: number }[] = [];
  /** Brightness of the canopy tubes as the floor mirrors them. */
  readonly #tubeGlow = { value: 0 };
  #elapsedS = 0;

  constructor(options: StationLayerOptions) {
    this.#o = options;
    this.group.name = 'senk-stations';
    const walkable: WalkableSurface[] = [];
    const sockets: StationExplorerSocket[] = [];
    const stairZones: StairApproachZone[] = [];
    const anchors: StationCanopyProbeAnchor[] = [];
    const occluders: SunOccluder[] = [];
    for (const run of options.runs) {
      const track = this.#track(run);
      run.bays.forEach((bay, i) => {
        const frame = bayMatrix(track, run, bay, false);
        const m = frame.elements;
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
          const zScale = bay.widthM / BAY_WIDTH_M;
          const innerRadiusM = Math.min(1.2, Math.max(0.75, STAIR_OPEN_HALF_Z_M * zScale - 0.35));
          const innerCenter = new THREE.Vector3(1.2, 0, 0).applyMatrix4(frame);
          const mouthPosition = new THREE.Vector3(STAIR_OPEN_END_M, 0, 0).applyMatrix4(frame);
          sockets.push({
            stationId: run.anchorId,
            position: innerCenter,
            radiusM: innerRadiusM,
          });
          stairZones.push({
            stationId: run.anchorId,
            mouthPosition,
            innerCenter,
            innerRadiusM,
            outerRadiusM: 6.5,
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
    this.stairZones = stairZones;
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
    this.#addBoardingLamps(root(0));
    this.#addClocks(root(0), root(3), root(4));
    this.#addSignals(root(0), root(5), root(6));
    this.#addNameSigns(root(0));
    this.#addExitTransferSigns();
    for (const r of loaded) {
      disposeTemplateGeometry(r);
    }
  }

  /** Anti-aliased coping stone + drainage grate strip texture (mipmapped, zero far-edge shimmer). */
  #createCopingTexture(anisotropy: number): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const c = canvas.getContext('2d');
    if (!c) {
      return null;
    }
    // u (X) = 1.2 m along track (two 0.6 m coping blocks); v (Y) = 0.58 m edge -> inward
    // Outer chamfered nosing (0..8%)
    c.fillStyle = '#75797d';
    c.fillRect(0, 0, 512, 42);
    // Honed stone coping block (8..56%)
    c.fillStyle = '#c8c5bc';
    c.fillRect(0, 42, 512, 244);
    // Subtle anti-slip grooves (soft contrast to avoid distant aliasing)
    c.fillStyle = '#b4b0a7';
    for (let i = 0; i < 6; i += 1) {
      c.fillRect(0, 74 + i * 32, 512, 9);
    }
    // 0.6 m transverse coping slab joints
    c.fillStyle = '#99968e';
    c.fillRect(0, 42, 4, 244);
    c.fillRect(254, 42, 4, 244);
    // Outer alloy trim of drain channel (56..60%)
    c.fillStyle = '#9aa0a3';
    c.fillRect(0, 286, 512, 20);
    // Brushed metallic drainage grate (60..95%)
    c.fillStyle = '#60666b';
    c.fillRect(0, 306, 512, 182);
    c.fillStyle = '#7b8287';
    for (let x = 6; x < 512; x += 16) {
      c.fillRect(x, 314, 9, 166);
    }
    // Inner alloy trim abutting tactile blocks (95..100%)
    c.fillStyle = '#9aa0a3';
    c.fillRect(0, 488, 512, 24);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = anisotropy;
    return this.#o.registry.trackTexture(texture);
  }

  /** JIS T 9251 yellow tactile paving strip (outer warning dots + inner guidance bars). */
  #createTactileTexture(anisotropy: number): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const c = canvas.getContext('2d');
    if (!c) {
      return null;
    }
    // 0.60 m along track (two 30 cm tiles) × 0.60 m across (outer dot row + inner bar row)
    c.fillStyle = '#ebb816';
    c.fillRect(0, 0, 512, 512);
    // Tile joint lines (30 cm grid)
    c.fillStyle = '#b98b09';
    c.fillRect(0, 0, 512, 4);
    c.fillRect(0, 254, 512, 5);
    c.fillRect(0, 508, 512, 4);
    c.fillRect(0, 0, 4, 512);
    c.fillRect(254, 0, 5, 512);
    // Outer row (v = 0..0.5): 5×5 truncated warning domes per 30 cm tile
    for (let tile = 0; tile < 2; tile += 1) {
      const ox = tile * 256;
      for (let gx = 0; gx < 5; gx += 1) {
        for (let gy = 0; gy < 5; gy += 1) {
          const cx = ox + 30 + gx * 49;
          const cy = 28 + gy * 49;
          c.fillStyle = '#c5960b';
          c.beginPath();
          c.arc(cx + 2, cy + 3, 13, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#f8d247';
          c.beginPath();
          c.arc(cx, cy, 11.5, 0, Math.PI * 2);
          c.fill();
        }
      }
      // Inner row (v = 0.5..1.0): 4 longitudinal directional guidance ribs per 30 cm tile
      for (let gy = 0; gy < 4; gy += 1) {
        const ry = 278 + gy * 58;
        c.fillStyle = '#c5960b';
        c.fillRect(ox + 12, ry + 5, 232, 22);
        c.fillStyle = '#f8d247';
        c.fillRect(ox + 10, ry, 232, 18);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = anisotropy;
    return this.#o.registry.trackTexture(texture);
  }

  /**
   * Continuous curved platform sweep along SmoothTrack:
   * unified honed granite paving (0–220 m with zero 30 m material pop), anti-aliased edge coping
   * and drainage grates, continuous unbroken yellow tactile lines, recessed outer concrete apron
   * walls, and exact stairwell cutout in `stairBay`.
   */
  #addBody(): void {
    const anisotropy = this.#o.anisotropy ?? 8;
    const pavers = this.#o.library.groundSets.pavers_tactile;
    const [paverU, paverV] = pavers.physicalSizeM;
    const top = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-slab',
        map: pavers.diffuseMap,
        normalMap: pavers.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        color: GRANITE,
        roughness: 0.38,
      }),
      (m) => {
        polishStone(m);
        reflectCanopyTubes(m, this.#tubeGlow);
      },
    );
    const copingTex = this.#createCopingTexture(anisotropy);
    const coping = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-coping',
        ...(copingTex ? { map: copingTex } : {}),
        color: copingTex ? 0xdedbd4 : 0x9b9890,
        roughness: 0.62,
        metalness: 0.08,
      }),
    );
    const tactileTex = this.#createTactileTexture(anisotropy);
    const tactile = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-tactile',
        ...(tactileTex ? { map: tactileTex } : {}),
        color: tactileTex ? 0xf2eeea : 0xeab816,
        roughness: 0.52,
      }),
    );
    const side = this.#lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-platform-side',
        color: 0x77736b,
        roughness: 0.9,
      }),
    );

    const addHorizontalBand = (
      builder: PlatformSweepBuilder,
      sec0: PlatformSection,
      sec1: PlatformSection,
      z0a: number,
      z0b: number,
      z1a: number,
      z1b: number,
      u0: number,
      u1: number,
      vA0: number,
      vB0: number,
      vA1: number,
      vB1: number,
      withFrame: boolean,
    ) => {
      builder.quad(
        sec0.at(0, z0a),
        sec1.at(0, z1a),
        sec1.at(0, z1b),
        sec0.at(0, z0b),
        [u0, vA0],
        [u1, vA1],
        [u1, vB1],
        [u0, vB0],
        withFrame
          ? [sec0.platCoord(z0a), sec1.platCoord(z1a), sec1.platCoord(z1b), sec0.platCoord(z0b)]
          : undefined,
        withFrame ? [sec0.tangent, sec1.tangent, sec1.tangent, sec0.tangent] : undefined,
      );
    };

    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const slices = buildPlatformSlices(run);
      const sections = slices.map((s) => samplePlatformSection(track, run, s));
      const stair = run.bays[run.stairBay];
      const openStart = stair ? stair.chainageM + STAIR_OPEN_START_M : Number.POSITIVE_INFINITY;
      const openEnd = stair ? stair.chainageM + STAIR_OPEN_END_M : Number.NEGATIVE_INFINITY;
      const stairOpenHalfZ = stair ? STAIR_OPEN_HALF_Z_M * (stair.widthM / BAY_WIDTH_M) : 0;

      const slab = new PlatformSweepBuilder(true);
      const copingSweep = new PlatformSweepBuilder(false);
      const tactileSweep = new PlatformSweepBuilder(false);
      const wall = new PlatformSweepBuilder(false);

      for (let i = 0; i < sections.length - 1; i += 1) {
        const s0 = sections[i] as PlatformSection;
        const s1 = sections[i + 1] as PlatformSection;
        const midS = 0.5 * (s0.s + s1.s);
        const w0 = s0.halfWidthM;
        const w1 = s1.halfWidthM;
        const copingIn0 = w0 - COPING_WIDTH_M;
        const copingIn1 = w1 - COPING_WIDTH_M;
        const inner0 = Math.max(0.25, w0 - COPING_WIDTH_M - TACTILE_WIDTH_M);
        const inner1 = Math.max(0.25, w1 - COPING_WIDTH_M - TACTILE_WIDTH_M);

        // 1. Continuous coping stone + drainage grates along both platform edges (zero overlap)
        const cu0 = (s0.s - run.fromM) / 1.2;
        const cu1 = (s1.s - run.fromM) / 1.2;
        // Left edge: z = -w (outer, v=0) to -copingIn (inner, v=1)
        addHorizontalBand(
          copingSweep,
          s0,
          s1,
          -w0,
          -copingIn0,
          -w1,
          -copingIn1,
          cu0,
          cu1,
          0,
          1,
          0,
          1,
          false,
        );
        // Right edge: z = +copingIn (inner, v=1) to +w (outer, v=0)
        addHorizontalBand(
          copingSweep,
          s0,
          s1,
          copingIn0,
          w0,
          copingIn1,
          w1,
          cu0,
          cu1,
          1,
          0,
          1,
          0,
          false,
        );

        // 2. Continuous unbroken JIS yellow tactile strip (点字ブロック) along both edges
        const tu0 = (s0.s - run.fromM) / 0.6;
        const tu1 = (s1.s - run.fromM) / 0.6;
        addHorizontalBand(
          tactileSweep,
          s0,
          s1,
          -copingIn0,
          -inner0,
          -copingIn1,
          -inner1,
          tu0,
          tu1,
          0,
          1,
          0,
          1,
          false,
        );
        addHorizontalBand(
          tactileSweep,
          s0,
          s1,
          inner0,
          copingIn0,
          inner1,
          copingIn1,
          tu0,
          tu1,
          1,
          0,
          1,
          0,
          false,
        );

        // 3. Unified honed granite paving deck (with exact stairwell cutout in stairBay)
        const pu0 = (s0.s - run.fromM) / paverU;
        const pu1 = (s1.s - run.fromM) / paverU;
        const inStairOpening = midS > openStart && midS < openEnd;
        if (inStairOpening) {
          const cut0 = Math.min(inner0 - 0.1, stairOpenHalfZ);
          const cut1 = Math.min(inner1 - 0.1, stairOpenHalfZ);
          if (cut0 > 0.1 && cut1 > 0.1) {
            addHorizontalBand(
              slab,
              s0,
              s1,
              -inner0,
              -cut0,
              -inner1,
              -cut1,
              pu0,
              pu1,
              -inner0 / paverV,
              -cut0 / paverV,
              -inner1 / paverV,
              -cut1 / paverV,
              true,
            );
            addHorizontalBand(
              slab,
              s0,
              s1,
              cut0,
              inner0,
              cut1,
              inner1,
              pu0,
              pu1,
              cut0 / paverV,
              inner0 / paverV,
              cut1 / paverV,
              inner1 / paverV,
              true,
            );
          }
        } else {
          addHorizontalBand(
            slab,
            s0,
            s1,
            -inner0,
            inner0,
            -inner1,
            inner1,
            pu0,
            pu1,
            -inner0 / paverV,
            inner0 / paverV,
            -inner1 / paverV,
            inner1 / paverV,
            true,
          );
        }

        // 4. Recessed concrete apron skirt walls along both curved edges (overhang lip + recessed wall)
        const wu0 = s0.s - run.fromM;
        const wu1 = s1.s - run.fromM;
        const lipY = -0.14;
        const botY = -1.75;
        const recess = 0.18;
        // Left edge (-w): upper nosing face, soffit, and recessed concrete apron
        wall.quad(
          s0.at(lipY, -w0),
          s1.at(lipY, -w1),
          s1.at(0, -w1),
          s0.at(0, -w0),
          [wu0, 0],
          [wu1, 0],
          [wu1, 0.14],
          [wu0, 0.14],
        );
        wall.quad(
          s0.at(lipY, -w0 + recess),
          s1.at(lipY, -w1 + recess),
          s1.at(lipY, -w1),
          s0.at(lipY, -w0),
          [wu0, 0],
          [wu1, 0],
          [wu1, recess],
          [wu0, recess],
        );
        wall.quad(
          s0.at(botY, -w0 + recess),
          s1.at(botY, -w1 + recess),
          s1.at(lipY, -w1 + recess),
          s0.at(lipY, -w0 + recess),
          [wu0, 0],
          [wu1, 0],
          [wu1, 1.61],
          [wu0, 1.61],
        );
        // Right edge (+w): upper nosing face, soffit, and recessed concrete apron
        wall.quad(
          s1.at(lipY, w1),
          s0.at(lipY, w0),
          s0.at(0, w0),
          s1.at(0, w1),
          [wu1, 0],
          [wu0, 0],
          [wu0, 0.14],
          [wu1, 0.14],
        );
        wall.quad(
          s1.at(lipY, w1 - recess),
          s0.at(lipY, w0 - recess),
          s0.at(lipY, w0),
          s1.at(lipY, w1),
          [wu1, 0],
          [wu0, 0],
          [wu0, recess],
          [wu1, recess],
        );
        wall.quad(
          s1.at(botY, w1 - recess),
          s0.at(botY, w0 - recess),
          s0.at(lipY, w0 - recess),
          s1.at(lipY, w1 - recess),
          [wu1, 0],
          [wu0, 0],
          [wu0, 1.61],
          [wu1, 1.61],
        );
      }

      // Platform start & end concrete cap walls
      const firstSec = sections[0] as PlatformSection;
      const lastSec = sections.at(-1) as PlatformSection;
      wall.quad(
        firstSec.at(-1.75, firstSec.halfWidthM),
        firstSec.at(-1.75, -firstSec.halfWidthM),
        firstSec.at(0, -firstSec.halfWidthM),
        firstSec.at(0, firstSec.halfWidthM),
        [0, 0],
        [firstSec.widthM, 0],
        [firstSec.widthM, 1.75],
        [0, 1.75],
      );
      wall.quad(
        lastSec.at(-1.75, -lastSec.halfWidthM),
        lastSec.at(-1.75, lastSec.halfWidthM),
        lastSec.at(0, lastSec.halfWidthM),
        lastSec.at(0, -lastSec.halfWidthM),
        [0, 0],
        [lastSec.widthM, 0],
        [lastSec.widthM, 1.75],
        [0, 1.75],
      );

      for (const [builder, material] of [
        [slab, top],
        [copingSweep, coping],
        [tactileSweep, tactile],
        [wall, side],
      ] as const) {
        if (builder.empty) {
          continue;
        }
        const geometry = this.#o.registry.trackGeometry(builder.build());
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = material.name;
        mesh.receiveShadow = true;
        mesh.castShadow = builder === slab || builder === wall;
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
      // Floor geometry (paving, tactile_tiles, edge_grates) is replaced by the continuous curved
      // sweep in `#addBody()`, and the generic stair `exit_lightbox` is replaced by station-specific
      // GK-Graphics exit/transfer boards in `#addExitTransferSigns()`.
      const rest = mergeByMaterial(root, {
        include: (n) =>
          n === root ||
          (!this.#isFloor(n, root) && !this.#isReplacedStairNode(n, root) && n.name !== ROOF_NODE),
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
      trackParts([...rest, ...roof], this.#o.registry);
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
      const parts: InstancePart[] = [...rest, ...roof].map((p) => ({
        geometry: p.geometry,
        material: lit(p),
        maxDistanceM: CANOPY_M,
        castShadow: p.materialName !== 'mat_v3_lamp',
      }));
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
    readonly carPitchM?: number;
  }): void {
    const { runs, tracks, services, registry } = this.#o;
    const marks = new BoardingMarks({
      doors: planBoardingDoors({
        runs,
        tracks,
        services,
        stops: options.stops,
        carPitchM: options.carPitchM ?? DEFAULT_CONSIST_LAYOUT.couplerPitchM,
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

  #isReplacedStairNode(node: THREE.Object3D, root: THREE.Object3D): boolean {
    for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) {
      if (REPLACED_STAIR_NODES.has(n.name)) {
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
      const service = this.#o.services.get(trackId) as AlignmentService;
      const layout = resolveBoardLayout(BOARD_LAYOUTS, service.boardLayoutId);
      const initialContent = this.#boardContent(track, 12, null);
      const neighbours = this.#boardNeighbours(run.anchorId);
      const initialFields = buildBoardFields({
        layoutId: layout.id,
        content: initialContent,
        service,
        hour: 12,
        ...neighbours,
      });
      const live = new StationBoard(this.#o.registry, layout, initialFields, (m) => this.#lit(m));
      const faces = live.faces();
      const customHousing =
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
          const copy = customHousing ? new THREE.Group() : template.clone(true);
          if (customHousing) {
            copy.add(...customHousing());
          }
          copy.add(faces.clone(true));
          // The board reads across the platform axis, so passengers walking along it can see it.
          const m = this.#socket(bay, 'socket_atos', run, i);
          if (customHousing) {
            m.multiply(new THREE.Matrix4().makeTranslation(0, -0.58, 0));
          }
          m.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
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

  #addBoardingLamps(bay: THREE.Object3D): void {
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
          const m = this.#socket(bay, 'socket_atos', run, i)
            .multiply(new THREE.Matrix4().makeTranslation(0, -0.35, 0))
            .multiply(turn);
          this.#place(body.clone(true), m, FIXTURE_M);
        },
        [run],
      );
      this.#lampRacks.push({ trackId: run.trackId, anchorId: run.anchorId, bar });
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

  #renderSignTexture(
    panel: typeof jrEastNameSign.panel,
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

  #addNameSigns(bay: THREE.Object3D): void {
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
      const reverseDirection = run.trackId.includes('outer') || run.trackId.includes('outbound');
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
      // Each face points its arrow in the actual physical forward (+X) direction of the track.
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
        // Pure self-lit backlit acrylic via engine helper (never wrapped in #lit).
        const mat = createSignFaceMaterial(this.#o.registry, layout, texture, (m) => this.#lit(m));
        this.#signMaterials.push(mat);
        return mat;
      };
      const frontMat = makeFaceMat(frontTex);
      const backMat = makeFaceMat(backTex);
      const useFallbackRods = !layout.hangers?.length;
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
          const m = this.#socket(bay, 'socket_station_sign', run, i).multiply(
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

  /**
   * Suspended operator-specific Exit & Transfer wayfinding boards above the stair/escalator
   * entrance and nearby approach bays, powered by `GUIDE_SIGN_LAYOUTS`.
   */
  #addExitTransferSigns(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const anisotropy = this.#o.anisotropy ?? 8;
    const defaultRodMat = this.#lit(
      new THREE.MeshStandardMaterial({ color: 0x8b9297, metalness: 0.72, roughness: 0.35 }),
    );
    const defaultRod = this.#o.registry.trackGeometry(
      new THREE.CylinderGeometry(0.02, 0.02, 1.05, 8),
    );
    const turnAcross = new THREE.Matrix4().makeRotationY(Math.PI / 2);

    for (const run of this.#o.runs) {
      const stair = run.bays[run.stairBay];
      const spec = this.#o.stationSignage?.[run.anchorId];
      const service = this.#o.services.get(run.trackId) as AlignmentService;
      if (!stair || !spec) {
        continue;
      }
      const layout = resolveGuideSignLayout(service.guideSignLayoutId);
      const makeHousing = housingMeshes(layout.housing, this.#o.registry, (m) => this.#lit(m));
      const makeHangers = hangerMeshes(layout.hangers, this.#o.registry, (m) => this.#lit(m));
      const face = this.#o.registry.trackGeometry(new THREE.PlaneGeometry(...layout.sizeM));
      const texture = this.#renderSignTexture(
        layout.panel,
        buildGuideSignFields({ layoutId: layout.id, spec, service }),
        anisotropy,
      );
      const faceMat = createSignFaceMaterial(this.#o.registry, layout, texture, (m) =>
        this.#lit(m),
      );
      this.#signMaterials.push(faceMat);
      const useFallbackRods = !layout.hangers?.length;

      const makeSign = () => {
        const sign = new THREE.Group();
        sign.name = `senk-exit-transfer-sign-${run.anchorId}`;
        sign.add(...makeHousing(), ...makeHangers());
        if (useFallbackRods) {
          for (const rx of [-0.76, 0.76]) {
            const hanger = new THREE.Mesh(defaultRod, defaultRodMat);
            hanger.position.set(rx, 0.84, 0);
            sign.add(hanger);
          }
        }
        for (const turn of [0, Math.PI]) {
          const plane = new THREE.Mesh(face, faceMat);
          plane.rotation.y = turn;
          plane.position.z = turn === 0 ? layout.faceZ : -layout.faceZ;
          sign.add(plane);
        }
        return sign;
      };

      const track = this.#track(run);
      // Primary board hung directly over the stair/escalator entrance (`x = +3.656, y = 2.86`).
      const stairFrame = bayMatrix(track, run, stair, false)
        .multiply(new THREE.Matrix4().makeTranslation(3.656, 2.86, 0))
        .multiply(turnAcross);
      this.#place(makeSign(), stairFrame, 160);

      // Secondary approach board two bays away so platform walkers spot exits & transfers early.
      const approachIdx =
        run.stairBay >= 2 ? run.stairBay - 2 : Math.min(run.bays.length - 1, run.stairBay + 2);
      const approachBay = run.bays[approachIdx];
      if (approachBay && approachIdx !== run.stairBay) {
        const approachFrame = bayMatrix(track, run, approachBay, false)
          .multiply(new THREE.Matrix4().makeTranslation(0, 2.86, 0))
          .multiply(turnAcross);
        this.#place(makeSign(), approachFrame, 160);
      }
    }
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
    for (const m of this.#signMaterials) {
      m.emissiveIntensity = on ? 0.78 : 0.95;
    }
    this.#tubeGlow.value = on ? 1 : 0.25;
    for (const b of this.#boards) {
      const led = on ? 1.5 : 3.4;
      const header = on ? 0.16 : 0.12;
      b.live.setGlow({ led, lcd: led, lightbox: header, print: header });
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
        updateAnalogClockHands(c, hour);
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
    return this.#boards.map((b) => ({ track: b.track, content: b.content }));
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

  /** Frame of one backlit station nameplate (`駅名標`) at a station. */
  nameSignPlace(anchorId: string, trackId: string): THREE.Matrix4 | null {
    return this.#nameSignPlaces.get(`${anchorId}:${trackId}`) ?? null;
  }

  /** Standing spot ~4.0 m in front of a station's stair mouth, facing the stairs and exit sign. */
  stairApproachSpot(
    anchorId: string,
    preferredTrackId?: string,
  ): { readonly position: THREE.Vector3; readonly yawRad: number } | null {
    const run =
      (preferredTrackId
        ? this.#o.runs.find((r) => r.anchorId === anchorId && r.trackId === preferredTrackId)
        : undefined) ?? this.#o.runs.find((r) => r.anchorId === anchorId);
    const stair = run?.bays[run.stairBay];
    if (!run || !stair) {
      return null;
    }
    const track = this.#track(run);
    const frame = bayMatrix(track, run, stair, false);
    const pos = new THREE.Vector3(STAIR_OPEN_END_M + 4.0, 0, 0).applyMatrix4(frame);
    const mouth = new THREE.Vector3(STAIR_OPEN_END_M, 0, 0).applyMatrix4(frame);
    const dx = mouth.x - pos.x;
    const dz = mouth.z - pos.z;
    return {
      position: pos,
      yawRad: Math.atan2(-dx, -dz),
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
    this.group.removeFromParent();
    this.group.clear();
  }
}
