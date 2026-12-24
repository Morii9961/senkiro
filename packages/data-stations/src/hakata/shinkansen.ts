import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { centralTransferHall, northTransferHall } from './jr-kyushu.ts';
import { concourse } from './public.ts';
import { jrAccess, jrMap, lines, sector, wikipedia, paid as zoneOf } from './sources.ts';

/** JR West: the Shinkansen station, which JR Kyushu's Shinkansen and the Hakata-Minami Line share. */
export const shinkansen = sector([jrMap.id, jrAccess.id, wikipedia.id]);
const { area, bank, gate, lift } = shinkansen;
const paid = zoneOf('jr-west');

const southbound = [
  {
    railLineId: lines.kyushuShinkansen,
    towards: names('熊本・鹿児島中央方面', 'Toward Kumamoto, Kagoshima-Chuo', '往熊本、鹿儿岛中央'),
  },
  {
    railLineId: lines.hakataMinami,
    towards: names('博多南方面', 'Toward Hakata-Minami', '往博多南'),
  },
];
const sanyo = {
  railLineId: lines.sanyoShinkansen,
  towards: names('新大阪・東京方面', 'Toward Shin-Osaka, Tokyo', '往新大阪、东京'),
};

const bayEnd = {
  end: 'x+' as const,
  sourceIds: [wikipedia.id],
  note: 'Bay track, closed at the Kokura end. The buffer is schematic.',
};

const islands = (
  [
    ['11', '12', 12],
    ['13', '14', 20],
    ['15', '16', 28],
  ] as const
).map(([near, far, z]) => ({
  id: `${near}-${far}`,
  z,
  platform: area(
    `shinkansen-platform-${near}-${far}`,
    '3F',
    paid,
    'platform',
    platformNames(names('JR', 'JR', 'JR'), [near, far]),
    [-49, z - 2, 37, z + 2],
    {
      // Track 11 is a bay that starts southbound trains only.
      tracks: [
        {
          ...track(near, 'z-', near === '11' ? southbound : [...southbound, sanyo]),
          ...(near === '11' ? { terminus: bayEnd } : {}),
        },
        track(far, 'z+', [...southbound, sanyo]),
      ],
      ...(near === '11'
        ? { note: 'Track 11 is an 8-car bay that ends at the Kokura end; track 12 runs through.' }
        : {}),
    },
  ),
}));

const gateHall = area(
  'shinkansen-central-hall',
  '1F',
  paid,
  'concourse',
  names('新幹線中央口 改札内', 'Shinkansen Central Gate hall', '新幹線中央口 检票口内'),
  [-22, 8, 2, 22],
);
const upperHall = area(
  'shinkansen-concourse',
  '2F',
  paid,
  'concourse',
  names('新幹線コンコース', 'Shinkansen concourse', '新干线大厅'),
  [-42, 8, 30, 32],
);
const hikariPlaza = area(
  'shinkansen-hikari-plaza',
  '2F',
  'unpaid',
  'concourse',
  names('ひかり広場', 'Hikari Hiroba', 'ひかり広場'),
  [14, 32, 30, 41],
);
gate(
  'shinkansen-central-gate',
  gateHall,
  concourse,
  names('新幹線中央口改札', 'Shinkansen Central Gate', '新幹線中央口检票口'),
  [2, 15],
  true,
);
gate(
  'shinkansen-hikari-gate',
  upperHall,
  hikariPlaza,
  names('新幹線ひかり広場口改札', 'Shinkansen Hikari Hiroba Gate', '新幹線ひかり広場口检票口'),
  [23, 32],
  true,
);
gate(
  'shinkansen-central-transfer-gate',
  centralTransferHall,
  upperHall,
  names('新幹線中央乗換口', 'Shinkansen Central Transfer Gate', '新幹線中央乗換口'),
  [-4, 8],
  true,
  { gateKind: 'transfer' },
);
gate(
  'shinkansen-north-transfer-gate',
  northTransferHall,
  upperHall,
  names('新幹線北乗換口', 'Shinkansen North Transfer Gate', '新幹線北乗換口'),
  [26, 8],
  true,
  { gateKind: 'transfer' },
);

lift(
  'shinkansen-lift-i',
  names('新幹線中央口 エレベーター', 'Shinkansen Central Gate lift', '新幹線中央口 电梯'),
  [
    [gateHall, '1F', [-12, 16]],
    [upperHall, '2F', [-12, 16]],
  ],
);
bank(
  'shinkansen-33',
  gateHall,
  upperHall,
  names('新幹線中央口 コンコース連絡', 'Shinkansen Central Gate stairs', '新幹線中央口 大厅连接'),
  [-9, 12],
  [-14, 12.5],
  ['stairs', 'escalator'],
);
lift(
  'shinkansen-lift-j',
  names('ひかり広場 エレベーター', 'Hikari Hiroba lift', 'ひかり広場 电梯'),
  [
    [concourse, '1F', [18, 38]],
    [hikariPlaza, '2F', [18, 38]],
  ],
);
bank(
  'shinkansen-36',
  concourse,
  hikariPlaza,
  names('ひかり広場 1階連絡', 'Hikari Hiroba to street level', 'ひかり広場 1 层连接'),
  [20.6, 35],
  [25, 37],
  ['stairs', { kind: 'escalator', note: 'One escalator, running up only.' }],
);

for (const { id, z, platform } of islands) {
  const side = (ja: string, en: string, zh: string) =>
    names(
      `${platform.names.ja} ${ja}`,
      `${platform.names.en}, ${en}`,
      `${platform.names.zh} ${zh}`,
    );
  const flights = [
    ['1', [-36, z], [-40, z], 'stairs'],
    ['2', [-27, z], [-23, z], 'escalator'],
    ['3', [-4, z], [0, z], 'stairs'],
    ['4', [11, z], [15, z], 'escalator'],
  ] as const;
  for (const [slug, low, high, flight] of flights) {
    bank(
      `shinkansen-${id}-${slug}`,
      upperHall,
      platform,
      side(`連絡${slug}`, `way ${slug}`, `连接 ${slug}`),
      low,
      high,
      [flight],
    );
  }
  lift(`shinkansen-${id}-lift-a`, side('熊本側', 'Kumamoto side', '熊本侧'), [
    [upperHall, '2F', [-18, z]],
    [platform, '3F', [-18, z]],
  ]);
  if (id === '11-12') {
    lift(`shinkansen-${id}-lift-b`, side('小倉側', 'Kokura side', '小仓侧'), [
      [upperHall, '2F', [21, z]],
      [platform, '3F', [21, z]],
    ]);
  }
}
