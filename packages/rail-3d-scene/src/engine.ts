import type { LocalMetricPosition, PhysicalTrack, StoppingAnchor } from '@senkiro/contracts';
import { corridorHeroAssets } from '@senkiro/rail-3d-assets';
import {
  createRunClock,
  type E235Consist,
  type RunClock,
  type RunSample,
  type RunTimeline,
  sampleRunClock,
  sampleTrack,
  seekRunCheckpoint,
  seekRunClock,
  setRunClockControls,
  solveE235Pose,
} from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import {
  type CorridorHeroKey,
  type CorridorHeroLoaderOptions,
  loadCorridorHeroTemplates,
  type MountedCorridorHeroes,
  mountCorridorHeroInstances,
} from './adapters/corridor-hero-loader.ts';
import {
  buildCorridorSamplePoints,
  createGreyboxCityAdapter,
  createGreyboxRailAdapter,
  createProceduralCityWorldAdapter,
  createProceduralRailCorridorAdapter,
  type ProceduralCityAdapter,
  type ProceduralRailAdapter,
  type WorldAdapterSourceKind,
} from './adapters/world-adapters.ts';
import { type CameraSnapshot, RailCameraRig } from './camera/camera-rig.ts';
import {
  createUnsupportedCapabilities,
  detectWebGL2Capabilities,
  type WebGL2ContextProbe,
} from './gpu/capabilities.ts';
import {
  attachContextLossHandlers,
  type DomEventTargetLike,
  GpuResourceRegistry,
} from './gpu/lifecycle.ts';
import type { StreetLampSource } from './lighting/lamplight-map.ts';
import type { CanopyZone } from './lighting/presets-and-exposure.ts';
import {
  configureLinearWebGLRenderer,
  SceneLightingRig,
  STATION_CANOPY_FIXTURE_OFFSET_Y_M,
} from './lighting/sky-ibl-shadow.ts';
import type { SolarObserver } from './lighting/solar-ephemeris.ts';
import { CorridorStreamScheduler } from './streaming/scheduler.ts';
import {
  type DeterministicRegressionConfig,
  type RailSceneRegressionHook,
  type RenderTelemetryStats,
  TelemetryCollector,
} from './testing/regression-hook.ts';
import { CabinBayController, type CabinBayState } from './train/cabin-bay-controller.ts';
import {
  createE235FallbackTemplates,
  E235ConsistRenderer,
  type E235TemplateSet,
  loadE235GltfTemplates,
} from './train/e235-assembler.ts';
import type {
  GpuResourceCounts,
  LightingPresetId,
  QualityTier,
  SceneCameraPreset,
  SceneEngineEvent,
  SceneEngineEventListener,
  SideWindowSide,
  WebGL2Capabilities,
} from './types.ts';
import {
  type DecodeWorkerTransport,
  DedicatedDecodeClient,
  FrameUploadQueue,
} from './worker/decode-client.ts';

export interface RailSceneEngineOptions {
  readonly track: PhysicalTrack;
  readonly consist: E235Consist;
  readonly timeline: RunTimeline;
  readonly departureStop: StoppingAnchor;
  readonly arrivalStop: StoppingAnchor;
  readonly initialWallTimeMs?: number;
  readonly initialCamera?: SceneCameraPreset;
  readonly initialSideWindowSide?: SideWindowSide;
  readonly initialLightingPreset?: LightingPresetId;
  readonly initialQualityTier?: QualityTier;
  readonly randomSeed?: number;
  readonly reducedMotion?: boolean;
  readonly solarObserver?: SolarObserver;
  readonly canopyZones?: readonly CanopyZone[];
  /** Default `'procedural_real'` mounts W2-S1 rail + W2-S2 Tokyo city; `'greybox_placeholder'` uses fallback fixtures. */
  readonly worldMode?: WorldAdapterSourceKind;
  readonly e235Templates?: E235TemplateSet;
  readonly railAdapter?: ProceduralRailAdapter;
  readonly cityAdapter?: ProceduralCityAdapter;
  readonly decodeTransport?: DecodeWorkerTransport;
  readonly canvas?: HTMLCanvasElement | null;
  readonly glContextProbe?: WebGL2ContextProbe | null;
  readonly width?: number;
  readonly height?: number;
  readonly dpr?: number;
  /** Headless mode skips creating THREE.WebGLRenderer while executing the full scene graph. */
  readonly headless?: boolean;
}

export interface LazyGlbLoadOptions {
  readonly baseUrl: string;
  readonly dracoDecoderPath?: string;
  readonly loadE235?: boolean;
  readonly loadCorridorHeroes?: boolean;
  readonly heroKeys?: readonly CorridorHeroKey[];
  readonly loadHeroGlbAsync?: CorridorHeroLoaderOptions['loadGlbAsync'];
  readonly loadE235TemplatesAsync?: () => Promise<E235TemplateSet>;
}

export interface LazyGlbLoadResult {
  readonly e235SourceKind: 'glb_draco' | 'parametric_fallback';
  readonly heroLoadedKeys: readonly CorridorHeroKey[];
  readonly heroFailedKeys: readonly CorridorHeroKey[];
  readonly heroInstanceCount: number;
}

