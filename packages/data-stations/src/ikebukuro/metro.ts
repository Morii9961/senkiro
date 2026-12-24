import { names } from '../hub-kit/hub-builder.ts';
import { fukutoshin, marunouchi, tokyoMetro, yurakucho } from './platforms.ts';
import { centralPassage, southPassage, westPassage } from './public.ts';
import { paid } from './sources.ts';

/** Tokyo Metro: seven gates on B1F. Marunouchi and Fukutoshin share one paid area, Yurakucho does not. */
const { area, bank, gate, lift, walk } = tokyoMetro;
const zone = paid('tokyo-metro');
const up = (hoursNote?: string) =>
  ({
    kind: 'escalator',
    direction: 'forward',
    note: 'Up only.',
    ...(hoursNote ? { hoursNote } : {}),
  }) as const;

const hall = (
  slug: string,
  [ja, en, zh]: readonly [string, string, string],
  bounds: Parameters<typeof area>[5],
) =>
  area(
    `metro-${slug}-hall`,
    'B1F',
    zone,
    'concourse',
    names(`${ja} 改札内`, `${en}, inside`, `${zh} 检票口内`),
    bounds,
  );
const gateNames = {
  centralWest: ['中央通路西改札', 'Central Passage West Gate', '中央通道西检票口'],
  centralCentral: ['中央通路中央改札', 'Central Passage Central Gate', '中央通道中央检票口'],
  centralEast: ['中央通路東改札', 'Central Passage East Gate', '中央通道东检票口'],
  southWest: ['南通路西改札', 'South Passage West Gate', '南通道西检票口'],
  southEast: ['南通路東改札', 'South Passage East Gate', '南通道东检票口'],
  westWest: ['西通路西改札', 'West Passage West Gate', '西通道西检票口'],
  westEast: ['西通路東改札', 'West Passage East Gate', '西通道东检票口'],
} as const;

/* Marunouchi Line, below the Central Passage */

const centralWest = hall('central-west', gateNames.centralWest, [25, -42, 29, -30]);
const centralCentral = hall('central-central', gateNames.centralCentral, [25, 5, 29, 19]);
const centralEast = hall('central-east', gateNames.centralEast, [25, 30, 29, 42]);
gate(
  'metro-central-west-gate',
  centralWest,
  centralPassage,
  names(...gateNames.centralWest),
  [25, -36],
  true,
  { note: 'On the step-free line. The only Marunouchi Line gate with a lift.' },
);
gate(
  'metro-central-central-gate',
  centralCentral,
  centralPassage,
  names(...gateNames.centralCentral),
  [25, 12],
  null,
  { note: 'Gate lines on both sides. Stairs only behind them.' },
);
gate(
  'metro-central-east-gate',
  centralEast,
  centralPassage,
  names(...gateNames.centralEast),
  [25, 39],
  null,
  { note: 'Stairs and an up escalator behind the gate.' },
);
lift(
  'metro-marunouchi-lift',
  names(
    '丸ノ内線 中央通路西改札側',
    'Marunouchi Line, West Gate side',
    '丸之内线 中央通道西检票口一侧',
  ),
  [
    [marunouchi, 'B2F', [27, -40]],
    [centralWest, 'B1F', [27, -40]],
  ],
);
bank(
  'metro-marunouchi-west-stairs',
  marunouchi,
  centralWest,
  names(
    '丸ノ内線 中央通路西改札連絡',
    'Marunouchi Line to the Central Passage West Gate',
    '丸之内线至中央通道西检票口',
  ),
  [27, -28],
  [27, -32],
  ['stairs'],
);
bank(
  'metro-marunouchi-central-stairs-west',
  marunouchi,
  centralCentral,
  names(
    '丸ノ内線 中央通路中央改札 西側',
    'Marunouchi Line to the Central Gate, west side',
    '丸之内线 中央通道中央检票口 西侧',
  ),
  [27, 2],
  [27, 7],
  ['stairs'],
);
bank(
  'metro-marunouchi-central-stairs-east',
  marunouchi,
  centralCentral,
  names(
    '丸ノ内線 中央通路中央改札 東側',
    'Marunouchi Line to the Central Gate, east side',
    '丸之内线 中央通道中央检票口 东侧',
  ),
  [27, 22],
  [27, 17],
  ['stairs'],
);
bank(
  'metro-marunouchi-east-stairs',
  marunouchi,
  centralEast,
  names(
    '丸ノ内線 中央通路東改札連絡',
    'Marunouchi Line to the Central Passage East Gate',
    '丸之内线至中央通道东检票口',
  ),
  [27, 30],
  [27, 34],
  ['stairs', up()],
);

