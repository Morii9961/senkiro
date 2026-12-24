import type { LocalizedNames, PlatformTrack } from '@senkiro/contracts';
import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { buffer } from '../hub-kit/parts.ts';
import {
  accessGuide,
  jrMap,
  jrMapEn,
  lineId,
  metroAccess,
  metroMap,
  metroMapEn,
  metroMapZh,
  paid,
  sector,
  seibuMap,
  tobuMap,
  wikipedia,
} from './sources.ts';

/**
 * North (Ueno) is x+, east z+. From west to east on 1F: Tobu 5, 4·3, 2·1, then JR 8·7, 6·5, 4·3, 2·1,
 * then Seibu 7·6, 5·4, 3·2, 1. The Tokyo Metro platforms lie across them, below the three passages.
 */
/** One sector per operator; its gates and stairs are added to the same sector in its own file. */
export const jrEast = sector([jrMap.id, jrMapEn.id, accessGuide.id, wikipedia.id]);
export const tobuRailway = sector([tobuMap.id, accessGuide.id, wikipedia.id]);
export const seibuRailway = sector([seibuMap.id, accessGuide.id, wikipedia.id]);
export const tokyoMetro = sector([metroMap.id, metroMapEn.id, metroMapZh.id, metroAccess.id]);

type Doors = NonNullable<PlatformTrack['platformDoors']>;
const doors = (
  status: Doors['status'],
  since: string | null,
  note = 'Door positions are schematic.',
): Doors => ({ status, since, sourceIds: [accessGuide.id, wikipedia.id], note });

const service = (slug: string, towards: LocalizedNames) => ({ railLineId: lineId(slug), towards });
const arrivals = names('降車専用', 'Arrivals only', '仅下车');

/* JR East */

const jr = names('JR', 'JR', 'JR');
const noJrDoors = doors(
  'none',
  null,
  'The accessibility guide lists doors on the Yamanote Line tracks only and says that the Saikyo and Shonan-Shinjuku platforms have none.',
);
const yamanoteSouth = service(
  'jr-east-yamanote',
  names('新宿・渋谷・品川方面', 'Toward Shinjuku, Shibuya, Shinagawa', '往新宿、涩谷、品川'),
);
const yamanoteNorth = service(
  'jr-east-yamanote',
  names('日暮里・上野・東京方面', 'Toward Nippori, Ueno, Tokyo', '往日暮里、上野、东京'),
);
export const jr12 = jrEast.area(
  'jr-east-platform-1-2',
  '1F',
  paid('jr-east'),
  'platform',
  platformNames(jr, ['1', '2']),
  [-46, 3, 46, 7],
  {
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'jr-east-saikyo',
            names(
              '新宿・渋谷・大崎・りんかい線・相鉄線方面',
              'Toward Shinjuku, Shibuya, Osaki, the Rinkai Line and the Sotetsu Line',
              '往新宿、涩谷、大崎、临海线、相铁线',
            ),
          ),
        ],
        noJrDoors,
      ),
      track(
        '2',
        'z-',
        [
          service(
            'jr-east-shonan-shinjuku',
            names(
              '横浜・小田原・鎌倉方面',
              'Toward Yokohama, Odawara, Kamakura',
              '往横滨、小田原、镰仓',
            ),
          ),
        ],
        noJrDoors,
      ),
    ],
  },
);
export const jr34 = jrEast.area(
  'jr-east-platform-3-4',
  '1F',
  paid('jr-east'),
  'platform',
  platformNames(jr, ['3', '4']),
  [-46, -4, 48, 0],
  {
    tracks: [
      track(
        '3',
        'z+',
        [
          service(
            'jr-east-shonan-shinjuku',
            names(
              '大宮・宇都宮・高崎方面',
              'Toward Omiya, Utsunomiya, Takasaki',
              '往大宫、宇都宫、高崎',
            ),
          ),
        ],
        noJrDoors,
      ),
      track(
        '4',
        'z-',
        [
          service(
            'jr-east-saikyo',
            names(
              '赤羽・武蔵浦和・大宮・川越方面',
              'Toward Akabane, Musashi-Urawa, Omiya, Kawagoe',
              '往赤羽、武藏浦和、大宫、川越',
            ),
          ),
        ],
        noJrDoors,
      ),
    ],
  },
);
export const jr56 = jrEast.area(
  'jr-east-platform-5-6',
  '1F',
  paid('jr-east'),
  'platform',
  platformNames(jr, ['5', '6']),
  [-17, -11, 52, -7],
  {
    tracks: [
      track('5', 'z+', [yamanoteSouth], doors('installed', '2026-03-18')),
      track('6', 'z-', [yamanoteSouth], doors('installed', '2013-03-02')),
    ],
  },
);
export const jr78 = jrEast.area(
  'jr-east-platform-7-8',
  '1F',
  paid('jr-east'),
  'platform',
  platformNames(jr, ['7', '8']),
  [-17, -18, 52, -14],
  {
    tracks: [
      track('7', 'z+', [yamanoteNorth], doors('installed', '2013-03-02')),
      track('8', 'z-', [yamanoteNorth], doors('installed', '2026-03-18')),
    ],
  },
);

