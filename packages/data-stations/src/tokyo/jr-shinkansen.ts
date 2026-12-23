import { eastCorridor, yaesuCentralHall, yaesuSouthHall } from './jr-east.ts';
import { type Bounds, buffer, installed, planned, sector, service, track } from './model.ts';
import { nihonbashiPassage, yaesuConcourse } from './public.ts';
import { accessGuide, jrCentralMap, jrDoorPlan, jrMap, jrMapEn, names } from './sources.ts';

/**
 * Shinkansen tracks 20–23 of JR East. Their gate area is a fare zone of its own: every way in or out
 * of it passes a gate, also from the JR East conventional lines.
 */
export const jrEastShinkansen = sector(
  [jrMap.id, jrMapEn.id, accessGuide.id, jrDoorPlan.id],
  'jr-east-tokyo',
);
const eastPaid = 'paid:jr-east-shinkansen';

const north = [
  service(
    'jr-east-tohoku-shinkansen',
    names(
      '仙台・新青森・新函館北斗方面',
      'Toward Sendai, Shin-Aomori and Shin-Hakodate-Hokuto',
      '往仙台、新青森、新函馆北斗',
    ),
  ),
  service(
    'jr-east-yamagata-shinkansen',
    names('山形・新庄方面', 'Toward Yamagata and Shinjo', '往山形、新庄'),
  ),
  service('jr-east-akita-shinkansen', names('秋田方面', 'Toward Akita', '往秋田')),
  service(
    'jr-east-joetsu-shinkansen',
    names('越後湯沢・新潟方面', 'Toward Echigo-Yuzawa and Niigata', '往越后汤泽、新潟'),
  ),
  service(
    'jr-east-hokuriku-shinkansen',
    names('長野・金沢・敦賀方面', 'Toward Nagano, Kanazawa and Tsuruga', '往长野、金泽、敦贺'),
  ),
];

function east(a: string, b: string, bounds: Bounds, until: string) {
  return jrEastShinkansen.area(
    `jr-east-shinkansen-platform-${a}-${b}`,
    '2F',
    eastPaid,
    'platform',
    names(
      `JR東日本 新幹線 ${a}・${b}番のりば`,
      `JR East Shinkansen Platforms ${a}·${b}`,
      `JR东日本 新干线 ${a}·${b} 号站台`,
    ),
    bounds,
    {
      tracks: [track(a, 'z-', north, planned(until)), track(b, 'z+', north, planned(until))],
      terminus: buffer('x-', jrMap.id),
    },
  );
}
export const eastIslands = {
  '20-21': east('20', '21', [-40, 6, 64, 10], 'fiscal 2028'),
  '22-23': east('22', '23', [-40, 14, 64, 18], 'fiscal 2029'),
};

/** Tokaido Shinkansen tracks 14–19 of JR Central. */
export const jrCentral = sector([jrCentralMap.id, jrMap.id, accessGuide.id], 'jr-central-tokyo');
const centralPaid = 'paid:jr-central';
const west = service(
  'jr-central-tokaido-shinkansen',
  names('新大阪・博多方面', 'Toward Shin-Osaka and Hakata', '往新大阪、博多'),
);
function central(a: string, b: string, bounds: Bounds, bufferAtNorth: boolean) {
  return jrCentral.area(
    `jr-central-platform-${a}-${b}`,
    '2F',
    centralPaid,
    'platform',
    names(
      `JR東海 新幹線 ${a}・${b}番のりば`,
      `JR Central Shinkansen Platforms ${a}·${b}`,
      `JR东海 新干线 ${a}·${b} 号站台`,
    ),
    bounds,
    {
      tracks: [track(a, 'z-', [west], installed()), track(b, 'z+', [west], installed())],
      ...(bufferAtNorth ? { terminus: buffer('x+', jrMap.id) } : {}),
    },
  );
}
/** JR East draws buffers at the north end of tracks 16–19 only; see `unconfirmed.ts` for 14 and 15. */
export const centralIslands = {
  '14-15': central('14', '15', [-56, 22, 62, 26], false),
  '16-17': central('16', '17', [-56, 30, 62, 34], true),
  '18-19': central('18', '19', [-56, 38, 62, 42], true),
};

