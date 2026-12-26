import {
  type UndergroundModuleKey,
  type UndergroundOpening,
  type UndergroundSection,
  undergroundPlatformKit,
  undergroundProfile,
} from '@senkiro/rail-3d-assets';
import {
  DEFAULT_CONSIST_LAYOUT,
  GeometryBuffers,
  type SmoothTrack,
  type StationExplorerSocket,
  type SunOccluder,
  type SweepStation,
  sweepProfile,
  sweepStations,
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
import {
  disposeTemplateGeometry,
  type MergedPart,
  mergeByMaterial,
  requireNode,
  trackParts,
} from './glb-kit.ts';
import { whenSignFontReady } from './led-surface.ts';
import {
  BAY_PITCH_M,
  PLATFORM_EDGE_M,
  PLATFORM_HEIGHT_M,
  type PlatformBay,
  type PlatformRun,
  type StationStopPlan,
} from './platform-plan.ts';
import { type InstancePart, ProximityInstances } from './proximity-instances.ts';
import type { AlignmentService, UndergroundStationStyle } from './rail-alignment.ts';
import { DETAIL_LAYER, MIRROR_CLASS, MIRROR_LAYER } from './reflection-buffers.ts';
import { type BoardContent, boardContent } from './signage.ts';
import type {
  StairApproachZone,
  StationLayerLike,
  StationLayerOptions,
  TrackApproach,
} from './station-layer.ts';
import { applyWorldLighting } from './world-lighting.ts';

const ZERO_ORIGIN = new THREE.Vector3(0, 0, 0);
const FIXTURE_M = 160;
const STRUCTURE_M = 900;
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

interface AnimatedPsdUnit {
  readonly doorL: THREE.Object3D;
  readonly doorR: THREE.Object3D;
  readonly restLX: number;
  readonly restRX: number;
  readonly strokeLX: number;
  readonly strokeRX: number;
}

interface PsdTemplates {
  readonly unit: THREE.Object3D;
  readonly filler: THREE.Object3D;
  readonly key: 'psd-half' | 'psd-full';
}

/** Platform screen door bank animated via the shared `PlatformDoorSink` contract. */
export class UndergroundPsdBank implements PlatformDoorSink {
  readonly trackId: string;
  readonly anchorId: string;
  readonly #units: readonly AnimatedPsdUnit[];
  #lastProgress = -1;
  #lastState: PlatformDoorState = {
    status: 'closed',
    progress: 0,
    installed: true,
    syncedTrainId: null,
  };

  constructor(trackId: string, anchorId: string, units: readonly AnimatedPsdUnit[]) {
    this.trackId = trackId;
    this.anchorId = anchorId;
    this.#units = units;
  }

  get state(): PlatformDoorState {
    return this.#lastState;
  }

  get unitCount(): number {
    return this.#units.length;
  }

  applyDoorState(state: PlatformDoorState): void {
    this.#lastState = state;
    const p = state.installed === true ? Math.max(0, Math.min(1, state.progress)) : 0;
    if (Math.abs(p - this.#lastProgress) < 1e-4) {
      return;
    }
    this.#lastProgress = p;
    for (const unit of this.#units) {
      unit.doorL.position.x = unit.restLX + unit.strokeLX * p;
      unit.doorR.position.x = unit.restRX + unit.strokeRX * p;
      unit.doorL.updateMatrix();
      unit.doorR.updateMatrix();
    }
  }
}

/** Smoothly interpolates `edgeM` and `widthM` along a platform run. */
function interpolateBay(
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

/**
 * Constructs `SweepStation[]` for `frame: 'platform'` (platform centreline, Y = railTop + 1.1 m,
 * zero cant) or `frame: 'back'` (side-platform back wall, Y = railTop + 1.1 m, zero cant).
 */
export function buildUndergroundFrameStations(
  track: SmoothTrack,
  run: PlatformRun,
  fromM: number,
  toM: number,
  frame: 'platform' | 'back',
): SweepStation[] {
  const base = sweepStations(track, fromM, toM, ZERO_ORIGIN, null);
  const sign = run.side === 'left' ? 1 : -1;
  return base.map((st) => {
    const { edgeM, widthM } = interpolateBay(run.bays, st.chainageM);
    // In smooth-track, right vector (rx, rz) = (-lx, -lz); left vector is (-rx, -rz).
    const lx = -st.rx;
    const lz = -st.rz;
    const lateral = frame === 'platform' ? sign * (edgeM + widthM / 2) : sign * (edgeM + widthM);
    return {
      chainageM: st.chainageM,
      x: st.x + lx * lateral,
      y: st.y + PLATFORM_HEIGHT_M,
      z: st.z + lz * lateral,
      rx: st.rx,
      rz: st.rz,
      cantRad: 0,
    };
  });
}

/**
 * Constructs `SweepStation[]` along the opposite rail edge of an island platform when only one
 * track drives the platform run (or for mirrored fixed-edge components).
 */
function buildOppositeEdgeStations(
  track: SmoothTrack,
  run: PlatformRun,
  fromM: number,
  toM: number,
): SweepStation[] {
  const base = sweepStations(track, fromM, toM, ZERO_ORIGIN, null);
  const sign = run.side === 'left' ? 1 : -1;
  return base.map((st) => {
    const { edgeM, widthM } = interpolateBay(run.bays, st.chainageM);
    const lx = -st.rx;
    const lz = -st.rz;
    // Track centre on the opposite side of the island platform.
    const lateral = sign * (edgeM + widthM + PLATFORM_EDGE_M);
    return {
      chainageM: st.chainageM,
      x: st.x + lx * lateral,
      y: st.y,
      z: st.z + lz * lateral,
      rx: st.rx,
      rz: st.rz,
      cantRad: 0,
    };
  });
}

/** Scales raw metre UVs `[acrossM, alongM]` by `1 / textureRepeatM` in place. */
export function scaleSweptUvs(
  buffers: GeometryBuffers,
  startVertex: number,
  textureRepeatM: readonly number[] | null,
): void {
  if (!textureRepeatM || textureRepeatM.length < 2) {
    return;
  }
  const across = textureRepeatM[0] as number;
  const along = textureRepeatM[1] as number;
  if (!(across > 0) || !(along > 0)) {
    return;
  }
  const invAcross = 1 / across;
  const invAlong = 1 / along;
  for (let v = startVertex; v < buffers.vertexCount; v += 1) {
    const idx = v * 2;
    buffers.uvs[idx] = (buffers.uvs[idx] as number) * invAcross;
    buffers.uvs[idx + 1] = (buffers.uvs[idx + 1] as number) * invAlong;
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

/** Platform bay local frame: X along track, Y up, Z right (no Z stretch). */
function bayFrame(track: SmoothTrack, run: PlatformRun, bay: PlatformBay): THREE.Matrix4 {
  const p = track.sample(bay.chainageM);
  const k = (run.side === 'left' ? 1 : -1) * (bay.edgeM + bay.widthM / 2);
  const t = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const right = new THREE.Vector3(-p.lx, 0, -p.lz);
  const up = new THREE.Vector3().crossVectors(right, t).normalize();
  const m = new THREE.Matrix4().makeBasis(t, up, right);
  m.setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
  return m;
}

/** Track-edge frame for PSDs and edge parts (`origin: 'platform-edge'`, track towards `+Z`). */
function edgeFrame(
  track: SmoothTrack,
  run: PlatformRun,
  chainageM: number,
  edgeM: number,
): THREE.Matrix4 {
  const p = track.sample(chainageM);
  const t = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const left = new THREE.Vector3(p.lx, 0, p.lz);
  const right = new THREE.Vector3(-p.lx, 0, -p.lz);
  const up = new THREE.Vector3().crossVectors(right, t).normalize();
  // When platform is on the left, track lies towards +right (+Z of PSD).
  // When platform is on the right, rotate 180° about Y so +Z points towards +left (the track).
  const m =
    run.side === 'left'
      ? new THREE.Matrix4().makeBasis(t, up, right)
      : new THREE.Matrix4().makeBasis(t.clone().negate(), up, left);
  const sign = run.side === 'left' ? 1 : -1;
  m.setPosition(p.x + p.lx * sign * edgeM, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * sign * edgeM);
  return m;
}

/** Track-centred frame at rail top (`origin: 'rail-top'`), mirroring if trackside wall swaps side. */
function trackFrame(track: SmoothTrack, chainageM: number, flip = false): THREE.Matrix4 {
  const p = track.sample(chainageM);
  const t = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const right = new THREE.Vector3(-p.lx, 0, -p.lz);
  const up = new THREE.Vector3().crossVectors(right, t).normalize();
  const m = flip
    ? new THREE.Matrix4().makeBasis(t.clone().negate(), up, right.clone().negate())
    : new THREE.Matrix4().makeBasis(t, up, right);
  m.setPosition(p.x, p.y, p.z);
  return m;
}

function isDescendantOfAny(
  node: THREE.Object3D,
  root: THREE.Object3D,
  names: ReadonlySet<string>,
): boolean {
  for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) {
    if (names.has(n.name)) {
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
 * Continuous curved underground station & tunnel assembler built on `p4-station-kit/underground`
 * and `@senkiro/world-3d-motion`'s `sweepProfile`, with deduplicated `mat_ug_*` materials,
 * non-perforated stair floor, ceiling opening skipping, V3-W4 SSR floor reflection (without
 * elevated canopy tube reflections), operator-specific boards/signs, and `PlatformDoorSink` PSDs.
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
  readonly #interiorLights: THREE.PointLight[] = [];
  #psdTemplates: PsdTemplates | null = null;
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
      kitVersion: options.style?.kitVersion ?? undergroundPlatformKit.version,
    };
    this.group.name = 'senk-underground-stations';
    const walkable: WalkableSurface[] = [];
    const sockets: StationExplorerSocket[] = [];
    const stairZones: StairApproachZone[] = [];
    const anchors: StationCanopyProbeAnchor[] = [];
    const stairFootprint = undergroundPlatformKit.openings['island-stair'].footprint;
    for (const run of options.runs) {
      const track = this.#track(run);
      run.bays.forEach((bay, i) => {
        const frame = bayFrame(track, run, bay);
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
      const c = bayFrame(track, run, middle).elements;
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

  async load(): Promise<void> {
    const { models } = this.#o;
    const isIsland = this.#style.platformKind === 'island';
    const bayKey: UndergroundModuleKey = isIsland ? 'island-bay' : 'side-bay';
    const trackwayKey: UndergroundModuleKey = isIsland ? 'trackway-single' : 'trackway-double';
    const tunnelKey: UndergroundModuleKey =
      this.#style.tunnelKind === 'box' ? 'tunnel-box' : 'tunnel-circle';

    const keysToLoad: UndergroundModuleKey[] = [
      bayKey,
      'island-end',
      'island-stair',
      'sign-hanger',
      trackwayKey,
      tunnelKey,
    ];
    if (this.#style.tunnelKind === 'circle') {
      keysToLoad.push('portal-circle');
    }
    if (this.#style.columnVariant !== 'none') {
      keysToLoad.push(this.#style.columnVariant);
    }
    if (this.#style.screenDoors === 'half') {
      keysToLoad.push('psd-half', 'psd-half-filler');
    } else if (this.#style.screenDoors === 'full') {
      keysToLoad.push('psd-full', 'psd-full-filler');
    }

    const loadedKit = new Map<UndergroundModuleKey, THREE.Object3D>();
    const [kitRoots, clockRoot, vendingRoot, binsRoot] = await Promise.all([
      Promise.all(keysToLoad.map((k) => models.load(this.#kitPath(k)))),
      models.load('v2-shared/station-clock.glb'),
      models.load('v2-shared/vending-machine.glb'),
      models.load('v2-shared/trash-bins.glb'),
    ]);
    keysToLoad.forEach((k, idx) => {
      const root = kitRoots[idx] as THREE.Object3D;
      this.#deduplicateMaterials(root);
      loadedKit.set(k, root);
    });

    // 1. Continuous curved profile sweep for platform edges, paving, ceiling, trackway & tunnels.
    this.#sweepPlatforms(bayKey);
    this.#sweepTrackwaysAndTunnels(trackwayKey, tunnelKey);

    // 2. Placed non-swept GLB details (`placedNodes`, hiding `sweptNodes`).
    const bayRoot = loadedKit.get(bayKey) as THREE.Object3D;
    const stairRoot = loadedKit.get('island-stair') as THREE.Object3D;
    const endRoot = loadedKit.get('island-end') as THREE.Object3D;
    this.#addPlacedBays(bayKey, bayRoot, stairRoot, endRoot);

    const colKey = this.#style.columnVariant;
    if (colKey !== 'none') {
      const colRoot = loadedKit.get(colKey);
      if (colRoot) {
        this.#addColumns(bayKey, colRoot);
      }
    }

    const portalRoot = loadedKit.get('portal-circle');
    if (portalRoot) {
      this.#addPortals(portalRoot);
    }

    // 3. Retain PSD templates for `addBoardingMarks()` once train door centers are known.
    if (this.#style.screenDoors !== 'none') {
      const psdKey = this.#style.screenDoors === 'full' ? 'psd-full' : 'psd-half';
      const fillerKey = this.#style.screenDoors === 'full' ? 'psd-full-filler' : 'psd-half-filler';
      const unit = loadedKit.get(psdKey);
      const filler = loadedKit.get(fillerKey);
      if (unit && filler) {
        this.#psdTemplates = {
          unit: this.#cloneTemplate(unit),
          filler: this.#cloneTemplate(filler),
          key: psdKey,
        };
      }
    }

    // 4. Operator departure boards, name signs, suspended guide signs, clocks, lamps & fixtures.
    this.#addFixtures(bayKey, { vending: vendingRoot, bins: binsRoot });
    this.#addBoards(bayKey);
    this.#addBoardingLamps(bayKey);
    this.#addClocks(bayKey, clockRoot);
    this.#addNameSigns(bayKey);
    this.#addGuideSigns(bayKey, loadedKit.get('sign-hanger') as THREE.Object3D);
    this.#addInteriorLights();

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
   * Sweeps all continuous underground platform sections along `SmoothTrack` using `sweepProfile`
   * + `undergroundProfile`, respecting all three frames (`track`, `platform`, `back`), widening,
   * UV repeat `[acrossM, alongM]`, non-perforated stair floor, ceiling opening skipping, and
   * V3-W4 satin-floor SSR (never `reflectCanopyTubes`).
   */
  #sweepPlatforms(bayKey: UndergroundModuleKey): void {
    const isIsland = bayKey === 'island-bay';
    const nominalWidthM = isIsland
      ? undergroundPlatformKit.islandWidthM
      : undergroundPlatformKit.sideWidthM;
    const baseSections = undergroundPlatformKit.sections.filter((s) => s.modules.includes(bayKey));
    const stairCeilingSection = undergroundPlatformKit.sections.find(
      (s) => s.id === 'ceiling-stair',
    );
    const stairCeilingOpening = undergroundPlatformKit.openings['island-stair'].ceiling;

    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const avgWidthM =
        run.bays.reduce((sum, b) => sum + b.widthM, 0) / Math.max(1, run.bays.length);
      const extraWidthM = Math.max(0, avgWidthM - nominalWidthM);
      const stairBay = run.bays[run.stairBay];
      const openFromM =
        isIsland && stairBay && stairCeilingOpening
          ? Math.max(run.fromM, stairBay.chainageM + stairCeilingOpening.fromX)
          : run.toM;
      const openToM =
        isIsland && stairBay && stairCeilingOpening
          ? Math.min(run.toM, stairBay.chainageM + stairCeilingOpening.toX)
          : run.toM;

      // Buckets keyed by `materialName|satin` so paving keeps its own SSR mirror mesh.
      const buckets = new Map<
        string,
        {
          readonly materialName: string;
          readonly isPaving: boolean;
          readonly buffers: GeometryBuffers;
        }
      >();
      const bucketFor = (section: UndergroundSection) => {
        const isPaving = section.node === 'paving' || section.node === 'edge_band';
        const key = `${section.material}|${isPaving ? 1 : 0}`;
        let entry = buckets.get(key);
        if (!entry) {
          entry = { materialName: section.material, isPaving, buffers: new GeometryBuffers() };
          buckets.set(key, entry);
        }
        return entry.buffers;
      };

      const appendSpan = (
        section: UndergroundSection,
        stations: readonly SweepStation[],
        mirror: boolean,
      ) => {
        if (stations.length < 2) {
          return;
        }
        const profile = undergroundProfile(section, { extraWidthM, mirror });
        const buffers = bucketFor(section);
        const startVertex = buffers.vertexCount;
        sweepProfile(stations, profile, section.closed, buffers);
        scaleSweptUvs(buffers, startVertex, section.textureRepeatM);
      };

      // Full-length stations for track, opposite edge (island), and platform/back frames.
      const primaryTrackStations = sweepStations(track, run.fromM, run.toM, ZERO_ORIGIN, null);
      const oppositeTrackStations = isIsland
        ? buildOppositeEdgeStations(track, run, run.fromM, run.toM)
        : null;
      const platformFrame = isIsland ? 'platform' : 'back';
      const fullPlatformStations = buildUndergroundFrameStations(
        track,
        run,
        run.fromM,
        run.toM,
        platformFrame,
      );

      // Ceiling intervals split cleanly around `openings['island-stair'].ceiling`.
      const beforeOpen =
        openFromM > run.fromM + 0.05
          ? buildUndergroundFrameStations(track, run, run.fromM, openFromM, platformFrame)
          : null;
      const insideOpen =
        openToM > openFromM + 0.05
          ? buildUndergroundFrameStations(track, run, openFromM, openToM, platformFrame)
          : null;
      const afterOpen =
        run.toM > openToM + 0.05
          ? buildUndergroundFrameStations(track, run, openToM, run.toM, platformFrame)
          : null;

      for (const section of baseSections) {
        if (section.frame === 'track') {
          // Fixed edge distance: `mirror: false` when platform is on track's right, `true` on left.
          const primaryMirror = run.side === 'left';
          appendSpan(section, primaryTrackStations, primaryMirror);
          if (oppositeTrackStations) {
            appendSpan(section, oppositeTrackStations, !primaryMirror);
          }
          continue;
        }

        // `frame === 'platform'` or `frame === 'back'`.
        const skipOverStair =
          isIsland && (section.id === 'ceiling-inner' || section.id === 'ceiling-vault');
        const mirrors: readonly boolean[] =
          section.frame === 'back'
            ? [run.side === 'right']
            : section.bothSides
              ? [false, true]
              : [false];

        for (const mirror of mirrors) {
          if (skipOverStair && insideOpen) {
            if (beforeOpen) {
              appendSpan(section, beforeOpen, mirror);
            }
            if (afterOpen) {
              appendSpan(section, afterOpen, mirror);
            }
          } else {
            // Note: `paving` is NEVER cut for `island-stair` (`openings['island-stair'].floor === null`).
            appendSpan(section, fullPlatformStations, mirror);
          }
        }
      }

      // Sweep trimmed `ceiling-stair` strips across the stair ceiling opening.
      if (isIsland && stairCeilingSection && insideOpen) {
        for (const mirror of stairCeilingSection.bothSides ? [false, true] : [false]) {
          appendSpan(stairCeilingSection, insideOpen, mirror);
        }
      }

      for (const { materialName, isPaving, buffers } of buckets.values()) {
        if (buffers.vertexCount === 0) {
          continue;
        }
        const geometry = this.#o.registry.trackGeometry(buffers.toGeometry());
        const mesh = new THREE.Mesh(geometry, this.#materialByName(materialName));
        mesh.name = `senk-ug-sweep-${materialName}`;
        mesh.receiveShadow = true;
        mesh.castShadow = !isPaving;
        if (isPaving) {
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

  /**
   * Sweeps continuous underground trackways beside every platform (`trackway-single` /
   * `trackway-double`) and continuous tunnels (`tunnel-circle` / `tunnel-box`) between stations.
   */
  #sweepTrackwaysAndTunnels(
    trackwayKey: UndergroundModuleKey,
    tunnelKey: UndergroundModuleKey,
  ): void {
    const trackwaySections = undergroundPlatformKit.sections.filter((s) =>
      s.modules.includes(trackwayKey),
    );
    const tunnelSections = undergroundPlatformKit.sections.filter((s) =>
      s.modules.includes(tunnelKey),
    );

    const buckets = new Map<string, GeometryBuffers>();
    const append = (
      section: UndergroundSection,
      stations: readonly SweepStation[],
      mirror: boolean,
    ) => {
      if (stations.length < 2) {
        return;
      }
      let buffers = buckets.get(section.material);
      if (!buffers) {
        buffers = new GeometryBuffers();
        buckets.set(section.material, buffers);
      }
      const startVertex = buffers.vertexCount;
      sweepProfile(stations, undergroundProfile(section, { mirror }), section.closed, buffers);
      scaleSweptUvs(buffers, startVertex, section.textureRepeatM);
    };

    for (const [trackId, track] of this.#o.tracks) {
      // Collect platform intervals along this track (including shared island faces).
      const stationSpans: {
        readonly fromM: number;
        readonly toM: number;
        readonly mirror: boolean;
      }[] = [];
      for (const run of this.#o.runs) {
        if (run.trackId === trackId) {
          stationSpans.push({
            fromM: run.fromM,
            toM: run.toM,
            mirror: run.side === 'left',
          });
        } else if (run.shared?.trackId === trackId) {
          // Locate opposite platform face along the shared track.
          const firstBay = run.bays[0];
          const lastBay = run.bays.at(-1);
          if (firstBay && lastBay) {
            const pA = this.#track(run).sample(firstBay.chainageM);
            const pB = this.#track(run).sample(lastBay.chainageM);
            const sA = nearestChainageOn(track, pA.x, pA.z);
            const sB = nearestChainageOn(track, pB.x, pB.z);
            const fromM = Math.max(0, Math.min(sA, sB) - BAY_PITCH_M / 2);
            const toM = Math.min(track.lengthM, Math.max(sA, sB) + BAY_PITCH_M / 2);
            const mid = track.sample((fromM + toM) / 2);
            const platMid = this.#track(run).sample((run.fromM + run.toM) / 2);
            const sign = run.side === 'left' ? 1 : -1;
            const px = platMid.x + platMid.lx * sign * (PLATFORM_EDGE_M + 3.6);
            const pz = platMid.z + platMid.lz * sign * (PLATFORM_EDGE_M + 3.6);
            // Dot with track's right vector (-lx, -lz): > 0 means platform is on right (mirror=false).
            const dotRight = (px - mid.x) * -mid.lx + (pz - mid.z) * -mid.lz;
            stationSpans.push({ fromM, toM, mirror: dotRight < 0 });
          }
        }
      }
      stationSpans.sort((a, b) => a.fromM - b.fromM);

      // Sweep station trackways inside each platform span.
      for (const span of stationSpans) {
        const stations = sweepStations(track, span.fromM, span.toM, ZERO_ORIGIN, null);
        for (const section of trackwaySections) {
          const mirrors = section.bothSides ? [false, true] : [span.mirror];
          for (const mirror of mirrors) {
            append(section, stations, mirror);
          }
        }
      }

      // Sweep tunnels on every gap outside station spans.
      let cursor = 0;
      const tunnelSpans: { readonly fromM: number; readonly toM: number }[] = [];
      for (const span of stationSpans) {
        if (span.fromM > cursor + 1) {
          tunnelSpans.push({ fromM: cursor, toM: span.fromM });
        }
        cursor = Math.max(cursor, span.toM);
      }
      if (track.lengthM > cursor + 1) {
        tunnelSpans.push({ fromM: cursor, toM: track.lengthM });
      }
      for (const span of tunnelSpans) {
        const stations = sweepStations(track, span.fromM, span.toM, ZERO_ORIGIN, null);
        for (const section of tunnelSections) {
          const mirrors = section.bothSides ? [false, true] : [false];
          for (const mirror of mirrors) {
            append(section, stations, mirror);
          }
        }
      }
    }

    for (const [materialName, buffers] of buckets) {
      if (buffers.vertexCount === 0) {
        continue;
      }
      const geometry = this.#o.registry.trackGeometry(buffers.toGeometry());
      const mesh = new THREE.Mesh(geometry, this.#materialByName(materialName));
      mesh.name = `senk-ug-tunnel-${materialName}`;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  /**
   * Places non-swept GLB detail nodes (`placedNodes`) per bay while hiding `module.sweptNodes`
   * so straight segments never overlap the continuous curve sweep.
   */
  #addPlacedBays(
    bayKey: UndergroundModuleKey,
    bayRoot: THREE.Object3D,
    stairRoot: THREE.Object3D,
    endRoot: THREE.Object3D,
  ): void {
    const build = (
      key: UndergroundModuleKey,
      root: THREE.Object3D,
      name: string,
      pick: (run: PlatformRun, i: number) => boolean,
      rotateEnd = false,
    ) => {
      const hidden = new Set(undergroundPlatformKit.modules[key].sweptNodes);
      const parts = mergeByMaterial(root, {
        include: (n) => n === root || !isDescendantOfAny(n, root, hidden),
      });
      if (parts.length === 0) {
        return;
      }
      trackParts(parts, this.#o.registry);
      const instParts: InstancePart[] = parts.map((p: MergedPart) => ({
        geometry: p.geometry,
        material: this.#materialByName(p.materialName),
        maxDistanceM: STRUCTURE_M,
        castShadow: false,
      }));
      const field = new ProximityInstances(name, instParts, this.#o.registry, 4);
      for (const run of this.#o.runs) {
        const track = this.#track(run);
        const matrices: THREE.Matrix4[] = [];
        run.bays.forEach((b, i) => {
          if (!pick(run, i)) {
            return;
          }
          const m = bayFrame(track, run, b);
          if (rotateEnd && i === 0) {
            m.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
          }
          matrices.push(m);
        });
        if (matrices.length > 0) {
          field.set(String(run.platformId), matrices);
        }
      }
      this.#fields.push(field);
      this.group.add(field.group);
    };

    const isIsland = bayKey === 'island-bay';
    build(
      bayKey,
      bayRoot,
      'senk-ug-bays',
      (run, i) => i !== run.stairBay && (!isIsland || (i !== 0 && i !== run.bays.length - 1)),
    );
    if (isIsland) {
      build('island-stair', stairRoot, 'senk-ug-stairs', (run, i) => i === run.stairBay);
      build(
        'island-end',
        endRoot,
        'senk-ug-ends',
        (run, i) => i !== run.stairBay && (i === 0 || i === run.bays.length - 1),
        true,
      );
    }
  }

  /** Places platform columns at `socket_column_*`, respecting `island-stair` footprint clearance. */
  #addColumns(bayKey: UndergroundModuleKey, columnRoot: THREE.Object3D): void {
    const parts = mergeByMaterial(columnRoot);
    if (parts.length === 0) {
      return;
    }
    trackParts(parts, this.#o.registry);
    const field = new ProximityInstances(
      'senk-ug-columns',
      parts.map((p) => ({
        geometry: p.geometry,
        material: this.#materialByName(p.materialName),
        maxDistanceM: FIXTURE_M,
        layer: DETAIL_LAYER,
      })),
      this.#o.registry,
      8,
    );
    const sockets = undergroundPlatformKit.modules[bayKey].sockets;
    const colSocketKeys = Object.keys(sockets).filter(
      (k) => k.startsWith('socket_column_centre_') || k.startsWith('socket_column_'),
    );
    const centreSockets = colSocketKeys.filter((k) => k.startsWith('socket_column_centre_'));
    const chosenKeys = centreSockets.length > 0 ? centreSockets : colSocketKeys.slice(0, 2);
    const footprint = undergroundPlatformKit.openings['island-stair'].footprint;

    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const matrices: THREE.Matrix4[] = [];
      run.bays.forEach((bay, i) => {
        if (i === 0 || i === run.bays.length - 1) {
          return;
        }
        const base = bayFrame(track, run, bay);
        for (const key of chosenKeys) {
          const at = sockets[key]?.at;
          if (!at || at.length < 3) {
            continue;
          }
          const lx = at[0] as number;
          const ly = at[1] as number;
          const lz = at[2] as number;
          if (i === run.stairBay && insideUndergroundOpening(footprint, lx, lz)) {
            continue;
          }
          matrices.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(lx, ly, lz)));
        }
      });
      if (matrices.length > 0) {
        field.set(String(run.platformId), matrices);
      }
    }
    this.#fields.push(field);
    this.group.add(field.group);
  }

  /** Places circular shield tunnel portal walls at both ends of every underground station. */
  #addPortals(portalRoot: THREE.Object3D): void {
    const parts = mergeByMaterial(portalRoot);
    if (parts.length === 0) {
      return;
    }
    trackParts(parts, this.#o.registry);
    const field = new ProximityInstances(
      'senk-ug-portals',
      parts.map((p) => ({
        geometry: p.geometry,
        material: this.#materialByName(p.materialName),
        maxDistanceM: STRUCTURE_M,
      })),
      this.#o.registry,
      4,
    );
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const matrices: THREE.Matrix4[] = [
        trackFrame(track, run.fromM, true),
        trackFrame(track, run.toM, false),
      ];
      field.set(String(run.platformId), matrices);
    }
    this.#fields.push(field);
    this.group.add(field.group);
  }

  /**
   * Places boarding marks and animated platform screen doors (`psd-half` / `psd-full` + fillers)
   * aligned to `planBoardingDoors`, wiring each platform's PSD bank to `PlatformDoorSink`.
   */
  addBoardingMarks(options: {
    readonly stops: ReadonlyMap<string, readonly StationStopPlan[]>;
    readonly doorCentersM: readonly number[];
    readonly anisotropy: number;
  }): void {
    const { runs, tracks, services, registry } = this.#o;
    const rawDoors = planBoardingDoors({
      runs,
      tracks,
      services,
      stops: options.stops,
      carPitchM: DEFAULT_CONSIST_LAYOUT.couplerPitchM,
      doorCentersM: options.doorCentersM,
    });
    const stairFootprint = undergroundPlatformKit.openings['island-stair'].footprint;
    const doors = rawDoors.filter((d) => {
      const stair = d.run.bays[d.run.stairBay];
      if (!stair) {
        return true;
      }
      const dx = d.chainageM - stair.chainageM;
      return !insideUndergroundOpening(stairFootprint, dx, 0);
    });
    const marks = new BoardingMarks({
      doors,
      services,
      doorsPerCar: options.doorCentersM.length,
      frame: (d: BoardingDoor) =>
        bayFrame(this.#track(d.run), d.run, { ...d.bay, chainageM: d.chainageM }),
      registry,
      anisotropy: options.anisotropy,
      lit: (m) => this.#lit(m),
    });
    this.#marks = marks;
    if (marks.mesh) {
      marks.mesh.layers.set(DETAIL_LAYER);
      this.group.add(marks.mesh);
    }

    if (this.#psdTemplates) {
      this.#placeScreenDoors(doors, this.#psdTemplates);
    }
  }

  #placeScreenDoors(doors: readonly BoardingDoor[], templates: PsdTemplates): void {
    const moving = undergroundPlatformKit.modules[templates.key].moving;
    const moveL = moving.find((m) => m.node === 'door_L');
    const moveR = moving.find((m) => m.node === 'door_R');
    const strokeLX = moveL?.strokeX ?? -0.97;
    const strokeRX = moveR?.strokeX ?? 0.97;
    const { unitLengthM, fillerNominalM } = undergroundPlatformKit.screenDoors;

    // Group boarding doors per `(run, trackId)` so each platform face gets its own `UndergroundPsdBank`.
    const grouped = new Map<
      string,
      {
        readonly run: PlatformRun;
        readonly trackId: string;
        readonly ownEdge: boolean;
        readonly doors: BoardingDoor[];
      }
    >();
    for (const d of doors) {
      const trackId = d.ownEdge ? d.run.trackId : (d.run.shared?.trackId ?? d.run.trackId);
      const key = `${d.run.platformId}:${trackId}:${d.ownEdge ? 1 : 0}`;
      let entry = grouped.get(key);
      if (!entry) {
        entry = { run: d.run, trackId, ownEdge: d.ownEdge, doors: [] };
        grouped.set(key, entry);
      }
      entry.doors.push(d);
    }

    const fillerParts = mergeByMaterial(templates.filler);
    const fillerField =
      fillerParts.length > 0
        ? new ProximityInstances(
            'senk-ug-psd-fillers',
            fillerParts.map((p) => ({
              geometry: this.#o.registry.trackGeometry(p.geometry),
              material: this.#materialByName(p.materialName),
              maxDistanceM: FIXTURE_M,
              layer: DETAIL_LAYER,
            })),
            this.#o.registry,
            16,
          )
        : null;

    for (const { run, trackId, ownEdge, doors: list } of grouped.values()) {
      const ownTrack = this.#track(run);
      const sorted = [...list].sort((a, b) => a.chainageM - b.chainageM);
      const units: AnimatedPsdUnit[] = [];
      const fillerMatrices: THREE.Matrix4[] = [];
      const doorEdgeMatrix = (chainageM: number, bay: PlatformBay): THREE.Matrix4 => {
        if (ownEdge) {
          return edgeFrame(ownTrack, run, chainageM, bay.edgeM);
        }
        // Opposite edge of an island platform: mirror across the platform width.
        const p = ownTrack.sample(chainageM);
        const t = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
        const left = new THREE.Vector3(p.lx, 0, p.lz);
        const right = new THREE.Vector3(-p.lx, 0, -p.lz);
        const up = new THREE.Vector3().crossVectors(right, t).normalize();
        const sign = run.side === 'left' ? 1 : -1;
        const m =
          run.side === 'left'
            ? new THREE.Matrix4().makeBasis(t.clone().negate(), up, left)
            : new THREE.Matrix4().makeBasis(t, up, right);
        const offset = sign * (bay.edgeM + bay.widthM);
        m.setPosition(p.x + p.lx * offset, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * offset);
        return m;
      };

      sorted.forEach((d, idx) => {
        const copy = templates.unit.clone(true);
        const doorL = requireNode(copy, 'door_L', templates.key);
        const doorR = requireNode(copy, 'door_R', templates.key);
        doorL.matrixAutoUpdate = false;
        doorR.matrixAutoUpdate = false;
        units.push({
          doorL,
          doorR,
          restLX: doorL.position.x,
          restRX: doorR.position.x,
          strokeLX,
          strokeRX,
        });
        this.#place(copy, doorEdgeMatrix(d.chainageM, d.bay), FIXTURE_M);

        // Span filler screen between adjacent PSD doorway units.
        const next = sorted[idx + 1];
        if (next && fillerField) {
          const gapM = next.chainageM - d.chainageM - unitLengthM;
          if (gapM > 0.08 && gapM < 8) {
            const midS = (d.chainageM + next.chainageM) / 2;
            const fm = doorEdgeMatrix(midS, d.bay).multiply(
              new THREE.Matrix4().makeScale(gapM / fillerNominalM, 1, 1),
            );
            fillerMatrices.push(fm);
          }
        }
      });

      if (fillerField && fillerMatrices.length > 0) {
        fillerField.set(`${run.platformId}:${trackId}:${ownEdge ? 1 : 0}`, fillerMatrices);
      }
      if (units.length > 0) {
        this.#psdBanks.push(new UndergroundPsdBank(trackId, run.anchorId, units));
      }
    }

    if (fillerField) {
      this.#fields.push(fillerField);
      this.group.add(fillerField.group);
    }
  }

  #socketMatrix(
    bayKey: UndergroundModuleKey,
    socketName: string,
    run: PlatformRun,
    bayIndex: number,
  ): THREE.Matrix4 {
    const bay = run.bays[bayIndex] as PlatformBay;
    const at = undergroundPlatformKit.modules[bayKey].sockets[socketName]?.at ?? [0, 3.0, 0];
    return bayFrame(this.#track(run), run, bay).multiply(
      new THREE.Matrix4().makeTranslation(at[0] as number, at[1] as number, at[2] as number),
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

  #addFixtures(
    bayKey: UndergroundModuleKey,
    roots: Record<'vending' | 'bins', THREE.Object3D>,
  ): void {
    const layout: Record<'vending' | 'bins', readonly [number, number]> = {
      vending: [6, 3],
      bins: [6, 4],
    };
    const sockets = undergroundPlatformKit.modules[bayKey].sockets;
    for (const [name, root] of Object.entries(roots) as ['vending' | 'bins', THREE.Object3D][]) {
      const socketName = `socket_${name}`;
      if (!sockets[socketName]) {
        continue;
      }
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
      const byRun = new Map<PlatformRun, THREE.Matrix4[]>();
      this.#eachBay(every, phase, (run, i) => {
        const list = byRun.get(run) ?? [];
        list.push(this.#socketMatrix(bayKey, socketName, run, i));
        byRun.set(run, list);
      });
      for (const [run, list] of byRun) {
        field.set(String(run.platformId), list);
      }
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

  #addBoards(bayKey: UndergroundModuleKey): void {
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
          const m = this.#socketMatrix(bayKey, 'socket_atos', run, i)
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

  #addBoardingLamps(bayKey: UndergroundModuleKey): void {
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
          const m = this.#socketMatrix(bayKey, 'socket_atos', run, i)
            .multiply(new THREE.Matrix4().makeTranslation(0, -0.58, 0))
            .multiply(turn);
          this.#place(body.clone(true), m, FIXTURE_M);
        },
        [run],
      );
      this.#lampRacks.push({ trackId: run.trackId, anchorId: run.anchorId, bar });
    }
  }

  #addClocks(bayKey: UndergroundModuleKey, clockRoot: THREE.Object3D): void {
    const template = this.#prepareSharedGlb(clockRoot);
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
    this.#eachBay(4, 3, (run, i) => {
      const copy = template.clone(true);
      this.#clocks.push({
        root: copy,
        hour: requireNode(copy, 'clock_hour', 'station-clock.glb'),
        minute: requireNode(copy, 'clock_minute', 'station-clock.glb'),
        second: requireNode(copy, 'clock_second', 'station-clock.glb'),
      });
      const m = this.#socketMatrix(bayKey, 'socket_clock', run, i)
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

  #addNameSigns(bayKey: UndergroundModuleKey): void {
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
          const m = this.#socketMatrix(bayKey, 'socket_station_sign', run, i).multiply(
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

  /** Mounts operator-specific suspended exit/transfer guide signs onto `sign-hanger` sockets. */
  #addGuideSigns(bayKey: UndergroundModuleKey, hangerRoot: THREE.Object3D): void {
    if (typeof document === 'undefined') {
      return;
    }
    const anisotropy = this.#o.anisotropy ?? 8;
    const hangerTemplate = this.#cloneTemplate(hangerRoot);
    const turnAcross = new THREE.Matrix4().makeRotationY(Math.PI / 2);

    for (const run of this.#o.runs) {
      const spec = this.#o.stationSignage?.[run.anchorId];
      const service = this.#o.services.get(run.trackId) as AlignmentService;
      if (!spec) {
        continue;
      }
      const layout = resolveGuideSignLayout(service.guideSignLayoutId);
      const face = this.#o.registry.trackGeometry(new THREE.PlaneGeometry(3.4, 0.36));
      const texture = this.#renderSignTexture(
        layout.panel,
        buildGuideSignFields({ layoutId: layout.id, spec, service }),
        anisotropy,
      );
      const faceMat = createSignFaceMaterial(this.#o.registry, layout, texture, (m) =>
        this.#lit(m),
      );
      this.#signMaterials.push(faceMat);

      const mountAt = (
        bayIdx: number,
        socketName: 'socket_guide_exit' | 'socket_guide_transfer',
      ) => {
        if (bayIdx < 0 || bayIdx >= run.bays.length) {
          return;
        }
        const unit = hangerTemplate.clone(true);
        for (const side of [1, -1]) {
          const plane = new THREE.Mesh(face, faceMat);
          plane.position.set(side * 0.055, -0.2, 0);
          plane.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
          unit.add(plane);
        }
        const m = this.#socketMatrix(bayKey, socketName, run, bayIdx);
        this.#place(unit, m, 160);
      };

      const nearStair =
        run.stairBay >= 2 ? run.stairBay - 2 : Math.min(run.bays.length - 1, run.stairBay + 2);
      mountAt(nearStair, 'socket_guide_exit');
      if (run.stairBay + 1 < run.bays.length - 1) {
        mountAt(run.stairBay + 1, 'socket_guide_transfer');
      } else if (run.stairBay - 1 > 0) {
        mountAt(run.stairBay - 1, 'socket_guide_transfer');
      }

      // Also keep a standalone guide board just ahead of the stair mouth if sockets were omitted.
      const stair = run.bays[run.stairBay];
      if (stair && !undergroundPlatformKit.modules[bayKey].sockets.socket_guide_exit) {
        const sign = new THREE.Group();
        const makeHousing = housingMeshes(layout.housing, this.#o.registry, (m) => this.#lit(m));
        sign.add(...makeHousing());
        for (const side of [1, -1]) {
          const plane = new THREE.Mesh(face, faceMat);
          plane.rotation.y = side === 1 ? 0 : Math.PI;
          plane.position.z = side * layout.faceZ;
          sign.add(plane);
        }
        const m = bayFrame(this.#track(run), run, stair)
          .multiply(new THREE.Matrix4().makeTranslation(-5.4, 2.8, 0))
          .multiply(turnAcross);
        this.#place(sign, m, 160);
      }
    }
  }

  /**
   * Adds bounded underground station fill lights (zero shadows, no shader recompilation churn)
   * so deep underground granite floors, tiles and trains read cleanly inside the tunnel box.
   */
  #addInteriorLights(): void {
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      const midIdx = run.bays.length >> 1;
      const bay = run.bays[midIdx];
      if (!bay) {
        continue;
      }
      const m = bayFrame(track, run, bay).elements;
      const light = new THREE.PointLight(0xf6f4ee, 22, 110, 1.3);
      light.position.set(m[12], m[13] + 3.2, m[14]);
      light.name = `senk-ug-fill-${run.anchorId}`;
      this.#o.registry.trackDisposable(light);
      this.#interiorLights.push(light);
      this.group.add(light);
    }
  }

  *lamps(): IterableIterator<DualLayerLampSource> {
    for (const run of this.#o.runs) {
      const track = this.#track(run);
      for (const bay of run.bays) {
        const m = bayFrame(track, run, bay).elements;
        for (const k of [-3, 3]) {
          yield {
            positionScene: [m[12] + m[0] * k, m[13] + 0.5, m[14] + m[2] * k],
            radiusM: 14,
            colorLinear: [1, 0.97, 0.92],
            intensity: 0.065,
            layer: 'elevated',
          };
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
    return this.#nameSignPlaces.get(`${anchorId}:${trackId}`) ?? null;
  }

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
    const frame = bayFrame(this.#track(run), run, stair);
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
    for (const light of this.#interiorLights) {
      light.dispose();
    }
    this.#psdTemplates = null;
    this.group.removeFromParent();
    this.group.clear();
  }
}

function nearestChainageOn(track: SmoothTrack, x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  let at = 0;
  for (let s = 0; s <= track.lengthM; s += 4) {
    const p = track.sample(s);
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) {
      best = d;
      at = s;
    }
  }
  return at;
}
