import type { RegionalAtlasBundle } from '../types.ts';
import {
  kansaiTrackGraph as generatedKansaiTrackGraph,
  kansaiThroughServices,
  kansaiUnalignedRecords,
} from './generated/kansai-meta.ts';

import { applyKansaiOperatingKm } from './manual/operating-km.ts';

const kansaiTrackGraph = applyKansaiOperatingKm(generatedKansaiTrackGraph);

export { kansaiThroughServices, kansaiTrackGraph, kansaiUnalignedRecords };

export const kansaiAtlasBundle: RegionalAtlasBundle = {
  region: 'kansai',
  trackGraph: kansaiTrackGraph,
  throughServices: kansaiThroughServices,
  pmtilesUrl: '/tiles/kansai-rail.pmtiles',
};
