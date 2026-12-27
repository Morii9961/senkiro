import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, installed, sector, service, track } from './model.ts';
import {
  marunouchiStreet,
  marunouchiUnderground,
  otemachiPassage,
  yaesuTozaiPassage,
} from './public.ts';
import {
  accessGuide,
  metroAccess,
  metroOtemachiMap,
  metroTokyoMap,
  metroZh,
  names,
  toeiMap,
} from './sources.ts';

/** Marunouchi Line at Tokyo Station. */
export const metroTokyo = sector([metroTokyoMap.id, accessGuide.id], 'tokyo-metro-tokyo');
/** Four Tokyo Metro lines at Otemachi, joined inside the gates. */
export const metroOtemachi = sector(
  [metroOtemachiMap.id, metroAccess.id, metroZh.id, accessGuide.id],
  'tokyo-metro-otemachi',
);
/** Mita Line at Otemachi: separate gates, so every change to Tokyo Metro is outside them. */
export const toei = sector([toeiMap.id, accessGuide.id], 'toei-otemachi');

const marunouchi = {
  ogikubo: service(
    'tokyo-metro-marunouchi',
    names('荻窪・方南町方面', 'Toward Ogikubo and Honancho', '往荻洼、方南町'),
  ),
  ikebukuro: service('tokyo-metro-marunouchi', names('池袋方面', 'Toward Ikebukuro', '往池袋')),
};

function platform(
  owner: typeof metroTokyo,
  slug: string,
  floor: 'B4F' | 'B3F' | 'B2F' | 'B1F',
  zone: 'paid:tokyo-metro' | 'paid:toei',
  label: ReturnType<typeof names>,
  bounds: Bounds,
  tracks: PlatformTrack[],
) {
  const numbers = tracks.map(({ number }) => number).toSorted((a, b) => Number(a) - Number(b));
  return owner.area(
    slug,
    floor,
    zone,
    'platform',
    names(
      `${label.ja} ${numbers.join('・')}番のりば`,
      `${label.en} Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}`,
      `${label.zh} ${numbers.join('·')} 号站台`,
    ),
    bounds,
    { tracks },
  );
}

export const tokyoPlatform = platform(
  metroTokyo,
  'tokyo-metro-marunouchi-platform',
  'B2F',
  'paid:tokyo-metro',
  names('丸ノ内線 東京駅', 'Marunouchi Line, Tokyo', '丸之内线 东京站'),
  [-26, -88, 30, -83],
  [
    track('2', 'z-', [marunouchi.ikebukuro], installed()),
    track('1', 'z+', [marunouchi.ogikubo], installed()),
  ],
);

export const mitaPlatform = platform(
  toei,
  'toei-mita-platform',
  'B2F',
  'paid:toei',
  names('都営三田線 大手町駅', 'Toei Mita Line, Otemachi', '都营三田线 大手町站'),
  [28, -108, 74, -104],
  [
    track(
      '2',
      'z-',
      [
        service(
          'toei-mita',
          names(
            '神保町・西高島平方面',
            'Toward Jimbocho and Nishi-Takashimadaira',
            '往神保町、西高岛平',
          ),
        ),
      ],
      installed(),
    ),
    track(
      '1',
      'z+',
      [
        service(
          'toei-mita',
          names('日比谷・目黒方面', 'Toward Hibiya and Meguro', '往日比谷、目黑'),
        ),
      ],
      installed(),
    ),
  ],
);
export const chiyodaPlatform = platform(
  metroOtemachi,
  'tokyo-metro-chiyoda-platform',
  'B2F',
  'paid:tokyo-metro',
  names('千代田線 大手町駅', 'Chiyoda Line, Otemachi', '千代田线 大手町站'),
  [98, -108, 148, -104],
  [
    track(
      '6',
      'z-',
      [
        service(
          'tokyo-metro-chiyoda',
          names(
            '北綾瀬・我孫子・取手方面',
            'Toward Kita-Ayase, Abiko and Toride',
            '往北绫濑、我孙子、取手',
          ),
        ),
      ],
      installed('2019-02'),
    ),
    track(
      '5',
      'z+',
      [
        service(
          'tokyo-metro-chiyoda',
          names(
            '代々木上原・伊勢原方面',
            'Toward Yoyogi-Uehara and Isehara',
            '往代代木上原、伊势原',
          ),
        ),
      ],
      installed('2019-02'),
    ),
  ],
);
export const tozaiPlatform = platform(
  metroOtemachi,
  'tokyo-metro-tozai-platform',
  'B3F',
  'paid:tokyo-metro',
  names('東西線 大手町駅', 'Tozai Line, Otemachi', '东西线 大手町站'),
  [82, -97, 86, 0],
  [
    track(
      '4',
      'x-',
      [
        service(
          'tokyo-metro-tozai',
          names('中野・三鷹方面', 'Toward Nakano and Mitaka', '往中野、三鹰'),
        ),
      ],
      installed('2020-06'),
    ),
    track(
      '3',
      'x+',
      [
        service(
          'tokyo-metro-tozai',
          names(
            '西船橋・津田沼・東葉勝田台方面',
            'Toward Nishi-Funabashi, Tsudanuma and Toyo-Katsutadai',
            '往西船桥、津田沼、东叶胜田台',
          ),
        ),
      ],
      installed('2020-06'),
    ),
  ],
);
export const hanzomonPlatform = platform(
  metroOtemachi,
  'tokyo-metro-hanzomon-platform',
  'B4F',
  'paid:tokyo-metro',
  names('半蔵門線 大手町駅', 'Hanzomon Line, Otemachi', '半藏门线 大手町站'),
  [126, -99, 130, -20],
  [
    track(
      '7',
      'x-',
      [
        service(
          'tokyo-metro-hanzomon',
          names(
            '渋谷・長津田・中央林間方面',
            'Toward Shibuya, Nagatsuta and Chuo-Rinkan',
            '往涩谷、长津田、中央林间',
          ),
        ),
      ],
      installed('2020-02'),
    ),
    track(
      '8',
      'x+',
      [
        service(
          'tokyo-metro-hanzomon',
          names(
            '押上・久喜・南栗橋方面',
            'Toward Oshiage, Kuki and Minami-Kurihashi',
            '往押上、久喜、南栗桥',
          ),
        ),
      ],
      installed('2020-02'),
    ),
  ],
);
/** Two side platforms with both tracks between them. */
export const marunouchiPlatforms = {
  '1': platform(
    metroOtemachi,
    'tokyo-metro-marunouchi-platform-1',
    'B1F',
    'paid:tokyo-metro',
    names('丸ノ内線 大手町駅', 'Marunouchi Line, Otemachi', '丸之内线 大手町站'),
    [112, -14, 152, -10],
    [track('1', 'z-', [marunouchi.ogikubo], installed())],
  ),
  '2': platform(
    metroOtemachi,
    'tokyo-metro-marunouchi-platform-2',
    'B1F',
    'paid:tokyo-metro',
    names('丸ノ内線 大手町駅', 'Marunouchi Line, Otemachi', '丸之内线 大手町站'),
    [112, -24, 152, -20],
    [track('2', 'z+', [marunouchi.ikebukuro], installed())],
  ),
};