/* Yurakucho Line, below the South Passage */

const southWest = hall('south-west', gateNames.southWest, [-16, -70, -10, -56]);
const southEast = hall('south-east', gateNames.southEast, [-12, -2, -8, 12]);
gate(
  'metro-south-west-gate',
  southWest,
  southPassage,
  names(...gateNames.southWest),
  [-10, -61],
  true,
  { note: 'On the step-free line.' },
);
gate(
  'metro-south-east-gate',
  southEast,
  southPassage,
  names(...gateNames.southEast),
  [-8, 5],
  null,
  { note: 'Gate lines on both sides. No lift behind them.' },
);
lift(
  'metro-yurakucho-lift',
  names(
    '有楽町線 南通路西改札側',
    'Yurakucho Line, South Passage West Gate side',
    '有乐町线 南通道西检票口一侧',
  ),
  [
    [yurakucho, 'B2F', [-11.6, -63]],
    [southWest, 'B1F', [-11.6, -63]],
  ],
);
bank(
  'metro-yurakucho-west-stairs',
  yurakucho,
  southWest,
  names(
    '有楽町線 南通路西改札 和光市寄り',
    'Yurakucho Line to the South Passage West Gate, Wakoshi side',
    '有乐町线 南通道西检票口 和光市一侧',
  ),
  [-10, -73],
  [-13, -68.6],
  ['stairs'],
);
bank(
  'metro-yurakucho-west-escalator',
  yurakucho,
  southWest,
  names(
    '有楽町線 南通路西改札 新木場寄り',
    'Yurakucho Line to the South Passage West Gate, Shin-kiba side',
    '有乐町线 南通道西检票口 新木场一侧',
  ),
  [-10, -52],
  [-13, -57.6],
  ['stairs', 'escalator'],
);
bank(
  'metro-yurakucho-east-a',
  yurakucho,
  southEast,
  names(
    '有楽町線 南通路東改札 和光市寄り',
    'Yurakucho Line to the South Passage East Gate, Wakoshi side',
    '有乐町线 南通道东检票口 和光市一侧',
  ),
  [-10, -5],
  [-10, 0],
  ['stairs', 'escalator'],
);
bank(
  'metro-yurakucho-east-b',
  yurakucho,
  southEast,
  names(
    '有楽町線 南通路東改札 新木場寄り',
    'Yurakucho Line to the South Passage East Gate, Shin-kiba side',
    '有乐町线 南通道东检票口 新木场一侧',
  ),
  [-10, 15],
  [-10, 10],
  ['stairs', up()],
);

/* Fukutoshin Line, below the West Passage */

