import type { PlatformTrack } from '@senkiro/contracts';
import { connectingPassage, marunouchiHall } from './jr-east.ts';
import { type Bounds, buffer, sector, service, track } from './model.ts';
import { keiyoEastLobby, keiyoWestLobby } from './public.ts';
import { accessGuide, jrMap, jrMapEn, names } from './sources.ts';

/** JR East underground: Sobu and Yokosuka Lines on B5F, Keiyo and Musashino Lines on B4F. */
export const jrUnderground = sector([jrMap.id, jrMapEn.id, accessGuide.id], 'jr-east-tokyo');
const paid = 'paid:jr-east';

const yokosuka = service(
  'jr-east-yokosuka',
  names(
    '横浜・大船・逗子・久里浜方面',
    'Toward Yokohama, Ofuna, Zushi and Kurihama',
    '往横滨、大船、逗子、久里滨',
  ),
);
const sobuRapid = service(
  'jr-east-yokosuka',
  names('千葉・成田空港方面', 'Toward Chiba and Narita Airport', '往千叶、成田机场'),
);
const naritaExpress = service(
  'jr-east-narita-express',
  names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
);

function underground(
  line: 'sobu' | 'keiyo',
  a: string,
  b: string,
  bounds: Bounds,
  tracks: PlatformTrack[],
) {
  const label =
    line === 'sobu'
      ? names('総武地下', 'Sobu Underground', '总武地下')
      : names('京葉地下', 'Keiyo Underground', '京叶地下');
  return jrUnderground.area(
    `jr-east-${line}-platform-${a}-${b}`,
    line === 'sobu' ? 'B5F' : 'B4F',
    paid,
    'platform',
    names(
      `JR東日本 ${label.ja} ${a}・${b}番のりば`,
      `JR East ${label.en} Platforms ${a}·${b}`,
      `JR东日本 ${label.zh} ${a}·${b} 号站台`,
    ),
    bounds,
    { tracks, ...(line === 'keiyo' ? { terminus: buffer('z-', jrMap.id) } : {}) },
  );
}

/** Track 1 lies nearest to Yaesu, track 4 nearest to Marunouchi. */
export const sobu = {
  '1-2': underground(
    'sobu',
    '1',
    '2',
    [-46, -54, 46, -50],
    [track('2', 'z-', [yokosuka, sobuRapid]), track('1', 'z+', [yokosuka, sobuRapid])],
  ),
  '3-4': underground(
    'sobu',
    '3',
    '4',
    [-46, -62, 46, -58],
    [
      track('4', 'z-', [yokosuka, sobuRapid, naritaExpress]),
      track('3', 'z+', [yokosuka, sobuRapid, naritaExpress]),
    ],
  ),
};

const keiyoLine = service(
  'jr-east-keiyo',
  names(
    '舞浜・海浜幕張・蘇我方面',
    'Toward Maihama, Kaihimmakuhari and Soga',
    '往舞滨、海滨幕张、苏我',
  ),
);
const musashino = service(
  'jr-east-musashino',
  names('舞浜・西船橋方面', 'Toward Maihama and Nishi-Funabashi', '往舞滨、西船桥'),
);
/** These platforms run east–west: buffers at the Marunouchi end, trains leave toward Yaesu. */
export const keiyo = {
  '1-2': underground(
    'keiyo',
    '1',
    '2',
    [-98, -50, -94, 20],
    [track('2', 'x-', [keiyoLine, musashino]), track('1', 'x+', [keiyoLine, musashino])],
  ),
  '3-4': underground(
    'keiyo',
    '3',
    '4',
    [-106, -50, -102, 20],
    [track('4', 'x-', [keiyoLine, musashino]), track('3', 'x+', [keiyoLine, musashino])],
  ),
};

const both = ['stairs', 'escalator'] as const;
const { area, bank, gate, lift } = jrUnderground;

/* Sobu and Yokosuka Lines: B1F, B4F and B5F. Nothing stops at B2F or B3F. */
const sobuHall = area(
  'jr-east-sobu-hall',
  'B4F',
  paid,
  'concourse',
  names('JR 総武地下 コンコース', 'JR Sobu Underground concourse', 'JR 总武地下 大厅'),
  [-44, -64, 44, -44],
);
for (const [n, low, high, z, kinds] of [
  ['1', -17, -26, -48, ['escalator']],
  ['2', -15, -6.5, -46, both],
  ['3', 17, 8.5, -46, both],
  ['4', 13, 21.5, -48, ['escalator']],
] as const) {
  bank(
    `jr-east-sobu-descent-${n}`,
    sobuHall,
    marunouchiHall,
    names(
      `JR 総武地下 下り口 ${n}`,
      `JR Sobu Underground way down ${n}`,
      `JR 总武地下 下行口 ${n}`,
    ),
    [low, z],
    [high, z],
    kinds,
    ['B4F', 'B1F'],
  );
}
const tracksOf = (line: 'sobu' | 'keiyo', pair: string, side: ReturnType<typeof names>) => {
  const label =
    line === 'sobu'
      ? ['総武地下', 'Sobu Underground', '总武地下']
      : ['京葉地下', 'Keiyo Underground', '京叶地下'];
  return names(
    `JR ${label[0]} ${pair.replace('-', '・')}番線 ${side.ja}`,
    `JR ${label[1]} Tracks ${pair.replace('-', '·')} ${side.en}`,
    `JR ${label[2]} ${pair.replace('-', '·')} 号线 ${side.zh}`,
  );
};
const numbered = (n: number) => names(`階段 ${n}`, `stairway ${n}`, `楼梯口 ${n}`);
for (const [pair, z] of [
  ['1-2', -52],
  ['3-4', -60],
] as const) {
  for (const [index, x] of [-40, -28, -12, 12, 28, 40].entries()) {
    bank(
      `jr-east-sobu-${pair}-${index + 1}`,
      sobu[pair],
      sobuHall,
      tracksOf('sobu', pair, numbered(index + 1)),
      [x > 0 ? x - 5 : x + 5, z],
      [x, z],
      both,
    );
  }
}
for (const [letter, x] of [
  ['P', -3],
  ['Q', 3],
] as const) {
  lift(
    `jr-east-lift-${letter.toLowerCase()}`,
    tracksOf('sobu', '1-2', names(letter, letter, letter)),
    [
      [sobu['1-2'], 'B5F', x, -52],
      [sobuHall, 'B4F', x, -52],
      [marunouchiHall, 'B1F', x, -52],
    ],
  );
}
lift('jr-east-lift-r', tracksOf('sobu', '3-4', names('R', 'R', 'R')), [
  [sobu['3-4'], 'B5F', 0, -60],
  [sobuHall, 'B4F', 0, -60],
]);

