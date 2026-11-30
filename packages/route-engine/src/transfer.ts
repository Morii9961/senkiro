import type { RouteQuery, RouteTransferLeg, SkId } from '@senkiro/contracts';
import {
  TRANSFER_ALLOWANCE_POLICY,
  type TransferAllowanceBasis,
  transferAllowanceMinutes,
} from './allowance.ts';
import { hubProfileKey, indexedInterchange, type RouteNetwork } from './network.ts';

export type Transfer = Omit<RouteTransferLeg, 'id'>;

export function makeTransfer(
  network: RouteNetwork,
  from: number,
  to: number,
  edge: number | undefined,
  query: RouteQuery,
  fromLine: SkId<'line'> | undefined,
  toLine: SkId<'line'> | undefined,
): Transfer | null {
  const fromStation = network.trackGraph.stations[from];
  const toStation = network.trackGraph.stations[to];
  if (fromStation === undefined || toStation === undefined) {
    return null;
  }
  const interchange = edge === undefined ? undefined : indexedInterchange(network, edge);
  const profile =
    fromLine === undefined || toLine === undefined
      ? undefined
      : network.hubProfileIndex.get(hubProfileKey(fromStation.id, fromLine, toStation.id, toLine));
  const stepFree = profile?.stepFree ?? null;
  const useStepFree = query.sort === 'step_free' && stepFree !== null;
  const metrics = useStepFree ? stepFree : (profile?.standard ?? null);
  const gateType = from === to ? 'same_station' : (interchange?.gateType ?? 'unknown');
  const basis: TransferAllowanceBasis =
    metrics !== null
      ? { kind: 'hub-profile', gatePasses: metrics.gatePasses, levelChanges: metrics.levelChanges }
      : gateType === 'same_station'
        ? { kind: 'same-station' }
        : gateType === 'unknown'
          ? { kind: 'default' }
          : { kind: 'interchange', gateType };
  return {
    kind: 'transfer',
    fromStationId: fromStation.id,
    toStationId: toStation.id,
    complexId:
      profile?.complexId ??
      interchange?.stationComplexId ??
      (from === to ? fromStation.stationComplexId : null),
    gateType,
    gatePasses: metrics?.gatePasses ?? null,
    levelChanges: metrics?.levelChanges ?? null,
    stepFree:
      stepFree?.unconfirmedStepFreeCount === 0
        ? true
        : interchange?.stepFree === false
          ? false
          : null,
    inferredLinkCount: metrics?.inferredLinkCount ?? null,
    allowanceMinutes: transferAllowanceMinutes(basis, query.transferAllowance),
    allowanceBasis: basis.kind,
    allowancePolicy: TRANSFER_ALLOWANCE_POLICY,
    walkingMinutes: null,
    preview:
      metrics === null || profile === undefined
        ? null
        : {
            hub: profile.hub,
            fromPlaceId: metrics.fromPlaceId,
            toPlaceId: metrics.toPlaceId,
            stepFree: useStepFree,
          },
  };
}
