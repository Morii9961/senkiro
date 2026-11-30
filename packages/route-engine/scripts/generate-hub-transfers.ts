import type {
  AppHub,
  HubTransferMetrics,
  HubTransferProfile,
  SkId,
  StationHubDataset,
  StationRouteFound,
} from '@senkiro/contracts';
import { atlasLineForHubLine } from '@senkiro/data-kansai/hub-lines';
import { kyotoHubDataset, shinjukuHubDataset, umedaHubDataset } from '@senkiro/data-stations';
import { buildIndoorGraph, routesFrom } from '@senkiro/station-3d/route';

const hubs = {
  umeda: umedaHubDataset,
  kyoto: kyotoHubDataset,
  shinjuku: shinjukuHubDataset,
} satisfies Record<AppHub, StationHubDataset>;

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

function profilesForHub(hub: AppHub, data: StationHubDataset): HubTransferProfile[] {
  const graph = buildIndoorGraph(data);
  const platforms = data.places.flatMap((place) => {
    if (place.kind !== 'platform' || place.stationId === null) {
      return [];
    }
    const lines = (place.tracks ?? []).flatMap(({ services }) =>
      services.map(({ railLineId }) =>
        hub === 'shinjuku' ? atlasLineForHubLine(railLineId) : railLineId,
      ),
    );
    return [{ id: place.id, station: place.stationId, lines: [...new Set(lines)] }];
  });
  const profiles = new Map<string, HubTransferProfile>();
  for (const from of platforms) {
    const standardTree = routesFrom(graph, from.id, 'standard');
    const stepFreeTree = routesFrom(graph, from.id, 'step_free');
    for (const to of platforms) {
      const standard = metrics(from.id, to.id, standardTree.to(to.id));
      const stepFree = metrics(from.id, to.id, stepFreeTree.to(to.id));
      for (const fromLineId of from.lines) {
        for (const toLineId of to.lines) {
          if (from.station === to.station && fromLineId === toLineId) {
            continue;
          }
          const key = [from.station, fromLineId, to.station, toLineId].join('/');
          const profile = profiles.get(key);
          profiles.set(key, {
            complexId: data.complex.id,
            hub,
            fromStationId: from.station,
            fromLineId,
            toStationId: to.station,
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
  return [
    ...profilesForHub('umeda', hubs.umeda),
    ...profilesForHub('kyoto', hubs.kyoto),
    ...profilesForHub('shinjuku', hubs.shinjuku),
  ];
}
