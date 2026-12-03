import type { JourneyAccess, JourneyQuery, TrackGraph } from '@senkiro/contracts';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
  kansaiMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { openJourneyStore } from '@senkiro/journey-store';
import type { LocalDbDriver } from '@senkiro/local-db';
import { kansaiAtlasBundle } from '../../slots/adapters/atlas-kansai.ts';
import { acquireLocalDb, releaseLocalDb } from '../../slots/adapters/local-db-probe.tsx';
import { todayInJapan } from '../route/route-query.ts';
import { orderJourneyRide } from './journey-ride-order.ts';

// The published graph in the Phase 3 W2 integration baseline. Revise with the graph.
export const KANSAI_TRACK_VERSION = 'kansai-track-de3e26d';

export interface WebJourneySession {
  access: JourneyAccess;
  driver: LocalDbDriver;
  graph: TrackGraph;
  query: JourneyQuery;
}

let session: Promise<WebJourneySession> | undefined;

/** Keep one lease for the tab after opening Journey, including while viewing other modules. */
export function getWebJourneySession(): Promise<WebJourneySession> {
  session ??= openSession().catch((error: unknown) => {
    session = undefined;
    throw error;
  });
  return session;
}

async function openSession(): Promise<WebJourneySession> {
  const { driver } = await acquireLocalDb();
  const graph = kansaiAtlasBundle.trackGraph;
  const query: JourneyQuery = {
    region: 'kansai',
    trackVersion: KANSAI_TRACK_VERSION,
    municipalityVersion: KANSAI_MUNICIPALITY_VERSION,
    catalogDate: todayInJapan(),
  };
  try {
    const access = await openJourneyStore(driver, {
      nodeId: 'web_journey',
      catalogs: [
        {
          region: query.region,
          trackVersion: query.trackVersion,
          municipalityVersion: query.municipalityVersion,
          segments: graph.segments,
          lines: graph.lines,
          stations: graph.stations,
          municipalities: kansaiMunicipalities,
          stationMunicipality: (stationId, date) =>
            getKansaiStationMunicipalityEvidence(stationId, date, KANSAI_MUNICIPALITY_VERSION),
        },
      ],
    });
    const track = new Map(graph.segments.map((segment) => [segment.id, segment]));
    const orderedAccess: JourneyAccess = {
      ...access,
      async readJourney(scope) {
        const result = await access.readJourney(scope);
        if (!result.ok) {
          return result;
        }
        return {
          ok: true,
          value: {
            ...result.value,
            timeline: result.value.timeline.map((entry) => orderJourneyRide(entry, track)),
          },
        };
      },
    };
    return { access: orderedAccess, driver, graph, query };
  } catch (error) {
    releaseLocalDb();
    throw error;
  }
}
