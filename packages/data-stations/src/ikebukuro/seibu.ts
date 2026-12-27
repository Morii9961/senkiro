import { names, type Point } from '../hub-kit/hub-builder.ts';
import { seibu1, seibu23, seibu45, seibu67, seibuExpress, seibuRailway } from './platforms.ts';
import { azeriaRoad, southEastCorridor, southPassage } from './public.ts';
import { paid } from './sources.ts';

/** Seibu: a hall on 1F at the closed north end of the tracks, and a hall on B1F below the platforms. */
const { area, bank, entrance, gate, lift, walk } = seibuRailway;
const zone = paid('seibu');

const groundHall = area(
  'seibu-ground-hall',
  '1F',
  zone,
  'concourse',
  names('西武 1階改札 改札内', 'Seibu 1F gate hall', '西武 1 层检票口 检票口内'),
  [-38, 12, -20, 34],
);
const lowerHall = area(
  'seibu-lower-hall',
  'B1F',
  zone,
  'concourse',
  names('西武 地下1階改札 改札内', 'Seibu B1F gate hall', '西武 地下 1 层检票口 检票口内'),
  [-64, 12, -38, 34],
);
const groundLobby = area(
  'seibu-ground-lobby',
  '1F',
  'unpaid',
  'concourse',
  names('西武 1階改札前コンコース', 'Seibu 1F concourse', '西武 1 层检票口前大厅'),
  [-20, 17.5, 9, 34],
);
const lowerLobby = area(
  'seibu-lower-lobby',
  'B1F',
  'unpaid',
  'concourse',
  names('西武 地下1階改札前コンコース', 'Seibu B1F concourse', '西武 地下 1 层检票口前大厅'),
  [-38, 12, -16, 34],
);
for (const [slug, platform] of [
  ['1', seibu1],
  ['2-3', seibu23],
  ['4-5', seibu45],
  ['6-7', seibu67],
  ['limited-express', seibuExpress],
] as const) {
  walk(`seibu-ground-hall-${slug}`, groundHall, platform);
}

gate(
  'seibu-ground-gate',
  groundHall,
  groundLobby,
  names('西武 1階改札', 'Seibu 1F Gates', '西武 1 层检票口'),
  [-20, 26],
  true,
  { note: 'Three gate lines. On Seibu’s step-free line from the East Exit (Central).' },
);
gate(
  'seibu-lower-gate',
  lowerHall,
  lowerLobby,
  names('西武 地下1階改札', 'Seibu B1F Gates', '西武 地下 1 层检票口'),
  [-38, 23],
  true,
  { note: 'On Seibu’s step-free line.' },
);
walk('seibu-lower-lobby-south-passage', lowerLobby, southPassage);
walk(
  'seibu-lower-lobby-corridor',
  lowerLobby,
  southEastCorridor,
  false,
  'Seibu draws steps at the start of the corridor to stair H.',
  { ways: ['steps'] },
);

/** Seibu South Gate, at the south end of platform 1. */
const southHall = area(
  'seibu-south-hall',
  '1F',
  zone,
  'concourse',
  names('西武南口 改札内', 'Seibu South Gate hall', '西武南口 检票口内'),
  [-86, 31.2, -78, 35],
);
walk('seibu-south-hall', southHall, seibu1);
const southOutside = area(
  'seibu-south-outside',
  '1F',
  'unpaid',
  'passage',
  names('西武南口 改札外', 'Seibu South Gate, outside', '西武南口 检票口外'),
  [-86, 35, -78, 40],
  {
    note: 'Street. No station plan joins it to the other exits, so no route starts here: the only way in the model would lead through the Seibu paid area.',
  },
);
gate(
  'seibu-south-gate',
  southHall,
  southOutside,
  names('西武南口', 'Seibu South Gate', '西武南口'),
  [-82, 35],
  true,
  {
    hoursNote: '7:00～22:30',
    note: 'Wikipedia: level from the platform 1 lift to the street.',
  },
);

/** The letters are the ones on Seibu’s plan. */
const rows = [
  { platform: seibu67, slug: '6-7', z: 14, stairs: 'A', escalator: 'E' },
  { platform: seibu45, slug: '4-5', z: 19.4, stairs: 'B', escalator: 'F' },
  { platform: seibu23, slug: '2-3', z: 24.8, stairs: 'C', escalator: 'G' },
  { platform: seibu1, slug: '1', z: 29.7, stairs: 'D', escalator: null },
] as const;
for (const { platform, slug, z, stairs, escalator } of rows) {
  const point = (x: number): Point => [x, z];
  const label = (kind: { ja: string; en: string; zh: string }, letter: string) =>
    names(
      `${platform.names.ja} ${kind.ja}${letter}`,
      `${platform.names.en}, ${kind.en} ${letter}`,
      `${platform.names.zh} ${kind.zh} ${letter}`,
    );
  bank(
    `seibu-${slug}-stairs-${stairs.toLowerCase()}`,
    lowerHall,
    platform,
    label({ ja: '階段', en: 'stair', zh: '楼梯' }, stairs),
    point(-57),
    point(-65),
    ['stairs'],
  );
  if (escalator) {
    bank(
      `seibu-${slug}-escalator-${escalator.toLowerCase()}`,
      lowerHall,
      platform,
      label({ ja: 'エスカレーター', en: 'escalator', zh: '扶梯' }, escalator),
      point(-46),
      point(-50),
      ['escalator'],
    );
  }
}
lift(
  'seibu-1-lift',
  names('西武 1番ホーム エレベーター', 'Seibu Platform 1 lift', '西武 1 号站台 电梯'),
  [
    [lowerHall, 'B1F', [-52, 29.7]],
    [seibu1, '1F', [-52, 29.7]],
  ],
  { note: 'The only lift between the two Seibu gate halls, and the way to the other operators.' },
);

entrance(
  'east-exit-central',
  groundLobby,
  names('東口（中央）', 'East Exit (Central)', '东口（中央）'),
  [7, 30],
);
entrance(
  'east-exit-south',
  groundLobby,
  names('東口（南）', 'East Exit (South)', '东口（南）'),
  [-9, 33.2],
);
bank(
  'east-exit-central-stairs',
  azeriaRoad,
  groundLobby,
  names(
    '東口（中央）・37番出口 階段J',
    'East Exit (Central) · Exit 37, stair J',
    '东口（中央）· 37 号出口 楼梯 J',
  ),
  [19, 18],
  [8, 21],
  ['stairs'],
);
bank(
  'seibu-stairs-i',
  azeriaRoad,
  groundLobby,
  names(
    '西武 1階改札前・アゼリアロード 階段I',
    'Seibu 1F concourse to Azeria Road, stair I',
    '西武 1 层大厅至 Azeria Road 楼梯 I',
  ),
  [2, 17],
  [-4, 20],
  ['stairs'],
);
bank(
  'east-exit-south-stairs',
  southEastCorridor,
  groundLobby,
  names(
    '東口（南）・38番出口 階段H',
    'East Exit (South) · Exit 38, stair H',
    '东口（南）· 38 号出口 楼梯 H',
  ),
  [-8, 32],
  [-14, 32],
  ['stairs'],
);

/** Read through this module, so that a bundler cannot drop the gates and stairs entered above. */
export const seibuParts = { places: seibuRailway.places, links: seibuRailway.links };