/* JR East gate areas on 1F: two halls that meet on the platforms only, and a third at Nihonbashi. */
const eastSouthHall = jrEastShinkansen.area(
  'jr-east-shinkansen-south-hall',
  '1F',
  eastPaid,
  'concourse',
  names(
    '東北方面新幹線 南改札内',
    'Tohoku-side Shinkansen south hall',
    '东北方向新干线 南检票口内',
  ),
  [-27, 6, -9, 20],
);
const eastNorthHall = jrEastShinkansen.area(
  'jr-east-shinkansen-north-hall',
  '1F',
  eastPaid,
  'concourse',
  names(
    '東北方面新幹線 北改札内',
    'Tohoku-side Shinkansen north hall',
    '东北方向新干线 北检票口内',
  ),
  [5, 6, 23, 20],
);
const eastNihonbashi = jrEastShinkansen.area(
  'jr-east-shinkansen-nihonbashi-hall',
  '1F',
  eastPaid,
  'concourse',
  names(
    '東北方面新幹線 日本橋口 改札内',
    'Tohoku-side Shinkansen Nihonbashi hall',
    '东北方向新干线 日本桥口 检票口内',
  ),
  [54, 6, 65, 20],
);
const eastMezzanine = jrEastShinkansen.area(
  'jr-east-shinkansen-nihonbashi-mezzanine',
  'M2F',
  eastPaid,
  'passage',
  names(
    '東北方面新幹線 日本橋口側 中間階',
    'Tohoku-side Shinkansen Nihonbashi mezzanine',
    '东北方向新干线 日本桥口侧 夹层',
  ),
  [48, 6, 64, 20],
);
for (const [slug, hall, ja, en, zh, x] of [
  ['south', eastSouthHall, '南のりかえ口', 'South Transfer', '南换乘口', -18],
  ['north', eastNorthHall, '北のりかえ口', 'North Transfer', '北换乘口', 14],
] as const) {
  jrEastShinkansen.gate(
    `jr-east-shinkansen-${slug}-transfer-gate`,
    eastCorridor,
    hall,
    names(
      `東北・上越・北陸方面新幹線 ${ja}`,
      `Tohoku, Joetsu and Hokuriku Shinkansen ${en}`,
      `东北·上越·北陆方向新干线 ${zh}`,
    ),
    { x, z: 5.5 },
    true,
    { gateKind: 'transfer' },
  );
}
jrEastShinkansen.gate(
  'jr-east-shinkansen-nihonbashi-gate',
  nihonbashiPassage,
  eastNihonbashi,
  names(
    'JR東日本 新幹線 日本橋口 改札',
    'JR East Shinkansen Nihonbashi Exit gate',
    'JR东日本 新干线 日本桥口 检票口',
  ),
  { x: 60, z: 21 },
  null,
  { note: 'Only stairs lead from this gate to the platforms.' },
);

const both = ['stairs', 'escalator'] as const;
type Kinds = readonly ('stairs' | 'escalator')[];
function tracks(pair: string, side: ReturnType<typeof names>) {
  return names(
    `新幹線 ${pair.replace('-', '・')}番線 ${side.ja}`,
    `Shinkansen Tracks ${pair.replace('-', '·')} ${side.en}`,
    `新干线 ${pair.replace('-', '·')} 号线 ${side.zh}`,
  );
}
for (const [pair, z, southLift, northLift] of [
  ['20-21', 8, 'I', 'J'],
  ['22-23', 16, 'K', 'L'],
] as const) {
  const platform = eastIslands[pair];
  for (const [slug, hall, side, low, high, kinds] of [
    [
      'south-a',
      eastSouthHall,
      names('南改札 南側', 'south hall, south side', '南检票口 南侧'),
      -20,
      -28.5,
      both,
    ],
    [
      'south-b',
      eastSouthHall,
      names('南改札 北側', 'south hall, north side', '南检票口 北侧'),
      -16,
      -8,
      ['stairs'],
    ],
    [
      'north-a',
      eastNorthHall,
      names('北改札 南側', 'north hall, south side', '北检票口 南侧'),
      12,
      4,
      ['escalator'],
    ],
    [
      'north-b',
      eastNorthHall,
      names('北改札 北側', 'north hall, north side', '北检票口 北侧'),
      16,
      24.5,
      both,
    ],
  ] as const) {
    jrEastShinkansen.bank(
      `jr-east-shinkansen-${pair}-${slug}`,
      hall,
      platform,
      tracks(pair, side),
      [low, z],
      [high, z],
      kinds as Kinds,
      ['1F', '2F'],
    );
  }
  for (const [letter, hall, x] of [
    [southLift, eastSouthHall, -18],
    [northLift, eastNorthHall, 14],
  ] as const) {
    jrEastShinkansen.lift(
      `jr-east-lift-${letter.toLowerCase()}`,
      tracks(pair, names(letter, letter, letter)),
      [
        [hall, '1F', x, z],
        [platform, '2F', x, z],
      ],
    );
  }
  jrEastShinkansen.bank(
    `jr-east-shinkansen-${pair}-nihonbashi`,
    eastMezzanine,
    platform,
    tracks(pair, names('日本橋口側', 'Nihonbashi side', '日本桥口侧')),
    [50, z],
    [44, z],
    ['stairs'],
  );
}
jrEastShinkansen.bank(
  'jr-east-shinkansen-nihonbashi-stairs',
  eastNihonbashi,
  eastMezzanine,
  names(
    '東北方面新幹線 日本橋口 階下',
    'Tohoku-side Nihonbashi Exit',
    '东北方向新干线 日本桥口 楼下',
  ),
  [57, 12],
  [62, 12],
  ['stairs'],
);