const both = ['stairs', 'escalator'] as const;
const upOnly = {
  kind: 'escalator',
  direction: 'forward',
  note: 'Tokyo Metro lists this escalator as running up only.',
} as const;
const stairsAndUp = ['stairs', upOnly] as const;
type Label = ReturnType<typeof names>;
const street = { manager: 'public-road' } as const;

/* ---- Tokyo Station, Marunouchi Line ---- */
const metroCentral = metroTokyo.area(
  'tokyo-metro-tokyo-central-hall',
  'B1F',
  'paid:tokyo-metro',
  'concourse',
  names(
    '丸ノ内線 東京駅 中央改札内',
    'Marunouchi Line Tokyo, Central Gate hall',
    '丸之内线 东京站 中央检票口内',
  ),
  [-24, -92, 6, -78],
);
const metroNorth = metroTokyo.area(
  'tokyo-metro-tokyo-north-hall',
  'B1F',
  'paid:tokyo-metro',
  'concourse',
  names(
    '丸ノ内線 東京駅 北改札内',
    'Marunouchi Line Tokyo, North Gate hall',
    '丸之内线 东京站 北检票口内',
  ),
  [13, -92, 28, -78],
);
metroTokyo.gate(
  'tokyo-metro-tokyo-central-gate',
  marunouchiUnderground,
  metroCentral,
  names(
    '東京メトロ 東京駅 中央改札',
    'Tokyo Metro Tokyo Station Central Gate',
    '东京地铁 东京站 中央检票口',
  ),
  { x: -6, z: -77 },
  true,
);
metroTokyo.gate(
  'tokyo-metro-tokyo-north-gate',
  marunouchiUnderground,
  metroNorth,
  names(
    '東京メトロ 東京駅 北改札',
    'Tokyo Metro Tokyo Station North Gate',
    '东京地铁 东京站 北检票口',
  ),
  { x: 21, z: -77 },
  null,
  { note: 'Only stairs lead from this gate to the platform.' },
);
for (const [slug, hall, side, low, high, kinds] of [
  [
    'south',
    metroCentral,
    names('中央改札 南側', 'Central Gate, south side', '中央检票口 南侧'),
    -22,
    -14.5,
    both,
  ],
  [
    'centre',
    metroCentral,
    names('中央改札 北側', 'Central Gate, north side', '中央检票口 北侧'),
    9,
    2.5,
    ['stairs'],
  ],
  ['north', metroNorth, names('北改札', 'North Gate', '北检票口'), 24, 17.5, ['stairs']],
] as const) {
  metroTokyo.bank(
    `tokyo-metro-tokyo-${slug}`,
    tokyoPlatform,
    hall,
    names(
      `丸ノ内線 東京駅 ${side.ja}`,
      `Marunouchi Line Tokyo ${side.en}`,
      `丸之内线 东京站 ${side.zh}`,
    ),
    [low, -85.5],
    [high, -85.5],
    kinds,
  );
}
metroTokyo.lift(
  'tokyo-metro-tokyo-lift',
  names('丸ノ内線 東京駅 ホーム', 'Marunouchi Line Tokyo platform', '丸之内线 东京站 站台'),
  [
    [tokyoPlatform, 'B2F', -6, -85.5],
    [metroCentral, 'B1F', -6, -85.5],
  ],
);

/** A street exit is its own 1F place, so exits on different corners never look joined. */
function exit(owner: typeof metroTokyo, slug: string, label: Label, bounds: Bounds) {
  return owner.area(slug, '1F', 'unpaid', 'entrance', label, bounds, street);
}
const oazoExit = exit(
  metroTokyo,
  'marunouchi-oazo-exit',
  names('M10 出口（丸の内オアゾ）', 'Exit M10 (Marunouchi OAZO)', 'M10 进出口（丸之内 OAZO）'),
  [31, -76, 37, -70],
);
metroTokyo.lift(
  'marunouchi-oazo-lift',
  names('M10 出口', 'Exit M10', 'M10 进出口'),
  [
    [marunouchiUnderground, 'B1F', 34, -73],
    [oazoExit, '1F', 34, -73],
  ],
  { hoursNote: '05:10–last train JST' },
);
const marubiruExit = exit(
  metroTokyo,
  'marubiru-lift-exit',
  names(
    'エレベーター専用出口（丸ビル方面）',
    'Lift-only exit (Marunouchi Building side)',
    '电梯专用口（丸之内大厦方向）',
  ),
  [-37, -76, -31, -70],
);
metroTokyo.lift(
  'marubiru-lift',
  names('丸ビル方面', 'Marunouchi Building side', '丸之内大厦方向'),
  [
    [marunouchiUnderground, 'B1F', -34, -73],
    [marubiruExit, '1F', -34, -73],
  ],
  { hoursNote: 'First train–24:00 JST' },
);

