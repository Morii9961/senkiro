import type {
  JourneyQuery,
  JourneyRideInput,
  Municipality,
  StationMunicipalityEvidence,
} from '@senkiro/contracts';
import type { JourneyCatalog } from '../src/index.ts';
import { date, names, operator } from './fixtures.ts';

export const query: JourneyQuery = {
  region: 'kansai',
  trackVersion: 'track-v1',
  municipalityVersion: 'areas-v1',
  catalogDate: date,
};

export function catalogFor(...inputs: JourneyRideInput[]): JourneyCatalog {
  const municipalities = new Map<string, Municipality>();
  const stationAreas = new Map<string, StationMunicipalityEvidence>();
  const segments = new Map<string, JourneyCatalog['segments'][number]>();
  const stations = new Map<string, JourneyCatalog['stations'][number]>();
  const lines = new Map<string, JourneyCatalog['lines'][number]>();
  const validity = { validFrom: '2020-01-01', validTo: null };
  for (const input of inputs) {
    const lineId = input.ride.lineId;
    if (lineId !== null) {
      lines.set(lineId, { id: lineId, operatorId: operator('main') });
      for (const { segmentId, operatingKm } of input.segments) {
        segments.set(segmentId, {
          id: segmentId,
          operatingKm,
          railLineIds: [lineId],
          operatorId: operator('main'),
          ...validity,
        });
      }
    }
    for (const { stationId } of input.visits) {
      stations.set(stationId, { id: stationId, names, ...validity });
    }
    for (const place of input.municipalities ?? []) {
      stationAreas.set(place.stationId, place);
      municipalities.set(place.municipalityCode, {
        ...place,
        ...validity,
        provenance: {
          sourceIds: ['fixture-municipality'],
          dataNature: 'derived',
          lastVerifiedAt: null,
        },
      });
    }
  }
  return {
    ...query,
    municipalities,
    segments: [...segments.values()],
    stations: [...stations.values()],
    lines: [...lines.values()],
    stationMunicipality: (stationId) => stationAreas.get(stationId) ?? null,
  };
}