/* JR Central: the same pattern one step further east. */
const hall = (slug: string, floor: '1F' | 'M2F', label: ReturnType<typeof names>, bounds: Bounds) =>
  jrCentral.area(`jr-central-${slug}`, floor, centralPaid, 'concourse', label, bounds);
const southHall = hall(
  'south-hall',
  '1F',
  names('東海道新幹線 南改札内', 'Tokaido Shinkansen south hall', '东海道新干线 南检票口内'),
  [-27, 21, -9, 46],
);
const northHall = hall(
  'north-hall',
  '1F',
  names('東海道新幹線 北改札内', 'Tokaido Shinkansen north hall', '东海道新干线 北检票口内'),
  [5, 21, 23, 46],
);
const southMezzanine = hall(
  'south-mezzanine',
  'M2F',
  names('東海道新幹線 南側 中間階', 'Tokaido Shinkansen south mezzanine', '东海道新干线 南侧 夹层'),
  [-26, 28, -10, 44],
);
const northMezzanine = hall(
  'north-mezzanine',
  'M2F',
  names('東海道新幹線 北側 中間階', 'Tokaido Shinkansen north mezzanine', '东海道新干线 北侧 夹层'),
  [6, 28, 22, 44],
);
const nihonbashiHall = hall(
  'nihonbashi-hall',
  '1F',
  names(
    '東海道新幹線 日本橋口 改札内',
    'Tokaido Shinkansen Nihonbashi hall',
    '东海道新干线 日本桥口 检票口内',
  ),
  [54, 33, 65, 46],
);
const nihonbashiMezzanine = hall(
  'nihonbashi-mezzanine',
  'M2F',
  names(
    '東海道新幹線 日本橋口側 中間階',
    'Tokaido Shinkansen Nihonbashi mezzanine',
    '东海道新干线 日本桥口侧 夹层',
  ),
  [48, 22, 64, 43],
);

const liftless =
  'The hall behind this gate has stairs and escalators only; all three lifts stand in the south hall.';
for (const [slug, outside, inside, ja, en, zh, x, z, stepFree, note] of [
  [
    'south-transfer',
    yaesuSouthHall,
    southHall,
    '南のりかえ口',
    'South Transfer',
    '南换乘口',
    -28.5,
    30,
    true,
    null,
  ],
  [
    'central-transfer',
    yaesuCentralHall,
    northHall,
    '中央のりかえ口',
    'Central Transfer',
    '中央换乘口',
    3.5,
    30,
    null,
    liftless,
  ],
] as const) {
  jrCentral.gate(
    `jr-central-${slug}-gate`,
    outside,
    inside,
    names(
      `東海道・山陽新幹線 ${ja}`,
      `Tokaido and Sanyo Shinkansen ${en}`,
      `东海道·山阳新干线 ${zh}`,
    ),
    { x, z },
    stepFree,
    { gateKind: 'transfer', ...(note ? { note } : {}) },
  );
}
for (const [slug, inside, ja, en, zh, x, stepFree, note] of [
  [
    'yaesu-south',
    southHall,
    '八重洲南口',
    'Yaesu South Exit',
    '八重洲南口',
    -24,
    null,
    'No source says whether this gate line is wide enough for a wheelchair.',
  ],
  [
    'yaesu-central-south',
    southHall,
    '八重洲中央南口',
    'Yaesu Central South Exit',
    '八重洲中央南口',
    -12,
    true,
    'JR East draws a slope between this gate and the lifts.',
  ],
  [
    'yaesu-central-north',
    northHall,
    '八重洲中央北口',
    'Yaesu Central North Exit',
    '八重洲中央北口',
    8,
    null,
    liftless,
  ],
  ['yaesu-north', northHall, '八重洲北口', 'Yaesu North Exit', '八重洲北口', 20, null, liftless],
  ['nihonbashi', nihonbashiHall, '日本橋口', 'Nihonbashi Exit', '日本桥口', 60, null, liftless],
] as const) {
  jrCentral.gate(
    `jr-central-${slug}-gate`,
    yaesuConcourse,
    inside,
    names(`JR東海 ${ja} 改札`, `JR Central ${en} gate`, `JR东海 ${zh} 检票口`),
    { x, z: 46.5 },
    stepFree,
    { note },
  );
}
/** The two companies' Shinkansen halls touch; tickets are checked between them. */
for (const [slug, from, to, side, x] of [
  ['south', eastSouthHall, southHall, names('南側', 'south', '南侧'), -18],
  ['north', eastNorthHall, northHall, names('北側', 'north', '北侧'), 14],
] as const) {
  jrCentral.gate(
    `shinkansen-${slug}-transfer-gate`,
    from,
    to,
    names(
      `新幹線どうしの のりかえ口 ${side.ja}`,
      `Gate between the Shinkansen halls, ${side.en}`,
      `新干线之间的换乘口 ${side.zh}`,
    ),
    { x, z: 20.5 },
    null,
    { gateKind: 'transfer', note: 'Drawn by JR East without a step-free line across it.' },
  );
}

