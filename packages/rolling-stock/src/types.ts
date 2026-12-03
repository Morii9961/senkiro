import type {
  LocalizedNames,
  Provenance,
  SkId,
  SourceRecord,
  VehicleSeries,
} from '@senkiro/contracts';

export type LodLevel = 'high' | 'medium' | 'low';

export type ModelNature = 'verified-dimensions' | 'representative';

export interface RollingStockLiveryPalette {
  readonly body: string;
  readonly roof: string;
  readonly underframe: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string | null;
  readonly windowGlass: string;
  readonly cabMask: string;
}

export interface RollingStockDimensionsMm {
  readonly bodyLengthMm: number | null;
  readonly bodyWidthMm: number | null;
  readonly roofHeightMm: number | null;
  readonly trackGaugeMm: number | null;
  readonly doorsPerSide: number | null;
}

export interface RollingStockArchiveLink {
  readonly archiveId: string;
  readonly labRef: 'lab/a-tokyo-atlas-fare' | 'lab/b-umeda-3d' | 'lab/c-shinjuku-3d';
  readonly archivePath: string;
  readonly legacyId: string;
  readonly reuseScope: string;
  readonly deduplicatedWith: readonly string[];
}

export interface RollingStockCatalogItem extends VehicleSeries {
  readonly featured: boolean;
  readonly nickname: LocalizedNames | null;
  readonly summary: LocalizedNames;
  readonly livery: RollingStockLiveryPalette;
  readonly dimensionsMm: RollingStockDimensionsMm;
  readonly modelNature: ModelNature;
  readonly modelNote: LocalizedNames;
  readonly hasPantograph: boolean;
  readonly sources: readonly SourceRecord[];
  readonly archiveLinks: readonly RollingStockArchiveLink[];
}

export interface PriorArchiveAssetRecord {
  readonly index: number;
  readonly archiveLab: 'Lab A' | 'Lab B';
  readonly labRef: 'lab/a-tokyo-atlas-fare' | 'lab/b-umeda-3d';
  readonly archivePaths: readonly string[];
  readonly legacyId: string;
  readonly canonicalSeriesId: SkId<'vehicle'>;
  readonly displayName: string;
  readonly operatorName: string;
  readonly sourceUrls: readonly string[];
  readonly license: string;
  readonly reuseScope: string;
  readonly deduplicationNote: string;
  readonly featuredIntersection: SkId<'vehicle'> | null;
}

export interface LabCInventoryDelta {
  readonly labRef: 'lab/c-shinjuku-3d';
  readonly partsPath: string;
  readonly catalogCsvPath: string;
  readonly catalogCsvRowCount: number;
  readonly catalogCsvDistinctSeries: readonly string[];
  readonly vehicleSpecsPath: string;
  readonly vehicleSpecCountIncludingGeneric: number;
  readonly vehicleSpecIds: readonly string[];
  readonly deduplicatedToCoreSeries: readonly {
    readonly labCId: string;
    readonly canonicalSeriesId: SkId<'vehicle'>;
    readonly reason: string;
  }[];
  readonly reconciliationNote: string;
}

export interface RollingStockProvenanceBundle {
  readonly provenance: Provenance;
  readonly sources: readonly SourceRecord[];
}
