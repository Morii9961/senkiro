import type { FareZone } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import {
  goodStream,
  jrMap,
  keioMap,
  markCity,
  metroAccess,
  metroMap,
  newSouthGate,
  sector,
  streamAccess,
  streamGuide,
  tokyuMap,
  walkingGuide,
  wheelchairGuide,
} from './sources.ts';
import { eastPlaza, keioWestStreet, markCityStreet } from './streets.ts';
import { c2Street, lift23 } from './underground.ts';

/** Public floors above the street, 2F to 4F. */
const unpaid = 'unpaid' satisfies FareZone;

/** 3F: from the JR Central Gate to the Ginza Line gate, and the way west to the Inokashira Line. */
export const upper = sector([jrMap.id, metroMap.id, keioMap.id, tokyuMap.id]);
const { area, bank, walk } = upper;
export const concourse3f = area(
  'upper-3f-concourse',
  '3F',
  unpaid,
  'concourse',
  names(
    '3階 JR中央改札・銀座線 連絡通路',
    '3F concourse, JR Central Gate and Ginza Line',
    '3 层 JR 中央检票口·银座线连接通道',
  ),
  [
    [-38, 46, -2, 52],
    [-2, 16, 10, 80],
  ],
);
const westLanding = area(
  'upper-2f-west-landing',
  '2F',
  unpaid,
  'passage',
  names(
    '2階 井の頭線方面 階段下',
    '2F landing toward the Inokashira Line',
    '2 层 往井之头线楼梯下',
  ),
  [-46, 46, -38, 52],
);
export const keioConcourse = area(
  'keio-2f-public-concourse',
  '2F',
  unpaid,
  'concourse',
  names(
    '京王 中央口 改札外（渋谷マークシティ2階）',
    'Outside the Keio Central Gate (Shibuya Mark City 2F)',
    '京王 中央口 检票口外（涩谷 Mark City 2 层）',
  ),
  [
    [-72, 42, -52, 54],
    [-52, 46, -46, 52],
  ],
  {
    note: 'Escalators also go up to the shops of Shibuya Mark City. They are outside the model.',
  },
);
bank(
  'upper-3f-west-stairs',
  westLanding,
  concourse3f,
  names('3階〜2階 井の頭線方面', '3F–2F toward the Inokashira Line', '3 层至 2 层 往井之头线'),
  [-42, 49],
  [-36, 49],
  [{ kind: 'stairs', note: 'Three flights and no escalator or lift on the JR plan.' }],
);
walk(
  'upper-2f-landing-mark-city',
  westLanding,
  keioConcourse,
  false,
  'Tokyo Metro’s view draws a short stair up from the landing.',
  { ways: ['steps'] },
);

/** 2F deck at Shibuya Scramble Square, between the 3F concourse and the street. */
const deck = area(
  'upper-2f-deck',
  '2F',
  unpaid,
  'passage',
  names(
    '2階 渋谷スクランブルスクエア デッキ',
    '2F deck at Shibuya Scramble Square',
    '2 层 涩谷 Scramble Square 平台',
  ),
  [
    [2, 46, 22, 74],
    [18, 74, 22, 101],
  ],
  { note: 'Also goes on toward Shibuya Hikarie. No plan draws where it arrives there.' },
);
bank(
  'upper-3f-deck',
  deck,
  concourse3f,
  names('3階〜2階デッキ', '3F–2F deck', '3 层至 2 层平台'),
  [5, 65],
  [5, 71],
  ['stairs', 'escalator'],
);
bank(
  'upper-deck-street',
  eastPlaza,
  deck,
  names('2階デッキ〜地上', '2F deck–street', '2 层平台至地面'),
  [14, 52],
  [14, 57],
  ['escalator'],
);

/** The public lift beside the Ginza Line gate. Tokyu numbers it 23. */
const publicLift = sector([
  tokyuMap.id,
  metroMap.id,
  metroAccess.id,
  walkingGuide.id,
  wheelchairGuide.id,
]);
publicLift.lift(
  'tokyu-lift-23',
  lift23.name,
  [
    [lift23.below, 'B3F', [8.8, 48.7]],
    [eastPlaza, '1F', [8.8, 48.7]],
    [deck, '2F', [8.8, 48.7]],
    [concourse3f, '3F', [8.8, 48.7]],
  ],
  {
    note: `${lift23.note} Tokyo Metro lists a lift from its Scramble Square Gate to the street without a number; two unofficial guides say that it is lift 23, and one of them shows its stop on the 2F deck.`,
  },
);