const westWest = hall('west-west', gateNames.westWest, [33, -134, 40, -122]);
const westEast = hall('west-east', gateNames.westEast, [33, -99, 40, -83]);
const mezzanine = area(
  'metro-fukutoshin-mezzanine',
  'MB2F',
  zone,
  'concourse',
  names('副都心線 中二階', 'Fukutoshin Line mezzanine', '副都心线 夹层'),
  [22, -106, 37, -60],
  { note: 'Printed B2F on the plan, called 中二階 on the accessibility page.' },
);
const transferPassage = area(
  'metro-transfer-passage',
  'B2F',
  zone,
  'passage',
  names(
    '丸ノ内線・副都心線 連絡通路',
    'Marunouchi–Fukutoshin transfer passage',
    '丸之内线·副都心线 换乘通道',
  ),
  [22, -66, 32, -44],
  { note: 'Closes at 24:15. After that the change is outside the gates.' },
);
const passageHours = '24:15まで';
gate(
  'metro-west-west-gate',
  westWest,
  westPassage,
  names(...gateNames.westWest),
  [33, -128],
  null,
  { note: 'Escalators only behind the gate.' },
);
gate('metro-west-east-gate', westEast, westPassage, names(...gateNames.westEast), [33, -91], true, {
  note: 'On the step-free line.',
});
bank(
  'metro-fukutoshin-west-escalator',
  fukutoshin,
  westWest,
  names(
    '副都心線 西通路西改札 直通',
    'Fukutoshin Line to the West Passage West Gate',
    '副都心线 直达西通道西检票口',
  ),
  [27, -132],
  [36, -128],
  ['escalator'],
);
lift(
  'metro-west-east-gate-lift',
  names(
    '副都心線 中二階・西通路東改札',
    'Fukutoshin mezzanine to the West Passage East Gate',
    '副都心线 夹层至西通道东检票口',
  ),
  [
    [mezzanine, 'MB2F', [35, -91]],
    [westEast, 'B1F', [35, -91]],
  ],
);
for (const [slug, ja, en, zh, low, high] of [
  ['a', '和光市寄り', 'Wakoshi side', '和光市一侧', -101, -96.6],
  ['b', '渋谷寄り', 'Shibuya side', '涩谷一侧', -80, -85.4],
] as const) {
  bank(
    `metro-mezzanine-west-east-${slug}`,
    mezzanine,
    westEast,
    names(
      `副都心線 中二階・西通路東改札 ${ja}`,
      `Fukutoshin mezzanine to the West Passage East Gate, ${en}`,
      `副都心线 夹层至西通道东检票口 ${zh}`,
    ),
    [35, low],
    [37, high],
    ['stairs', 'escalator'],
  );
}
lift(
  'metro-fukutoshin-lift',
  names('副都心線 ホーム・中二階', 'Fukutoshin Line platform to mezzanine', '副都心线 站台至夹层'),
  [
    [fukutoshin, 'B4F', [29, -97]],
    [mezzanine, 'MB2F', [29, -97]],
  ],
);
bank(
  'metro-fukutoshin-mezzanine-wakoshi',
  fukutoshin,
  mezzanine,
  names(
    '副都心線 ホーム・中二階 和光市寄り',
    'Fukutoshin Line platform to mezzanine, Wakoshi side',
    '副都心线 站台至夹层 和光市一侧',
  ),
  [27, -110],
  [27, -104],
  [{ kind: 'escalator', hoursNote: '始発～24:00' }],
);
bank(
  'metro-fukutoshin-mezzanine-shibuya',
  fukutoshin,
  mezzanine,
  names(
    '副都心線 ホーム・中二階 渋谷寄り',
    'Fukutoshin Line platform to mezzanine, Shibuya side',
    '副都心线 站台至夹层 涩谷一侧',
  ),
  [27, -86],
  [27, -80],
  ['escalator'],
);
bank(
  'metro-fukutoshin-transfer-escalator',
  fukutoshin,
  transferPassage,
  names(
    '副都心線 ホーム・丸ノ内線連絡通路',
    'Fukutoshin Line platform to the transfer passage',
    '副都心线 站台至丸之内线换乘通道',
  ),
  [27, -72],
  [27, -63],
  [{ kind: 'escalator', hoursNote: '始発～24:15' }],
);
bank(
  'metro-mezzanine-transfer-stairs',
  mezzanine,
  transferPassage,
  names(
    '副都心線 中二階・丸ノ内線連絡通路',
    'Fukutoshin mezzanine to the transfer passage',
    '副都心线 夹层至丸之内线换乘通道',
  ),
  [24, -68],
  [24, -62],
  [{ kind: 'stairs', hoursNote: passageHours }],
);
lift(
  'metro-mezzanine-transfer-lift',
  names(
    '副都心線 中二階・丸ノ内線連絡通路側',
    'Fukutoshin mezzanine lift, transfer passage side',
    '副都心线 夹层 换乘通道一侧',
  ),
  [
    [mezzanine, 'MB2F', [30.6, -62]],
    [transferPassage, 'B2F', [30.6, -62]],
  ],
  { hoursNote: passageHours },
);
walk('metro-transfer-passage-marunouchi', transferPassage, marunouchi, true, undefined, {
  hoursNote: passageHours,
});

/** Read through this module, so that a bundler cannot drop the gates and stairs entered above. */
export const metroParts = { places: tokyoMetro.places, links: tokyoMetro.links };
