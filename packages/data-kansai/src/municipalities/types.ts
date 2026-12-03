import type { SkId } from '@senkiro/contracts';

export interface UnresolvedStationMunicipality {
  stationId: SkId<'station'>;
  reason:
    | 'missing-coordinates'
    | 'outside-coverage'
    | 'ambiguous-boundary'
    | 'station-label-conflict';
  candidateCodes: readonly string[];
}
