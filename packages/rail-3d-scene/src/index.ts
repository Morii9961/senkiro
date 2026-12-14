export {
  type CorridorHeroKey,
  type CorridorHeroLoaderOptions,
  type CorridorHeroPlacementRecord,
  type CorridorHeroTemplateMap,
  type DynamicManifestEntry,
  type E235AssetKey,
  loadCorridorHeroTemplates,
  type MountedCorridorHeroes,
  mountCorridorHeroInstances,
  normalizeHeroPlacements,
  resolveDynamicAssetCatalog,
} from './adapters/corridor-hero-loader.ts';
export {
  buildCityLightingUniformState,
  buildCorridorSamplePoints,
  type CityAdapterBuildContext,
  type CityAdapterStats,
  convertCityLampRecordsToSources,
  createGreyboxCityAdapter,
  createGreyboxRailAdapter,
  createProceduralCityWorldAdapter,
  createProceduralRailCorridorAdapter,
  type ProceduralCityAdapter,
  type ProceduralCityWorldAdapterOptions,
  type ProceduralRailAdapter,
  type ProceduralRailCorridorAdapterOptions,
  type RailAdapterBuildContext,
  type RailAdapterStats,
  type WorldAdapterSourceKind,
} from './adapters/world-adapters.ts';
export {
  CAMERA_OPTICAL_SPECS,
  CAMERA_TRANSITION_MAX_MS,
  type CameraOpticalSpec,
  type CameraRigOptions,
  type CameraSnapshot,
  RailCameraRig,
} from './camera/camera-rig.ts';
export {
  createRailSceneEngine,
  type LazyGlbLoadOptions,
  type LazyGlbLoadResult,
  type RailSceneEngineController,
  type RailSceneEngineOptions,
  type RailSceneStateSnapshot,
} from './engine.ts';
export {
  createUnsupportedCapabilities,
  detectWebGL2Capabilities,
  type WebGL2ContextProbe,
} from './gpu/capabilities.ts';
export {
  attachContextLossHandlers,
  type ContextLossCallbacks,
  type DisposableHandle,
  type DomEventTargetLike,
  GpuResourceRegistry,
  type TimerQueryHandle,
} from './gpu/lifecycle.ts';
export {
  computeHeightBleedMask,
  HeightEncodedLamplightMap,
  LAMPLIGHT_GLSL_CHUNK,
  LAMPLIGHT_HEIGHT_FADE_END_M,
  LAMPLIGHT_HEIGHT_FADE_START_M,
  type LamplightMapConfig,
  type StreetLampSource,
} from './lighting/lamplight-map.ts';
export {
  CANOPY_EXPOSURE_TAU_SEC,
  type CanopyZone,
  clampExposure,
  computeCanopyFactor,
  DEFAULT_SHINJUKU_CANOPY_ZONES,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  ExposureController,
  type ExposureState,
  evaluateLightingFromSolar,
  LIGHTING_LOOKBOOK_PRESETS,
  type LightingLookbookParams,
  QUALITY_PROFILES,
  type QualityTierProfile,
} from './lighting/presets-and-exposure.ts';
export {
  configureLinearWebGLRenderer,
  enforceLinearPbrMaterial,
  type LightingRigOptions,
  type LightingUpdateResult,
  SceneLightingRig,
} from './lighting/sky-ibl-shadow.ts';
export {
  computePresetSolarEphemeris,
  computeSolarEphemeris,
  SHINJUKU_PRESET_JST_ISO,
  SHINJUKU_REFERENCE_OBSERVER,
  type SolarEphemerisResult,
  type SolarObserver,
} from './lighting/solar-ephemeris.ts';
export {
  type CachedTileEntry,
  CorridorStreamScheduler,
  type StreamCameraInput,
  type StreamPlan,
  type StreamSchedulerConfig,
  TileLruCache,
  type TilePriorityScore,
  tileKey,
} from './streaming/scheduler.ts';
export {
  computePercentiles,
  type DeterministicRegressionConfig,
  type PercentileStats,
  type RailSceneRegressionHook,
  type RenderTelemetryStats,
  TelemetryCollector,
} from './testing/regression-hook.ts';
export { CabinBayController, type CabinBayState } from './train/cabin-bay-controller.ts';
export {
  type AssembledE235Car,
  createE235FallbackTemplates,
  type DoorLeafBinding,
  type E235AssetLoaderOptions,
  E235ConsistRenderer,
  type E235LodLevel,
  type E235TemplateSet,
  loadE235GltfTemplates,
} from './train/e235-assembler.ts';
export {
  type DegradationStep,
  type GpuResourceCounts,
  LIGHTING_PRESETS,
  type LightingPresetId,
  QUALITY_TIERS,
  type QualityTier,
  SCENE_CAMERA_PRESETS,
  type SceneCameraPreset,
  type SceneEngineEvent,
  type SceneEngineEventListener,
  type SideWindowSide,
  type TextureFallbackMode,
  type TileDescriptor,
  type WebGL2Capabilities,
} from './types.ts';
export { type DecodeWorkerOutcome, processDecodeRequest } from './worker/decode.worker.ts';
export {
  BrowserDecodeWorkerTransport,
  buildBufferGeometryFromTile,
  type DecodeClientOptions,
  type DecodeWorkerTransport,
  DedicatedDecodeClient,
  FrameUploadQueue,
  InlineDecodeWorkerTransport,
  type PendingUploadTask,
} from './worker/decode-client.ts';
export {
  type DecodeAssetKind,
  type DecodedGlbSummary,
  type DecodedTileBuffers,
  type DecodeWorkerFailure,
  type DecodeWorkerRequest,
  type DecodeWorkerResponse,
  type DecodeWorkerSuccess,
  decodeTileChunkBinary,
  type EncodedTileChunkInput,
  encodeTileChunkBinary,
  inspectAndValidateGlb,
} from './worker/protocol.ts';
