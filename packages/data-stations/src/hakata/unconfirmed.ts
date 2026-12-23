import { accessGuide } from './sources.ts';

/**
 * No source gives measured door positions for any Hakata platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The accessibility guide says that both subway platforms have platform gates, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id],
} as const;
