export {
  type BuiltVehicleAsset,
  buildVehicleModel,
} from './builders/index.ts';
export * from './catalog-entry.ts';
export {
  disposeObject3DResources,
  type GlbBinaryStore,
  type GlbHeaderInspection,
  inspectGlbBinary,
  MemoryGlbStore,
  parseGlbToGroup,
  type RollingStockCacheStats,
  RollingStockGlbCache,
  serializeObject3DToGlb,
} from './glb-cache.ts';
export {
  type CameraPreset,
  type LodMode,
  type ProjectedBounds,
  type RollingStockControllerOptions,
  type RollingStockControllerStats,
  RollingStockSceneController,
} from './scene/RollingStockSceneController.ts';
export {
  RollingStockStage,
  type RollingStockStageProps,
} from './ui/RollingStockStage.tsx';
