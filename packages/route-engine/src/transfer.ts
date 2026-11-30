import type { RouteQuery, RouteTransferLeg } from '@senkiro/contracts';
import {
  TRANSFER_ALLOWANCE_POLICY,
  type TransferAllowanceBasis,
  transferAllowanceMinutes,
} from './allowance.ts';
import { indexedInterchange, type RouteNetwork } from './network.ts';

export type Transfer = Omit<RouteTransferLeg, 'id'>;

export function makeTransfer(
  network: RouteNetwork,
  from: number,
  to: number,
  edge: number | undefined,
  query: RouteQuery,
): Transfer | null {
  const fromStation = network.trackGraph.stations[from];
  const toStation = network.trackGraph.stations[to];
  if (fromStation === undefined || toStation === undefined) {
    return null;
  }
  const interchange = edge === undefined ? undefined : indexedInterchange(network, edge);
  const gateType = from === to ? 'same_station' : (interchange?.gateType ?? 'unknown');
  const basis: TransferAllowanceBasis =
    gateType === 'same_station'
      ? { kind: 'same-station' }
      : gateType === 'unknown'
        ? { kind: 'default' }
        : { kind: 'interchange', gateType };
  return {
    kind: 'transfer',
    fromStationId: fromStation.id,
    toStationId: toStation.id,
    complexId: interchange?.stationComplexId ?? (from === to ? fromStation.stationComplexId : null),
    gateType,
    gatePasses: null,
    levelChanges: null,
    stepFree: interchange?.stepFree === false ? false : null,
    inferredLinkCount: null,
    allowanceMinutes: transferAllowanceMinutes(basis, query.transferAllowance),
    allowanceBasis: basis.kind,
    allowancePolicy: TRANSFER_ALLOWANCE_POLICY,
    walkingMinutes: null,
    preview: null,
  };
}