/* ---- Otemachi, public passages ---- */
const open = metroOtemachi;
const passage = (
  slug: string,
  floor: 'B2F' | 'B1F',
  kind: 'concourse' | 'passage',
  label: Label,
  bounds: Bounds,
) => open.area(`otemachi-${slug}`, floor, 'unpaid', kind, label, bounds);
export const dPassage = toei.area(
  'otemachi-passage-d',
  'B1F',
  'unpaid',
  'passage',
  names('大手町 D出口方面 通路', 'Otemachi passage to Exits D', '大手町 D 进出口方向 通道'),
  [22, -118, 76, -113],
);
const cPassage = passage(
  'passage-c',
  'B1F',
  'passage',
  names('大手町 C出口方面 通路', 'Otemachi passage to Exits C', '大手町 C 进出口方向 通道'),
  [77, -118, 150, -113],
);
const crossing = passage(
  'passage-c-e',
  'B1F',
  'passage',
  names(
    '大手町 C・E出口 連絡通路',
    'Otemachi passage between Exits C and E',
    '大手町 C·E 进出口 连接通道',
  ),
  [127, -112, 137, -96],
);
const ePassage = passage(
  'passage-e',
  'B1F',
  'passage',
  names('大手町 E出口方面 通路', 'Otemachi passage to Exits E', '大手町 E 进出口方向 通道'),
  [137, -95, 145, -28],
);
const nichomePassage = passage(
  'passage-2-chome',
  'B1F',
  'passage',
  names(
    '大手町二丁目方面改札 連絡通路',
    'Otemachi passage to the 2-chome Gate',
    '大手町二丁目方向检票口 连接通道',
  ),
  [112, -66, 136, -57],
);
const aLobby = passage(
  'lobby-a',
  'B1F',
  'concourse',
  names('大手町二丁目方面改札 改札外', 'Otemachi 2-chome Gate lobby', '大手町二丁目方向检票口外'),
  [100, -66, 111, 2],
);
const upperPassage = passage(
  'passage-tozai-marunouchi',
  'B1F',
  'passage',
  names(
    '東西線・丸ノ内線 連絡通路',
    'Tozai–Marunouchi connecting passage',
    '东西线·丸之内线 连接通道',
  ),
  [68, -78, 99, -67],
);
const westLobby = passage(
  'lobby-west',
  'B2F',
  'concourse',
  names('東西線 西改札 改札外', 'Tozai Line West Gate lobby', '东西线 西检票口外'),
  [66, -95, 77, -62],
);
const westArm = passage(
  'lobby-west-c14',
  'B2F',
  'passage',
  names(
    '東西線 西改札 C出口側 通路',
    'Tozai Line West Gate passage toward Exits C',
    '东西线 西检票口 C 进出口侧 通道',
  ),
  [76, -118, 92, -96],
);
const steps = passage(
  'passage-west-central',
  'B2F',
  'passage',
  names(
    '東西線 西改札・中央改札 連絡通路',
    'Tozai Line passage between the West and Central gates',
    '东西线 西检票口·中央检票口 连接通道',
  ),
  [66, -61, 77, -53],
);
const centralLobby = passage(
  'lobby-central',
  'B2F',
  'concourse',
  names('東西線 中央改札 改札外', 'Tozai Line Central Gate lobby', '东西线 中央检票口外'),
  [66, -52, 77, -30],
);
const eastLobby = passage(
  'lobby-east',
  'B2F',
  'concourse',
  names('東西線 東改札 改札外', 'Tozai Line East Gate lobby', '东西线 东检票口外'),
  [62, -29, 77, 6],
);
const eastPassage = passage(
  'passage-east-jr',
  'B1F',
  'passage',
  names(
    '東西線 東改札・JR線 連絡通路',
    'Tozai Line East Gate passage to JR',
    '东西线 东检票口·JR线 连接通道',
  ),
  [58, -56, 66, -4],
);
const kamakurabashiLobby = passage(
  'lobby-kamakurabashi',
  'B1F',
  'concourse',
  names('鎌倉橋方面改札 改札外', 'Kamakurabashi Gate lobby', '镰仓桥方向检票口外'),
  [163, -24, 170, -10],
);

