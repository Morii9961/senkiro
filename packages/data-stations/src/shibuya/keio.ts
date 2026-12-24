import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  keioMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';
import { avenueLobby, keioConcourse, keioWestLobby } from './upper.ts';

/** Keio Inokashira Line at Shibuya Mark City: two tracks that end at the Central Gate side (x+). */
export const keio = sector([keioMap.id, accessGuide.id, wikipedia.id]);
const { area, bank, gate, lift, walk } = keio;
const paid = zoneOf('keio');

const inokashira = names('京王井の頭線', 'Keio Inokashira Line', '京王井之头线');
const services = [service('keio-inokashira', names('吉祥寺方面', 'Toward Kichijoji', '往吉祥寺'))];
const doorSources = [accessGuide.id, wikipedia.id];
const terminus = {
  end: 'x+' as const,
  sourceIds: [keioMap.id, wikipedia.id],
  note: 'Both tracks end here. Buffer and track details are schematic.',
};

export const keioIsland = area(
  'keio-platform-1-2',
  '2F',
  paid,
  'platform',
  platformNames(inokashira, ['1', '2']),
  [-130, 46, -84, 51],
  {
    tracks: [
      track('1', 'z+', services, doors('installed', '2018-12-02', doorSources)),
      track('2', 'z-', services, doors('installed', '2019-02-17', doorSources)),
    ],
    terminus,
  },
);

/** The other side of track 1. Nobody boards here, so the track lists no direction. */
export const keioArrivals = area(
  'keio-platform-1-arrivals',
  '2F',
  paid,
  'platform',
  platformNames(inokashira, ['1'], true),
  [-130, 55, -84, 60],
  {
    tracks: [track('1', 'z-', [], doors('installed', '2023-11-26', doorSources))],
    terminus,
  },
);

const centralHall = area(
  'keio-central-hall',
  '2F',
  paid,
  'concourse',
  names('京王 中央口 改札内', 'Keio Central Gate hall', '京王 中央口 检票口内'),
  [-84, 44, -72, 64],
);
const westHall = area(
  'keio-west-hall',
  '1F',
  paid,
  'concourse',
  names('京王 西口 改札内', 'Keio West Gate hall', '京王 西口 检票口内'),
  [-130, 44, -104, 62],
);
const avenueHall = area(
  'keio-avenue-hall',
  '4F',
  paid,
  'concourse',
  names('京王 アベニュー口 改札内', 'Keio Avenue Gate hall', '京王 Avenue 口 检票口内'),
  [-116, 46, -98, 58],
);
walk('keio-island-central-hall', keioIsland, centralHall);
walk('keio-arrivals-central-hall', keioArrivals, centralHall);

gate(
  'keio-central-gate',
  keioConcourse,
  centralHall,
  names('京王 中央口改札', 'Keio Central Gate', '京王 中央口检票口'),
  [-72, 49],
  true,
);
gate(
  'keio-west-gate',
  keioWestLobby,
  westHall,
  names('京王 西口改札', 'Keio West Gate', '京王 西口检票口'),
  [-104, 53],
  true,
  { note: 'No staff at the gate; passengers call by intercom.' },
);
gate(
  'keio-avenue-gate',
  avenueLobby,
  avenueHall,
  names('京王 アベニュー口改札', 'Keio Avenue Gate', '京王 Avenue 口检票口'),
  [-98, 52],
  null,
  {
    hoursNote: '7:30–22:00.',
    note: 'No staff at the gate; passengers call by intercom. Reached by stairs only.',
  },
);

bank(
  'keio-island-west-gate',
  westHall,
  keioIsland,
  names('京王 1・2番のりば 西口側', 'Keio Platforms 1·2, West Gate', '京王 1·2 号站台 西口侧'),
  [-108, 48.5],
  [-101, 48.5],
  ['stairs'],
);
bank(
  'keio-arrivals-west-gate-a',
  westHall,
  keioArrivals,
  names(
    '京王 降車ホーム 西口側（西寄り）',
    'Keio arrivals platform, West Gate, west stair',
    '京王 下车站台 西口侧（偏西）',
  ),
  [-114, 57.5],
  [-121, 57.5],
  ['stairs'],
);
bank(
  'keio-arrivals-west-gate-b',
  westHall,
  keioArrivals,
  names(
    '京王 降車ホーム 西口側（東寄り）',
    'Keio arrivals platform, West Gate, east stair',
    '京王 下车站台 西口侧（偏东）',
  ),
  [-106, 57.5],
  [-98, 57.5],
  ['stairs'],
);
const viaCorridor = 'The two stairs meet in a corridor above the tracks before the last flight.';
bank(
  'keio-island-avenue-gate',
  keioIsland,
  avenueHall,
  names(
    '京王 1・2番のりば アベニュー口側',
    'Keio Platforms 1·2, Avenue Gate',
    '京王 1·2 号站台 Avenue 口侧',
  ),
  [-119, 48.5],
  [-114, 48.5],
  [{ kind: 'stairs', note: viaCorridor }],
);
bank(
  'keio-arrivals-avenue-gate',
  keioArrivals,
  avenueHall,
  names(
    '京王 降車ホーム アベニュー口側',
    'Keio arrivals platform, Avenue Gate',
    '京王 下车站台 Avenue 口侧',
  ),
  [-111, 57],
  [-114, 55],
  [{ kind: 'stairs', note: viaCorridor }],
);
lift(
  'keio-west-lift',
  names('京王 西口エレベーター', 'Keio West Gate lift', '京王 西口电梯'),
  [
    [westHall, '1F', [-126, 48.5]],
    [keioIsland, '2F', [-126, 48.5]],
  ],
  {
    note: 'Serves tracks 1 and 2. The arrivals platform reaches it through the Central Gate hall.',
  },
);
