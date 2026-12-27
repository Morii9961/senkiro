import { sector } from './model.ts';
import { jrMap, jrMapEn, metroOtemachiMap, metroTokyoMap, names, toeiMap } from './sources.ts';

/** Ways open to everyone around Tokyo Station, as drawn on the JR East sheets. */
export const tokyoPublic = sector([jrMap.id, jrMapEn.id]);
const { area, bank, entrance, lift, walk } = tokyoPublic;
const street = { manager: 'public-road' } as const;
const drawnFlat =
  'The JR East plan draws this way without steps but marks no step-free line on it.';

/* 1F, Marunouchi side */
export const marunouchiForecourt = area(
  'marunouchi-forecourt',
  '1F',
  'unpaid',
  'passage',
  names('丸の内駅前広場', 'Marunouchi Station Plaza', '丸之内站前广场'),
  [-44, -68, 44, -56],
  street,
);
export const marunouchiSouthLobby = area(
  'marunouchi-south-lobby',
  '1F',
  'unpaid',
  'concourse',
  names('丸の内南口 改札外', 'Marunouchi South Exit hall', '丸之内南口 检票口外'),
  [-40, -56, -20, -44],
);
export const marunouchiCentralLobby = area(
  'marunouchi-central-lobby',
  '1F',
  'unpaid',
  'concourse',
  names('丸の内中央口 改札外', 'Marunouchi Central Exit hall', '丸之内中央口 检票口外'),
  [-7, -56, 3, -44],
);
export const marunouchiNorthLobby = area(
  'marunouchi-north-lobby',
  '1F',
  'unpaid',
  'concourse',
  names('丸の内北口 改札外', 'Marunouchi North Exit hall', '丸之内北口 检票口外'),
  [22, -56, 44, -44],
);
walk(
  'marunouchi-forecourt-south',
  marunouchiForecourt,
  marunouchiSouthLobby,
  true,
  {},
  'The JR East plan marks a wheelchair entrance beside the doors.',
);
walk(
  'marunouchi-forecourt-central',
  marunouchiForecourt,
  marunouchiCentralLobby,
  null,
  {},
  'The JR East plan marks no wheelchair entrance here.',
);
walk(
  'marunouchi-forecourt-north',
  marunouchiForecourt,
  marunouchiNorthLobby,
  true,
  {},
  'The JR East plan marks a wheelchair entrance beside the doors.',
);
entrance(
  'marunouchi-south-exit',
  marunouchiSouthLobby,
  names('丸の内南口', 'Marunouchi South Exit', '丸之内南口'),
  -30,
  -54.5,
);
entrance(
  'marunouchi-central-exit',
  marunouchiCentralLobby,
  names('丸の内中央口', 'Marunouchi Central Exit', '丸之内中央口'),
  -2,
  -54.5,
);
entrance(
  'marunouchi-north-exit',
  marunouchiNorthLobby,
  names('丸の内北口', 'Marunouchi North Exit', '丸之内北口'),
  30,
  -54.5,
);

/* 1F, passages under the tracks and Yaesu side */
export const northFreePassage = area(
  'north-free-passage',
  '1F',
  'unpaid',
  'passage',
  names('北自由通路', 'Northern Free Passage', '北自由通道'),
  [37, -44, 43, 47],
);
export const yaesuConcourse = area(
  'yaesu-concourse',
  '1F',
  'unpaid',
  'concourse',
  names(
    '八重洲口 1階（東京駅一番街）',
    'Yaesu 1F (First Avenue Tokyo Station)',
    '八重洲口 1F（东京站一番街）',
  ),
  [-44, 47, 66, 58],
);
export const nihonbashiPassage = area(
  'yaekita-passage',
  '1F',
  'unpaid',
  'passage',
  names('八重北食堂 通路', 'Yaekita Shokudo passage', '八重北食堂 通道'),
  [43, 22, 66, 31],
);
export const nihonbashiLobby = area(
  'nihonbashi-lobby',
  '1F',
  'unpaid',
  'concourse',
  names('日本橋口 改札外', 'Nihonbashi Exit hall', '日本桥口 检票口外'),
  [66, 8, 74, 58],
);
walk('marunouchi-north-free-passage', marunouchiNorthLobby, northFreePassage, null, {}, drawnFlat);
walk('north-free-passage-yaesu', northFreePassage, yaesuConcourse, null, {}, drawnFlat);
walk('north-free-passage-yaekita', northFreePassage, nihonbashiPassage, null, {}, drawnFlat);
walk('yaekita-nihonbashi', nihonbashiPassage, nihonbashiLobby, null, {}, drawnFlat);
walk('yaesu-nihonbashi', yaesuConcourse, nihonbashiLobby, null, {}, drawnFlat);
entrance(
  'yaesu-south-exit',
  yaesuConcourse,
  names('八重洲南口', 'Yaesu South Exit', '八重洲南口'),
  -36,
  56.5,
);
entrance(
  'yaesu-central-exit',
  yaesuConcourse,
  names('八重洲中央口', 'Yaesu Central Exit', '八重洲中央口'),
  -2,
  56.5,
);
entrance(
  'yaesu-north-exit',
  yaesuConcourse,
  names('八重洲北口', 'Yaesu North Exit', '八重洲北口'),
  30,
  56.5,
);
entrance(
  'nihonbashi-exit',
  nihonbashiLobby,
  names('日本橋口', 'Nihonbashi Exit', '日本桥口'),
  72.5,
  20,
);

