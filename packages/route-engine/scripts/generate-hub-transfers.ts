import {
  APP_HUBS,
  type AppHub,
  type HubTransferMetrics,
  type HubTransferProfile,
  type SkId,
  type StationHubDataset,
  type StationRouteFound,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { atlasLineForHubLine } from '@senkiro/data-kansai/hub-lines';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import {
  hakataHubDataset,
  ikebukuroHubDataset,
  kyotoHubDataset,
  nagoyaHubDataset,
  nambaHubDataset,
  sannomiyaHubDataset,
  sapporoHubDataset,
  shibuyaHubDataset,
  shinagawaHubDataset,
  shinjukuHubDataset,
  tokyoHubDataset,
  umedaHubDataset,
  yokohamaHubDataset,
} from '@senkiro/data-stations';
import { buildIndoorGraph, routesFrom } from '@senkiro/station-3d/route';

const hubs = {
  umeda: umedaHubDataset,
  kyoto: kyotoHubDataset,
  shinjuku: shinjukuHubDataset,
  yokohama: yokohamaHubDataset,
  nagoya: nagoyaHubDataset,
  sapporo: sapporoHubDataset,
  namba: nambaHubDataset,
  sannomiya: sannomiyaHubDataset,
  tokyo: tokyoHubDataset,
  hakata: hakataHubDataset,
  shinagawa: shinagawaHubDataset,
  ikebukuro: ikebukuroHubDataset,
  shibuya: shibuyaHubDataset,
} satisfies Record<AppHub, StationHubDataset>;

const atlasStations = new Set(
  [kansaiTrackGraph, kantoTrackGraph].flatMap(({ stations }) => stations.map(({ id }) => id)),
);
const atlasLines = new Set(
  [kansaiTrackGraph, kantoTrackGraph].flatMap(({ lines }) => lines.map(({ id }) => id)),
);

function metrics(
  fromPlaceId: SkId<'place'>,
  toPlaceId: SkId<'place'>,
  route: StationRouteFound | null,
): HubTransferMetrics | null {
  return route === null
    ? null
    : {
        fromPlaceId,
        toPlaceId,
        gatePasses: route.gatePasses,
        levelChanges: route.levelChanges,
        steps: route.steps.length,
        inferredLinkCount: route.inferredLinkCount,
        unconfirmedStepFreeCount: route.unconfirmedStepFreeCount,
      };
}

/** Hubs where every service name of the alias table runs on the registered line it names. */
const ALIASED_HUBS: ReadonlySet<AppHub> = new Set(['shinjuku', 'shibuya', 'ikebukuro']);

function atlasLine(hub: AppHub, lineId: SkId<'line'>): SkId<'line'> {
  // At Tokyo only the Chuo Rapid does: the Narita Express leaves on the Sobu Line.
  return ALIASED_HUBS.has(hub) || (hub === 'tokyo' && lineId === 'sk:line:kanto:jr-east-chuo-rapid')
    ? atlasLineForHubLine(lineId)
    : lineId;
}

function better(
  current: HubTransferMetrics | null,
  candidate: HubTransferMetrics | null,
  stepFree: boolean,
) {
  if (candidate === null) {
    return current;
  }
  if (current === null) {
    return candidate;
  }
  const delta =
    (stepFree ? candidate.unconfirmedStepFreeCount - current.unconfirmedStepFreeCount : 0) ||
    candidate.gatePasses + candidate.levelChanges - current.gatePasses - current.levelChanges ||
    candidate.inferredLinkCount - current.inferredLinkCount ||
    candidate.steps - current.steps ||
    candidate.fromPlaceId.localeCompare(current.fromPlaceId) ||
    candidate.toPlaceId.localeCompare(current.toPlaceId);
  return delta < 0 ? candidate : current;
}

/**
 * The route engine finds a profile by atlas station and line, so one that names neither can
 * never be read. The first three hubs keep every profile they were published with.
 */
function looksUp(hub: AppHub, stop: { station: SkId<'station'>; line: SkId<'line'> }): boolean {
  return (
    hub === 'umeda' ||
    hub === 'kyoto' ||
    hub === 'shinjuku' ||
    (atlasStations.has(stop.station) && atlasLines.has(stop.line))
  );
}

function profilesForHub(hub: AppHub, data: StationHubDataset): HubTransferProfile[] {
  const graph = buildIndoorGraph(data);
  const stations = new Map(data.stations.map((station) => [station.id, station]));
  const platforms = data.places.flatMap((place) => {
    if (place.kind !== 'platform' || place.stationId === null) {
      return [];
    }
    const own = place.stationId;
    const shared = place.sharedStationIds ?? [];
    const stops = new Map<string, { station: SkId<'station'>; line: SkId<'line'> }>();
    for (const { services } of place.tracks ?? []) {
      for (const { railLineId } of services) {
        // At a shared platform each line belongs to the station that lists it.
        const station =
          shared.find((id) => stations.get(id)?.railLineIds.includes(railLineId)) ?? own;
        const line = atlasLine(hub, railLineId);
        stops.set(`${station}/${line}`, { station, line });
      }
    }
    return [{ id: place.id, stops: [...stops.values()].filter((stop) => looksUp(hub, stop)) }];
  });
  const profiles = new Map<string, HubTransferProfile>();
  for (const from of platforms) {
    const standardTree = routesFrom(graph, from.id, 'standard');
    const stepFreeTree = routesFrom(graph, from.id, 'step_free');
    for (const to of platforms) {
      const standard = metrics(from.id, to.id, standardTree.to(to.id));
      const stepFree = metrics(from.id, to.id, stepFreeTree.to(to.id));
      for (const { station: fromStationId, line: fromLineId } of from.stops) {
        for (const { station: toStationId, line: toLineId } of to.stops) {
          if (fromStationId === toStationId && fromLineId === toLineId) {
            continue;
          }
          const key = [fromStationId, fromLineId, toStationId, toLineId].join('/');
          const profile = profiles.get(key);
          profiles.set(key, {
            complexId: data.complex.id,
            hub,
            fromStationId,
            fromLineId,
            toStationId,
            toLineId,
            standard: better(profile?.standard ?? null, standard, false),
            stepFree: better(profile?.stepFree ?? null, stepFree, true),
            modelAsOf: data.complex.provenance.lastVerifiedAt ?? 'unversioned',
          });
        }
      }
    }
  }
  return [...profiles.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, profile]) => profile);
}

export function generateHubTransfers(): HubTransferProfile[] {
  return APP_HUBS.flatMap((hub) => profilesForHub(hub, hubs[hub]));
}
