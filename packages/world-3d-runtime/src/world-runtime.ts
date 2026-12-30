/// <reference path="../../world-3d-renderer/src/postfx/n8ao.d.ts" />
import type { CityPackConfig } from '@senkiro/city-3d-core';
import { createFetchAssetReader } from '@senkiro/world-3d-assets';
import {
  type CabTelemetry,
  type CameraWorld,
  createCameraInputHandlers,
  SixViewCamera,
  type SixViewMode,
} from '@senkiro/world-3d-motion';
import {
  type AtmosphereRigUpdateResult,
  createDefaultWorldComposerBackend,
  DualHeightLamplightMap,
  detectWebGL2Capabilities,
  type GpuResourceCounts,
  GpuResourceRegistry,
  isZeroGpuResourceCounts,
  loadRealWorldPbrLibrary,
  type MotionBlurPass,
  PhysicalAtmosphereAndHdriRig,
  type QualityTier,
  type RealWorldPbrLibrary,
  type ScreenSpaceReflectionPass,
  StationReflectionProbeRig,
  WorldPostFxPipeline,
  type WorldPostFxRendererLike,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type AssetCategory, AssetLedger, type AssetLedgerSnapshot } from './asset-ledger.ts';
import { ChaseDirector } from './camera-director.ts';
import { WorldRuntimeError } from './errors.ts';
import type { RiddenSegment } from './footprint-layer.ts';
import { createGlbSource, type ModelSource } from './glb-kit.ts';
import { LuminanceMeter } from './luminance-meter.ts';
import type { HubPlace, RailAlignment, SignText } from './rail-alignment.ts';
import { DETAIL_LAYER, ReflectionBuffers, SKY_LAYER } from './reflection-buffers.ts';
import type { TrackApproach } from './station-layer.ts';
import {
  CityTileWorkerClient,
  type StreamRings,
  type TileDecoder,
  type WorkerLike,
} from './streaming-types.ts';
import { createUndergroundEnvironment } from './underground-light.ts';
import { giTintForSky, TRAIN_LINE_POINTS, type WorldLightingContext } from './world-lighting.ts';
import { WorldScene } from './world-scene.ts';

export interface WorldAssetUrls {
  /** Directory holding `hdri/` and `pbr/` of the world asset package. */
  readonly pbr: string;
  /** Directory holding `v3-fleet/`, `v3-station/` and `v2-shared/`. */
  readonly models: string;
  /** Directory holding `p4-fleet/` and `p4-station-kit/`; the one of the models when absent. */
  readonly packs?: string;
  /** Draco decoder directory, with trailing slash. */
  readonly draco: string;
}

export interface LoadProgress {
  readonly stage: 'materials' | 'world' | 'tiles' | 'ready';
  /** 0..1 over the whole load. */
  readonly fraction: number;
}

export interface WorldRuntimeEvents {
  readonly onProgress?: (progress: LoadProgress) => void;
  readonly onStationExplorer?: (anchorId: string) => void;
  readonly onViewModeChange?: (mode: SixViewMode) => void;
  /** Unrecoverable: lost context or a missing asset. The caller shows it and disposes. */
  readonly onError?: (error: Error) => void;
}

export interface WorldRuntimeOptions {
  readonly canvas: HTMLCanvasElement;
  readonly config: CityPackConfig;
  readonly packUrl: string;
  readonly alignment: RailAlignment;
  readonly assets: WorldAssetUrls;
  readonly createWorker: () => WorkerLike;
  readonly quality?: QualityTier;
  readonly localHour?: number;
  /** Month shown by the seasonal rear sign; the sun is always that of mid-October. */
  readonly month?: number;
  readonly startHubId?: string;
  readonly startMode?: SixViewMode;
  readonly reducedMotion?: boolean;
  /** Smear of a rushing train or city on the `high` tier; off by default with reduced motion. */
  readonly motionBlur?: boolean;
  readonly events?: WorldRuntimeEvents;
}

export interface WorldSnapshot {
  readonly ready: boolean;
  readonly viewMode: SixViewMode;
  readonly carNumber: number;
  readonly seated: boolean;
  readonly doorSide: 'L' | 'R';
  readonly nearestHubId: string | null;
  readonly localHour: number;
  /** Camera position in scene metres (east, up, south). */
  readonly eye: readonly [number, number, number];
  readonly sunAltitudeDeg: number;
  readonly quality: QualityTier;
  readonly runRate: number;
  readonly paused: boolean;
  /** Whether the `high` tier smears what rushes past. */
  readonly motionBlur: boolean;
  readonly footprintsVisible: boolean;
  readonly footprintSpans: number;
  readonly telemetry: CabTelemetry;
  /** False where the trains of the line are not modelled: only the station can be visited. */
  readonly trainModelled: boolean;
  /** Detail each car is drawn with, the leading one first; null for a train without levels. */
  readonly trainLevels: readonly ('near' | 'mid' | 'far')[] | null;
  readonly rollingStock: SignText | null;
  readonly board: {
    readonly trackRef: string | null;
    readonly stationJa: string;
    readonly stationEn: string;
    readonly phase: TrackApproach['phase'];
    readonly distanceM: number | null;
    readonly dwellRemainingS: number | null;
  };
  readonly nearbyStair: {
    readonly anchorId: string;
    readonly distanceM: number;
  } | null;
  readonly tilesResident: number;
  readonly tilesTotal: number;
  readonly buildings: number;
  readonly giVolumes: number;
  readonly fps: number;
  readonly frameMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly resolutionScale: number;
  readonly exposure: number;
  readonly gpu: GpuResourceCounts;
  readonly assets: AssetLedgerSnapshot;
}

const RINGS: Readonly<Record<QualityTier, StreamRings>> = {
  high: { nearM: 6000, midM: 7000, farM: 8000, hysteresis: 1.1 },
  default: { nearM: 1400, midM: 6000, farM: 8000, hysteresis: 1.1 },
  compat: { nearM: 384, midM: 1200, farM: 2560, hysteresis: 1.12 },
};
const PIXEL_CAP: Readonly<Record<QualityTier, number>> = { high: 1.5, default: 1.25, compat: 0.7 };
/**
 * Below nine tenths the diodes of the departure boards run together, so the picture never shrinks
 * further; a slow machine picks the compat tier. With this target the scale comes back up on a
 * 60 Hz screen, whose frames never take less than 16.7 ms.
 */