/* B1F */
export const marunouchiUnderground = area(
  'marunouchi-underground',
  'B1F',
  'unpaid',
  'concourse',
  names('丸の内地下 改札外', 'Marunouchi underground concourse', '丸之内地下 检票口外'),
  [-44, -76, 40, -56],
);
export const northUnderpass = area(
  'north-underpass',
  'B1F',
  'unpaid',
  'passage',
  names('北地下自由通路', 'Northern Underpass', '北地下自由通道'),
  [28, -55, 36, 32],
);
export const yaesuUnderground = area(
  'yaesu-underground',
  'B1F',
  'unpaid',
  'concourse',
  names(
    '八重洲地下（東京駅一番街）',
    'Yaesu underground (First Avenue Tokyo Station)',
    '八重洲地下（东京站一番街）',
  ),
  [-44, 33, 60, 56],
);
const kurobei = area(
  'kurobei-yokocho',
  'B1F',
  'unpaid',
  'passage',
  names('黒塀横丁', 'Kurobei Yokocho', '黑塀横丁'),
  [37, 18, 60, 32],
);
export const yaesuTozaiPassage = area(
  'yaesu-tozai-passage',
  'B1F',
  'unpaid',
  'passage',
  names(
    '東西線大手町駅方面 八重洲側通路',
    'Yaesu passage to Otemachi (Tozai Line)',
    '往东西线大手町站 八重洲侧通道',
  ),
  [61, 8, 69, 50],
);
export const otemachiPassage = area(
  'marunouchi-otemachi-passage',
  'B1F',
  'unpaid',
  'passage',
  names('大手町駅方面 丸の内側通路', 'Marunouchi passage to Otemachi', '往大手町站 丸之内侧通道'),
  [41, -64, 66, -57],
);
walk(
  'marunouchi-north-underpass',
  marunouchiUnderground,
  northUnderpass,
  true,
  { ways: ['steps', 'elevator'] },
  'The floor changes height at this end. A lift beside the steps, printed 段差解消エレベーター by JR East, keeps the way step-free; both stay on B1F.',
);
walk('north-underpass-kurobei', northUnderpass, kurobei, null, {}, drawnFlat);
walk('north-underpass-yaesu', northUnderpass, yaesuUnderground, null, {}, drawnFlat);
walk('kurobei-yaesu', kurobei, yaesuUnderground, null, {}, drawnFlat);
walk('yaesu-tozai', yaesuUnderground, yaesuTozaiPassage, null, {}, drawnFlat);
walk('marunouchi-otemachi', marunouchiUnderground, otemachiPassage);

