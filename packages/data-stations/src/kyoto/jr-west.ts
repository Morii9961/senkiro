import type { PlatformTrack } from '@senkiro/contracts';
import { buffer, installed, sector, service, track } from './model.ts';
import { hachijoEast, kotochika, northCentral, spine } from './public-bus.ts';
import {
  names,
  westAccess,
  westDoors,
  westDoors5,
  westDoors34,
  westDoorsCompletion,
  westMap,
} from './sources.ts';

export const west = sector([westMap.id, westAccess.id]);
const { area, bank, gate, qualify, walk } = west;
const paid = 'paid:jr-west';

const biwako = service(
  'jr-west-biwako',
  names('大津・米原方面', 'Toward Otsu and Maibara', '往大津、米原'),
);
const kosei = service(
  'jr-west-kosei',
  names('堅田・近江今津方面', 'Toward Katata and Omi-Imazu', '往坚田、近江今津'),
);
const kyoto = service(
  'jr-west-kyoto',
  names('高槻・大阪・三ノ宮方面', 'Toward Takatsuki, Osaka and Sannomiya', '往高槻、大阪、三宫'),
);
const nara = service(
  'jr-west-nara',
  names('東福寺・宇治・奈良方面', 'Toward Tofukuji, Uji and Nara', '往东福寺、宇治、奈良'),
);
const sagano = service(
  'jr-west-sagano',
  names(
    '嵯峨嵐山・亀岡・園部方面',
    'Toward Saga-Arashiyama, Kameoka and Sonobe',
    '往嵯峨岚山、龟冈、园部',
  ),
);
const haruka = service(
  'jr-west-tokaido-express',
  names('はるか · 関西空港方面', 'Haruka toward Kansai Airport', 'Haruka 特急往关西机场'),
);
const hokuriku = service(
  'jr-west-tokaido-express',
  names('サンダーバード · 北陸方面', 'Thunderbird toward Hokuriku', '雷鸟号往北陆'),
);
const sanin = service(
  'jr-west-tokaido-express',
  names('山陰方面の特急', 'Limited express toward San-in', '往山阴方向的特急'),
);

function jrPlatformName(numbers: string) {
  const paired = numbers.includes('-');
  return names(
    `JR ${numbers.replace('-', '・')}番のりば`,
    `JR ${paired ? 'Platforms' : 'Platform'} ${numbers.replace('-', '·')}`,
    `JR ${numbers.replace('-', '·')} 号站台`,
  );
}

function platform(numbers: string, north: number, tracks: PlatformTrack[], terminal = false) {
  return area(
    `jr-west-platform-${numbers}`,
    '1F',
    paid,
    'platform',
    jrPlatformName(numbers),
    [-21, north, 55, north + 4],
    { tracks, ...(terminal ? { terminus: buffer('x-', westMap.id) } : {}) },
  );
}

const newerBarrier = {
  ...installed(westDoors34.id),
  sourceIds: [westDoors34.id, westDoorsCompletion.id],
};
const p0 = platform('0', -20, [track('0', 'z+', [biwako, kosei, hokuriku])]);
const p23 = platform('2-3', -12.5, [
  track('2', 'z-', [biwako, kosei], installed(westDoors.id, '2022-03-06')),
  track('3', 'z+', [biwako, kosei], newerBarrier),
]);
const p45 = platform('4-5', -5, [
  track('4', 'z-', [kyoto], newerBarrier),
  track('5', 'z+', [kyoto], installed(westDoors5.id, '2022-10-19')),
]);
const p67 = platform('6-7', 2.5, [
  track('6', 'z-', [kyoto, haruka]),
  track('7', 'z+', [kyoto, haruka]),
]);
const p89 = platform('8-9', 10, [track('8', 'z-', [nara]), track('9', 'z+', [nara])]);
const p10 = platform('10', 17.5, [track('10', 'z-', [nara])], true);