const RESOLUTION = { targetFrameMs: 21, minScale: 0.9, downStep: 0.05, upStep: 0.05 } as const;
const SHADOW_SIZE: Readonly<Record<QualityTier, number>> = {
  high: 4096,
  default: 2048,
  compat: 1024,
};
const SKY_RADIUS_M = 9000;
/** A flight between two stations is over well within this. */
const HEADING_S = 8;
const LAMP_GAIN = 4.2;
/** Room a car takes up around its own axes, pantograph included. */
const CAR_BOX = { halfLengthM: 10, halfWidthM: 1.52, bottomM: 0.2, topM: 5.4 } as const;
/** Standing back from the door, so its frame and posts stay in the picture; the glass is at 1.43. */
const DOOR_EYE_Z_M = 1.05;
/** Wheel travel that narrows the default field of view from 64° to 52° at a door. */
const DOOR_WHEEL = Math.log(52 / 64) / 0.0012;
/** Clear sky at noon lights a surface about a fifth as strongly as the sun does. */
const SUN_GAIN = 2.3;
const SKY_LIGHT_GAIN = 0.72;
/** The ceiling light is in the probes already; the lamps add their pools under each tube. */
const TUNNEL_LAMP_GAIN = 1;
/** What mirrors under ground when a ray finds nothing: the pale ceiling, a dark tunnel below it. */
const TUNNEL_SKY = { zenith: 0.3, horizon: 0.1 } as const;
/** A lit platform is no dusk: the eye does not open further than this. */
const TUNNEL_BRIGHTEST = 1.45;
/** Under a station hall the lamps burn all day and the eye opens wider than on the street. */
const HALL_BRIGHTEST = 2.4;
const HALL_LAMPS = 0.55;
/** Underground stations are white and evenly lit: metered as grey they would come out grey. */
const TUNNEL_KEY = 0.62;
const VIEWS_WITHOUT_TRAIN: ReadonlySet<SixViewMode> = new Set(['platform_walk', 'free_fly']);
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function nightFactor(sunAltitudeDeg: number): number {
  return 1 - smooth(-6, 4, sunAltitudeDeg);
}