open.walk(
  'otemachi-d-c',
  dPassage,
  cPassage,
  null,
  {},
  'Both operators draw one level passage from Exit D1 to the Chiyoda Line gates. Neither prints a step-free line on the part between Exit D6 and Exit C14.',
);
open.walk('otemachi-c-crossing', cPassage, crossing);
open.walk('otemachi-crossing-e', crossing, ePassage);
open.walk('otemachi-e-2-chome', ePassage, nichomePassage);
open.walk(
  'otemachi-2-chome-lobby',
  nichomePassage,
  aLobby,
  false,
  { ways: ['steps'] },
  'A few steps. A stair lift operated by staff runs beside them.',
);
open.walk(
  'otemachi-upper-lobby',
  upperPassage,
  aLobby,
  false,
  { ways: ['steps', 'escalator'] },
  'Stairs and an escalator lead up to the lobby. Both ends are counted as B1F.',
);
open.walk(
  'otemachi-west-arm',
  westArm,
  westLobby,
  null,
  {},
  'The plan draws lift C14 down to this floor, but its step-free line ends at B1F, and an older notice says the Tozai Line cannot be reached this way without steps.',
);
open.walk(
  'otemachi-west-steps',
  westLobby,
  steps,
  false,
  { ways: ['steps'] },
  'Steps at both ends of this passage.',
);
open.walk(
  'otemachi-steps-central',
  steps,
  centralLobby,
  false,
  { ways: ['steps'] },
  'Steps at both ends of this passage.',
);
open.walk('otemachi-central-east', centralLobby, eastLobby);
open.walk(
  'otemachi-east-jr',
  eastPassage,
  otemachiPassage,
  true,
  {},
  'Signed 東京メトロ東西線大手町駅へ by JR East and JR線へ by Tokyo Metro. Tokyo Metro lists a lift between the East Gate and the Marunouchi side of JR Tokyo Station.',
);
open.bank(
  'otemachi-west-c',
  westArm,
  cPassage,
  names(
    '東西線 西改札・C出口方面',
    'Tozai Line West Gate to Exits C',
    '东西线 西检票口·C 进出口方向',
  ),
  [89, -107],
  [89, -114.5],
  both,
);
open.bank(
  'otemachi-west-marunouchi',
  westLobby,
  upperPassage,
  names(
    '東西線 西改札・丸ノ内線方面',
    'Tozai Line West Gate to the Marunouchi Line',
    '东西线 西检票口·丸之内线方向',
  ),
  [75, -70],
  [81, -70],
  both,
);
open.lift(
  'otemachi-west-marunouchi-lift',
  names(
    '東西線 西改札・丸ノ内線方面',
    'Tozai Line West Gate to the Marunouchi Line',
    '东西线 西检票口·丸之内线方向',
  ),
  [
    [westLobby, 'B2F', 71, -74],
    [upperPassage, 'B1F', 71, -74],
  ],
);
open.bank(
  'otemachi-east-jr-marunouchi',
  eastLobby,
  eastPassage,
  names(
    '東西線 東改札・JR 丸の内側',
    'Tozai Line East Gate to JR, Marunouchi side',
    '东西线 东检票口·JR 丸之内侧',
  ),
  [70, -12],
  [64, -12],
  both,
);
open.lift(
  'otemachi-east-jr-marunouchi-lift',
  names(
    '東西線 東改札・JR 丸の内側',
    'Tozai Line East Gate to JR, Marunouchi side',
    '东西线 东检票口·JR 丸之内侧',
  ),
  [
    [eastLobby, 'B2F', 64, -20],
    [eastPassage, 'B1F', 64, -20],
  ],
);
open.bank(
  'otemachi-east-jr-yaesu',
  eastLobby,
  yaesuTozaiPassage,
  names(
    '東西線 東改札・JR 八重洲側',
    'Tozai Line East Gate to JR, Yaesu side',
    '东西线 东检票口·JR 八重洲侧',
  ),
  [66, 1],
  [66, 9.5],
  stairsAndUp,
);

/* ---- Otemachi, gate halls of Tokyo Metro ---- */
const paidArea = (
  slug: string,
  floor: 'B3F' | 'B2F' | 'B1F',
  label: Label,
  bounds: Bounds,
  kind: 'concourse' | 'passage' = 'concourse',
) => open.area(`otemachi-${slug}`, floor, 'paid:tokyo-metro', kind, label, bounds);
const tozaiWest = paidArea(
  'tozai-west-hall',
  'B2F',
  names('東西線 西改札内', 'Tozai Line West Gate hall', '东西线 西检票口内'),
  [78, -95, 90, -66],
);
const tozaiCentral = paidArea(
  'tozai-central-hall',
  'B2F',
  names('東西線 中央改札内', 'Tozai Line Central Gate hall', '东西线 中央检票口内'),
  [78, -50, 90, -36],
);
const tozaiEast = paidArea(
  'tozai-east-hall',
  'B2F',
  names('東西線 東改札内', 'Tozai Line East Gate hall', '东西线 东检票口内'),
  [78, -18, 90, -2],
);
const paidPassage = paidArea(
  'chiyoda-tozai-passage',
  'B1F',
  names(
    '千代田線・東西線 改札内連絡通路',
    'Chiyoda–Tozai passage inside the gates',
    '千代田线·东西线 检票口内连接通道',
  ),
  [78, -99, 95, -82],
  'passage',
);
const otemon = paidArea(
  'otemon-hall',
  'B1F',
  names('大手門方面改札内', 'Otemon Gate hall', '大手门方向检票口内'),
  [96, -112, 106, -97],
);
const hibiya = paidArea(
  'hibiya-dori-hall',
  'B1F',
  names('日比谷通り方面改札内', 'Hibiya-dori Avenue Gate hall', '日比谷街方向检票口内'),
  [109, -112, 126, -97],
);
const kandabashi = paidArea(
  'kandabashi-hall',
  'B1F',
  names('神田橋方面改札内', 'Kandabashi Gate hall', '神田桥方向检票口内'),
  [139, -112, 148, -97],
);
const kokyo = paidArea(
  'kokyo-hall',
  'B1F',
  names('皇居方面改札内', 'Kokyo Gate hall', '皇居方向检票口内'),
  [119, -93, 136, -77],
);
const sankei = paidArea(
  'sankei-hall',
  'B1F',
  names(
    'サンケイ前交差点方面改札内',
    'Sankei-mae Intersection Gate hall',
    '产经前交叉路口方向检票口内',
  ),
  [113, -54, 136, -26],
);
const nichome = paidArea(
  '2-chome-hall',
  'B1F',
  names('大手町二丁目方面改札内', 'Otemachi 2-chome Gate hall', '大手町二丁目方向检票口内'),
  [112, -8, 124, 2],
);
const kamakurabashi = paidArea(
  'kamakurabashi-hall',
  'B1F',
  names('鎌倉橋方面改札内', 'Kamakurabashi Gate hall', '镰仓桥方向检票口内'),
  [153, -24, 162, -10],
);
const hanzomonWest = paidArea(
  'hanzomon-west-hall',
  'B3F',
  names(
    '半蔵門線 千代田線側 コンコース',
    'Hanzomon Line concourse, Chiyoda side',
    '半藏门线 千代田线侧 大厅',
  ),
  [119, -101, 136, -62],
);
const hanzomonEast = paidArea(
  'hanzomon-east-hall',
  'B2F',
  names(
    '半蔵門線 丸ノ内線側 コンコース',
    'Hanzomon Line concourse, Marunouchi side',
    '半藏门线 丸之内线侧 大厅',
  ),
  [119, -58, 136, -28],
);
const hanzomonTransfer = paidArea(
  'hanzomon-marunouchi-passage',
  'B2F',
  names(
    '半蔵門線・丸ノ内線 改札内連絡通路',
    'Hanzomon–Marunouchi passage inside the gates',
    '半藏门线·丸之内线 检票口内连接通道',
  ),
  [119, -27, 136, -7],
  'passage',
);

