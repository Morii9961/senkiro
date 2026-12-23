import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, installed, sector, service, track } from './model.ts';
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
