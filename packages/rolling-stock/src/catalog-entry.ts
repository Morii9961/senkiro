export {
  LAB_C_INVENTORY_DELTA,
  PRIOR_ARCHIVE_ASSETS,
} from './archive-inventory.ts';
export {
  FEATURED_VEHICLE_SERIES_IDS,
  getFeaturedRollingStock,
  getRollingStockById,
  ROLLING_STOCK_CATALOG,
} from './catalog.ts';
export {
  getSeriesIdentification,
  IDENTIFICATION_FEATURE_KEYS,
  type IdentificationCoverage,
  type IdentificationFeature,
  type IdentificationFeatureKey,
  JR_223_225_CONTRAST,
  SERIES_IDENTIFICATION,
  type SeriesIdentification,
  type SilhouetteProfile,
} from './identification.ts';
export {
  getVehiclePhotos,
  type PhotoLicenseId,
  VEHICLE_PHOTOS,
  type VehiclePhotoRecord,
} from './media.ts';
export {
  getServiceCandidateRule,
  getServiceCandidateRuleByServiceId,
  resolveVehicleChoices,
  SERVICE_CANDIDATE_RULES,
  type SearchableRollingStockItem,
  type ServiceCandidateRule,
  type ServiceKey,
  type ServiceSeriesCandidate,
  searchRollingStock,
  serviceRuleLabel,
  type VehicleChoice,
  type VehicleChoiceBasis,
  type VehicleChoiceResult,
} from './service-candidates.ts';
export type {
  LabCInventoryDelta,
  LodLevel,
  ModelNature,
  PriorArchiveAssetRecord,
  RollingStockArchiveLink,
  RollingStockCatalogItem,
  RollingStockDimensionsMm,
  RollingStockLiveryPalette,
  RollingStockProvenanceBundle,
} from './types.ts';
export {
  type PreviewVehicleItem,
  type PreviewVehicleLivery,
  VehicleSilhouetteSvg,
  type VehicleSilhouetteSvgProps,
} from './ui/VehicleSilhouetteSvg.tsx';