open.walk(
  'otemachi-otemon-passage',
  otemon,
  paidPassage,
  true,
  { ways: ['steps', 'escalator', 'elevator'] },
  'A short flight of stairs, two escalators and a lift join the two. Both ends are marked B1F.',
);
open.walk('otemachi-hanzomon-transfer', hanzomonEast, hanzomonTransfer);
open.walk(
  'otemachi-sankei-platform-2',
  sankei,
  marunouchiPlatforms['2'],
  true,
  { ways: ['ramp'] },
  'Tokyo Metro draws a step-free line down a slope. Both ends are counted as B1F.',
);
open.walk(
  'otemachi-2-chome-platform-1',
  nichome,
  marunouchiPlatforms['1'],
  true,
  { ways: ['steps', 'escalator', 'elevator'] },
  'Stairs, an escalator and a lift lead half a floor down. Both ends are counted as B1F.',
);
open.walk(
  'otemachi-2-chome-platform-2',
  nichome,
  marunouchiPlatforms['2'],
  false,
  { ways: ['steps', 'escalator'] },
  'Stairs and an escalator lead half a floor down. The lift serves platform 1 only.',
);
open.walk(
  'otemachi-kamakurabashi-platform-1',
  kamakurabashi,
  marunouchiPlatforms['1'],
  false,
  { ways: ['steps'] },
  'Stairs only.',
);
open.walk(
  'otemachi-kamakurabashi-platform-2',
  kamakurabashi,
  marunouchiPlatforms['2'],
  false,
  { ways: ['steps'] },
  'Stairs only.',
);

const stairsBeyond = 'No lift reaches the platforms from this gate.';
for (const [slug, outside, hall, ja, en, zh, x, z, stepFree, note] of [
  ['tozai-west', westLobby, tozaiWest, '西改札', 'West Gate', '西检票口', 77.5, -91, true, null],
  [
    'tozai-west-naka-dori',
    westLobby,
    tozaiWest,
    '西改札（丸の内仲通り）',
    'West Gate (Marunouchi Naka-dori)',
    '西检票口（丸之内仲通）',
    77.5,
    -82,
    true,
    null,
  ],
  [
    'tozai-west-crossing',
    westLobby,
    tozaiWest,
    '西改札（大手町駅前交差点）',
    'West Gate (Otemachi Ekimae crossing)',
    '西检票口（大手町站前交叉路口）',
    77.5,
    -68,
    true,
    null,
  ],
  [
    'tozai-central',
    centralLobby,
    tozaiCentral,
    '中央改札',
    'Central Gate',
    '中央检票口',
    77.5,
    -43,
    true,
    null,
  ],
  [
    'tozai-east',
    eastLobby,
    tozaiEast,
    '東改札',
    'East Gate',
    '东检票口',
    77.5,
    -8,
    null,
    stairsBeyond,
  ],
  [
    'otemon',
    cPassage,
    otemon,
    '大手門方面改札',
    'Otemon Gate',
    '大手门方向检票口',
    101,
    -112.5,
    true,
    null,
  ],
  [
    'hibiya-dori',
    cPassage,
    hibiya,
    '日比谷通り方面改札',
    'Hibiya-dori Avenue Gate',
    '日比谷街方向检票口',
    114,
    -112.5,
    true,
    null,
  ],
  [
    'hibiya-dori-east',
    crossing,
    hibiya,
    '日比谷通り方面改札（東側）',
    'Hibiya-dori Avenue Gate (east side)',
    '日比谷街方向检票口（东侧）',
    126.5,
    -103,
    true,
    null,
  ],
  [
    'kandabashi',
    cPassage,
    kandabashi,
    '神田橋方面改札',
    'Kandabashi Gate',
    '神田桥方向检票口',
    143,
    -112.5,
    null,
    stairsBeyond,
  ],
  [
    'kokyo',
    ePassage,
    kokyo,
    '皇居方面改札',
    'Kokyo Gate',
    '皇居方向检票口',
    136.5,
    -85,
    true,
    null,
  ],
  [
    'sankei',
    ePassage,
    sankei,
    'サンケイ前交差点方面改札',
    'Sankei-mae Intersection Gate',
    '产经前交叉路口方向检票口',
    136.5,
    -45,
    true,
    null,
  ],
  [
    '2-chome',
    aLobby,
    nichome,
    '大手町二丁目方面改札',
    'Otemachi 2-chome Gate',
    '大手町二丁目方向检票口',
    111.5,
    -3,
    true,
    null,
  ],
  [
    'kamakurabashi',
    kamakurabashiLobby,
    kamakurabashi,
    '鎌倉橋方面改札',
    'Kamakurabashi Gate',
    '镰仓桥方向检票口',
    162.5,
    -17,
    null,
    stairsBeyond,
  ],
] as const) {
  open.gate(
    `otemachi-${slug}-gate`,
    outside,
    hall,
    names(`東京メトロ ${ja}`, `Tokyo Metro ${en}`, `东京地铁 ${zh}`),
    { x, z },
    stepFree,
    note ? { note } : {},
  );
}

