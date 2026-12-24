import type { LocalizedNames } from '@senkiro/contracts';
import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { concourse } from './public.ts';
import { jrKyushuMap, jrMap, lines, sector, wikipedia, paid as zoneOf } from './sources.ts';

/** JR Kyushu: conventional tracks 1–8. North-east (Kokura) is x+, the Hakata Exit side z−. */
export const jrKyushu = sector([jrMap.id, jrKyushuMap.id, wikipedia.id]);
const { area, bank, gate, lift } = jrKyushu;
const paid = zoneOf('jr-kyushu');

const service = (railLineId: (typeof lines)[keyof typeof lines], towards: LocalizedNames) => ({
  railLineId,
  towards,
});
const kokura = service(
  lines.kagoshima,
  names('香椎・黒崎・小倉方面', 'Toward Kashii, Kurosaki, Kokura', '往香椎、黒崎、小仓'),
);
const kurume = service(
  lines.kagoshima,
  names('久留米・大牟田方面', 'Toward Kurume, Omuta', '往久留米、大牟田'),
);
const limitedNagasaki = (...stops: [ja: string, en: string, zh: string]) =>
  service(
    lines.nagasaki,
    names(`特急 ${stops[0]}方面`, `Limited express toward ${stops[1]}`, `特急 往${stops[2]}`),
  );

const jr = names('JR', 'JR', 'JR');

const islands = [
  {
    id: '1-2',
    z: -28,
    x0: -22,
    tracks: [
      track('1', 'z-', [kokura]),
      track('2', 'z+', [
        kokura,
        service(
          lines.kagoshima,
          names(
            '特急 小倉・門司港方面',
            'Limited express toward Kokura, Mojiko',
            '特急 往小仓、门司港',
          ),
        ),
        service(
          lines.nippo,
          names(
            '特急 大分・佐伯・宮崎方面',
            'Limited express toward Oita, Saiki, Miyazaki',
            '特急 往大分、佐伯、宫崎',
          ),
        ),
      ]),
    ],
  },
  {
    id: '3-4',
    z: -20,
    x0: -33,
    tracks: [
      track('3', 'z-', [
        kokura,
        limitedNagasaki('長崎・佐世保', 'Nagasaki, Sasebo', '长崎、佐世保'),
      ]),
      track('4', 'z+', [
        kokura,
        limitedNagasaki(
          '長崎・佐世保・ハウステンボス',
          'Nagasaki, Sasebo, Huis Ten Bosch',
          '长崎、佐世保、豪斯登堡',
        ),
      ]),
    ],
  },
  {
    id: '5-6',
    z: -12,
    x0: -27,
    tracks: [
      track('5', 'z-', [
        kurume,
        service(
          lines.kyudai,
          names(
            '特急 由布院・大分方面',
            'Limited express toward Yufuin, Oita',
            '特急 往由布院、大分',
          ),
        ),
      ]),
      track('6', 'z+', [kurume]),
    ],
  },
  {
    id: '7-8',
    z: -4,
    x0: -18,
    note: 'Track 8 ends at the Kumamoto end of the platform; track 7 runs through.',
    tracks: [
      track('7', 'z-', [
        kurume,
        service(
          lines.sasaguri,
          names('特急 直方方面', 'Limited express toward Nogata', '特急 往直方'),
        ),
      ]),
      {
        ...track('8', 'z+', [
          service(
            lines.sasaguri,
            names(
              '篠栗・新飯塚・直方方面',
              'Toward Sasaguri, Shin-Iizuka, Nogata',
              '往篠栗、新饭冢、直方',
            ),
          ),
        ]),
        terminus: {
          end: 'x-' as const,
          sourceIds: [wikipedia.id],
          note: 'Bay track, closed at the Kumamoto end. The buffer is schematic.',
        },
      },
    ],
  },
].map(({ id, z, x0, tracks, note }) => ({
  id,
  z,
  platform: area(
    `jr-kyushu-platform-${id}`,
    '2F',
    paid,
    'platform',
    platformNames(
      jr,
      tracks.map(({ number }) => number),
    ),
    [x0, z - 2, 48, z + 2],
    { tracks, ...(note ? { note } : {}) },
  ),
}));

/** 1F: the Central Gate and the North Gate, on either side of the public concourse. */
const centralHall = area(
  'jr-kyushu-central-hall',
  '1F',
  paid,
  'concourse',
  names('JR 中央口 改札内', 'JR Central Gate hall', 'JR 中央口 检票口内'),
  [-12, -28, 2, -18],
);
const northHall = area(
  'jr-kyushu-north-hall',
  '1F',
  paid,
  'concourse',
  names('JR 北口 改札内', 'JR North Gate hall', 'JR 北口 检票口内'),
  [22, -24, 38, -10],
);
gate(
  'jr-kyushu-central-gate',
  centralHall,
  concourse,
  names('JR 中央口改札', 'JR Central Gate', 'JR 中央口检票口'),
  [2, -23],
  true,
  { note: 'JR, 1F. The subway’s 中央改札口 on B2F is a different gate.' },
);
gate(
  'jr-kyushu-north-gate',
  northHall,
  concourse,
  names('JR 北口改札', 'JR North Gate', 'JR 北口检票口'),
  [22, -17],
  true,
  {
    note: 'The gate with a lift route to tracks 1–8. JR West’s accessibility page still calls it 東口改札, its former name.',
  },
);

