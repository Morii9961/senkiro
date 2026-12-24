import {
  type JourneyAccess,
  type JourneyQuery,
  type JourneyResult,
  type JourneyTicketCandidate,
  makeLocalizedNames,
  type TrackGraph,
} from '@senkiro/contracts';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
  kansaiMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { type JourneyConnectionTicketAccess, openJourneyStore } from '@senkiro/journey-store';
import { ensureInstallationId, type LocalDbDriver } from '@senkiro/local-db';
import { resolveVehicleChoices } from '@senkiro/rolling-stock/catalog';
import { kansaiAtlasBundle } from '../../slots/adapters/atlas-kansai.ts';
import { acquireLocalDb, releaseLocalDb } from '../../slots/adapters/local-db-probe.tsx';
import type { RouteService } from '../../slots/slots.tsx';
import { requestSync } from '../profile/request-sync.ts';
import { todayInJapan } from '../route/route-query.ts';
import type { MuseumFaceContext } from '../tickets-museum/ticket-museum-api.ts';
import { orderJourneyRide } from './journey-ride-order.ts';
import {
  baselineRideEntry,
  type RideEntryContext,
  type RideEntryDependencies,
  type RideEntryQuote,
  type RideEntryVehicleCandidate,
} from './ride-entry-data.ts';

// The published graph in the Phase 3 W2 integration baseline. Revise with the graph.
export const KANSAI_TRACK_VERSION = 'kansai-track-de3e26d';