export interface RailSceneStateSnapshot {
  readonly mounted: boolean;
  readonly degradedNoWebGL2: boolean;
  readonly contextLost: boolean;
  readonly scriptTimeMs: number;
  readonly arcSM: number;
  readonly speedMps: number;
  readonly doorPhase: RunSample['doorPhase'];
  readonly doorFraction: number;
  readonly doorSyncAllowed: boolean;
  readonly camera: CameraSnapshot;
  readonly cabin: CabinBayState;
  readonly qualityTier: QualityTier;
  readonly randomSeed: number;
  readonly exposure: number;
  readonly canopyFactor: number;
  readonly railSourceKind: WorldAdapterSourceKind;
  readonly citySourceKind: WorldAdapterSourceKind;
  readonly totalStreetLamps: number;
  readonly resourceCounts: GpuResourceCounts;
  readonly capabilities: WebGL2Capabilities;
}

export interface RailSceneEngineController {
  mount(canvas?: HTMLCanvasElement | null): WebGL2Capabilities;
  dispose(): void;
  step(wallTimeMs: number): RailSceneStateSnapshot;
  loadGlbAssetsAsync(options: LazyGlbLoadOptions): Promise<LazyGlbLoadResult>;
  setCamera(preset: SceneCameraPreset, instant?: boolean): void;
  setSideWindowSide(side: SideWindowSide, instant?: boolean): void;
  setLightingPreset(preset: LightingPresetId): void;
  setSolarTimeJst(jstIso: string): void;
  setQualityTier(tier: QualityTier): void;
  seekScriptTime(wallTimeMs: number, scriptTimeMs: number): void;
  seekCheckpoint(wallTimeMs: number, name: string): void;
  setPaused(wallTimeMs: number, paused: boolean): void;
  setHidden(wallTimeMs: number, hidden: boolean): void;
  setReducedMotion(wallTimeMs: number, reducedMotion: boolean): void;
  setViewport(width: number, height: number, dpr?: number): void;
  onEvent(listener: SceneEngineEventListener): () => void;
  getState(): RailSceneStateSnapshot;
  getRegressionHook(): RailSceneRegressionHook;
}

function estimateSceneDrawAndTriangles(scene: THREE.Scene): {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly shadowDrawCalls: number;
} {
  let drawCalls = 0;
  let triangles = 0;
  let shadowDrawCalls = 0;
  scene.traverseVisible((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.geometry) {
      return;
    }
    drawCalls += 1;
    if (mesh.castShadow) {
      shadowDrawCalls += 1;
    }
    const idx = mesh.geometry.index;
    const pos = mesh.geometry.attributes.position;
    const baseTris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
    const inst = obj as Partial<THREE.InstancedMesh>;
    const count = inst.isInstancedMesh ? (inst.count ?? 1) : 1;
    triangles += Math.floor(baseTris) * count;
  });
  return { drawCalls, triangles, shadowDrawCalls };
}

