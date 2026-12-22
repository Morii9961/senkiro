import { accessGuide, minatomiraiMap, tokyuMap } from './sources.ts';

/**
 * No source gives measured door positions for any Yokohama platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The operators publish which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id],
} as const;

export const unconfirmedConnections = [
  {
    subject: '東急東横線とみなとみらい線の境界',
    reason:
      'Both operators draw the same island platform and gates. The property line is reported as the middle of the station, but no plan shows where it crosses the platform, so the platform is one place managed by Tokyu.',
    sourceIds: [tokyuMap.id, minatomiraiMap.id],
  },
] as const;