for (const [slug, lower, upper, side, xs] of [
  [
    'south',
    southHall,
    southMezzanine,
    names('南側', 'south', '南侧'),
    [-25.5, -20.5, -10.5, -15.5],
  ],
  ['north', northHall, northMezzanine, names('北側', 'north', '北侧'), [6.5, 11.5, 21.5, 16.5]],
] as const) {
  const [lowA, highA, lowB, highB] = xs;
  for (const [n, low, high] of [
    ['1', lowA, highA],
    ['2', lowB, highB],
  ] as const) {
    jrCentral.bank(
      `jr-central-${slug}-mezzanine-${n}`,
      lower,
      upper,
      names(
        `東海道新幹線 ${side.ja}中間階 ${n}`,
        `Tokaido Shinkansen ${side.en} mezzanine way ${n}`,
        `东海道新干线 ${side.zh}夹层 ${n}`,
      ),
      [low, 36],
      [high, 36],
      both,
    );
  }
}
for (const [slug, low, high, side] of [
  ['south-a', -20, -28.5, names('南改札 南側', 'south hall, south side', '南检票口 南侧')],
  ['south-b', -16, -8, names('南改札 北側', 'south hall, north side', '南检票口 北侧')],
  ['north-a', 12, 4, names('北改札 南側', 'north hall, south side', '北检票口 南侧')],
  ['north-b', 16, 24.5, names('北改札 北側', 'north hall, north side', '北检票口 北侧')],
] as const) {
  jrCentral.bank(
    `jr-central-14-15-${slug}`,
    slug.startsWith('south') ? southHall : northHall,
    centralIslands['14-15'],
    tracks('14-15', side),
    [low, 24],
    [high, 24],
    both,
    ['1F', '2F'],
  );
}
for (const [pair, z] of [
  ['16-17', 32],
  ['18-19', 40],
] as const) {
  for (const [slug, mezzanine, low, high, side, kinds] of [
    [
      'south-a',
      southMezzanine,
      -22,
      -28,
      names('南側中間階 南', 'south mezzanine, south side', '南侧夹层 南'),
      ['stairs'],
    ],
    [
      'south-b',
      southMezzanine,
      -14,
      -8,
      names('南側中間階 北', 'south mezzanine, north side', '南侧夹层 北'),
      both,
    ],
    [
      'north-a',
      northMezzanine,
      10,
      4,
      names('北側中間階 南', 'north mezzanine, south side', '北侧夹层 南'),
      both,
    ],
    [
      'north-b',
      northMezzanine,
      18,
      24,
      names('北側中間階 北', 'north mezzanine, north side', '北侧夹层 北'),
      both,
    ],
  ] as const) {
    jrCentral.bank(
      `jr-central-${pair}-${slug}`,
      mezzanine,
      centralIslands[pair],
      tracks(pair, side),
      [low, z],
      [high, z],
      kinds as Kinds,
    );
  }
}
for (const [letter, pair, z] of [
  ['M', '14-15', 24],
  ['N', '16-17', 32],
  ['O', '18-19', 40],
] as const) {
  jrCentral.lift(
    `jr-central-lift-${letter.toLowerCase()}`,
    tracks(pair, names(letter, letter, letter)),
    [
      [southHall, '1F', -18, z],
      [centralIslands[pair], '2F', -18, z],
    ],
  );
  jrCentral.bank(
    `jr-central-${pair}-nihonbashi`,
    nihonbashiMezzanine,
    centralIslands[pair],
    tracks(pair, names('日本橋口側', 'Nihonbashi side', '日本桥口侧')),
    [50, z],
    [44, z],
    both,
  );
}
jrCentral.bank(
  'jr-central-nihonbashi-stairs',
  nihonbashiHall,
  nihonbashiMezzanine,
  names('東海道新幹線 日本橋口 階下', 'Tokaido Nihonbashi Exit', '东海道新干线 日本桥口 楼下'),
  [57, 38],
  [62, 38],
  both,
);