export function createRailSceneEngine(options: RailSceneEngineOptions): RailSceneEngineController {
  const listeners = new Set<SceneEngineEventListener>();
  const emit = (event: SceneEngineEvent) => {
    for (const listener of listeners) {
      listener(event);
    }
  };

  const worldMode: WorldAdapterSourceKind = options.worldMode ?? 'procedural_real';
  let clock: RunClock = createRunClock(options.timeline, options.initialWallTimeMs ?? 0, {
    reducedMotion: options.reducedMotion ?? false,
  });
  let lastWallTimeMs = options.initialWallTimeMs ?? 0;
  let activeQuality: QualityTier = options.initialQualityTier ?? 'default';
  let activeLightingPreset: LightingPresetId = options.initialLightingPreset ?? 'noon';
  let activeJstIso: string | null = null;
  let activeCameraPreset: SceneCameraPreset = options.initialCamera ?? 'forward';
  let activeSideWindowSide: SideWindowSide = options.initialSideWindowSide ?? 'left';
  let randomSeed = options.randomSeed ?? 20261015;
  let viewportWidth = options.width ?? 1920;
  let viewportHeight = options.height ?? 1080;
  let viewportDpr = options.dpr ?? 1;
  let deterministicLocked = false;
  let lockedScriptTimeMs: number | null = null;

  let mounted = false;
  let mountEpoch = 0;
  let degradedNoWebGL2 = false;
  let contextLost = false;
  let capabilities: WebGL2Capabilities = createUnsupportedCapabilities();

  let registry = new GpuResourceRegistry();
  let scheduler = new CorridorStreamScheduler();
  let uploadQueue = new FrameUploadQueue();
  let decodeClient: DedicatedDecodeClient | null = null;
  let scene = new THREE.Scene();
  let renderer: THREE.WebGLRenderer | null = null;
  let lightingRig: SceneLightingRig | null = null;
  let consistRenderer: E235ConsistRenderer | null = null;
  let cabinController: CabinBayController | null = null;
  let cameraRig: RailCameraRig | null = null;
  let railAdapter: ProceduralRailAdapter | null = null;
  let cityAdapter: ProceduralCityAdapter | null = null;
  let mountedHeroGlbs: MountedCorridorHeroes | null = null;
  const telemetry = new TelemetryCollector();

  let lastSample: RunSample = options.timeline.sample(0, false);
  let lastExposure = 1.0;
  let lastCanopyFactor = 0;
  let lastTotalStreetLamps = 0;
  let cachedStreetLamps: StreetLampSource[] = [];
  let lastRailCanopyEmissive = Number.NaN;
  let lastPlanX = Number.NaN;
  let lastPlanZ = Number.NaN;
  let lastPlanSpeedMps = Number.NaN;
  let hasAnyShadowCaster = false;
  let lastShadowFocusX = Number.NaN;
  let lastShadowFocusZ = Number.NaN;
  const camPosVec = new THREE.Vector3();

  function freezeStaticSubtree(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  }

  function refreshShadowCasterState(): void {
    let found = false;
    scene.traverse((obj) => {
      if (found) {
        return;
      }
      const mesh = obj as Partial<THREE.Mesh>;
      if (mesh.isMesh && mesh.castShadow) {
        found = true;
      }
    });
    hasAnyShadowCaster = found;
    lastShadowFocusX = Number.NaN;
    lastShadowFocusZ = Number.NaN;
  }

  function refreshCachedStreetLamps(): void {
    const railLamps = railAdapter?.getStreetLamps() ?? [];
    const cityLamps = cityAdapter?.getStreetLamps() ?? [];
    const merged: StreetLampSource[] = new Array(railLamps.length + cityLamps.length);
    for (let i = 0; i < railLamps.length; i += 1) {
      merged[i] = railLamps[i] as StreetLampSource;
    }
    for (let i = 0; i < cityLamps.length; i += 1) {
      merged[railLamps.length + i] = cityLamps[i] as StreetLampSource;
    }
    cachedStreetLamps = merged;
    lastTotalStreetLamps = merged.length;
  }

  function trackE235TemplateSet(targetRegistry: GpuResourceRegistry, set: E235TemplateSet): void {
    for (const obj of [
      set.leadLod0,
      set.leadLod1,
      set.midLod0,
      set.midLod0Car10Side,
      set.midLod1,
      set.midLod1Car10Side,
      set.consistLod2,
      set.cabinBay,
    ]) {
      if (obj) {
        targetRegistry.trackObject3D(obj);
      }
    }
  }

  function disposeObject3DResources(root: THREE.Object3D): void {
    const tempRegistry = new GpuResourceRegistry();
    tempRegistry.trackObject3D(root);
    tempRegistry.disposeAll();
  }
  let lastCameraSnapshot: CameraSnapshot = {
    preset: activeCameraPreset,
    sideWindowSide: activeSideWindowSide,
    position: { x: 0, y: 0, z: 0 },
    target: { x: 0, y: 0, z: 1 },
    fovDeg: 52,
    nearM: 0.25,
    farM: 6000,
    transitioning: false,
  };

  function resolveActiveStop(arcSM: number): StoppingAnchor {
    const distDep = Math.abs(arcSM - options.departureStop.arcSM);
    const distArr = Math.abs(arcSM - options.arrivalStop.arcSM);
    return distArr <= distDep ? options.arrivalStop : options.departureStop;
  }

  function syncCabinMountForCamera(): void {
    if (!cabinController) {
      return;
    }
    if (activeCameraPreset === 'side_window') {
      cabinController.mount();
    } else {
      cabinController.unmount();
    }
  }

  function evaluateFrame(wallTimeMs: number, instant = false): RailSceneStateSnapshot {
    const dtMs = Math.max(0, wallTimeMs - lastWallTimeMs);
    lastWallTimeMs = wallTimeMs;
    const t0 = performance.now();

    const provisional =
      deterministicLocked && lockedScriptTimeMs !== null
        ? options.timeline.sample(lockedScriptTimeMs, false)
        : sampleRunClock(clock, wallTimeMs, false);

    const nearestStop = resolveActiveStop(provisional.arcSM);
    // Strict D3D-1 gate: doors ONLY open if StoppingAnchor.doorSyncAllowed === true
    const doorSyncAllowed = nearestStop.doorSyncAllowed === true;
    const sample =
      deterministicLocked && lockedScriptTimeMs !== null
        ? options.timeline.sample(lockedScriptTimeMs, doorSyncAllowed)
        : sampleRunClock(clock, wallTimeMs, doorSyncAllowed);
    lastSample = sample;

    if (
      !mounted ||
      degradedNoWebGL2 ||
      contextLost ||
      !consistRenderer ||
      !cameraRig ||
      !lightingRig
    ) {
      return getState();
    }

    const pose = solveE235Pose(options.track, options.consist, sample.arcSM);

    syncCabinMountForCamera();
    lastCameraSnapshot = cameraRig.update({
      pose,
      track: options.track,
      arrivalStop: options.arrivalStop,
      dtMs,
      instant: instant || deterministicLocked,
    });

    camPosVec.set(
      lastCameraSnapshot.position.x,
      lastCameraSnapshot.position.y,
      lastCameraSnapshot.position.z,
    );
    const forceVis = instant || deterministicLocked;
    mountedHeroGlbs?.updateVisibility(cameraRig.camera, forceVis);
    const leadCar = pose.cars[0];
    cityAdapter?.updateVisibility?.(cameraRig.camera, leadCar?.center, forceVis);
    const cabinHostCar =
      activeCameraPreset === 'side_window' ? (cabinController?.hostCarNumber ?? 7) : undefined;
    const cullTrainCamera =
      lightingRig.sunLight.castShadow &&
      consistRenderer.templateSourceKind === 'parametric_fallback'
        ? undefined
        : cameraRig.camera;
    consistRenderer.applyPose(pose, camPosVec, cabinHostCar, cullTrainCamera);
    consistRenderer.applyDoors(nearestStop.openingSide, sample.doorFraction, doorSyncAllowed);
    cabinController?.applyDoors(nearestStop.openingSide, sample.doorFraction, doorSyncAllowed);

    // Stream scheduler tick (forward frustum + speed * prefetch + braking zone + rear hysteresis)
    if (leadCar) {
      const needPlan =
        instant ||
        deterministicLocked ||
        !Number.isFinite(lastPlanX) ||
        Math.hypot(leadCar.center.x - lastPlanX, leadCar.center.z - lastPlanZ) >= 2.0 ||
        Math.abs(sample.speedMps - lastPlanSpeedMps) >= 1.0;
      if (needPlan) {
        lastPlanX = leadCar.center.x;
        lastPlanZ = leadCar.center.z;
        lastPlanSpeedMps = sample.speedMps;
        const plan = scheduler.plan({
          position: leadCar.center,
          forwardXZ: { x: leadCar.forward.x, z: leadCar.forward.z },
          speedMps: sample.speedMps,
          upcomingStopPosition:
            options.track.points[options.track.points.length - 1]?.position ?? null,
          approachingStopDistanceM: Math.max(0, options.arrivalStop.arcSM - sample.arcSM),
        });
        if (plan.toEvict.length > 0) {
          scheduler.evictTiles(plan.toEvict);
        }
        if (plan.degradationSteps.length > 0) {
          emit({
            type: 'tile_budget_degraded',
            activeSteps: plan.degradationSteps,
            estimatedGpuBytes: scheduler.totalGpuBytes(),
          });
        }
      }
      if (uploadQueue.pendingCount > 0) {
        uploadQueue.processFrame(scheduler.currentGeneration);
      }

      const lightResult = lightingRig.update({
        focusPosition: leadCar.center,
        arcSM: sample.arcSM,
        dtSec: dtMs / 1000,
        lamps: cachedStreetLamps,
        renderer,
        steadyState: instant || deterministicLocked,
        forceLamplight: instant || deterministicLocked,
      });
      lastExposure = lightResult.exposure.currentExposure;
      lastCanopyFactor = lightResult.exposure.canopyFactor;

      consistRenderer.applyLighting(lightResult.params);
      cabinController?.applyLightingBalance(
        lightResult.exposure.cabinLightIntensity,
        lightResult.exposure.cabinInnerGlassEnvMapIntensity,
      );
      if (lightResult.params.canopyEmissiveIntensity !== lastRailCanopyEmissive) {
        lastRailCanopyEmissive = lightResult.params.canopyEmissiveIntensity;
        railAdapter?.updateLighting(lightResult.params);
      }
      cityAdapter?.updateLighting(
        lightResult.params,
        lightingRig.lamplightMap,
        lightResult.solar,
        activeQuality,
      );

      if (renderer) {
        if (!hasAnyShadowCaster || !lightingRig.sunLight.castShadow) {
          renderer.shadowMap.needsUpdate = false;
        } else {
          const shadowMoved =
            !Number.isFinite(lastShadowFocusX) ||
            Math.hypot(leadCar.center.x - lastShadowFocusX, leadCar.center.z - lastShadowFocusZ) >=
              0.5;
          if (forceVis || lightResult.staticShadowRefreshed || shadowMoved) {
            lastShadowFocusX = leadCar.center.x;
            lastShadowFocusZ = leadCar.center.z;
            renderer.shadowMap.needsUpdate = true;
          }
        }
      }
    }

    if (renderer) {
      renderer.render(scene, cameraRig.camera);
    }

    telemetry.recordCpuSample(performance.now() - t0);
    return getState();
  }

  function mount(overrideCanvas?: HTMLCanvasElement | null): WebGL2Capabilities {
    if (mounted) {
      dispose();
    }
    mountEpoch += 1;

    registry = new GpuResourceRegistry();
    scheduler = new CorridorStreamScheduler();
    uploadQueue = new FrameUploadQueue();
    scene = new THREE.Scene();
    scene.name = 'senkiro_rail_3d_scene';
    scene.matrixAutoUpdate = false;
    scene.matrixWorldAutoUpdate = false;
    contextLost = false;
    degradedNoWebGL2 = false;

    const targetCanvas = overrideCanvas !== undefined ? overrideCanvas : (options.canvas ?? null);
    if (options.headless) {
      capabilities = options.glContextProbe
        ? detectWebGL2Capabilities(options.glContextProbe)
        : {
            webgl2Supported: true,
            maxAnisotropy: 8,
            bptcSupported: true,
            rgtcSupported: true,
            etc2Supported: false,
            astcSupported: false,
            timerQuerySupported: false,
            floatRenderTargetSupported: true,
            textureFallbackMode: 'compressed',
            maxFallbackTextureSize: 2048,
            renderer: 'headless-simulation',
            vendor: 'senkiro',
          };
    } else if (options.glContextProbe !== undefined) {
      capabilities = detectWebGL2Capabilities(options.glContextProbe);
    } else {
      capabilities = detectWebGL2Capabilities(targetCanvas);
    }

    if (!capabilities.webgl2Supported) {
      degradedNoWebGL2 = true;
      mounted = true;
      emit({
        type: 'webgl2_unavailable',
        reason: 'WebGL2 context could not be acquired; degrade cleanly to 2D station/atlas view',
      });
      return capabilities;
    }

    if (!options.headless && targetCanvas) {
      renderer = new THREE.WebGLRenderer({
        canvas: targetCanvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      configureLinearWebGLRenderer(renderer, 1.0);
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      const effectiveDpr = deterministicLocked
        ? viewportDpr
        : Math.min(
            viewportDpr,
            activeQuality === 'compat' ? 1 : activeQuality === 'high' ? 2 : 1.5,
          );
      renderer.setPixelRatio(effectiveDpr);
      renderer.setSize(viewportWidth, viewportHeight, false);

      attachContextLossHandlers(targetCanvas as unknown as DomEventTargetLike, registry, {
        onEmit: emit,
        onSuspend: () => {
          contextLost = true;
        },
        onRestore: () => {
          contextLost = false;
          lastShadowFocusX = Number.NaN;
          lastShadowFocusZ = Number.NaN;
          if (renderer) {
            configureLinearWebGLRenderer(renderer, lastExposure);
            renderer.shadowMap.autoUpdate = false;
            renderer.shadowMap.needsUpdate = hasAnyShadowCaster;
          }
        },
      });
    }

    decodeClient = new DedicatedDecodeClient({
      ...(options.decodeTransport ? { transport: options.decodeTransport } : {}),
      onEvent: emit,
      registry,
    });

    scheduler.registerCorridorGrid(buildCorridorSamplePoints(options.track, 128), 1, 'corridor-v1');

    lightingRig = new SceneLightingRig(scene, registry, {
      qualityTier: activeQuality,
      ...(options.solarObserver ? { observer: options.solarObserver } : {}),
      ...(options.canopyZones ? { canopyZones: options.canopyZones } : {}),
    });
    if (activeJstIso) {
      lightingRig.setSolarTime(activeJstIso);
    } else {
      lightingRig.setPreset(activeLightingPreset);
    }
    freezeStaticSubtree(lightingRig.root);

    const templates = options.e235Templates ?? createE235FallbackTemplates(registry);
    consistRenderer = new E235ConsistRenderer(templates, registry);
    scene.add(consistRenderer.root);
    cabinController = new CabinBayController(templates, consistRenderer, 7);

    railAdapter =
      options.railAdapter ??
      (worldMode === 'greybox_placeholder'
        ? createGreyboxRailAdapter()
        : createProceduralRailCorridorAdapter());
    railAdapter.build({
      track: options.track,
      departureStop: options.departureStop,
      arrivalStop: options.arrivalStop,
      registry,
    });
    scene.add(railAdapter.root);
    freezeStaticSubtree(railAdapter.root);

    // Register station canopy fluorescent fill anchors (Shin-Okubo Track 2 & Shinjuku Track 14)
    // from cool-white platform canopy lamps (excluding warm sodium road underpass lamps 0xffaa55).
    const platformCanopyAnchors: LocalMetricPosition[] = railAdapter
      .getStreetLamps()
      .filter((lamp) => lamp.colorHex !== 0xffaa55)
      .map((lamp) => ({
        x: lamp.position.x,
        y: lamp.position.y + STATION_CANOPY_FIXTURE_OFFSET_Y_M,
        z: lamp.position.z,
      }));
    if (platformCanopyAnchors.length === 0) {
      for (const stop of [options.departureStop, options.arrivalStop]) {
        const clampedS = Math.max(0, Math.min(options.track.lengthM, stop.arcSM - 12));
        const pt = sampleTrack(options.track, clampedS).position;
        platformCanopyAnchors.push({ x: pt.x, y: pt.y + 4.25, z: pt.z });
      }
    }
    lightingRig.setCanopyFillAnchors(platformCanopyAnchors);

    cityAdapter =
      options.cityAdapter ??
      (worldMode === 'greybox_placeholder'
        ? createGreyboxCityAdapter(randomSeed)
        : createProceduralCityWorldAdapter());
    cityAdapter.build({
      track: options.track,
      seed: randomSeed,
      registry,
      qualityTier: activeQuality,
    });
    scene.add(cityAdapter.root);
    freezeStaticSubtree(cityAdapter.root);
    refreshCachedStreetLamps();
    refreshShadowCasterState();
    lastRailCanopyEmissive = Number.NaN;
    lastPlanX = Number.NaN;
    lastPlanZ = Number.NaN;
    lastPlanSpeedMps = Number.NaN;

    cameraRig = new RailCameraRig({
      initialPreset: activeCameraPreset,
      initialSideWindowSide: activeSideWindowSide,
      aspect: viewportWidth / Math.max(1, viewportHeight),
      reducedMotion: clock.controls.reducedMotion,
    });

    mounted = true;
    evaluateFrame(lastWallTimeMs, true);
    return capabilities;
  }

  async function loadGlbAssetsAsync(loadOptions: LazyGlbLoadOptions): Promise<LazyGlbLoadResult> {
    if (!mounted || degradedNoWebGL2) {
      return {
        e235SourceKind: consistRenderer?.templateSourceKind ?? 'parametric_fallback',
        heroLoadedKeys: [],
        heroFailedKeys: [],
        heroInstanceCount: 0,
      };
    }

    const expectedEpoch = mountEpoch;
    let e235SourceKind: 'glb_draco' | 'parametric_fallback' =
      consistRenderer?.templateSourceKind ?? 'parametric_fallback';
    let heroLoadedKeys: readonly CorridorHeroKey[] = [];
    let heroFailedKeys: readonly CorridorHeroKey[] = [];
    let heroInstanceCount = 0;

    // 1. Lazy-load W1-S3 E235 6-piece GLB suite dynamically from e235Assets
    if (loadOptions.loadE235 !== false) {
      try {
        const nextTemplates = loadOptions.loadE235TemplatesAsync
          ? await loadOptions.loadE235TemplatesAsync()
          : await loadE235GltfTemplates(registry, {
              baseUrl: loadOptions.baseUrl,
              ...(loadOptions.dracoDecoderPath
                ? { dracoDecoderPath: loadOptions.dracoDecoderPath }
                : {}),
            });

        if (mounted && mountEpoch === expectedEpoch) {
          trackE235TemplateSet(registry, nextTemplates);
          cabinController?.dispose();
          consistRenderer?.dispose();
          consistRenderer = new E235ConsistRenderer(nextTemplates, registry);
          scene.add(consistRenderer.root);
          cabinController = new CabinBayController(nextTemplates, consistRenderer, 7);
          e235SourceKind = nextTemplates.sourceKind;
          refreshShadowCasterState();
        } else {
          const orphanRegistry = new GpuResourceRegistry();
          trackE235TemplateSet(orphanRegistry, nextTemplates);
          orphanRegistry.disposeAll();
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const statusMatch = /\b(404|500|502|503|403)\b/.exec(message);
        emit({
          type: 'asset_load_degraded',
          assetId: 'e235-suite',
          reason: message,
          ...(statusMatch ? { statusCode: Number(statusMatch[1]) } : {}),
          fallbackApplied: 'parametric_consist_fallback',
        });
      }
    }

    // 2. Lazy-load W1-S4 corridor-hero GLBs dynamically from corridorHeroAssets & instance onto W2-S1 placements
    if (loadOptions.loadCorridorHeroes !== false) {
      const placements = railAdapter?.getHeroPlacements?.() ?? [];
      const heroKeys =
        loadOptions.heroKeys ?? Array.from(new Set(placements.map((p) => p.assetKey)));

      if (heroKeys.length > 0) {
        const templateMap = await loadCorridorHeroTemplates(registry, {
          baseUrl: loadOptions.baseUrl,
          ...(loadOptions.dracoDecoderPath
            ? { dracoDecoderPath: loadOptions.dracoDecoderPath }
            : {}),
          keys: heroKeys,
          onEvent: emit,
          ...(loadOptions.loadHeroGlbAsync ? { loadGlbAsync: loadOptions.loadHeroGlbAsync } : {}),
        });

        heroLoadedKeys = templateMap.loadedKeys;
        heroFailedKeys = templateMap.failedKeys;

        if (mounted && mountEpoch === expectedEpoch && templateMap.loadedKeys.length > 0) {
          mountedHeroGlbs?.dispose();
          mountedHeroGlbs = mountCorridorHeroInstances(templateMap, placements, registry);
          scene.add(mountedHeroGlbs.root);
          freezeStaticSubtree(mountedHeroGlbs.root);
          heroInstanceCount = mountedHeroGlbs.totalInstances;

          // Hide matching W2-S1 procedural bounding-box proxies once real GLB hero meshes mount
          const hiddenProxyIds = new Set<string>(
            mountedHeroGlbs.mountedAssetKeys.map((key) => corridorHeroAssets[key].id),
          );
          railAdapter?.setHeroProxyVisibility?.(hiddenProxyIds);
        } else if (!mounted || mountEpoch !== expectedEpoch) {
          for (const template of templateMap.templates.values()) {
            disposeObject3DResources(template);
          }
        }
      }
    }

    if (mounted && mountEpoch === expectedEpoch) {
      evaluateFrame(lastWallTimeMs, true);
    }

    return {
      e235SourceKind,
      heroLoadedKeys,
      heroFailedKeys,
      heroInstanceCount,
    };
  }

  function dispose(): void {
    mountEpoch += 1;
    scheduler.clear();
    uploadQueue.clear();
    decodeClient?.dispose();
    decodeClient = null;

    mountedHeroGlbs?.dispose();
    mountedHeroGlbs = null;
    cabinController?.dispose();
    cabinController = null;
    consistRenderer?.dispose();
    consistRenderer = null;
    railAdapter?.dispose();
    railAdapter = null;
    cityAdapter?.dispose();
    cityAdapter = null;
    lightingRig?.dispose();
    lightingRig = null;
    cameraRig = null;

    if (renderer) {
      renderer.dispose();
      renderer = null;
    }

    registry.disposeAll();
    scene.clear();
    telemetry.reset();
    cachedStreetLamps = [];
    lastRailCanopyEmissive = Number.NaN;
    lastPlanX = Number.NaN;
    lastPlanZ = Number.NaN;
    lastPlanSpeedMps = Number.NaN;
    mounted = false;
    contextLost = false;
    lastTotalStreetLamps = 0;
  }

  function getState(): RailSceneStateSnapshot {
    const nearestStop = resolveActiveStop(lastSample.arcSM);
    return {
      mounted,
      degradedNoWebGL2,
      contextLost,
      scriptTimeMs: lastSample.timeMs,
      arcSM: lastSample.arcSM,
      speedMps: lastSample.speedMps,
      doorPhase: lastSample.doorPhase,
      doorFraction: lastSample.doorFraction,
      doorSyncAllowed: nearestStop.doorSyncAllowed === true,
      camera: lastCameraSnapshot,
      cabin: cabinController?.getState() ?? {
        mounted: false,
        hostCarNumber: 7,
        exteriorGlassHidden: false,
        innerGlassRenderOrder: 0,
        innerGlassDepthWrite: true,
        innerGlassDepthTest: true,
        innerGlassOpacity: 0,
        innerGlassEnvMapIntensity: 0.25,
      },
      qualityTier: activeQuality,
      randomSeed,
      exposure: lastExposure,
      canopyFactor: lastCanopyFactor,
      railSourceKind: railAdapter?.sourceKind ?? worldMode,
      citySourceKind: cityAdapter?.sourceKind ?? worldMode,
      totalStreetLamps: lastTotalStreetLamps,
      resourceCounts: registry.getCounts(),
      capabilities,
    };
  }

  function getTelemetry(): RenderTelemetryStats {
    const state = getState();
    const renderCalls = renderer?.info.render.calls;
    const renderTris = renderer?.info.render.triangles;
    const sceneStats = estimateSceneDrawAndTriangles(scene);
    const gpuStats = telemetry.getGpuStats(capabilities.timerQuerySupported);

    return {
      deterministicLocked,
      scriptTimeMs: state.scriptTimeMs,
      arcSM: state.arcSM,
      speedMps: state.speedMps,
      randomSeed,
      qualityTier: activeQuality,
      resolution: { width: viewportWidth, height: viewportHeight, dpr: viewportDpr },
      drawCalls:
        typeof renderCalls === 'number' && renderCalls > 0 ? renderCalls : sceneStats.drawCalls,
      triangles:
        typeof renderTris === 'number' && renderTris > 0 ? renderTris : sceneStats.triangles,
      shadowDrawCalls: sceneStats.shadowDrawCalls,
      cpuBackingBytes: registry.measureGeometryCpuBytes() + scheduler.totalCpuBackingBytes(),
      gpuMemoryEstimateBytes: registry.estimateGpuMemoryBytes() + scheduler.totalGpuBytes(),
      cpuFrameMs: telemetry.getCpuStats(),
      gpuTimerQueryMs: gpuStats.stats,
      gpuTimerDisjoint: gpuStats.disjoint,
      solar: lightingRig?.solar ?? {
        timestampUtcIso: '2026-10-15T03:00:00.000Z',
        jstIso: '2026-10-15T12:00:00+09:00',
        altitudeDeg: 45.15,
        apparentAltitudeDeg: 45.16,
        azimuthDeg: 191.59,
        sunDirection: { x: -0.1418, y: 0.7089, z: 0.6909 },
      },
      camera: state.camera,
      exposure: state.exposure,
      canopyFactor: state.canopyFactor,
      canopyFillActiveCount: lightingRig?.getCanopyFillLightState().activeCount ?? 0,
      canopyFillPeakIntensity: lightingRig?.getCanopyFillLightState().peakIntensity ?? 0,
      doorSyncAllowed: state.doorSyncAllowed,
      doorFraction: state.doorFraction,
      cabinMounted: state.cabin.mounted,
      railSourceKind: state.railSourceKind,
      citySourceKind: state.citySourceKind,
      totalStreetLamps: state.totalStreetLamps,
      activeTileIds: scheduler.getActiveTileIds(),
      staleDroppedCount:
        scheduler.droppedStaleResponses +
        (decodeClient?.droppedStaleCount ?? 0) +
        uploadQueue.droppedStaleCount,
      resourceCounts: state.resourceCounts,
      capabilities,
    };
  }

  const regressionHook: RailSceneRegressionHook = {
    applyDeterministicState(config: DeterministicRegressionConfig): RenderTelemetryStats {
      deterministicLocked = true;
      if (config.randomSeed !== undefined && config.randomSeed !== randomSeed) {
        randomSeed = config.randomSeed;
        if (mounted && cityAdapter) {
          cityAdapter.build({
            track: options.track,
            seed: randomSeed,
            registry,
            qualityTier: activeQuality,
          });
          freezeStaticSubtree(cityAdapter.root);
          refreshCachedStreetLamps();
          refreshShadowCasterState();
        }
      }
      if (config.qualityTier !== undefined) {
        activeQuality = config.qualityTier;
        lightingRig?.setQualityTier(activeQuality);
        cityAdapter?.updateQualityTier?.(activeQuality);
        if (cityAdapter) {
          freezeStaticSubtree(cityAdapter.root);
        }
        refreshCachedStreetLamps();
        refreshShadowCasterState();
      }
      if (config.width !== undefined || config.height !== undefined || config.dpr !== undefined) {
        viewportWidth = config.width ?? viewportWidth;
        viewportHeight = config.height ?? viewportHeight;
        viewportDpr = config.dpr ?? 1;
        cameraRig?.setAspect(viewportWidth, viewportHeight);
        if (renderer) {
          renderer.setPixelRatio(viewportDpr);
          renderer.setSize(viewportWidth, viewportHeight, false);
        }
      }
      if (config.jstIso !== undefined) {
        activeJstIso = config.jstIso;
        lightingRig?.setSolarTime(config.jstIso);
      } else if (config.lightingPreset !== undefined) {
        activeLightingPreset = config.lightingPreset;
        activeJstIso = null;
        lightingRig?.setPreset(config.lightingPreset);
      }
      if (config.sideWindowSide !== undefined) {
        activeSideWindowSide = config.sideWindowSide;
        cameraRig?.setSideWindowSide(activeSideWindowSide, true);
      }
      if (config.cameraPreset !== undefined) {
        activeCameraPreset = config.cameraPreset;
        cameraRig?.setPreset(activeCameraPreset, true);
      }
      if (config.checkpointName !== undefined) {
        lockedScriptTimeMs = options.timeline.checkpointTime(config.checkpointName);
      } else if (config.scriptTimeMs !== undefined) {
        lockedScriptTimeMs = config.scriptTimeMs;
      } else if (lockedScriptTimeMs === null) {
        lockedScriptTimeMs = lastSample.timeMs;
      }

      evaluateFrame(lastWallTimeMs, true);
      return getTelemetry();
    },
    unlockDeterministicMode() {
      deterministicLocked = false;
      lockedScriptTimeMs = null;
    },
    recordCpuFrameSample(durationMs) {
      telemetry.recordCpuSample(durationMs);
    },
    recordGpuTimerSample(durationMs, disjoint = false) {
      telemetry.recordGpuSample(durationMs, disjoint);
    },
    resetTelemetrySamples() {
      telemetry.reset();
    },
    getTelemetry,
  };

  return {
    mount,
    dispose,
    step(wallTimeMs) {
      return evaluateFrame(wallTimeMs, false);
    },
    loadGlbAssetsAsync,
    setCamera(preset, instant = false) {
      // Camera switch NEVER resets RunClock, solar time, or city randomSeed!
      activeCameraPreset = preset;
      const changed = cameraRig?.setPreset(preset, instant) ?? true;
      syncCabinMountForCamera();
      if (changed) {
        emit({
          type: 'camera_changed',
          preset: activeCameraPreset,
          sideWindowSide: activeSideWindowSide,
        });
      }
      if (mounted) {
        evaluateFrame(lastWallTimeMs, instant);
      }
    },
    setSideWindowSide(side, instant = false) {
      activeSideWindowSide = side;
      const changed = cameraRig?.setSideWindowSide(side, instant) ?? true;
      if (changed) {
        emit({
          type: 'camera_changed',
          preset: activeCameraPreset,
          sideWindowSide: activeSideWindowSide,
        });
      }
      if (mounted) {
        evaluateFrame(lastWallTimeMs, instant);
      }
    },
    setLightingPreset(preset) {
      activeLightingPreset = preset;
      activeJstIso = null;
      lightingRig?.setPreset(preset);
      if (mounted) {
        evaluateFrame(lastWallTimeMs, false);
      }
    },
    setSolarTimeJst(jstIso) {
      activeJstIso = jstIso;
      lightingRig?.setSolarTime(jstIso);
      if (mounted) {
        evaluateFrame(lastWallTimeMs, false);
      }
    },
    setQualityTier(tier) {
      activeQuality = tier;
      lightingRig?.setQualityTier(tier);
      cityAdapter?.updateQualityTier?.(tier);
      if (cityAdapter) {
        freezeStaticSubtree(cityAdapter.root);
      }
      refreshCachedStreetLamps();
      refreshShadowCasterState();
      if (renderer && !deterministicLocked) {
        const cap = tier === 'compat' ? 1 : tier === 'high' ? 2 : 1.5;
        renderer.setPixelRatio(Math.min(viewportDpr, cap));
      }
      emit({ type: 'quality_changed', tier });
      if (mounted) {
        evaluateFrame(lastWallTimeMs, false);
      }
    },
    seekScriptTime(wallTimeMs, scriptTimeMs) {
      clock = seekRunClock(clock, wallTimeMs, scriptTimeMs);
      const nextGen = scheduler.bumpGeneration();
      decodeClient?.setGeneration(nextGen);
      uploadQueue.pruneGeneration(nextGen);
      if (mounted) {
        evaluateFrame(wallTimeMs, true);
      }
    },
    seekCheckpoint(wallTimeMs, name) {
      clock = seekRunCheckpoint(clock, wallTimeMs, name);
      const nextGen = scheduler.bumpGeneration();
      decodeClient?.setGeneration(nextGen);
      uploadQueue.pruneGeneration(nextGen);
      if (mounted) {
        evaluateFrame(wallTimeMs, true);
      }
    },
    setPaused(wallTimeMs, paused) {
      clock = setRunClockControls(clock, wallTimeMs, { paused });
    },
    setHidden(wallTimeMs, hidden) {
      clock = setRunClockControls(clock, wallTimeMs, { hidden });
    },
    setReducedMotion(wallTimeMs, reducedMotion) {
      clock = setRunClockControls(clock, wallTimeMs, { reducedMotion });
      cameraRig?.setReducedMotion(reducedMotion);
    },
    setViewport(width, height, dpr) {
      viewportWidth = width;
      viewportHeight = height;
      if (dpr !== undefined) {
        viewportDpr = dpr;
      }
      cameraRig?.setAspect(width, height);
      if (renderer) {
        renderer.setPixelRatio(viewportDpr);
        renderer.setSize(width, height, false);
      }
    },
    onEvent(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getState,
    getRegressionHook() {
      return regressionHook;
    },
  };
}
