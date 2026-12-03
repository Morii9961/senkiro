import type { Provenance } from './base.ts';
import type { LocalizedNames } from './locale.ts';
import type { LonLat } from './track.ts';

export interface Municipality {
  municipalityCode: string;
  prefectureCode: string;
  names: LocalizedNames;
  provenance: Provenance;
  validFrom: string;
  validTo: string | null;
}

export type MunicipalityGeometry =
  | { type: 'Polygon'; coordinates: LonLat[][] }
  | { type: 'MultiPolygon'; coordinates: LonLat[][][] };