/* Between floors */
lift('marunouchi-lift-1', names('丸の内南口側 1号', 'Marunouchi South 1', '丸之内南口侧 1 号'), [
  [marunouchiUnderground, 'B1F', -38, -62],
  [marunouchiForecourt, '1F', -38, -62],
]);
lift('marunouchi-lift-3', names('丸の内北口側 3号', 'Marunouchi North 3', '丸之内北口侧 3 号'), [
  [marunouchiUnderground, 'B1F', 37, -62],
  [marunouchiForecourt, '1F', 37, -62],
]);
bank(
  'marunouchi-south-stairs',
  marunouchiUnderground,
  marunouchiForecourt,
  names('丸の内南口側 地上', 'Marunouchi South to street', '丸之内南口侧 地面'),
  [-25, -62],
  [-31, -62],
  ['stairs'],
);
bank(
  'marunouchi-north-stairs',
  marunouchiUnderground,
  marunouchiForecourt,
  names('丸の内北口側 地上', 'Marunouchi North to street', '丸之内北口侧 地面'),
  [24, -62],
  [30, -62],
  ['stairs'],
);
lift(
  'yaesu-south-lift',
  names('八重洲中央南口側', 'Yaesu Central South side', '八重洲中央南口侧'),
  [
    [yaesuUnderground, 'B1F', -18, 50],
    [yaesuConcourse, '1F', -18, 50],
  ],
);
lift(
  'yaesu-granroof-lift',
  names('グランルーフ側', 'GranRoof side', 'GranRoof 侧'),
  [
    [yaesuUnderground, 'B1F', -10, 54],
    [yaesuConcourse, '1F', -10, 54],
  ],
  { note: 'The car also stops at 2F, which leads to the GranRoof deck outside this model.' },
);
bank(
  'yaesu-south-stairs',
  yaesuUnderground,
  yaesuConcourse,
  names('八重洲南口側 地下', 'Yaesu South underground', '八重洲南口侧 地下'),
  [-27, 53],
  [-33, 53],
  ['stairs', 'escalator'],
);
bank(
  'yaesu-central-stairs',
  yaesuUnderground,
  yaesuConcourse,
  names('八重洲中央口側 地下', 'Yaesu Central underground', '八重洲中央口侧 地下'),
  [3, 53],
  [9, 53],
  ['stairs', 'escalator'],
);
bank(
  'yaesu-north-stairs',
  yaesuUnderground,
  yaesuConcourse,
  names('八重洲北口側 地下', 'Yaesu North underground', '八重洲北口侧 地下'),
  [42, 53],
  [48, 53],
  ['stairs', 'escalator'],
);
lift('yaekita-lift', names('グランスタ八重北', 'Gransta Yaekita', 'GRANSTA 八重北'), [
  [kurobei, 'B1F', 52, 27],
  [nihonbashiPassage, '1F', 52, 27],
]);
bank(
  'nihonbashi-stairs',
  yaesuTozaiPassage,
  nihonbashiLobby,
  names('日本橋口側 地下', 'Nihonbashi underground', '日本桥口侧 地下'),
  [63, 34],
  [69, 34],
  ['stairs'],
);

/* Keiyo Line side */
export const keiyoWestLobby = area(
  'keiyo-marunouchi-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names('京葉地下丸の内口 改札外', 'Keiyo Marunouchi Exit hall', '京叶地下丸之内口 检票口外'),
  [-114, -64, -88, -47],
);
export const keiyoEastLobby = area(
  'keiyo-yaesu-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names('京葉地下八重洲口 改札外', 'Keiyo Yaesu Exit hall', '京叶地下八重洲口 检票口外'),
  [-114, 11, -88, 27],
);
const keiyoSide = area(
  'keiyo-free-passage',
  'B2F',
  'unpaid',
  'passage',
  names('京葉地下 改札外通路', 'Keiyo passage outside the gates', '京叶地下 检票口外通道'),
  [-90, -47, -86, 11],
);
const artRoad = area(
  'marunouchi-free-passage',
  'B2F',
  'unpaid',
  'passage',
  names('丸の内自由通路', 'Marunouchi Free Passage', '丸之内自由通道'),
  [-88, -63, -45, -57],
);
const granAge = area(
  'granage',
  'B1F',
  'unpaid',
  'passage',
  names(
    'PCP丸の内・GRANAGE 地下1階',
    'Pacific Century Place / GRANAGE B1F',
    'PCP丸之内·GRANAGE B1F',
  ),
  [-92, 22, -45, 40],
  { manager: 'commercial' },
);
walk('keiyo-west-side', keiyoWestLobby, keiyoSide, null, {}, drawnFlat);
walk('keiyo-east-side', keiyoEastLobby, keiyoSide, null, {}, drawnFlat);
walk('keiyo-west-free-passage', keiyoWestLobby, artRoad, null, {}, drawnFlat);
walk(
  'granage-yaesu-underground',
  granAge,
  yaesuUnderground,
  null,
  {},
  'The JR East plan draws the shopping floors between the two without steps and marks no step-free line.',
);
bank(
  'marunouchi-free-passage-stairs',
  artRoad,
  marunouchiUnderground,
  names('丸の内自由通路 地下1階', 'Marunouchi Free Passage to B1F', '丸之内自由通道 B1F'),
  [-47, -60],
  [-41, -60],
  ['stairs'],
);
bank(
  'granage-stairs',
  keiyoEastLobby,
  granAge,
  names('PCP丸の内 地下1階', 'Pacific Century Place B1F', 'PCP丸之内 B1F'),
  [-91, 17],
  [-86, 24],
  ['stairs', 'escalator'],
);