/** 中2F: two passages below the platforms. They do not meet on this floor. */
export const centralPassage = area(
  'jr-kyushu-central-passage',
  'M2F',
  paid,
  'passage',
  names('JR 中2階 中央通路', 'JR M2F Central Passage', 'JR 中 2 层 中央通道'),
  [-10, -38, 0, 8],
);
export const eastPassage = area(
  'jr-kyushu-east-passage',
  'M2F',
  paid,
  'passage',
  names('JR 中2階 東通路', 'JR M2F East Passage', 'JR 中 2 层 东通道'),
  [25, -38, 35, 8],
  { note: 'JR West prints 中二階東通路, JR Kyushu 中２階北通路, for the same passage.' },
);
lift(
  'jr-kyushu-lift-l',
  names('JR 中央口 エレベーター', 'JR Central Gate lift', 'JR 中央口 电梯'),
  [
    [centralHall, '1F', [-7, -24]],
    [centralPassage, 'M2F', [-7, -24]],
  ],
);
bank(
  'jr-kyushu-37',
  centralHall,
  centralPassage,
  names('JR 中央口・中央通路連絡', 'JR Central Gate to Central Passage', 'JR 中央口至中央通道'),
  [-1, -21],
  [-4, -24],
  ['stairs', 'escalator'],
);
lift('jr-kyushu-lift-m', names('JR 北口 エレベーター', 'JR North Gate lift', 'JR 北口 电梯'), [
  [northHall, '1F', [32, -16]],
  [eastPassage, 'M2F', [32, -16]],
]);
bank(
  'jr-kyushu-38',
  northHall,
  eastPassage,
  names('JR 北口・東通路連絡', 'JR North Gate to East Passage', 'JR 北口至东通道'),
  [25, -14],
  [28, -16],
  ['stairs'],
);

/** Gates from the passages into shops. How the shop floors reach the street is not on any plan read. */
const shopSide = names('改札外', 'outside', '检票口外');
const shopGates = [
  {
    slug: 'amu-plaza',
    from: centralPassage,
    floor: 'M2F',
    label: names('JR アミュプラザ口', 'JR AMU Plaza Gate', 'JR アミュプラザ口'),
    bounds: [-10, -44, 0, -38],
    at: [-5, -38],
    note: 'IC cards only. Exit only in the morning, according to Wikipedia; the hours are not given.',
  },
  {
    slug: 'hankyu',
    from: centralPassage,
    floor: 'M2F',
    label: names('JR 阪急百貨店口', 'JR Hankyu Department Store Gate', 'JR 阪急百貨店口'),
    bounds: [-18, -19, -10, -13],
    at: [-10, -16],
    note: 'IC cards only.',
  },
  {
    slug: 'hands',
    from: eastPassage,
    floor: 'M2F',
    label: names('JR 東急ハンズ口', 'JR Tokyu Hands Gate', 'JR 東急ハンズ口'),
    bounds: [25, -44, 35, -38],
    at: [30, -38],
    note: 'JR Kyushu prints ハンズ改札口. IC cards only. Exit only in the morning, according to Wikipedia; the hours are not given.',
  },
  {
    slug: 'ming',
    from: eastPassage,
    floor: 'M2F',
    label: names('JR マイング口', 'JR Ming Gate', 'JR マイング口'),
    bounds: [35, -19, 43, -13],
    at: [35, -16],
    note: 'IC cards only.',
  },
] as const;
for (const { slug, from, floor, label, bounds, at, note } of shopGates) {
  const outside = area(
    `jr-kyushu-${slug}-outside`,
    floor,
    'unpaid',
    'passage',
    names(
      `${label.ja} ${shopSide.ja}`,
      `${label.en}, ${shopSide.en}`,
      `${label.zh} ${shopSide.zh}`,
    ),
    bounds,
    { manager: 'commercial', note: 'Shop floor. Its own stairs and lifts are not modelled.' },
  );
  // The step-free guide uses the North Gate only, so no source says that these gate lines are level.
  gate(`jr-kyushu-${slug}-gate`, from, outside, label, at, null, { note });
}