function saganoFace(numbers: string, north: number, tracks: PlatformTrack[]) {
  return area(
    `jr-west-platform-${numbers}`,
    '1F',
    paid,
    'platform',
    jrPlatformName(numbers),
    [-55, north, -28, north + 4],
    { tracks, terminus: buffer('x+', westMap.id) },
  );
}
const p30 = saganoFace('30', -20, [track('30', 'z+', [haruka, sanin])]);
const p31 = saganoFace('31', -12.5, [track('31', 'z-', [sagano, sanin])]);
const p3233 = saganoFace('32-33', -5, [track('32', 'z-', [sagano]), track('33', 'z+', [sagano])]);
const p34 = area(
  'jr-west-platform-34',
  '1F',
  paid,
  'platform',
  names('JR 34番のりば（降車専用）', 'JR Platform 34 (arrivals only)', 'JR 34 号站台（仅下车）'),
  [-55, 2.5, -28, 6.5],
  { tracks: [track('34', 'z-', [])], terminus: buffer('x+', westMap.id) },
);
const saganoConcourse = area(
  'jr-west-sagano-concourse',
  '1F',
  paid,
  'concourse',
  names('嵯峨野線のりば連絡部', 'Sagano platform concourse', '嵯峨野线站台连接区'),
  [-28, -20, -21, 6.5],
);

const underground = area(
  'jr-west-underground-east',
  'B1F',
  paid,
  'concourse',
  names('JR 地下東口 改札内', 'JR Underground East Gate paid concourse', 'JR 地下东口闸内站厅'),
  [35, -22, 45, 7],
);
const undergroundSouth = area(
  'jr-west-underground-south',
  'B1F',
  paid,
  'passage',
  names('JR 地下東口 南連絡通路', 'JR Underground East south passage', 'JR 地下东口南通道'),
  [35, 7, 45, 24],
);
const hachijoPaid = area(
  'jr-west-hachijo-east-paid',
  '1F',
  paid,
  'concourse',
  names('在来線 八条東口 改札内', 'Conventional Hachijo East paid hall', '在来线八条东口闸内站厅'),
  [51, 21.5, 56, 26],
);
export const westBridge = area(
  'jr-west-west-concourse',
  '2F',
  paid,
  'concourse',
  names('在来線 西跨線橋', 'Conventional West Footbridge', '在来线西跨线桥'),
  [-16, -20, -9, 23],
);
export const eastBridge = area(
  'jr-west-east-transfer-landing',
  '2F',
  paid,
  'concourse',
  names(
    '在来線 東跨線橋・東乗換口',
    'Conventional East Footbridge and Transfer Gate',
    '在来线东跨线桥及东换乘口',
  ),
  [35, 16, 47, 23],
);

gate(
  'jr-west-central-gate',
  northCentral,
  p0,
  names('JR 中央口改札', 'JR Conventional Central Gate', 'JR 在来线中央口检票闸'),
  { x: 1, z: -20 },
  true,
);
gate(
  'jr-west-west-gate',
  spine,
  westBridge,
  names('JR 西口改札', 'JR Conventional West Gate', 'JR 在来线西口检票闸'),
  { x: -16, z: 4 },
  true,
);
gate(
  'jr-west-underground-east-gate',
  kotochika,
  underground,
  names('JR 地下東口改札', 'JR Underground East Gate', 'JR 地下东口检票闸'),
  { x: 35, z: -18 },
  null,
);
gate(
  'jr-west-hachijo-east-gate',
  hachijoEast,
  hachijoPaid,
  names('JR 八条東口改札', 'JR Conventional Hachijo East Gate', 'JR 在来线八条东口检票闸'),
  { x: 54, z: 26 },
  null,
  'ticket',
  '06:50–23:00 JST',
);

walk('jr-west-paid-underground', underground, undergroundSouth);
walk('jr-west-hachijo-east-to-10', hachijoPaid, p10);
walk('jr-west-0-to-sagano', p0, saganoConcourse);
walk('jr-west-sagano-to-30', saganoConcourse, p30);
walk('jr-west-sagano-to-31', saganoConcourse, p31);
walk('jr-west-sagano-to-32-33', saganoConcourse, p3233);
walk('jr-west-sagano-to-34', saganoConcourse, p34, null);