/* Tobu: five faces on three tracks (1; 2 and 3; 4 and 5), all closed at the south end. */

const tobu = names('東武', 'Tobu', '东武');
const tojo = [
  service('tobu-tojo', names('川越・小川町方面', 'Toward Kawagoe, Ogawamachi', '往川越、小川町')),
];
/** The face across, or further along, the same pair of rails. */
const face = (slug: string, number: string) => ({
  placeId: `sk:place:ikebukuro:${slug}` as const,
  number,
});
const tobuBuffer = buffer('x-', tobuMap.id);
const shared = (others: string) =>
  `${others} Numbers belong to platform faces, so there are more numbers than tracks.`;
export const tobu5 = tobuRailway.area(
  'tobu-platform-5',
  '1F',
  paid('tobu'),
  'platform',
  platformNames(tobu, ['5']),
  [0, -41, 64, -38],
  {
    terminus: tobuBuffer,
    note: shared(
      'Tracks 4 and 5 are the two faces of one track. TJ Liner trains leave from 5; before 16:00 this face is for arrivals only, according to Wikipedia.',
    ),
    tracks: [
      {
        ...track('5', 'z+', tojo, doors('none', null, 'The accessibility guide lists 1–4 only.')),
        sameTrackAs: [face('tobu-platform-3-4', '4')],
      },
    ],
  },
);
export const tobu34 = tobuRailway.area(
  'tobu-platform-3-4',
  '1F',
  paid('tobu'),
  'platform',
  platformNames(tobu, ['3', '4']),
  [0, -36.6, 64, -32.6],
  {
    terminus: tobuBuffer,
    note: shared('Tracks 2 and 3 are the two faces of one track, and so are 4 and 5.'),
    tracks: [
      {
        ...track('3', 'z+', tojo, doors('installed', '2019-03-02')),
        sameTrackAs: [face('tobu-platform-1-2', '2')],
      },
      {
        ...track('4', 'z-', tojo, doors('installed', '2019-12-21')),
        sameTrackAs: [face('tobu-platform-5', '5')],
      },
    ],
  },
);
export const tobu12 = tobuRailway.area(
  'tobu-platform-1-2',
  '1F',
  paid('tobu'),
  'platform',
  platformNames(tobu, ['1', '2']),
  [0, -31.2, 64, -27.2],
  {
    terminus: tobuBuffer,
    note: shared('Tracks 2 and 3 are the two faces of one track; 1 has a track to itself.'),
    tracks: [
      track('1', 'z+', tojo, doors('installed', '2018-04-21')),
      {
        ...track('2', 'z-', tojo, doors('installed', '2019-03-02')),
        sameTrackAs: [face('tobu-platform-3-4', '3')],
      },
    ],
  },
);

/* Seibu: four tracks between seven numbered faces, closed at the north end. */