export interface WebJourneySession {
  access: JourneyAccess & JourneyConnectionTicketAccess;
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

/** The same write, followed by a sync in the background when it succeeded. */
function synced<Input, Value>(
  write: (input: Input) => Promise<JourneyResult<Value>>,
): (input: Input) => Promise<JourneyResult<Value>> {
  return async (input) => {
    const result = await write(input);
    if (result.ok) {
      requestSync('write');
    }
    return result;
  };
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
    // Every installation signs its operations with its own ID. Rides saved under the shared
    // `web_journey` of earlier versions stay as they are; the first sync renames theirs.
    const nodeId = await ensureInstallationId(driver);
    const access = await openJourneyStore(driver, {
      nodeId,
      catalogs: [
        {
          region: query.region,
          trackVersion: query.trackVersion,
          municipalityVersion: query.municipalityVersion,
          segments: graph.segments,
          lines: graph.lines,
          stations: graph.stations,
          connectionGraph: graph,
          municipalities: kansaiMunicipalities,
          stationMunicipality: (stationId, date) =>
            getKansaiStationMunicipalityEvidence(stationId, date, KANSAI_MUNICIPALITY_VERSION),
        },
      ],
    });
    const track = new Map(graph.segments.map((segment) => [segment.id, segment]));
    const orderedAccess: WebJourneySession['access'] = {
      ...access,
      confirmRides: synced(access.confirmRides),
      editRide: synced(access.editRide),
      undoRide: synced(access.undoRide),
      deleteRide: synced(access.deleteRide),
      saveTicket: synced(access.saveTicket),
      saveConnectionTicket: synced(access.saveConnectionTicket),
      restoreBackup: synced(access.restoreBackup),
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
    requestSync('open');
    return { access: orderedAccess, driver, graph, query };
  } catch (error) {
    releaseLocalDb();
    throw error;
  }
}

/**
 * Ride-entry services (W1-S3) carry W0's evidenced airport subset; their keys map onto the
 * Vehicles ledger rules (W1-S5). A service without a mapping gets no candidates.
 */
const VEHICLE_RULE_FOR_SERVICE: Readonly<Record<string, string>> = {
  'w0-airport-rapid': 'jr-west:kanku-rapid',
  'w0-haruka': 'jr-west:haruka',
};

/** Vehicles W1-S5: catalogue candidates for the confirmed service on the ride date. */
export function rideVehicleCandidates(context: RideEntryContext): RideEntryVehicleCandidate[] {
  const serviceKey =
    context.serviceKey === null ? null : (VEHICLE_RULE_FOR_SERVICE[context.serviceKey] ?? null);
  if (serviceKey === null && context.routeServiceId === null) {
    return [];
  }
  const { rule, candidates } = resolveVehicleChoices({
    serviceKey,
    serviceId: context.routeServiceId,
  });
  if (rule === null || !rule.lineIds.some((id) => context.lineIds.includes(id))) {
    return [];
  }
  return candidates.flatMap((choice) => {
    const evidence = rule.candidates.find(({ seriesId }) => seriesId === choice.seriesId);
    // A series that entered service after the ride date is not a candidate for it.
    if (evidence?.validFrom != null && context.travelDate < evidence.validFrom) {
      return [];
    }
    return [
      {
        id: choice.seriesId,
        sourceRefs: [
          `${choice.claimId ?? rule.serviceClaimId}${evidence ? ` ${evidence.evidenceUrl}` : ''}`,
        ],
      },
    ];
  });
}

/**
 * Route W1-S2: the published Worker quotes the ordinary fare over the exact segments the
 * passenger rode. Only an `OK` quote becomes a verified amount; anything else returns
 * `null`, so the passenger confirms the paid amount themselves. Seat products need a
 * verified service pattern; the airport subset has none, so none are offered.
 */
export function routeRideQuote(
  routeService: RouteService,
): NonNullable<RideEntryDependencies['quote']> {
  return async (context) => {
    if (context.product !== null && context.product.surcharges.length > 0) {
      return null;
    }
    const call = routeService.quote({
      originStationId: context.originStationId,
      destinationStationId: context.destinationStationId,
      actualSegmentIds: [...context.segmentIds],
      travelDate: context.travelDate,
      ticketType: 'ordinary_paper',
    });
    const quote = await call.result;
    if (quote.status !== 'OK') {
      return null;
    }
    const sourceRefs = [
      ...quote.provenance.sourceIds,
      ...(quote.ruleVersionUsed === null ? [] : [quote.ruleVersionUsed]),
    ];
    const result: RideEntryQuote = {
      status: 'verified',
      amountYen: quote.totalAmountYen,
      components: quote.breakdown.map((item, index) => ({
        id: `${quote.id}#${index}`,
        // The engine labels parts in English; the ordinary fare gets its three-language name.
        names:
          item.productKind === 'base_fare'
            ? makeLocalizedNames({ zh: '普通运价', ja: '普通運賃', en: 'Base fare' })
            : makeLocalizedNames({ ja: item.label, zh: item.label, en: item.label }),
        amountYen: item.amountYen,
      })),
      sourceRefs: sourceRefs.length > 0 ? sourceRefs : [quote.id],
    };
    return result;
  };
}

/**
 * Resolves the factual issuing operator label from the published track graph when the
 * confirmed ride specifies a single line or segments belonging to one operator.
 * P3.5-W4-S6 adds `operators`: the ride's operators in segment order, consecutive repeats
 * merged, which the ticket museum uses to pick an operator face style.
 */
export function resolveJourneyFaceContext(
  graph: TrackGraph,
  candidate: JourneyTicketCandidate,
): MuseumFaceContext | null {
  const operators = resolveRideOperators(graph, candidate);
  let operatorId = candidate.ride.lineId
    ? (graph.lines.find((line) => line.id === candidate.ride.lineId)?.operatorId ?? null)
    : null;
  if (operatorId === null && candidate.ride.segmentIds.length > 0) {
    const segmentOperators = new Set<string>();
    for (const segId of candidate.ride.segmentIds) {
      const seg = graph.segments.find((item) => item.id === segId);
      if (!seg) {
        segmentOperators.clear();
        break;
      }
      segmentOperators.add(seg.operatorId);
    }
    if (segmentOperators.size === 1) {
      operatorId = [...segmentOperators][0] as NonNullable<typeof operatorId>;
    }
  }
  if (operatorId === null) {
    return operators.length > 0 ? { operators } : null;
  }
  const operator = graph.operators.find((item) => item.id === operatorId);
  if (!operator) {
    return operators.length > 0 ? { operators } : null;
  }
  const rawLabel = operator.names.ja ?? operator.names.en ?? operator.names.zh ?? '';
  const issuerLabel = rawLabel.trim();
  if (issuerLabel.length === 0 || issuerLabel.length > 16) {
    return operators.length > 0 ? { operators } : null;
  }
  return { issuerLabel, issuerSourceRef: operator.id, operators };
}

/** Ride operators in segment order (line operator when no segment is known), repeats merged. */
function resolveRideOperators(
  graph: TrackGraph,
  candidate: JourneyTicketCandidate,
): { readonly id: string; readonly label: string }[] {
  const ids: string[] = [];
  for (const segId of candidate.ride.segmentIds) {
    const seg = graph.segments.find((item) => item.id === segId);
    if (!seg) {
      ids.length = 0;
      break;
    }
    ids.push(seg.operatorId);
  }
  if (ids.length === 0 && candidate.ride.lineId) {
    const line = graph.lines.find((item) => item.id === candidate.ride.lineId);
    if (line) {
      ids.push(line.operatorId);
    }
  }
  const out: { id: string; label: string }[] = [];
  for (const id of ids) {
    if (out.at(-1)?.id === id) {
      continue;
    }
    const operator = graph.operators.find((item) => item.id === id);
    const label = (operator?.names.ja ?? operator?.names.en ?? '').trim();
    out.push({ id, label: label.length <= 16 ? label : '' });
  }
  return out;
}

/**
 * The formal ride-entry wiring (journey report §5.2–5.4): W0 services, the Route quote and
 * the Vehicles candidates; the mounted store writes mixed-date round trips atomically.
 */
export function createRideEntryDependencies(
  routeService: RouteService | undefined,
): RideEntryDependencies {
  const quote = routeService?.regions.includes('kansai') ? routeRideQuote(routeService) : undefined;
  return {
    ...baselineRideEntry,
    supportsMixedDates: true,
    products: () => [],
    ...(quote === undefined ? {} : { quote }),
    vehicleCandidates: rideVehicleCandidates,
  };
}