for (const { id, z, platform } of islands) {
  const side = (ja: string, en: string, zh: string) =>
    names(
      `${platform.names.ja} ${ja}`,
      `${platform.names.en}, ${en}`,
      `${platform.names.zh} ${zh}`,
    );
  if (id !== '7-8') {
    bank(
      `jr-kyushu-${id}-central-a`,
      centralPassage,
      platform,
      side('中央通路 熊本側', 'Central Passage, Kumamoto side', '中央通道 熊本侧'),
      [-8.6, z],
      [-13, z],
      ['stairs', 'escalator'],
    );
  }
  bank(
    `jr-kyushu-${id}-central-b`,
    centralPassage,
    platform,
    side('中央通路 小倉側', 'Central Passage, Kokura side', '中央通道 小仓侧'),
    [-1.4, z],
    [3, z],
    [id === '7-8' ? 'escalator' : 'stairs'],
  );
  bank(
    `jr-kyushu-${id}-east-a`,
    eastPassage,
    platform,
    side('東通路 熊本側', 'East Passage, Kumamoto side', '东通道 熊本侧'),
    [26.4, z],
    [22, z],
    ['stairs'],
  );
  bank(
    `jr-kyushu-${id}-east-b`,
    eastPassage,
    platform,
    side('東通路 小倉側', 'East Passage, Kokura side', '东通道 小仓侧'),
    [33.6, z],
    [38, z],
    ['stairs'],
  );
  lift(`jr-kyushu-${id}-lift`, side('東通路', 'East Passage', '东通道'), [
    [eastPassage, 'M2F', [30, z]],
    [platform, '2F', [30, z]],
  ]);
}

/** 3F: escalators from three of the four platforms to the gate inside JR Hakata City. */
const cityHall = area(
  'jr-kyushu-city-hall',
  '3F',
  paid,
  'concourse',
  names(
    'JR 博多シティ3階改札口 改札内',
    'JR Hakata City 3F Gate hall',
    'JR 博多シティ3階改札口 检票口内',
  ),
  [-16, -36, 4, -8],
);
const cityOutside = area(
  'jr-kyushu-city-outside',
  '3F',
  'unpaid',
  'passage',
  names(
    'JR 博多シティ3階改札口 改札外',
    'JR Hakata City 3F Gate, outside',
    'JR 博多シティ3階改札口 检票口外',
  ),
  [-16, -42, 4, -36],
  { manager: 'commercial', note: 'Shop floor. Its own stairs and lifts are not modelled.' },
);
gate(
  'jr-kyushu-city-gate',
  cityHall,
  cityOutside,
  names('JR 博多シティ3階改札口', 'JR Hakata City 3F Gate', 'JR 博多シティ3階改札口'),
  [-6, -36],
  null,
  {
    note: 'IC cards only, for conventional trains only. No way to the Shinkansen platforms on this floor.',
  },
);
for (const { id, z, platform } of islands) {
  if (id === '7-8') {
    continue;
  }
  bank(
    `jr-kyushu-${id}-city`,
    platform,
    cityHall,
    names(
      `${platform.names.ja} 博多シティ3階改札口方面`,
      `${platform.names.en}, toward the Hakata City 3F Gate`,
      `${platform.names.zh} 往博多シティ3階改札口`,
    ),
    [-3, z],
    [-8, z],
    ['escalator'],
  );
}

/** 2F: small halls between the passages and the Shinkansen transfer gates. */
export const centralTransferHall = area(
  'jr-kyushu-central-transfer-hall',
  '2F',
  paid,
  'concourse',
  names(
    'JR 新幹線中央乗換口 在来線側',
    'JR hall at the Shinkansen Central Transfer Gate',
    'JR 新幹線中央乗換口 在来线侧',
  ),
  [-14, 0, 6, 8],
);
export const northTransferHall = area(
  'jr-kyushu-north-transfer-hall',
  '2F',
  paid,
  'concourse',
  names(
    'JR 新幹線北乗換口 在来線側',
    'JR hall at the Shinkansen North Transfer Gate',
    'JR 新幹線北乗換口 在来线侧',
  ),
  [22, 0, 42, 8],
);
lift(
  'jr-kyushu-lift-h',
  names(
    'JR 中央通路・新幹線中央乗換口',
    'JR Central Passage to Shinkansen',
    'JR 中央通道至新幹線中央乗換口',
  ),
  [
    [centralPassage, 'M2F', [-8, 4]],
    [centralTransferHall, '2F', [-8, 4]],
  ],
);
bank(
  'jr-kyushu-34',
  centralPassage,
  centralTransferHall,
  names(
    'JR 中央通路・新幹線中央乗換口連絡',
    'JR Central Passage to Shinkansen, stairs',
    'JR 中央通道至新幹線中央乗換口 连接',
  ),
  [-2, 4],
  [3, 4],
  ['stairs', 'escalator'],
);
lift(
  'jr-kyushu-lift-k',
  names('JR 東通路・新幹線北乗換口', 'JR East Passage to Shinkansen', 'JR 东通道至新幹線北乗換口'),
  [
    [eastPassage, 'M2F', [33, 4]],
    [northTransferHall, '2F', [33, 4]],
  ],
);
bank(
  'jr-kyushu-35',
  eastPassage,
  northTransferHall,
  names(
    'JR 東通路・新幹線北乗換口連絡',
    'JR East Passage to Shinkansen, stairs',
    'JR 东通道至新幹線北乗換口 连接',
  ),
  [28, 4],
  [25, 4],
  ['stairs'],
);
