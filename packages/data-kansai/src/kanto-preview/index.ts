import type { SourceRecord, TrackGraph } from '@senkiro/contracts';
import type { RegionalAtlasBundle } from '../types.ts';
import {
  kantoTrackGraph as generatedKantoTrackGraph,
  kantoThroughServices,
  kantoUnalignedRecords,
} from './generated/kanto-meta.ts';
import { kantoVerticalLayer } from './generated/kanto-vertical-odbl.ts';

const SYNTHETIC_FARE_SOURCE_ID = 'sk:source:kanto:synthetic-fare-tariff';

/**
 * Lab A synthetic fare source split out of `kantoTrackGraph.sources` (Phase 1 §5.8-2)
 * so map attribution no longer displays the synthetic demo tariff warning.
 */
export const kantoSyntheticFareSources: readonly SourceRecord[] =
  generatedKantoTrackGraph.sources.filter((source) => source.id === SYNTHETIC_FARE_SOURCE_ID);

export const kantoTrackGraph: TrackGraph = {
  ...generatedKantoTrackGraph,
  sources: generatedKantoTrackGraph.sources.filter(
    (source) => source.id !== SYNTHETIC_FARE_SOURCE_ID,
  ),
};

export { kantoThroughServices, kantoUnalignedRecords, kantoVerticalLayer };

export const kantoPreviewAtlasBundle: RegionalAtlasBundle = {
  region: 'kanto',
  trackGraph: kantoTrackGraph,
  throughServices: kantoThroughServices,
  pmtilesUrl: '/tiles/kanto-rail.pmtiles',
  verticalLayer: kantoVerticalLayer,
  verticalPmtilesUrl: '/tiles/kanto-rail-vertical.odbl.pmtiles',
};