// The official map shows the west footbridge vertical banks and the separate paid underground passage.
const islands = [
  ['0', p0, -18, westBridge, underground, true],
  ['2-3', p23, -10.5, westBridge, underground, true],
  ['4-5', p45, -3, westBridge, underground, true],
  ['6-7', p67, 4.5, westBridge, underground, false],
  ['8-9', p89, 12, westBridge, undergroundSouth, false],
  ['10', p10, 19.5, westBridge, undergroundSouth, true],
] as const;
for (const [numbers, platform, z, bridge, below, undergroundEscalator] of islands) {
  bank(
    `jr-west-platform-${numbers}`,
    platform,
    bridge,
    names(
      `在来線 ${numbers}番 西跨線橋側`,
      `Conventional ${numbers} west footbridge access`,
      `在来线 ${numbers} 番西桥梯道`,
    ),
    [-12, z],
    [-12, z],
    ['elevator', 'stairs', 'escalator'],
  );
  bank(
    `jr-west-underground-${numbers}`,
    below,
    platform,
    names(
      `地下東口 ${numbers}番側`,
      `Underground East access to ${numbers}`,
      `地下东口 ${numbers} 番梯道`,
    ),
    [39, z],
    [41, z],
    undergroundEscalator ? ['stairs', 'escalator'] : ['stairs'],
  );
}

for (const [numbers, platform, z] of [
  ['2-3', p23, -10.5],
  ['4-5', p45, -3],
  ['6-7', p67, 4.5],
] as const) {
  bank(
    `jr-west-underground-${numbers}-second`,
    underground,
    platform,
    names(
      `地下東口 ${numbers}番 もう一方の階段`,
      `Underground East alternate access to ${numbers}`,
      `地下东口 ${numbers} 番另一侧梯道`,
    ),
    [43, z],
    [45, z],
    ['stairs'],
  );
}

bank(
  'jr-west-east-transfer',
  p10,
  eastBridge,
  names('在来線 東乗換連絡', 'Conventional East Transfer access', '在来线东换乘梯道'),
  [46, 19.5],
  [44, 20.7],
  ['stairs'],
);
bank(
  'jr-west-underground-transfer',
  undergroundSouth,
  eastBridge,
  names('地下東口 東乗換連絡', 'Underground East Transfer access', '地下东口东换乘梯道'),
  [37, 21.5],
  [37, 21.5],
  ['escalator'],
  [undergroundSouth.levelId, eastBridge.levelId],
);

// P1-S4 re-check against the JR West plan (2026-01-31). The paid underground passage shows a staircase
// to track 0, an up escalator to the 2F East Transfer Gate, and an escalator plus stairs up to the
// Hachijo East paid hall. Direct banks to the other islands, the second staircases and the
// underground escalators straight to platforms are not drawn, so they stay as inferred links.
const notDrawn =
  'Not shown on the JR West plan (2026-01-31). Kept as an inferred link until a source confirms it.';
const viaHachijoHall =
  'The JR West plan draws this climb into the Hachijo East paid hall, not straight onto the platform. Kept as an inferred shortcut.';
for (const slug of [
  'jr-west-underground-0-escalator',
  'jr-west-underground-2-3-stairs',
  'jr-west-underground-2-3-escalator',
  'jr-west-underground-4-5-stairs',
  'jr-west-underground-4-5-escalator',
  'jr-west-underground-6-7-stairs',
  'jr-west-underground-2-3-second-stairs',
  'jr-west-underground-4-5-second-stairs',
  'jr-west-underground-6-7-second-stairs',
]) {
  qualify(slug, { connection: 'inferred' }, notDrawn);
}
for (const slug of [
  'jr-west-underground-8-9-stairs',
  'jr-west-underground-10-stairs',
  'jr-west-underground-10-escalator',
]) {
  qualify(slug, { connection: 'inferred' }, viaHachijoHall);
}