export function clockText(hour: number): string {
  const minutes = Math.floor((((hour % 24) + 24) % 24) * 60 + 1e-6);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function assetCategory(url: string): AssetCategory {
  if (/\.hdr(\?|$)/.test(url)) {
    return 'hdri';
  }
  return /\.jpe?g(\?|$)/.test(url) ? 'pbr' : 'other';
}

const NO_APPROACH = {
  anchorId: null,
  phase: 'idle',
  distanceM: null,
  dwellRemainingS: null,
} as const satisfies Omit<TrackApproach, 'trackId'>;

/** The lamp map stores heights; under ground the lowest lamp hangs just over the lowest rail. */
function lowestLampM(alignment: RailAlignment): number {
  let lowest = Number.POSITIVE_INFINITY;
  for (const track of alignment.tracks) {
    for (const [, , h] of track.points) {
      lowest = Math.min(lowest, h);
    }
  }
  return Math.min(-20, Math.floor(lowest) - 2);
}

/** Counts what the tile worker fetched; it does its own requests, out of sight of the page. */
class CountedDecoder implements TileDecoder {
  readonly #inner: TileDecoder;
  readonly #ledger: AssetLedger;

  constructor(inner: TileDecoder, ledger: AssetLedger) {
    this.#inner = inner;
    this.#ledger = ledger;
  }

  async load(...args: Parameters<TileDecoder['load']>): ReturnType<TileDecoder['load']> {
    try {
      const payload = await this.#inner.load(...args);
      this.#ledger.succeeded('tile', args[0].parts.length);
      return payload;
    } catch (error) {
      const e = error as { code?: string; url?: string | null; message?: string };
      if (e.code !== 'ABORTED') {
        const status = /\b([45]\d\d)\b/.exec(e.message ?? '')?.[1];
        this.#ledger.failed('tile', e.url ?? args[0].tile.key, status ? Number(status) : null);
      }
      throw error;
    }
  }

  dispose(): void {
    this.#inner.dispose();
  }
}

/** Things worth a look from right in front of them. */
type PlatformPoint = readonly [alongM: number, upM: number, rightM: number];

export type InspectionSubject = 'board' | 'name_sign' | 'front_sign' | 'rear_sign' | 'side_sign';

/** Longest wait for cars at full detail before the world is shown with what is there. */
const TRAIN_WAIT_S = 8;

/** The running world: owns the renderer, the frame loop and every GPU object. */
export class WorldRuntime {
  readonly hubs: readonly HubPlace[];
  readonly #o: WorldRuntimeOptions;
  readonly #registry: GpuResourceRegistry;
  readonly #ledger: AssetLedger;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #library: RealWorldPbrLibrary;
  readonly #models: ModelSource;
  readonly #workers: CityTileWorkerClient;
  readonly #world: WorldScene;
  readonly #lighting: WorldLightingContext;
  readonly #lamplight: DualHeightLamplightMap;
  readonly #probe: StationReflectionProbeRig;
  readonly #dummyCube: THREE.CubeTexture;
  readonly #atmosphere: PhysicalAtmosphereAndHdriRig;
  readonly #postfx: WorldPostFxPipeline;
  readonly #meter: LuminanceMeter;
  readonly #buffers: ReflectionBuffers;
  readonly #six: SixViewCamera;
  readonly #sunTarget = new THREE.Object3D();
  readonly #sunDirection = new THREE.Vector3(0, 1, 0);
  /** Station the person asked for while the eye is still on its way: it wins over the nearest. */
  #headingFor: { readonly hubId: string; leftS: number } | null = null;
  readonly #lastEye = new THREE.Vector3();
  #eyeSpeed = 0;
  readonly #chase = new ChaseDirector();
  #chaseCar = 0;
  #doorFramed = false;
  readonly #v = new THREE.Vector3();
  readonly #cullEye = new THREE.Vector3(1e9, 0, 0);
  #frameTexture: THREE.Texture | undefined;
  #frameTarget: THREE.WebGLRenderTarget | undefined;
  #compiledTiles = -1;
  #ssr: ScreenSpaceReflectionPass | null = null;
  #blur: MotionBlurPass | null = null;
  #motionBlur = true;
  readonly #velocity = new THREE.Vector3();
  #sky: AtmosphereRigUpdateResult;
  #quality: QualityTier;
  #hour: number;
  readonly #month: number;
  #skyHour = Number.NaN;
  #lampRevision = -1;
  #lampFocus = new THREE.Vector2(1e9, 0);
  #probeKey = '';
  #sinceCity = 1;
  #hubId: string;
  /** The eye is under the street, where neither sky nor city is seen or lights anything. */
  #below = false;
  /** The eye is under the hall of a station above ground. */
  #hall = false;
  #tunnelEnvironment: THREE.Texture | null = null;
  #raf = 0;
  #last = 0;
  #frameMs = 16.7;
  #drawCalls = 0;
  #triangles = 0;
  #lastDoorProgress = 0;
  #ready = false;
  #tilesReady = false;
  /** How long the curtain has waited for the cars nearby to get their full detail. */
  #trainWaitS = 0;
  /** Remaining duration (s) of the gentle first-load camera settle (0 when reducedMotion). */
  #introSettleS = 0;
  #running = false;
  #disposed = false;
  #width = 1;
  #height = 1;

  static async create(options: WorldRuntimeOptions): Promise<WorldRuntime> {
    const gl = options.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new WorldRuntimeError('WEBGL2_UNAVAILABLE', 'This browser offers no WebGL2 context.');
    }
    const registry = new GpuResourceRegistry();
    const ledger = new AssetLedger();
    const renderer = new THREE.WebGLRenderer({ canvas: options.canvas, context: gl });
    const cleanUp: (() => void)[] = [];
    try {
      const quality = options.quality ?? 'default';
      const progress = (stage: LoadProgress['stage'], fraction: number) =>
        options.events?.onProgress?.({ stage, fraction });
      progress('materials', 0.02);
      const plainFetch: typeof fetch = (input, init) => globalThis.fetch(input, init);
      const caps = detectWebGL2Capabilities(gl);
      const anisotropy = Math.min(16, caps.maxAnisotropy);
      const library = await loadRealWorldPbrLibrary({
        read: createFetchAssetReader(options.assets.pbr, ledger.fetcher(assetCategory, plainFetch)),
        registry,
        maxAnisotropy: anisotropy,
      });
      cleanUp.push(() => library.dispose());
      progress('world', 0.35);
      const models = createGlbSource({
        baseUrl: options.assets.models,
        packBaseUrl: options.assets.packs,
        dracoDecoderUrl: options.assets.draco,
        fetchFn: ledger.fetcher(() => 'glb', plainFetch),
        ledger,
        anisotropy,
      });
      cleanUp.push(() => models.dispose());
      const workers = new CityTileWorkerClient(options.createWorker());
      cleanUp.push(() => workers.dispose());

      const atmosphere = new PhysicalAtmosphereAndHdriRig({
        library,
        registry,
        renderer,
        domeRadiusM: SKY_RADIUS_M,
      });
      const lamplight = new DualHeightLamplightMap(
        {
          qualityTier: quality,
          resolution: quality === 'compat' ? 1024 : 2048,
          coverageM: 768,
          updateThresholdM: 96,
          minHeightM: lowestLampM(options.alignment),
        },
        registry,
      );
      const probe = new StationReflectionProbeRig({ registry, resolution: 256 });
      const black = new Uint8Array([0, 0, 0, 255]);
      const dummyCube = registry.trackTexture(
        new THREE.CubeTexture(
          Array.from({ length: 6 }, () => {
            const face = new THREE.DataTexture(black, 1, 1);
            face.needsUpdate = true;
            return face;
          }) as unknown as HTMLImageElement[],
        ),
      );
      dummyCube.needsUpdate = true;
      const lighting: WorldLightingContext = {
        lamplight: lamplight.uniforms,
        aerial: atmosphere.aerialUniforms,
        giTint: { value: new THREE.Color(1, 1, 1) },
        stationCube: { value: dummyCube },
        stationWeight: { value: 0 },
        stationCentre: { value: new THREE.Vector3() },
        night: { value: 0 },
        trainLine: {
          value: Array.from({ length: TRAIN_LINE_POINTS }, () => new THREE.Vector3(1e6, 0, 0)),
        },
      };
      const world = await WorldScene.load({
        config: options.config,
        packUrl: options.packUrl,
        alignment: options.alignment,
        library,
        registry,
        models,
        decoder: new CountedDecoder(workers, ledger),
        fetchFn: ledger.fetcher(() => 'tile', plainFetch),
        lighting,
        rings: RINGS[quality],
        anisotropy,
        sky: atmosphere,
        decodeImage: (jpeg) =>
          createImageBitmap(new Blob([jpeg as BlobPart], { type: 'image/jpeg' }), {
            premultiplyAlpha: 'none',
            colorSpaceConversion: 'none',
          }),
      });
      cleanUp.push(() => world.dispose());
      progress('tiles', 0.6);
      return new WorldRuntime(options, {
        registry,
        ledger,
        renderer,
        library,
        models,
        workers,
        world,
        lighting,
        lamplight,
        probe,
        dummyCube,
        atmosphere,
        quality,
      });
    } catch (error) {
      for (const f of cleanUp.reverse()) {
        f();
      }
      registry.disposeAll();
      renderer.dispose();
      renderer.forceContextLoss();
      throw error;
    }
  }

  private constructor(
    options: WorldRuntimeOptions,
    parts: {
      registry: GpuResourceRegistry;
      ledger: AssetLedger;
      renderer: THREE.WebGLRenderer;
      library: RealWorldPbrLibrary;
      models: ModelSource;
      workers: CityTileWorkerClient;
      world: WorldScene;
      lighting: WorldLightingContext;
      lamplight: DualHeightLamplightMap;
      probe: StationReflectionProbeRig;
      dummyCube: THREE.CubeTexture;
      atmosphere: PhysicalAtmosphereAndHdriRig;
      quality: QualityTier;
    },
  ) {
    this.#o = options;
    this.#registry = parts.registry;
    this.#ledger = parts.ledger;
    this.#renderer = parts.renderer;
    this.#library = parts.library;
    this.#models = parts.models;
    this.#workers = parts.workers;
    this.#world = parts.world;
    this.#lighting = parts.lighting;
    this.#lamplight = parts.lamplight;
    this.#probe = parts.probe;
    this.#dummyCube = parts.dummyCube;
    this.#atmosphere = parts.atmosphere;
    this.#quality = parts.quality;
    this.#motionBlur = options.motionBlur ?? !options.reducedMotion;
    this.#hour = options.localHour ?? 12;
    this.#month = options.month ?? 10;
    this.hubs = parts.world.hubs;

    const renderer = this.#renderer;
    renderer.setPixelRatio(1);
    renderer.info.autoReset = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const { scene } = this.#world;
    const sun = this.#atmosphere.sunLight;
    sun.castShadow = true;
    sun.shadow.bias = -0.00025;
    sun.shadow.normalBias = 0.06;
    sun.target = this.#sunTarget;
    this.#atmosphere.skyMesh.layers.set(SKY_LAYER);
    this.#atmosphere.skyMesh.frustumCulled = false;
    this.#world.footprints.group.traverse((o) => o.layers.set(SKY_LAYER));
    scene.add(this.#atmosphere.skyMesh, sun, this.#sunTarget);
    this.#registry.trackDisposable(sun);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.12, SKY_RADIUS_M + 500);
    camera.layers.enable(SKY_LAYER);
    camera.layers.enable(DETAIL_LAYER);
    this.#probe.cubeCamera.layers.enable(SKY_LAYER);
    for (const c of this.#probe.cubeCamera.children) {
      c.layers.enable(SKY_LAYER);
    }
    const eyes = this.#world.train?.eyes;
    this.#six = new SixViewCamera({
      camera,
      carCount: this.#world.service.carCount,
      ...(this.#world.train ? { doorCentersX: this.#world.train.doorPaneCentersX } : {}),
      ...(eyes
        ? {
            cabEyeLocal: eyes.cabEyeM,
            seatEyeLocal: { x: eyes.seatEyeM[0], y: eyes.seatEyeM[1], zAbs: eyes.seatEyeM[2] },
          }
        : {}),
      doorWindowInsetZ: DOOR_EYE_Z_M,
      ...(options.reducedMotion ? { transitionOmega: 60 } : {}),
      onEnterStationExplorer: (id) => options.events?.onStationExplorer?.(id),
    });
    this.#buffers = new ReflectionBuffers(this.#registry);
    this.#meter = new LuminanceMeter(this.#registry);
    this.#postfx = new WorldPostFxPipeline(
      renderer as WorldPostFxRendererLike,
      scene,
      camera,
      this.#registry,
      {
        qualityTier: this.#quality,
        width: 1,
        height: 1,
        fallbackEnvTexture: this.#library.hdris.day_puresky.texture,
        autoExposure: { minExposure: 0.3, maxExposure: HALL_BRIGHTEST },
        resolutionScaler: RESOLUTION,
        composerFactory: (ctx) => {
          const handle = createDefaultWorldComposerBackend(ctx);
          // Ambient occlusion and reflections each swap the two buffers once.
          const swaps = Number(ctx.policy.n8ao.enabled) + Number(ctx.policy.ssr.enabled);
          this.#frameTexture = handle.renderTargets[swaps % 2]?.texture;
          this.#frameTarget = handle.renderTargets[0];
          this.#ssr = handle.ssrPass;
          this.#blur = handle.motionBlurPass ?? null;
          handle.ssrPass?.setSky(
            this.#atmosphere.skyGradient,
            this.#atmosphere.skyUniforms.uSunDirection,
          );
          return handle;
        },
      },
    );
    this.#applyQuality();
    this.#listen();

    if (this.#world.train) {
      this.#world.train.compile = (object) =>
        this.#toFrameTarget(() => renderer.compileAsync(object, camera, scene));
    }
    this.#hubId = options.startHubId ?? this.hubs[0]?.hubId ?? '';
    this.#sky = this.#updateSky();
    this.#world.run.jumpTo(this.#hubId);
    this.#world.run.update(0);
    this.#headingFor = { hubId: this.#hubId, leftS: HEADING_S };
    this.setViewMode(options.startMode ?? 'chase_360');
    if (this.#six.mode === 'free_fly') {
      // Open above the station itself, not somewhere on the way to it.
      this.#flyOver(this.#hubId);
      for (let t = 0; t < 12; t += 0.1) {
        this.#six.update(0.1, this.#cameraWorld());
      }
    } else {
      // Place the eye now: until the first frame it would report the scene origin as its position.
      this.#six.update(1 / 60, this.#cameraWorld());
    }
    this.resize();
  }

  // ---------------------------------------------------------------------------------- controls

  setViewMode(wanted: SixViewMode): void {
    const mode =
      this.#world.train || VIEWS_WITHOUT_TRAIN.has(wanted) ? wanted : ('platform_walk' as const);
    if (mode === 'platform_walk') {
      const spot = this.#world.platformSpot(
        this.#headingFor?.hubId ?? this.#nearestHub() ?? this.#hubId,
      );
      this.#six.setMode('platform_walk', spot ?? {});
    } else if (mode === 'free_fly') {
      this.#six.setMode('free_fly');
    } else {
      if (mode === 'door_window' && this.#six.mode !== mode) {
        this.#six.setDoorSide(this.#openerSide());
      }
      if (mode === 'chase_360' && this.#six.mode !== mode) {
        this.#chase.restart();
      }
      this.#six.setMode(mode);
    }
    this.#o.events?.onViewModeChange?.(this.#six.mode);
  }

  /**
   * Moves the platform walker to a standing spot ~4.0 m in front of the station's stair mouth
   * (inside the outer prompt ring, outside the inner stairwell trigger), looking at the stairs.
   */
  approachStair(hubId: string): boolean {
    const spot = this.#world.stations.stairApproachSpot(hubId, this.#world.trainTrackId);
    if (!spot) {
      return false;
    }
    this.#six.setMode('platform_walk', spot);
    this.#o.events?.onViewModeChange?.(this.#six.mode);
    return true;
  }

  /** Triggers station explorer entry when the platform walker is within an outer stair approach zone. */
  enterNearbyStair(): boolean {
    const near = this.#nearbyStair();
    if (!near) {
      return false;
    }
    this.#o.events?.onStationExplorer?.(near.anchorId);
    return true;
  }

  #nearbyStair(): { readonly anchorId: string; readonly distanceM: number } | null {
    if (this.#six.mode !== 'platform_walk') {
      return null;
    }
    const eye = this.#six.camera.position;
    let best: { readonly anchorId: string; readonly distanceM: number } | null = null;
    for (const z of this.#world.stations.stairZones) {
      if (Math.abs(eye.y - z.mouthPosition.y) > 4.5) {
        continue;
      }
      const d = Math.hypot(eye.x - z.mouthPosition.x, eye.z - z.mouthPosition.z);
      if (d <= z.outerRadiusM && (!best || d < best.distanceM)) {
        best = { anchorId: z.stationId, distanceM: d };
      }
    }
    return best;
  }

  /** Painted car number, 1 to the length of the train. */
  selectCar(carNumber: number): void {
    const i = this.#world.train?.indexOf(carNumber) ?? -1;
    if (i < 0) {
      throw new RangeError(`The train has no car ${carNumber}.`);
    }
    this.#six.selectCar(i + 1);
    this.#six.setChaseCar(i);
    this.#chaseCar = i;
    this.#chase.restart();
  }

  sit(side: 'L' | 'R' = 'L'): void {
    this.#six.sit(side);
  }

  stand(): void {
    this.#six.stand();
  }

  setDoorSide(side: 'L' | 'R'): void {
    this.#six.setDoorSide(side);
  }

  resetView(): void {
    this.#six.resetLook();
    if (this.#six.mode === 'free_fly') {
      this.#flyOver(this.#hubId);
    } else if (this.#six.mode === 'platform_walk') {
      this.setViewMode('platform_walk');
    } else if (this.#six.mode === 'chase_360') {
      this.#chase.restart();
    }
  }

  /**
   * The door to look out of: one that is closed, on the side with the longer view here and along
   * the next kilometre, not the one against a wall.
   */
  #openerSide(): 'L' | 'R' {
    const { run, scenery } = this.#world;
    const pose = run.kinematics.cars[this.#six.selectedCarNumber - 1];
    if (run.platformSide) {
      return run.platformSide === 'L' ? 'R' : 'L';
    }
    if (!pose) {
      return 'L';
    }
    const views = [pose.matrix, ...run.framesAhead([200, 400, 600, 800])];
    const seen = (side: 'L' | 'R') =>
      views.reduce((sum, m, i) => sum + scenery.sideOpenness(m, side) * (i === 0 ? 2 : 1), 0);
    return seen('R') > seen('L') ? 'R' : 'L';
  }

  /** Puts the train at a station and brings the camera along. */
  flyToHub(hubId: string): void {
    if (!this.hubs.some((h) => h.hubId === hubId)) {
      throw new RangeError(`No hub ${hubId} in this city.`);
    }
    this.#hubId = hubId;
    this.#headingFor = { hubId, leftS: HEADING_S };
    this.#world.run.jumpTo(hubId);
    this.#world.run.update(0);
    this.#chase.restart();
    if (this.#six.mode === 'door_window') {
      this.#six.setDoorSide(this.#openerSide());
    }
    if (this.#six.mode === 'free_fly') {
      this.#flyOver(hubId);
    } else if (this.#six.mode === 'platform_walk') {
      const spot = this.#world.platformSpot(hubId);
      if (spot) {
        this.#six.setMode('platform_walk', spot);
      }
    }
  }

  #flyOver(hubId: string): void {
    const hub = this.hubs.find((h) => h.hubId === hubId);
    const spot = this.#world.underground ? null : this.#world.platformSpot(hubId)?.position;
    const target = spot ?? new THREE.Vector3(...(hub?.scene ?? [0, 0, 0]));
    this.#six.flyTo(target, { distanceM: 520, yawRad: 0.75, pitchRad: 0.38 });
  }

  setLocalHour(hour: number): void {
    this.#hour = ((hour % 24) + 24) % 24;
  }

  setRunRate(rate: number): void {
    this.#world.run.rate = Math.min(8, Math.max(0.25, rate));
  }

  setPaused(paused: boolean): void {
    this.#world.run.paused = paused;
  }

  /** The person's own journeys; an empty list draws nothing. */
  setFootprints(segments: readonly RiddenSegment[]): void {
    this.#world.setFootprints(segments);
    this.#world.footprints.group.traverse((o) => o.layers.set(SKY_LAYER));
  }

  setFootprintsVisible(visible: boolean): void {
    this.#world.footprints.group.visible = visible;
  }

  setQuality(quality: QualityTier): void {
    if (quality !== this.#quality) {
      this.#quality = quality;
      this.#postfx.setQualityTier(quality);
      this.#applyQuality();
      this.resize();
    }
  }

  setMotionBlur(on: boolean): void {
    this.#motionBlur = on;
  }

  #applyQuality(): void {
    const { shadow } = this.#atmosphere.sunLight;
    shadow.mapSize.setScalar(SHADOW_SIZE[this.#quality]);
    shadow.map?.dispose();
    shadow.map = null;
  }

  resize(): void {
    const { canvas } = this.#o;
    const ratio = Math.min(globalThis.devicePixelRatio || 1, PIXEL_CAP[this.#quality]);
    const cssWidth = canvas.clientWidth || canvas.width || 1;
    const cssHeight = canvas.clientHeight || canvas.height || 1;
    this.#width = Math.max(2, Math.round(cssWidth * ratio));
    this.#height = Math.max(2, Math.round(cssHeight * ratio));
    this.#postfx.setSize(this.#width, this.#height);
    this.#buffers.setSize(this.#width, this.#height);
    const { camera } = this.#six;
    camera.aspect = cssWidth / cssHeight;
    camera.updateProjectionMatrix();
  }

  #listen(): void {
    const { canvas } = this.#o;
    const input = createCameraInputHandlers(this.#six.input);
    const on = (target: EventTarget, type: string, f: (event: never) => void) =>
      this.#registry.trackDomListener(target, type, f as unknown as EventListener);
    on(canvas, 'pointerdown', (e: PointerEvent) => {
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture?.(e.pointerId);
      input.onPointerDown(e);
    });
    on(canvas, 'pointermove', input.onPointerMove as (e: never) => void);
    on(canvas, 'pointerup', input.onPointerUp as (e: never) => void);
    on(canvas, 'pointercancel', input.onPointerUp as (e: never) => void);
    on(canvas, 'wheel', input.onWheel as (e: never) => void);
    on(canvas, 'contextmenu', (e: Event) => e.preventDefault());
    on(canvas, 'keydown', input.onKeyDown as (e: never) => void);
    on(canvas, 'keyup', input.onKeyUp as (e: never) => void);
    on(canvas, 'blur', () => input.onBlur());
    on(canvas, 'webglcontextlost', (e: Event) => {
      e.preventDefault();
      if (!this.#disposed) {
        this.stop();
        this.#o.events?.onError?.(
          new WorldRuntimeError('CONTEXT_LOST', 'The graphics context was lost.'),
        );
      }
    });
  }

  // -------------------------------------------------------------------------------- frame loop

  start(): void {
    if (this.#running || this.#disposed) {
      return;
    }
    this.#running = true;
    this.#last = performance.now();
    const loop = (now: number) => {
      if (!this.#running) {
        return;
      }
      this.#raf = requestAnimationFrame(loop);
      const elapsed = now - this.#last;
      this.#last = now;
      try {
        this.renderFrame(Math.min(0.1, Math.max(0, elapsed / 1000)), elapsed);
      } catch (error) {
        this.stop();
        this.#o.events?.onError?.(error as Error);
      }
    };
    this.#raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.#running = false;
    cancelAnimationFrame(this.#raf);
  }

  #cameraWorld(): CameraWorld {
    const world = this.#world;
    const tunnel = this.#six.mode === 'free_fly' ? null : world.space;
    return {
      ...(world.train ? { cars: world.run.kinematics.cars } : {}),
      collider: tunnel ?? world.city.roofs,
      ground: tunnel ? world.platforms : world.ground,
      stationExplorerSockets: world.stations.explorerSockets,
    };
  }

  renderFrame(dt: number, elapsedMs = dt * 1000): void {
    if (this.#disposed) {
      return;
    }
    const world = this.#world;
    const { run, train, stations } = world;
    const { camera } = this.#six;
    if (elapsedMs > 0) {
      this.#frameMs += (Math.min(250, elapsedMs) - this.#frameMs) * 0.06;
    }
    run.update(dt);
    if (!run.paused) {
      this.#hour = (this.#hour + (dt * run.rate) / 3600) % 24;
    }
    if (!(Math.abs(this.#hour - this.#skyHour) < 0.02)) {
      this.#sky = this.#updateSky();
    }
    const poses = run.kinematics.cars;
    if (this.#headingFor) {
      this.#headingFor.leftS -= dt;
      if (this.#headingFor.leftS <= 0 || this.#nearestHub() === this.#headingFor.hubId) {
        this.#headingFor = null;
      }
    }
    this.#lastEye.copy(camera.position);
    if (this.#six.mode === 'door_window' && !this.#doorFramed) {
      this.#doorFramed = true;
      this.#six.input.wheelDelta += DOOR_WHEEL;
    }
    const chased = poses[this.#chaseCar];
    if (this.#six.mode === 'chase_360' && chased) {
      this.#chase.steer(this.#six.input, chased.matrix, this.#world.scenery, dt);
    }
    this.#six.update(dt, this.#cameraWorld());
    if (this.#introSettleS > 0) {
      this.#introSettleS = Math.max(0, this.#introSettleS - dt);
      const t = this.#introSettleS / 0.85;
      const ease = t * t * (3 - 2 * t);
      camera.fov += ease * 4.5;
    }
    if (this.#inspecting) {
      this.#placeInspection(this.#inspecting);
    }
    if (this.#held) {
      camera.position.copy(this.#held.eye);
      camera.fov = this.#held.fovDeg ?? camera.fov;
      camera.lookAt(this.#held.target);
    }
    this.#eyeSpeed = dt > 0 ? this.#lastEye.distanceTo(camera.position) / dt : 0;
    camera.updateMatrixWorld();
    const eye = camera.position;
    const { mode } = this.#six;
    const inside = mode === 'interior_roam' || mode === 'door_window' || mode === 'cab_look';
    camera.near = inside
      ? 0.12
      : mode === 'free_fly'
        ? Math.max(0.4, Math.min(6, eye.y / 60))
        : 0.2;
    camera.updateProjectionMatrix();

    const below = world.space?.isBelow(eye) ?? false;
    const hall = !below && world.inStationHall(eye);
    if (below !== this.#below || hall !== this.#hall) {
      this.#below = below;
      this.#hall = hall;
      this.#lampFocus.set(1e9, 0);
      this.#sky = this.#updateSky();
    }
    const night = nightFactor(this.#sky.solar.apparentAltitudeDeg);
    train?.update({
      poses,
      doorClockS: run.doorClockS,
      stop: run.currentStop,
      eye,
      sunDirection: this.#sunDirection,
      dt,
      insideIndex: mode === 'cab_look' ? 0 : inside ? this.#six.selectedCarNumber - 1 : null,
      cabView: mode === 'cab_look',
      doorView: mode === 'door_window',
      night: below ? 1 : night,
    });
    train?.displays?.update(dt, {
      telemetry: run.telemetry(),
      stations: world.displayStations,
      lineColorHex: world.service.lineColorHex,
      lineNameJa: world.service.lineNameJa,
      directionJa: world.service.directionJa,
      clock: clockText(this.#hour),
    });
    train?.signs?.update(dt, {
      telemetry: run.telemetry(),
      stations: world.displayStations,
      service: world.service,
      month: this.#month,
    });
    train?.screens?.update(dt, {
      telemetry: run.telemetry(),
      stations: world.displayStations,
      service: world.service,
    });
    const approaches: TrackApproach[] = [];
    if (train) {
      const doorProgress = train.doors.progress(run.platformSide ?? 'L', run.doorClockS);
      const doorClosing = doorProgress < this.#lastDoorProgress - 1e-4;
      this.#lastDoorProgress = doorProgress;
      approaches.push({
        ...run.approach(),
        doorProgress,
        doorClosing,
        trainId: world.trainTrackId,
      });
    }
    stations.update(eye, dt, this.#hour, approaches);
    this.#updateCity(eye, dt);
    this.#updateLight(eye);
    this.#updateMotion(eye);

    this.#compileAhead();
    this.#renderer.info.reset();
    if (this.#ssr) {
      this.#buffers.render(this.#renderer, world.scene, camera, this.#ssr);
    }
    this.#postfx.renderFrame({
      dtSec: dt,
      lastFrameTimeMs: this.#ready ? Math.min(100, elapsedMs) : 16,
      // A night street should read as night, so the eye adapts only part of the way.
      ...(this.#meter.value === null
        ? {}
        : { sceneLuminanceLinear: this.#meteredLuminance(night, inside) }),
    });
    this.#meter.sample(this.#renderer, this.#frameTexture);
    this.#drawCalls = this.#renderer.info.render.calls;
    this.#triangles = this.#renderer.info.render.triangles;
  }

  /**
   * Hands the shaders of everything in the scene to the driver at once. Left to the first frame that
   * needs them they compile one after the other, half a second each; the driver works in parallel.
   */
  #compileAhead(): void {
    const tiles = this.#world.city.stats().tilesResident;
    if (this.#ready || (this.#compiledTiles >= 0 && this.#compiledTiles > 0 === tiles > 0)) {
      return;
    }
    this.#compiledTiles = tiles;
    this.#toFrameTarget(() => this.#renderer.compile(this.#world.scene, this.#six.camera));
  }

  /** Programs differ between the screen and a linear target; frames are drawn to the latter. */
  #toFrameTarget<T>(compile: () => T): T {
    const previous = this.#renderer.getRenderTarget();
    this.#renderer.setRenderTarget(this.#frameTarget ?? null);
    try {
      return compile();
    } finally {
      this.#renderer.setRenderTarget(previous);
    }
  }

  /**
   * What the eye adapts to. From inside the train it is the view outside that must be readable, and
   * a daylight scene is never brightened as if it were dusk.
   */
  #meteredLuminance(night: number, inside: boolean): number {
    if (this.#below) {
      const measured = (this.#meter.value ?? 0.18) * TUNNEL_KEY * (inside ? 1.35 : 1);
      return Math.max(measured, 0.18 / TUNNEL_BRIGHTEST);
    }
    const measured = (this.#meter.value ?? 0.18) * (1 + 0.6 * night) * (inside ? 1.35 : 1);
    const brightest = this.#hall
      ? HALL_BRIGHTEST
      : 0.95 + 0.55 * smooth(12, 3, this.#sky.solar.apparentAltitudeDeg);
    return Math.max(measured, 0.18 / brightest);
  }

  #updateCity(eye: THREE.Vector3, dt: number): void {
    const { city } = this.#world;
    this.#sinceCity += dt;
    if (this.#sinceCity < 0.4 && eye.distanceTo(this.#cullEye) < 12) {
      return;
    }
    const waitedS = this.#sinceCity;
    this.#sinceCity = 0;
    this.#cullEye.copy(eye);
    city.update(eye);
    // A line under ground has no surface of its own up in the city, and the other way round.
    const giNear = this.#world.tunnelGi ?? city.giAt(eye.x, eye.z);
    if (giNear) {
      this.#world.fixedGi.use(giNear.uniforms);
    }
    const stats = city.manager.debugStats();
    if (!this.#ready) {
      const done = stats.loadsCompleted + stats.loadsFailed;
      const total = Math.max(1, stats.loadsStarted + stats.inflight, done);
      this.#o.events?.onProgress?.({ stage: 'tiles', fraction: 0.6 + 0.38 * (done / total) });
    }
    if (!this.#ready && stats.inflight === 0 && stats.loadsFailed > 0) {
      const [failure] = this.#ledger.snapshot().failures;
      throw new WorldRuntimeError(
        'ASSET_MISSING',
        `${stats.loadsFailed} city tiles could not be loaded.`,
        failure?.url ?? null,
      );
    }
    if (stats.inflight === 0 && stats.loadsCompleted > 0) {
      this.#world.updateHalls();
      if (!this.#tilesReady) {
        this.#tilesReady = true;
      } else if (!this.#ready) {
        const { train } = this.#world;
        this.#trainWaitS += waitedS;
        if (train?.settled === false && this.#trainWaitS < TRAIN_WAIT_S) {
          return;
        }
        train?.goLive();
        this.#ready = true;
        if (!this.#o.reducedMotion) {
          this.#introSettleS = 0.85;
        }
        this.#o.events?.onProgress?.({ stage: 'ready', fraction: 1 });
      }
    }
  }

  #updateSky(): AtmosphereRigUpdateResult {
    this.#skyHour = this.#hour;
    const sky = this.#atmosphere.updateForCityPack(this.#o.config, this.#hour);
    const altitude = sky.solar.apparentAltitudeDeg;
    this.#atmosphere.sunLight.intensity *= SUN_GAIN;
    this.#atmosphere.applyToScene(this.#world.scene, sky);
    this.#sunDirection.set(...sky.solar.sunDirectionScene).normalize();
    // The dusk and night photos were exposed for their own scenes: bring them to the scale of the
    // probes, or whatever lies outside a probe volume would glow.
    const { day_puresky, dusk_puresky, night_station } = sky.hdriWeights;
    const skyLight = SKY_LIGHT_GAIN * (day_puresky + 0.7 * dusk_puresky + 0.2 * night_station);
    this.#world.scene.environmentIntensity *= skyLight;
    giTintForSky(sky.hdriWeights, sky.aerial.sunIntensity, this.#lighting.giTint.value);
    this.#lighting.giTint.value.multiplyScalar(SKY_LIGHT_GAIN);
    this.#world.city.setSky(altitude, this.#hour);
    this.#world.stations.setTimeOfDay(altitude);
    const night = nightFactor(altitude);
    this.#world.footprints.setNight(night);
    // Station and street lamps come on before sunset; by day they add nothing one could see.
    const lamps = Math.max(night, 0.3 * smooth(10, 5, altitude), this.#hall ? HALL_LAMPS : 0);
    this.#lamplight.setGain(LAMP_GAIN * lamps);
    this.#lighting.night.value = night;
    this.#postfx.setFallbackEnvironment(
      this.#library.hdris[sky.activePrimaryHdri].texture,
      sky.aerial.environmentIntensity * skyLight,
    );
    this.#probeKey = '';
    this.#showUnderground();
    return sky;
  }

  /**
   * Under the street the sky, the sun and the city are gone at any hour, and the station has its
   * own light. Everything set here is set anew for the sky by `#updateSky`.
   */
  #showUnderground(): void {
    const world = this.#world;
    if (!world.space) {
      return;
    }
    const below = this.#below;
    world.city.group.visible = !below;
    this.#atmosphere.skyMesh.visible = !below;
    world.stations.group.visible = below;
    if (!below) {
      return;
    }
    this.#tunnelEnvironment ??= createUndergroundEnvironment(this.#renderer, this.#registry);
    world.scene.environment = this.#tunnelEnvironment;
    world.scene.environmentIntensity = 1;
    this.#atmosphere.sunLight.intensity = 0;
    this.#lighting.giTint.value.setRGB(1, 1, 1);
    this.#lighting.night.value = 0;
    this.#lamplight.setGain(TUNNEL_LAMP_GAIN);
    this.#atmosphere.aerialUniforms.uAerialExtinctionDensity.value = 0;
    const { uSkyZenith, uSkyHorizon, uSkyGlow, uSkyShape } = this.#atmosphere.skyGradient;
    uSkyZenith.value.setScalar(TUNNEL_SKY.zenith);
    uSkyHorizon.value.setScalar(TUNNEL_SKY.horizon);
    uSkyGlow.value.setScalar(0);
    uSkyShape.value.x = 0;
  }

  /**
   * Holds the camera in front of a board or a train sign, or gives it back with `null`. The six
   * views are for people; this one is for checking what the signs say.
   */
  inspect(subject: InspectionSubject | null, hubId: string | null = null): void {
    this.#held = null;
    this.#inspecting = subject ? { subject, hubId: hubId ?? this.#nearestHub() } : null;
  }

  /**
   * Holds the camera at a point of a station, for checking pictures: metres from the middle of its
   * platform, along the track with its curves, up from the surface and to the right. False without
   * a platform.
   */
  holdAt(hubId: string, eye: PlatformPoint, target: PlatformPoint, fovDeg?: number): boolean {
    const at = ([along, up, right]: PlatformPoint) => {
      const frame = this.#world.platformFrame(hubId, along);
      return frame && new THREE.Vector3(0, up, right).applyMatrix4(frame);
    };
    const [from, to] = [at(eye), at(target)];
    this.#inspecting = null;
    this.#held = from && to && { eye: from, target: to, fovDeg };
    return this.#held !== null;
  }

  /**
   * The same in a car of the train that stands: metres in the axes of its model, whose cars look
   * towards car 1. False without a train.
   */
  holdInCar(carNumber: number, eye: PlatformPoint, target: PlatformPoint, fovDeg?: number) {
    const car = this.#world.train?.cars.find((c) => c.number === carNumber);
    this.#inspecting = null;
    this.#held = car
      ? {
          eye: new THREE.Vector3(...eye).applyMatrix4(car.group.matrix),
          target: new THREE.Vector3(...target).applyMatrix4(car.group.matrix),
          fovDeg,
        }
      : null;
    return this.#held !== null;
  }

  #held: {
    readonly eye: THREE.Vector3;
    readonly target: THREE.Vector3;
    readonly fovDeg: number | undefined;
  } | null = null;

  /** What takes the most triangles in one drawing of the scene, for finding out what is too heavy. */
  heaviest(limit = 20): { name: string; triangles: number; instances: number; draws: number }[] {
    const rows = new Map<string, { triangles: number; instances: number; draws: number }>();
    this.#world.scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || !o.layers.test(this.#six.camera.layers)) {
        return;
      }
      const g = o.geometry as THREE.BufferGeometry;
      const instances = o instanceof THREE.InstancedMesh ? o.count : 1;
      const name = o.name || o.parent?.name || '?';
      const row = rows.get(name) ?? { triangles: 0, instances: 0, draws: 0 };
      row.triangles += ((g.index?.count ?? g.getAttribute('position').count) / 3) * instances;
      row.instances = Math.max(row.instances, instances);
      row.draws += 1;
      rows.set(name, row);
    });
    return [...rows]
      .map(([name, r]) => ({ name, ...r }))
      .sort((a, b) => b.triangles - a.triangles)
      .slice(0, limit);
  }

  /** What the departure boards and the train's signs say now. */
  signTexts() {
    return {
      boards: this.#world.stations
        .boardContents()
        .map(({ track, content }) => ({ hubId: track.anchorId, trackId: track.trackId, content })),
      train: (this.#world.train?.signs ?? this.#world.train?.screens)?.shown ?? null,
    };
  }

  #inspecting: { readonly subject: InspectionSubject; readonly hubId: string | null } | null = null;

  #placeInspection({ subject, hubId }: { subject: InspectionSubject; hubId: string | null }): void {
    const { stations, run, train, trainTrackId } = this.#world;
    const { camera } = this.#six;
    // Where the cars are now: their models follow only later in the frame.
    const { cars } = run.kinematics;
    const index = subject === 'side_sign' ? 1 : subject === 'front_sign' ? 0 : cars.length - 1;
    if (!train && subject !== 'board' && subject !== 'name_sign') {
      return;
    }
    const car = train?.cars[index];
    const turn = car?.flipped ? -1 : 1;
    type Point = readonly [number, number, number];
    const [front, side]: readonly [Point, Point] = [
      car?.signPlaces.front?.toArray() ?? [9.77, 3.1, 0.15],
      car?.signPlaces.side?.toArray() ?? [0, 3.05, 1.475],
    ];
    const [frame, eye, target]: readonly [THREE.Matrix4 | null | undefined, Point, Point] =
      subject === 'board'
        ? [stations.boardPlace(hubId ?? '', trainTrackId), [0.5, -1, 2.5], [0, -0.82, 0]]
        : subject === 'name_sign'
          ? [stations.nameSignPlace(hubId ?? '', trainTrackId), [-2.1, -0.55, 2.85], [0.1, -0.2, 0]]
          : subject === 'side_sign'
            ? [
                cars[index]?.matrix,
                [(side[0] + 0.12) * turn, side[1] - 0.05, (side[2] + 0.825) * turn],
                [side[0] * turn, side[1], side[2] * turn],
              ]
            : [
                cars[index]?.matrix,
                [(front[0] + 2.43) * turn, front[1] + 0.1, (front[2] + 0.35) * turn],
                [front[0] * turn, front[1], front[2] * turn],
              ];
    if (frame) {
      camera.position.set(...eye).applyMatrix4(frame);
      camera.lookAt(this.#v.set(...target).applyMatrix4(frame));
    }
  }

  /** The eye rides with the train in every view but the platform and the bird's eye. */
  #updateMotion(eye: THREE.Vector3): void {
    const { run, train } = this.#world;
    const { cars } = run.kinematics;
    if (!this.#blur) {
      return;
    }
    // Through a curve the cars head different ways; the nearest one fills the picture.
    let near: THREE.Matrix4 | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    for (const { matrix } of cars) {
      const d = this.#v.setFromMatrixPosition(matrix).distanceToSquared(eye);
      if (d < nearest) {
        nearest = d;
        near = matrix;
      }
    }
    if (!this.#motionBlur || run.paused || !near || !train) {
      this.#blur.setMotion(null);
      return;
    }
    const { mode } = this.#six;
    this.#blur.setMotion({
      velocity: this.#velocity
        .setFromMatrixColumn(near, 0)
        .setLength(Math.max(1e-6, run.telemetry().speedKmh / 3.6)),
      riding: this.#inspecting
        ? this.#inspecting.subject !== 'board' && this.#inspecting.subject !== 'name_sign'
        : mode !== 'platform_walk' && mode !== 'free_fly',
      movers: train.cars.map((c) => c.group.matrix),
      box: CAR_BOX,
    });
  }

  #updateLight(eye: THREE.Vector3): void {
    const world = this.#world;
    this.#atmosphere.skyMesh.position.copy(eye);

    // Shadows follow what the camera looks at; the box grows as the camera rises.
    const sun = this.#atmosphere.sunLight;
    const { camera } = this.#six;
    camera.getWorldDirection(this.#v);
    const height = Math.max(0, eye.y - 40);
    const reach = Math.min(1500, 90 + height * 1.6);
    const focus = this.#sunTarget.position;
    focus.copy(eye).addScaledVector(this.#v, reach * 0.8);
    focus.y = Math.max(20, Math.min(focus.y, eye.y));
    const texel = (2 * reach) / SHADOW_SIZE[this.#quality];
    focus.set(
      Math.round(focus.x / texel) * texel,
      Math.round(focus.y / texel) * texel,
      Math.round(focus.z / texel) * texel,
    );
    this.#sunTarget.updateMatrixWorld();
    sun.position.copy(focus).addScaledVector(this.#sunDirection, 900);
    // At night only the map stops updating. Switching the shadow off would recompile every material
    // and freeze the picture for seconds.
    sun.shadow.autoUpdate = this.#sunDirection.y > 0.015 && sun.intensity > 0.02;
    const box = sun.shadow.camera;
    if (box.right !== reach) {
      box.left = box.bottom = -reach;
      box.right = box.top = reach;
      box.near = 10;
      box.far = 2200;
      box.updateProjectionMatrix();
      sun.shadow.normalBias = Math.min(0.9, texel * 0.9);
    }

    const dark = this.#sky.solar.apparentAltitudeDeg < 10;
    if (this.#below || this.#hall || dark) {
      const { lampRevision } = world.city;
      const fx = eye.x + this.#v.x * 120;
      const fz = eye.z + this.#v.z * 120;
      const moved = Math.hypot(fx - this.#lampFocus.x, fz - this.#lampFocus.y) > 96;
      if (
        this.#eyeSpeed < 60 &&
        (moved || (lampRevision !== this.#lampRevision && this.#sinceCity === 0))
      ) {
        this.#lampRevision = lampRevision;
        this.#lampFocus.set(fx, fz);
        const lamps = [
          ...(dark && !this.#below ? world.city.lamps() : []),
          ...(world.space && !this.#below ? [] : world.stations.lamps()),
        ].filter((l) => Math.hypot(l.positionScene[0] - fx, l.positionScene[2] - fz) < 580);
        this.#lamplight.update(fx, fz, lamps, true);
      }
    }

    if (!world.train) {
      return;
    }
    const { train } = world;
    const cars = world.run.kinematics.cars;
    this.#lighting.trainLine.value.forEach((point, i) => {
      const at = cars[Math.round((i / (TRAIN_LINE_POINTS - 1)) * (cars.length - 1))];
      if (at) {
        // The ends reach half a car past the middle of the first and last car.
        point.set(i === 0 ? 9.8 : i === TRAIN_LINE_POINTS - 1 ? -9.8 : 0, 0, 0);
        point.applyMatrix4(at.matrix);
      }
    });
    let near = cars[0];
    for (const c of cars) {
      if (near && c.position.distanceToSquared(eye) < near.position.distanceToSquared(eye)) {
        near = c;
      }
    }
    if (!near) {
      return;
    }
    const gi = world.tunnelGi ?? world.city.giAt(near.position.x, near.position.z);
    if (gi) {
      world.trainGi.use(gi.uniforms);
    }
    const at = [near.position.x, near.position.y, near.position.z] as const;
    const blend = this.#probe.updateBlend(at, world.stations.probeAnchors);
    this.#lighting.stationWeight.value = blend.localProbeWeight * 0.7;
    const key = blend.activeAnchorId ? `${blend.activeAnchorId}@${this.#skyHour}` : '';
    if (key && key !== this.#probeKey && this.#ready) {
      this.#probeKey = key;
      const anchor = world.stations.probeAnchors.find((a) => a.id === blend.activeAnchorId);
      if (anchor) {
        // A later capture must not read the cube it is drawing.
        this.#lighting.stationCube.value = this.#dummyCube;
        train.without(() => this.#probe.captureAt(this.#renderer, world.scene, anchor.centerScene));
        this.#lighting.stationCube.value = this.#probe.cubeRenderTarget.texture;
        this.#lighting.stationCentre.value.copy(this.#probe.cubeCamera.position);
      }
    } else if (!this.#ready) {
      this.#lighting.stationWeight.value = 0;
      this.#lighting.stationCube.value = this.#dummyCube;
    }
  }

  #nearestHub(): string | null {
    const eye = this.#six.camera.position;
    let best: { id: string; d: number } | null = null;
    for (const h of this.hubs) {
      const d = Math.hypot(h.scene[0] - eye.x, h.scene[2] - eye.z);
      if (!best || d < best.d) {
        best = { id: h.hubId, d };
      }
    }
    return best?.id ?? null;
  }

  // -------------------------------------------------------------------------------- inspection

  get camera(): THREE.PerspectiveCamera {
    return this.#six.camera;
  }

  snapshot(): WorldSnapshot {
    const { city, run, train, footprints } = this.#world;
    const approach = train ? run.approach() : NO_APPROACH;
    const station = this.#world.displayStations.find((s) => s.anchorId === approach.anchorId);
    const fx = this.#postfx.getDiagnostics();
    return {
      ready: this.#ready,
      viewMode: this.#six.mode,
      carNumber: train?.cars[this.#six.selectedCarNumber - 1]?.number ?? 0,
      seated: this.#six.isSeated,
      doorSide: this.#six.doorSide,
      nearestHubId: this.#nearestHub(),
      localHour: this.#hour,
      eye: this.#six.camera.position.toArray(),
      sunAltitudeDeg: this.#sky.solar.apparentAltitudeDeg,
      quality: this.#quality,
      runRate: run.rate,
      paused: run.paused,
      motionBlur: this.#motionBlur,
      footprintsVisible: footprints.group.visible,
      footprintSpans: footprints.spans.length,
      telemetry: run.telemetry(),
      trainModelled: train !== null,
      trainLevels: train?.levels ?? null,
      rollingStock: this.#world.service.rollingStock ?? null,
      board: {
        trackRef: run.stops.find((s) => s.anchorId === approach.anchorId)?.trackRef ?? null,
        stationJa: station?.ja ?? '',
        stationEn: station?.en ?? '',
        phase: approach.phase,
        distanceM: approach.distanceM,
        dwellRemainingS: approach.dwellRemainingS,
      },
      nearbyStair: this.#nearbyStair(),
      ...city.stats(),
      fps: 1000 / this.#frameMs,
      frameMs: this.#frameMs,
      drawCalls: this.#drawCalls,
      triangles: this.#triangles,
      resolutionScale: fx.resolutionScale,
      exposure: fx.exposure,
      gpu: this.#registry.getCounts(),
      assets: this.#ledger.snapshot(),
    };
  }

  /** Frees everything and says so: the returned counts are all zero or the runtime leaked. */
  dispose(): { readonly counts: GpuResourceCounts; readonly clean: boolean } {
    if (!this.#disposed) {
      this.#disposed = true;
      this.stop();
      this.#world.dispose();
      this.#postfx.dispose();
      this.#meter.dispose();
      this.#buffers.dispose();
      this.#probe.dispose();
      this.#lamplight.dispose();
      this.#atmosphere.dispose();
      this.#workers.dispose();
      this.#models.dispose();
      this.#library.dispose();
      this.#registry.disposeAll();
      this.#renderer.dispose();
      this.#renderer.forceContextLoss();
    }
    const counts = this.#registry.getCounts();
    return { counts, clean: isZeroGpuResourceCounts(counts) };
  }
}
