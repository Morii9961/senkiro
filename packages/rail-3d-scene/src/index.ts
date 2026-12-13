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
