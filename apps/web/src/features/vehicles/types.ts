import type {
  AppTheme,
  Locale,
  LocalizedNames,
  SkId,
  SourceRecord,
  VehicleSeries,
} from '@senkiro/contracts';
import type { ComponentType } from 'react';

export interface VehicleLiveryView {
  readonly body: string;
  readonly roof: string;
  readonly underframe: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string | null;
  readonly windowGlass?: string;
  readonly cabMask?: string;
}

export interface VehicleDimensionsView {
  readonly bodyLengthMm: number | null;
  readonly bodyWidthMm: number | null;
  readonly roofHeightMm: number | null;
  readonly trackGaugeMm: number | null;
  readonly doorsPerSide: number | null;
}

export interface VehicleArchiveLinkView {
  readonly archiveId: string;
  readonly labRef: string;
  readonly archivePath: string;
  readonly legacyId: string;
  readonly reuseScope: string;
  readonly deduplicatedWith: readonly string[];
}

export interface VehicleCatalogItem extends VehicleSeries {
  readonly featured: boolean;
  readonly nickname: LocalizedNames | null;
  readonly summary: LocalizedNames;
  readonly livery: VehicleLiveryView;
  readonly dimensionsMm: VehicleDimensionsView;
  readonly modelNature: 'verified-dimensions' | 'representative';
  readonly modelNote: LocalizedNames;
  readonly hasPantograph: boolean;
  readonly sources: readonly SourceRecord[];
  readonly archiveLinks: readonly VehicleArchiveLinkView[];
}

export interface VehicleStageProps {
  readonly seriesId: SkId<'vehicle'>;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly initialLodMode?: 'auto' | 'high' | 'medium' | 'low';
  readonly initialPreset?: 'showcase' | 'front' | 'far' | 'mid' | 'near';
  readonly forceFallback?: boolean;
}

export type VehicleStageComponent = ComponentType<VehicleStageProps>;

export interface VehiclePreviewProps {
  readonly item: VehicleCatalogItem;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly width?: number;
  readonly height?: number;
  readonly preset?: 'showcase' | 'front' | 'far' | 'mid' | 'near';
  readonly forceFallback?: boolean;
}

export type VehiclePreviewComponent = ComponentType<VehiclePreviewProps>;