/** Shibuya Mark City: from the Central Gate to the street and up to the Avenue Gate. */
const markCityWays = sector([keioMap.id, metroMap.id, markCity.id, goodStream.id]);
export const avenue = markCityWays.area(
  'mark-city-avenue',
  '4F',
  unpaid,
  'passage',
  names(
    '渋谷マークシティ 4階アベニュー',
    'Shibuya Mark City Avenue, 4F',
    '涩谷 Mark City 4 层 Avenue',
  ),
  [-90, 44, -56, 58],
  { note: 'A pedestrian way through the building toward the top of Dogenzaka.' },
);
export const avenueLobby = markCityWays.area(
  'keio-avenue-lobby',
  '4F',
  unpaid,
  'passage',
  names('京王 アベニュー口 改札外', 'Outside the Keio Avenue Gate', '京王 Avenue 口 检票口外'),
  [-98, 46, -90, 58],
);
markCityWays.walk(
  'mark-city-avenue-lobby',
  avenueLobby,
  avenue,
  null,
  'Mark City puts the Avenue Gate on the floor of Restaurants Avenue, where the public lift stops. No plan shows the way between them.',
);
markCityWays.entrance(
  'mark-city-avenue-exit',
  avenue,
  names(
    'マークシティアベニュー（4階）',
    'Mark City Avenue exit, 4F',
    'Mark City Avenue 出口（4 层）',
  ),
  [-72, 56],
);
const cityLift = [-62, 45] as const;
markCityWays.lift(
  'mark-city-lift',
  names(
    'エレベーター5（渋谷マークシティ）',
    'Lift 5 (Shibuya Mark City)',
    '5 号电梯（涩谷 Mark City）',
  ),
  [
    [markCityStreet, '1F', cityLift],
    [keioConcourse, '2F', cityLift],
    [avenue, '4F', cityLift],
  ],
  {
    note: 'On Keio’s barrier-free route from the Central Gate to the street. The number comes from the venue in Shibuya Stream.',
  },
);
markCityWays.bank(
  'mark-city-escalator',
  markCityStreet,
  keioConcourse,
  names('渋谷マークシティ 東側', 'Shibuya Mark City, east side', '涩谷 Mark City 东侧'),
  [-55, 40],
  [-55, 44.5],
  ['escalator'],
);
markCityWays.bank(
  'mark-city-south-stairs',
  markCityStreet,
  keioConcourse,
  names('渋谷マークシティ 南側', 'Shibuya Mark City, south side', '涩谷 Mark City 南侧'),
  [-62, 52],
  [-68, 52],
  (['stairs', { kind: 'escalator', direction: 'forward' }] as const).map((flight) => ({
    ...(typeof flight === 'string' ? { kind: flight } : flight),
    note: 'Two flights with a hall for cash machines and lockers halfway.',
  })),
);

/** 1F outside the Keio West Gate. */
export const keioWestLobby = markCityWays.area(
  'keio-west-lobby',
  '1F',
  unpaid,
  'passage',
  names('京王 西口 改札外', 'Outside the Keio West Gate', '京王 西口 检票口外'),
  [-104, 44, -92, 62],
);
markCityWays.walk('keio-west-lobby-street', keioWestLobby, keioWestStreet, null);
markCityWays.entrance(
  'keio-west-exit',
  keioWestLobby,
  names('京王 西口', 'Keio West Gate exit', '京王 西口出口'),
  [-94, 58],
);

/** 3F passage at the JR New South Gate, and the way down through Shibuya Stream to exit C2. */
const south = sector([jrMap.id, newSouthGate.id, streamAccess.id, streamGuide.id, goodStream.id]);
export const newSouthPassage = south.area(
  'upper-3f-new-south-passage',
  '3F',
  unpaid,
  'passage',
  names('新南口 南側通路（3階）', 'Passage at the New South Exit, 3F', '新南口 南侧通道（3 层）'),
  [-44, 116, 30, 122],
  { note: 'In provisional use since 2023, before the gate moved here.' },
);
south.entrance(
  'sakura-stage-exit',
  newSouthPassage,
  names(
    '新南口 渋谷サクラステージ側',
    'New South Exit, Shibuya Sakura Stage side',
    '新南口 涩谷 Sakura Stage 侧',
  ),
  [-42, 119],
);
south.entrance(
  'stream-exit',
  newSouthPassage,
  names('新南口 渋谷ストリーム側', 'New South Exit, Shibuya Stream side', '新南口 涩谷 Stream 侧'),
  [20, 119],
);
const stream2f = south.area(
  'stream-2f',
  '2F',
  unpaid,
  'passage',
  names('渋谷ストリーム 2階', 'Shibuya Stream, 2F', '涩谷 Stream 2 层'),
  [14, 101, 30, 114],
);
south.bank(
  'stream-stairs',
  c2Street,
  stream2f,
  names('渋谷ストリーム 1〜2階', 'Shibuya Stream 1F–2F', '涩谷 Stream 1 至 2 层'),
  [24, 107],
  [24, 111],
  ['stairs'],
);
south.bank(
  'stream-escalator',
  stream2f,
  newSouthPassage,
  names('渋谷ストリーム 2〜3階', 'Shibuya Stream 2F–3F', '涩谷 Stream 2 至 3 层'),
  [27, 111],
  [27, 118],
  ['escalator'],
);

south.lift(
  'stream-lift',
  names('渋谷ストリーム エレベーター', 'Shibuya Stream lift', '涩谷 Stream 电梯'),
  [
    [c2Street, '1F', [15, 118]],
    [newSouthPassage, '3F', [15, 118]],
  ],
  {
    note: 'The venue’s route without stairs from the JR New South Gate to the street. Whether it stops at 2F is not stated.',
  },
);

/** The deck over National Route 246. */
const deckWay = sector([wheelchairGuide.id]);
deckWay.walk(
  'deck-stream',
  deck,
  stream2f,
  null,
  'From lift 23 on 2F over the deck to Shibuya Stream, as a wheelchair user’s guide of November 2025 goes. No operator confirms that it is level.',
);

export const upperSectors = [upper, publicLift, markCityWays, south, deckWay];
