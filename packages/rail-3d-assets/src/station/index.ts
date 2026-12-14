export {
  type AssembledStationPlatform,
  type AssembleStationOptions,
  assembleProceduralStationPlatform,
  type PlatformCanopyLamp,
  type SignClearanceIssue,
  type SignClearanceReport,
  type StationHeroAssetKey,
  type StationHeroPlacement,
  verifyStationSignClearance,
} from './hero-assembler.ts';
export {
  type BuildPlatformDeckOptions,
  type BuiltPlatformDeck,
  buildProceduralPlatformDeck,
} from './platform-builder.ts';
export {
  computeWcagContrastRatio,
  createStationSignSurface,
  createStationSignSurfaceSet,
  type GeneratedSignSurface,
  type SignCanvasDescriptor,
  type StationSignKind,
  type StationSignSlotName,
  type StationSignSurfaceSet,
} from './sign-texture.ts';
export {
  createPassingStationPlatformSpec,
  createShinjukuTrack14PlatformSpec,
  createShinOkuboTrack2PlatformSpec,
  evaluatePlatformDoorGate,
  type PlatformDoorGateDecision,
  type PlatformSide,
  type PlatformStairOpeningSpec,
  type PlatformTemplateSpec,
  type PlatformTier,
} from './types.ts';