/* ---- Otemachi, between floors inside the Tokyo Metro gates ---- */
const [p1, p2] = [marunouchiPlatforms['1'], marunouchiPlatforms['2']];
type Way = readonly [
  slug: string,
  lower: typeof tozaiWest,
  upper: typeof tozaiWest,
  label: Label,
  low: readonly [number, number],
  high: readonly [number, number],
  kinds: typeof stairsAndUp | readonly ('stairs' | 'escalator')[],
  span?: ['B4F' | 'B3F', 'B2F' | 'B1F'],
];
const ways: readonly Way[] = [
  [
    'tozai-west-a',
    tozaiPlatform,
    tozaiWest,
    names('東西線 西改札 中野寄り', 'Tozai Line West Gate, Nakano end', '东西线 西检票口 近中野侧'),
    [84, -95],
    [84, -88],
    stairsAndUp,
  ],
  [
    'tozai-west-b',
    tozaiPlatform,
    tozaiWest,
    names('東西線 西改札 中央寄り', 'Tozai Line West Gate, centre', '东西线 西检票口 近中央'),
    [84, -62],
    [84, -69],
    stairsAndUp,
  ],
  [
    'tozai-central',
    tozaiPlatform,
    tozaiCentral,
    names('東西線 中央改札', 'Tozai Line Central Gate', '东西线 中央检票口'),
    [84, -55],
    [84, -48],
    stairsAndUp,
  ],
  [
    'tozai-east',
    tozaiPlatform,
    tozaiEast,
    names('東西線 東改札', 'Tozai Line East Gate', '东西线 东检票口'),
    [84, -23],
    [84, -16],
    both,
  ],
  [
    'paid-passage-a',
    tozaiWest,
    paidPassage,
    names('千代田線・東西線 のりかえ 1', 'Chiyoda–Tozai transfer way 1', '千代田线·东西线 换乘 1'),
    [88, -84],
    [88, -91],
    both,
  ],
  [
    'paid-passage-b',
    tozaiWest,
    paidPassage,
    names('千代田線・東西線 のりかえ 2', 'Chiyoda–Tozai transfer way 2', '千代田线·东西线 换乘 2'),
    [80, -91],
    [80, -97],
    both,
  ],
  [
    'chiyoda-otemon',
    chiyodaPlatform,
    otemon,
    names('千代田線 大手門方面改札', 'Chiyoda Line Otemon Gate', '千代田线 大手门方向检票口'),
    [107, -106],
    [101, -106],
    stairsAndUp,
  ],
  [
    'chiyoda-hibiya-a',
    chiyodaPlatform,
    hibiya,
    names(
      '千代田線 日比谷通り方面改札 代々木上原寄り',
      'Chiyoda Line Hibiya-dori Avenue Gate, Yoyogi-Uehara side',
      '千代田线 日比谷街方向检票口 近代代木上原侧',
    ),
    [109.5, -106],
    [114, -106],
    stairsAndUp,
  ],
  [
    'chiyoda-hibiya-b',
    chiyodaPlatform,
    hibiya,
    names(
      '千代田線 日比谷通り方面改札 綾瀬寄り',
      'Chiyoda Line Hibiya-dori Avenue Gate, Ayase side',
      '千代田线 日比谷街方向检票口 近绫濑侧',
    ),
    [127.5, -107],
    [122, -107],
    stairsAndUp,
  ],
  [
    'chiyoda-kandabashi',
    chiyodaPlatform,
    kandabashi,
    names('千代田線 神田橋方面改札', 'Chiyoda Line Kandabashi Gate', '千代田线 神田桥方向检票口'),
    [136, -106],
    [142, -106],
    stairsAndUp,
  ],
  [
    'chiyoda-hanzomon-a',
    hanzomonWest,
    chiyodaPlatform,
    names(
      '千代田線・半蔵門線 のりかえ 1',
      'Chiyoda–Hanzomon transfer way 1',
      '千代田线·半藏门线 换乘 1',
    ),
    [123, -98],
    [123, -105],
    ['escalator'],
  ],
  [
    'chiyoda-hanzomon-b',
    hanzomonWest,
    chiyodaPlatform,
    names(
      '千代田線・半蔵門線 のりかえ 2',
      'Chiyoda–Hanzomon transfer way 2',
      '千代田线·半藏门线 换乘 2',
    ),
    [132, -98],
    [132, -105],
    stairsAndUp,
  ],
  [
    'hanzomon-west-a',
    hanzomonPlatform,
    hanzomonWest,
    names('半蔵門線 渋谷寄り', 'Hanzomon Line, Shibuya end', '半藏门线 近涩谷侧'),
    [128, -87],
    [128, -93],
    both,
  ],
  [
    'hanzomon-west-b',
    hanzomonPlatform,
    hanzomonWest,
    names('半蔵門線 中央', 'Hanzomon Line, centre', '半藏门线 中央'),
    [128, -75],
    [128, -82],
    both,
  ],
  [
    'hanzomon-kokyo',
    hanzomonWest,
    kokyo,
    names(
      '半蔵門線 皇居方面改札 コンコース',
      'Hanzomon Line concourse to the Kokyo Gate',
      '半藏门线 大厅至皇居方向检票口',
    ),
    [122, -72],
    [122, -80],
    ['stairs'],
    ['B3F', 'B1F'],
  ],
  [
    'hanzomon-kokyo-platform',
    hanzomonPlatform,
    kokyo,
    names(
      '半蔵門線 皇居方面改札 ホーム',
      'Hanzomon Line platform to the Kokyo Gate',
      '半藏门线 站台至皇居方向检票口',
    ),
    [128, -66],
    [128, -78],
    both,
    ['B4F', 'B1F'],
  ],
  [
    'hanzomon-sankei',
    hanzomonPlatform,
    sankei,
    names(
      '半蔵門線 サンケイ前交差点方面改札',
      'Hanzomon Line Sankei-mae Intersection Gate',
      '半藏门线 产经前交叉路口方向检票口',
    ),
    [128, -62],
    [128, -51],
    both,
    ['B4F', 'B1F'],
  ],
  [
    'hanzomon-halls',
    hanzomonWest,
    hanzomonEast,
    names('半蔵門線 コンコース間', 'Between the Hanzomon Line concourses', '半藏门线 大厅之间'),
    [122, -64],
    [122, -56.5],
    ['stairs'],
  ],
  [
    'hanzomon-east-a',
    hanzomonPlatform,
    hanzomonEast,
    names(
      '半蔵門線 丸ノ内線側 中央寄り',
      'Hanzomon Line, Marunouchi side, centre',
      '半藏门线 丸之内线侧 近中央',
    ),
    [128, -45],
    [128, -54],
    both,
    ['B4F', 'B2F'],
  ],
  [
    'hanzomon-east-b',
    hanzomonPlatform,
    hanzomonEast,
    names('半蔵門線 押上寄り', 'Hanzomon Line, Oshiage end', '半藏门线 近押上侧'),
    [128, -23],
    [128, -32],
    both,
    ['B4F', 'B2F'],
  ],
  [
    'hanzomon-marunouchi-1',
    hanzomonTransfer,
    p1,
    names(
      '半蔵門線・丸ノ内線1番線 のりかえ',
      'Hanzomon–Marunouchi transfer, track 1',
      '半藏门线·丸之内线 1 号线 换乘',
    ),
    [123, -12],
    [117, -12],
    both,
  ],
  [
    'hanzomon-marunouchi-2',
    hanzomonTransfer,
    p2,
    names(
      '半蔵門線・丸ノ内線2番線 のりかえ',
      'Hanzomon–Marunouchi transfer, track 2',
      '半藏门线·丸之内线 2 号线 换乘',
    ),
    [123, -22],
    [117, -22],
    both,
  ],
];
for (const [slug, lower, upper, label, low, high, kinds, span] of ways) {
  open.bank(`otemachi-${slug}`, lower, upper, label, low, high, kinds, span);
}
for (const [slug, label, stops] of [
  [
    'tozai-west-lift',
    names('東西線 西改札', 'Tozai Line West Gate', '东西线 西检票口'),
    [
      [tozaiPlatform, 'B3F', 84, -78],
      [tozaiWest, 'B2F', 84, -78],
    ],
  ],
  [
    'tozai-central-lift',
    names('東西線 中央改札', 'Tozai Line Central Gate', '东西线 中央检票口'),
    [
      [tozaiPlatform, 'B3F', 84, -41],
      [tozaiCentral, 'B2F', 84, -41],
    ],
  ],
  [
    'paid-passage-lift',
    names('千代田線・東西線 のりかえ', 'Chiyoda–Tozai transfer', '千代田线·东西线 换乘'),
    [
      [tozaiWest, 'B2F', 80, -87],
      [paidPassage, 'B1F', 80, -87],
    ],
  ],
  [
    'chiyoda-lift',
    names(
      '千代田線 日比谷通り方面改札',
      'Chiyoda Line Hibiya-dori Avenue Gate',
      '千代田线 日比谷街方向检票口',
    ),
    [
      [chiyodaPlatform, 'B2F', 118, -106],
      [hibiya, 'B1F', 118, -106],
    ],
  ],
  [
    'hanzomon-west-lift',
    names('半蔵門線 渋谷寄り', 'Hanzomon Line, Shibuya end', '半藏门线 近涩谷侧'),
    [
      [hanzomonPlatform, 'B4F', 128, -97],
      [hanzomonWest, 'B3F', 128, -97],
    ],
  ],
  [
    'hanzomon-east-lift',
    names('半蔵門線 押上寄り', 'Hanzomon Line, Oshiage end', '半藏门线 近押上侧'),
    [
      [hanzomonPlatform, 'B4F', 128, -39],
      [hanzomonEast, 'B2F', 128, -39],
    ],
  ],
  [
    'kokyo-lift',
    names('半蔵門線 皇居方面改札', 'Hanzomon Line Kokyo Gate', '半藏门线 皇居方向检票口'),
    [
      [hanzomonWest, 'B3F', 133, -84],
      [kokyo, 'B1F', 133, -84],
    ],
  ],
  [
    'marunouchi-lift',
    names(
      '半蔵門線・丸ノ内線1番線',
      'Hanzomon to Marunouchi platform 1',
      '半藏门线·丸之内线 1 号线',
    ),
    [
      [hanzomonTransfer, 'B2F', 131, -12],
      [p1, 'B1F', 131, -12],
    ],
  ],
] as const) {
  open.lift(
    `otemachi-${slug}`,
    label,
    stops,
    slug === 'marunouchi-lift'
      ? {
          note: 'The same car goes on to the 2-chome Gate, which shares B1F with the platform here.',
        }
      : {},
  );
}

