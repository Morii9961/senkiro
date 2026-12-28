/**
 * A photo studio for one detailed train car: outside, in the saloon and in the cab. It knows
 * nothing about resource packs beyond the addresses and measurements it is handed.
 */

export type { PackStageParts } from './controller.ts';
export { formatMegabytes } from './messages.ts';
export { PackStage, type PackStageProps } from './PackStage.tsx';
export type * from './types.ts';
