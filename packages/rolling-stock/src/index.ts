export {
  type BuiltVehicleAsset,
  buildVehicleModel,
} from './builders/index.ts';
export * from './catalog-entry.ts';
export {
  disposeObject3DResources,
  type GlbBinaryStore,
  type GlbHeaderInspection,
  getSharedRollingStockGlbCache,
  inspectGlbBinary,
  MemoryGlbStore,
  parseGlbToGroup,
  type RollingStockCacheStats,
  RollingStockGlbCache,
  resetSharedRollingStockGlbCache,
  serializeObject3DToGlb,
} from './glb-cache.ts';
export {
  clearPreviewImageCache,
  configurePreviewRendererForTest,
  disposePreviewRendererNow,
  getPreviewRendererStats,
  type PreviewRendererStats,
  type PreviewRenderRequest,
  requestVehiclePreviewImage,
} from './scene/preview-renderer.ts';
export {
  type CameraPreset,
  type LodMode,
  type ProjectedBounds,
  type RollingStockControllerOptions,
  type RollingStockControllerStats,
  RollingStockSceneController,
} from './scene/RollingStockSceneController.ts';
export {
  RollingStockPreview,
  type RollingStockPreviewProps,
} from './ui/RollingStockPreview.tsx';
export {
  RollingStockStage,
  type RollingStockStageProps,
} from './ui/RollingStockStage.tsx';