/* ---- Otemachi, Toei Mita Line ---- */
const toeiHall = (slug: string, label: Label, bounds: Bounds) =>
  toei.area(`toei-otemachi-${slug}-hall`, 'B1F', 'paid:toei', 'concourse', label, bounds);
const toeiHalls = {
  south: toeiHall(
    'south',
    names('三田線 南側改札内', 'Mita Line south gate hall', '三田线 南侧检票口内'),
    [32, -112, 44, -101],
  ),
  central: toeiHall(
    'central',
    names('三田線 中央改札内', 'Mita Line central gate hall', '三田线 中央检票口内'),
    [47, -112, 61, -101],
  ),
  north: toeiHall(
    'north',
    names('三田線 北側改札内', 'Mita Line north gate hall', '三田线 北侧检票口内'),
    [64, -112, 74, -101],
  ),
};
for (const [slug, hall, ja, en, zh, x, stepFree, extra] of [
  [
    'south',
    toeiHalls.south,
    '南側改札（D1〜D3出口方面）',
    'south gate (Exits D1–D3)',
    '南侧检票口（D1～D3 进出口方向）',
    38,
    true,
    {},
  ],
  [
    'central',
    toeiHalls.central,
    '中央改札（D4〜D7出口方面）',
    'central gate (Exits D4–D7)',
    '中央检票口（D4～D7 进出口方向）',
    54,
    null,
    { hoursNote: '07:00–20:00 JST', note: stairsBeyond },
  ],
  [
    'north',
    toeiHalls.north,
    '北側改札（東京メトロ各線方面）',
    'north gate (Tokyo Metro lines)',
    '北侧检票口（东京地铁各线方向）',
    69,
    null,
    { note: stairsBeyond },
  ],
] as const) {
  toei.gate(
    `toei-otemachi-${slug}-gate`,
    dPassage,
    hall,
    names(`都営三田線 ${ja}`, `Toei Mita Line ${en}`, `都营三田线 ${zh}`),
    { x, z: -112.5 },
    stepFree,
    extra,
  );
}
for (const [slug, hall, side, low, high] of [
  ['south', toeiHalls.south, names('南側改札', 'south gate', '南侧检票口'), 43, 37],
  [
    'central-a',
    toeiHalls.central,
    names('中央改札 目黒寄り', 'central gate, Meguro side', '中央检票口 近目黑侧'),
    46,
    52,
  ],
  [
    'central-b',
    toeiHalls.central,
    names(
      '中央改札 西高島平寄り',
      'central gate, Nishi-Takashimadaira side',
      '中央检票口 近西高岛平侧',
    ),
    62,
    56,
  ],
  ['north', toeiHalls.north, names('北側改札', 'north gate', '北侧检票口'), 73, 67],
] as const) {
  toei.bank(
    `toei-otemachi-${slug}`,
    mitaPlatform,
    hall,
    names(`三田線 ${side.ja}`, `Mita Line ${side.en}`, `三田线 ${side.zh}`),
    [low, -106],
    [high, -106],
    both,
  );
}
toei.lift(
  'toei-otemachi-lift',
  names('三田線 南側改札', 'Mita Line south gate', '三田线 南侧检票口'),
  [
    [mitaPlatform, 'B2F', 33.5, -106],
    [toeiHalls.south, 'B1F', 33.5, -106],
  ],
);

