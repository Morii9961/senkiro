import {
  accessGuide,
  cityMap,
  hankyuMap,
  hanshinMap,
  kaiganStation,
  level,
  portLinerStation,
  seishinStation,
  wardAccess,
} from './sources.ts';

/**
 * Street level is 1F and ordinal 0. Hankyu names its floors without numbers, and no current JR plan
 * could be read; the notes say which numbers come from elsewhere.
 */
export const levels = [
  level('B3F', [seishinStation.id], 'Seishin-Yamate Line track 2.'),
  level(
    'B2F',
    [seishinStation.id, hanshinMap.id, kaiganStation.id],
    'Seishin-Yamate Line track 1, Hanshin platforms and the Kaigan Line platform. No source compares their depths.',
  ),
  level(
    'B1F',
    [seishinStation.id, hanshinMap.id, kaiganStation.id, cityMap.id],
    'Gates of Hanshin and both subway stations, and the passages between them.',
  ),
  level('1F', [accessGuide.id, cityMap.id], 'Street level, with the JR Central and East gates.'),
  level(
    '2F',
    [accessGuide.id, portLinerStation.id, cityMap.id, wardAccess.id],
    'JR West Gate, both Hankyu gates, the Port Liner gate and the deck. Hankyu prints “gate floor”; the accessibility guide calls it 2F. The city plan calls the deck beside the Port Liner a third-floor level, while the operator prints 2F.',
  ),
  level(
    '3F',
    [portLinerStation.id, hankyuMap.id, accessGuide.id],
    'Port Liner platform, printed 3F. The Hankyu and JR platforms stand above their 2F gates; no source numbers their floor.',
  ),
];