/** A street exit is its own 1F place, so exits on different corners never look joined. */
function streetExit(
  slug: string,
  label: ReturnType<typeof names>,
  bounds: readonly [number, number, number, number],
) {
  return area(slug, '1F', 'unpaid', 'entrance', label, bounds, street);
}
const forum = streetExit(
  'tokyo-international-forum-exit',
  names('東京国際フォーラム方面', 'Tokyo International Forum exit', '东京国际论坛方向'),
  [-116, -76, -102, -66],
);
bank(
  'forum-exit',
  keiyoWestLobby,
  forum,
  names(
    '東京国際フォーラム方面 出口',
    'Tokyo International Forum way out',
    '东京国际论坛方向 出口',
  ),
  [-112, -61],
  [-112, -68.5],
  ['stairs', 'escalator'],
  ['B2F', '1F'],
);
// The lift stands beside the stairs; its street doors open onto the same corner.
const forumLiftHall = area(
  'forum-lift-hall',
  'B2F',
  'unpaid',
  'concourse',
  names('東京国際フォーラム方面 エレベーター前', 'Forum lift hall', '东京国际论坛方向 电梯前'),
  [-114, -74, -106, -64],
);
walk('keiyo-forum-lift-hall', keiyoWestLobby, forumLiftHall);
lift(
  'forum-lift',
  names('東京国際フォーラム方面', 'Tokyo International Forum side', '东京国际论坛方向'),
  [
    [forumLiftHall, 'B2F', -108, -71],
    [forum, '1F', -108, -71],
  ],
);
const nichome = streetExit(
  'marunouchi-2-chome-exit',
  names('丸の内二丁目方面', 'Marunouchi 2-chome exit', '丸之内二丁目方向'),
  [-96, -76, -86, -58],
);
bank(
  'nichome-exit',
  keiyoWestLobby,
  nichome,
  names('丸の内二丁目方面 出口', 'Marunouchi 2-chome way out', '丸之内二丁目方向 出口'),
  [-94, -61],
  [-94, -69],
  ['stairs', 'escalator'],
  ['B2F', '1F'],
);
lift('nichome-lift', names('丸の内二丁目方面', 'Marunouchi 2-chome side', '丸之内二丁目方向'), [
  [keiyoWestLobby, 'B2F', -90, -61],
  [nichome, '1F', -90, -61],
]);
const sanchomeWest = streetExit(
  'marunouchi-3-chome-west-exit',
  names(
    '丸の内三丁目方面（丸の内口側）',
    'Marunouchi 3-chome exit, west side',
    '丸之内三丁目方向（丸之内口侧）',
  ),
  [-126, -61, -117, -48],
);
bank(
  'sanchome-west-exit',
  keiyoWestLobby,
  sanchomeWest,
  names(
    '丸の内三丁目方面 西側出口',
    'Marunouchi 3-chome west way out',
    '丸之内三丁目方向 西侧出口',
  ),
  [-112, -53],
  [-120, -53],
  ['stairs', 'escalator'],
  ['B2F', '1F'],
);
const sanchomeEast = streetExit(
  'marunouchi-3-chome-east-exit',
  names(
    '丸の内三丁目方面（八重洲口側）',
    'Marunouchi 3-chome exit, east side',
    '丸之内三丁目方向（八重洲口侧）',
  ),
  [-126, 14, -117, 24],
);
bank(
  'sanchome-east-exit',
  keiyoEastLobby,
  sanchomeEast,
  names(
    '丸の内三丁目方面 東側出口',
    'Marunouchi 3-chome east way out',
    '丸之内三丁目方向 东侧出口',
  ),
  [-112, 19],
  [-120, 19],
  ['stairs'],
  ['B2F', '1F'],
);

/** Pavement no indoor plan covers. Added only where a public step-free way would otherwise be missing. */
export const streets = sector([jrMap.id, toeiMap.id, metroOtemachiMap.id, metroTokyoMap.id]);
export const marunouchiStreet = streets.area(
  'marunouchi-street',
  '1F',
  'unpaid',
  'passage',
  names('丸の内一丁目 歩道', 'Marunouchi 1-chome pavement', '丸之内一丁目 人行道'),
  [46, -110, 62, -50],
  street,
);
streets.walk(
  'forecourt-marunouchi-street',
  marunouchiForecourt,
  marunouchiStreet,
  null,
  {},
  'Toei sends passengers for the Marunouchi North Exit of JR to Exits D1 and D3 and on by street. Kerbs are not described.',
);
streets.walk(
  'forecourt-forum-exit',
  marunouchiForecourt,
  forum,
  null,
  { connection: 'inferred' },
  'Public pavement between the station plaza and the Tokyo International Forum. The JR East plan draws it only as far as Marunouchi 1-chome.',
);