/* ---- Otemachi, street exits: one per lift, and the two Toei names for JR ---- */
type ExitLift = readonly [
  slug: string,
  owner: typeof metroTokyo,
  label: Label,
  bounds: Bounds,
  below: readonly (readonly [typeof cPassage, 'B2F' | 'B1F'])[],
  x: number,
  z: number,
  hoursNote?: string,
];
const exits: readonly ExitLift[] = [
  [
    'b1a',
    open,
    names('B1a 出口', 'Exit B1a', 'B1a 进出口'),
    [68, -89, 75, -80],
    [[westLobby, 'B2F']],
    72,
    -84,
  ],
  [
    'b2c',
    open,
    names('B2c 出口（丸の内オアゾ）', 'Exit B2c (Marunouchi OAZO)', 'B2c 进出口（OAZO）'),
    [66, -49, 74, -41],
    [[centralLobby, 'B2F']],
    71,
    -45,
  ],
  [
    'b10',
    open,
    names('B10 出口', 'Exit B10', 'B10 进出口'),
    [68, -1, 74, 6],
    [[eastLobby, 'B2F']],
    71,
    3,
    '07:00–23:30 JST',
  ],
  [
    'c14',
    open,
    names('C14 出口', 'Exit C14', 'C14 进出口'),
    [76, -120, 87, -112],
    [
      [westArm, 'B2F'],
      [cPassage, 'B1F'],
    ],
    84,
    -115.5,
  ],
  [
    'c3',
    open,
    names('C3 出口', 'Exit C3', 'C3 进出口'),
    [144, -120, 150, -112],
    [[cPassage, 'B1F']],
    147,
    -115.5,
    '06:00–last train JST',
  ],
  [
    'e1',
    open,
    names('E1 出口', 'Exit E1', 'E1 进出口'),
    [138, -53, 144, -47],
    [[ePassage, 'B1F']],
    141,
    -50,
    '07:00–22:30 JST',
  ],
  [
    'a5',
    open,
    names('A5 出口', 'Exit A5', 'A5 进出口'),
    [102, -6, 108, 0],
    [[aLobby, 'B1F']],
    105,
    -3,
  ],
  [
    'd7',
    toei,
    names('D7 出口', 'Exit D7', 'D7 进出口'),
    [51, -120, 57, -112],
    [[dPassage, 'B1F']],
    54,
    -115.5,
  ],
  [
    'd6',
    toei,
    names('D6 出口', 'Exit D6', 'D6 进出口'),
    [64, -120, 70, -112],
    [[dPassage, 'B1F']],
    67,
    -115.5,
  ],
];
const pads = new Map<string, typeof cPassage>();
for (const [slug, owner, label, bounds, below, x, z, hoursNote] of exits) {
  const pad = exit(owner, `otemachi-exit-${slug}`, label, bounds);
  pads.set(slug, pad);
  owner.lift(
    `otemachi-exit-${slug}-lift`,
    label,
    [...below.map(([area, floor]) => [area, floor, x, z] as const), [pad, '1F', x, z]],
    hoursNote ? { hoursNote } : {},
  );
}
for (const [slug, low, high, bounds] of [
  ['d1', 31, 24.5, [18, -120, 27, -112]],
  ['d3', 39, 45, [42, -120, 49, -112]],
] as const) {
  const number = slug.toUpperCase();
  const label = names(`${number} 出口`, `Exit ${number}`, `${number} 进出口`);
  const pad = exit(toei, `otemachi-exit-${slug}`, label, bounds);
  toei.bank(
    `otemachi-exit-${slug}-stairs`,
    dPassage,
    pad,
    label,
    [low, -115.5],
    [high, -115.5],
    ['stairs'],
  );
  toei.walk(
    `otemachi-exit-${slug}-street`,
    pad,
    marunouchiStreet,
    null,
    {},
    'Toei names this exit for the Marunouchi North Exit of JR Tokyo Station. Kerbs are not described.',
  );
}
for (const slug of ['d6', 'd7']) {
  const pad = pads.get(slug);
  if (pad) {
    toei.walk(
      `otemachi-exit-${slug}-street`,
      pad,
      marunouchiStreet,
      null,
      { connection: 'inferred' },
      'Public pavement on the same block as Exits D1 and D3. Toei gives a lift here but no street directions to JR.',
    );
  }
}
const [a5, e1] = [pads.get('a5'), pads.get('e1')];
if (a5 && e1) {
  open.walk(
    'otemachi-exit-a5-e1-street',
    a5,
    e1,
    null,
    { connection: 'inferred' },
    'Public pavement between two neighbouring buildings. The 2-chome Gate lobby has steps on its only indoor side, so this is the way round them.',
  );
}
