import type { RouteQuery } from '@senkiro/contracts';

export const TRANSFER_ALLOWANCE_POLICY = 'sk-transfer-allowance-v1';

export type TransferAllowanceBasis =
  | { kind: 'same-station' }
  | { kind: 'hub-profile'; gatePasses: number; levelChanges: number }
  | { kind: 'interchange'; gateType: 'in_gate' | 'out_of_gate' }
  | { kind: 'default' };

export function transferAllowanceMinutes(
  basis: TransferAllowanceBasis,
  mode: RouteQuery['transferAllowance'],
): number {
  let standard: number;
  switch (basis.kind) {
    case 'same-station':
      standard = 3;
      break;
    case 'hub-profile':
      standard = 3 + 2 * basis.gatePasses + 2 * basis.levelChanges;
      break;
    case 'interchange':
      standard = basis.gateType === 'in_gate' ? 6 : 10;
      break;
    case 'default':
      standard = 12;
      break;
  }
  return mode === 'relaxed' ? Math.ceil(standard * 1.5) : standard;
}