const seibu = names('西武', 'Seibu', '西武');
const seibuOut = [
  service(
    'seibu-ikebukuro',
    names(
      '所沢・飯能・西武秩父方面',
      'Toward Tokorozawa, Hanno, Seibu-Chichibu',
      '往所泽、饭能、西武秩父',
    ),
  ),
];
const seibuIn = [service('seibu-ikebukuro', arrivals)];
const seibuDoors = doors(
  'installed',
  null,
  'In use by March 2018; the day is not given. Door positions are schematic.',
);
const noSeibuDoors = doors(
  'none',
  null,
  'The accessibility guide and Wikipedia name 1, 7 and the limited express platform as the ones without doors.',
);
const seibuBuffer = buffer('x+', seibuMap.id);
export const seibu1 = seibuRailway.area(
  'seibu-platform-1',
  '1F',
  paid('seibu'),
  'platform',
  platformNames(seibu, ['1'], true),
  [-88, 28.2, -38, 31.2],
  {
    terminus: seibuBuffer,
    note: 'The arrivals face of the track that departs from platform 2.',
    tracks: [
      {
        ...track('1', 'z-', seibuIn, noSeibuDoors),
        sameTrackAs: [face('seibu-platform-2-3', '2')],
      },
    ],
  },
);
export const seibu23 = seibuRailway.area(
  'seibu-platform-2-3',
  '1F',
  paid('seibu'),
  'platform',
  platformNames(seibu, ['2', '3']),
  [-88, 22.8, -38, 26.8],
  {
    terminus: seibuBuffer,
    tracks: [
      {
        ...track('2', 'z+', seibuOut, doors('installed', '2016-03-05')),
        sameTrackAs: [face('seibu-platform-1', '1')],
      },
      { ...track('3', 'z-', seibuOut, seibuDoors), sameTrackAs: [face('seibu-platform-4-5', '4')] },
    ],
  },
);
export const seibu45 = seibuRailway.area(
  'seibu-platform-4-5',
  '1F',
  paid('seibu'),
  'platform',
  platformNames(seibu, ['4', '5']),
  [-88, 17.4, -38, 21.4],
  {
    terminus: seibuBuffer,
    note: 'Face 4 is for arrivals only; its trains depart from 3 on the other side of the track.',
    tracks: [
      { ...track('4', 'z+', seibuIn, seibuDoors), sameTrackAs: [face('seibu-platform-2-3', '3')] },
      { ...track('5', 'z-', seibuOut, seibuDoors), sameTrackAs: [face('seibu-platform-6-7', '6')] },
    ],
  },
);
export const seibu67 = seibuRailway.area(
  'seibu-platform-6-7',
  '1F',
  paid('seibu'),
  'platform',
  platformNames(seibu, ['6', '7']),
  [-88, 12, -38, 16],
  {
    note: 'Face 6 is for arrivals only; its trains depart from 5 on the other side of the track. The track of 7 runs on to the limited express platform, so no buffer is drawn here.',
    tracks: [
      { ...track('6', 'z+', seibuIn, seibuDoors), sameTrackAs: [face('seibu-platform-4-5', '5')] },
      {
        ...track('7', 'z-', seibuOut, noSeibuDoors),
        sameTrackAs: [face('seibu-platform-limited-express', '特急')],
      },
    ],
  },
);
export const seibuExpress = seibuRailway.area(
  'seibu-platform-limited-express',
  '1F',
  paid('seibu'),
  'platform',
  names('西武 特急ホーム', 'Seibu limited express platform', '西武 特急站台'),
  [-20, 12, 10, 16],
  {
    terminus: seibuBuffer,
    note: 'Has no platform number. In line with track 7, on the same track; a fence separates it from platform 7 and passengers enter from the hall behind the ground gate.',
    tracks: [
      {
        ...track(
          '特急',
          'z-',
          [
            service(
              'seibu-ikebukuro',
              names(
                '特急 所沢・飯能・西武秩父方面',
                'Limited express toward Tokorozawa, Hanno, Seibu-Chichibu',
                '特急 往所泽、饭能、西武秩父',
              ),
            ),
          ],
          noSeibuDoors,
        ),
        sameTrackAs: [face('seibu-platform-6-7', '7')],
      },
    ],
  },
);

/* Tokyo Metro: three islands that run from west to east. */

export const marunouchi = tokyoMetro.area(
  'metro-marunouchi-platform-1-2',
  'B2F',
  paid('tokyo-metro'),
  'platform',
  platformNames(names('丸ノ内線', 'Marunouchi Line', '丸之内线'), ['1', '2']),
  [24, -44, 30, 34],
  {
    terminus: buffer(
      'z-',
      metroMap.id,
      'The tracks end at the west end of the platform. The buffer is schematic.',
    ),
    tracks: (['1', '2'] as const).map((number) =>
      track(
        number,
        number === '1' ? 'x+' : 'x-',
        [service('tokyo-metro-marunouchi', names('荻窪方面', 'Toward Ogikubo', '往荻洼'))],
        doors(
          'installed',
          null,
          'In use since 2006; the day is not given. Door positions are schematic.',
        ),
      ),
    ),
  },
);
export const yurakucho = tokyoMetro.area(
  'metro-yurakucho-platform-3-4',
  'B2F',
  paid('tokyo-metro'),
  'platform',
  platformNames(names('有楽町線', 'Yurakucho Line', '有乐町线'), ['3', '4']),
  [-13, -76, -7, 24],
  {
    tracks: [
      track(
        '3',
        'x+',
        [service('tokyo-metro-yurakucho', names('新木場方面', 'Toward Shin-kiba', '往新木场'))],
        doors('installed', '2011-01-22'),
      ),
      track(
        '4',
        'x-',
        [service('tokyo-metro-yurakucho', names('和光市方面', 'Toward Wakoshi', '往和光市'))],
        doors('installed', '2011-01-22'),
      ),
    ],
  },
);
export const fukutoshin = tokyoMetro.area(
  'metro-fukutoshin-platform-5-6',
  'B4F',
  paid('tokyo-metro'),
  'platform',
  platformNames(names('副都心線', 'Fukutoshin Line', '副都心线'), ['5', '6']),
  [24, -140, 30, -70],
  {
    tracks: [
      track(
        '5',
        'x+',
        [service('tokyo-metro-fukutoshin', names('渋谷方面', 'Toward Shibuya', '往涩谷'))],
        doors('installed', '2008-04-01'),
      ),
      track(
        '6',
        'x-',
        [service('tokyo-metro-fukutoshin', names('和光市方面', 'Toward Wakoshi', '往和光市'))],
        doors('installed', '2008-04-01'),
      ),
    ],
  },
);