/* Keiyo Line: gates on B2F, a concourse on B3F and the long way to the main station on B1F. */
const keiyoGates = area(
  'jr-east-keiyo-gate-hall',
  'B2F',
  paid,
  'concourse',
  names('JR 京葉地下 改札内', 'JR Keiyo Underground gate hall', 'JR 京叶地下 检票口内'),
  [-108, -46, -92, 10],
);
const keiyoHall = area(
  'jr-east-keiyo-hall',
  'B3F',
  paid,
  'concourse',
  names('JR 京葉地下 コンコース', 'JR Keiyo Underground concourse', 'JR 京叶地下 大厅'),
  [-108, -46, -92, 20],
);
const keiyoPassage = area(
  'jr-east-keiyo-passage',
  'B1F',
  paid,
  'passage',
  names('JR 京葉線連絡通路', 'JR Keiyo Line connecting passage', 'JR 京叶线连接通道'),
  [-98, 1, -50, 7],
);
gate(
  'jr-east-keiyo-marunouchi-gate',
  keiyoWestLobby,
  keiyoGates,
  names(
    'JR東日本 京葉地下丸の内口 改札',
    'JR East Keiyo Underground Marunouchi Exit gate',
    'JR东日本 京叶地下丸之内口 检票口',
  ),
  { x: -100, z: -46.5 },
  true,
);
gate(
  'jr-east-keiyo-yaesu-gate',
  keiyoEastLobby,
  keiyoGates,
  names(
    'JR東日本 京葉地下八重洲口 改札',
    'JR East Keiyo Underground Yaesu Exit gate',
    'JR东日本 京叶地下八重洲口 检票口',
  ),
  { x: -100, z: 10.5 },
  true,
  { note: 'JR East asks wheelchair users to call from the intercom at this gate.' },
);
for (const [index, z] of [-40, -26, -8, 3].entries()) {
  bank(
    `jr-east-keiyo-hall-${index + 1}`,
    keiyoHall,
    keiyoGates,
    names(
      `JR 京葉地下 B2F–B3F ${index + 1}`,
      `JR Keiyo Underground B2F–B3F way ${index + 1}`,
      `JR 京叶地下 B2F–B3F ${index + 1}`,
    ),
    [-100, z + 5],
    [-100, z],
    ['escalator'],
  );
}
for (const [pair, x, letter] of [
  ['1-2', -96, 'S'],
  ['3-4', -104, 'T'],
] as const) {
  for (const [index, [high, low]] of (
    [
      [-41, -46],
      [-29, -34],
      [-5, -10],
      [6, 1],
      [18, 13],
    ] as const
  ).entries()) {
    bank(
      `jr-east-keiyo-${pair}-${index + 1}`,
      keiyo[pair],
      keiyoHall,
      tracksOf('keiyo', pair, numbered(index + 1)),
      [x, low],
      [x, high],
      index === 4 ? ['stairs'] : both,
    );
  }
  lift(
    `jr-east-lift-${letter.toLowerCase()}`,
    tracksOf('keiyo', pair, names(letter, letter, letter)),
    [
      [keiyo[pair], 'B4F', x, -17],
      [keiyoHall, 'B3F', x, -17],
      [keiyoGates, 'B2F', x, -17],
    ],
  );
}
bank(
  'jr-east-keiyo-passage-west',
  keiyoGates,
  keiyoPassage,
  names('JR 京葉線連絡通路 京葉側', 'JR Keiyo passage, Keiyo end', 'JR 京叶线连接通道 京叶侧'),
  [-93.5, 2.5],
  [-87.5, 2.5],
  ['stairs'],
);
lift(
  'jr-east-keiyo-passage-west-lift',
  names('JR 京葉線連絡通路 京葉側', 'JR Keiyo passage, Keiyo end', 'JR 京叶线连接通道 京叶侧'),
  [
    [keiyoGates, 'B2F', -96, 5.5],
    [keiyoPassage, 'B1F', -96, 5.5],
  ],
);
bank(
  'jr-east-keiyo-passage-east',
  keiyoPassage,
  connectingPassage,
  names('JR 京葉線連絡通路 八重洲側', 'JR Keiyo passage, Yaesu end', 'JR 京叶线连接通道 八重洲侧'),
  [-52, 3],
  [-46, 9],
  both,
);
lift(
  'jr-east-keiyo-passage-east-lift',
  names('JR 京葉線連絡通路 八重洲側', 'JR Keiyo passage, Yaesu end', 'JR 京叶线连接通道 八重洲侧'),
  [
    [keiyoPassage, 'B1F', -53, 6],
    [connectingPassage, '1F', -53, 6],
  ],
);
