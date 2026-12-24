import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doorPlan,
  doors,
  jrMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';
import { hachikoPassage, southPassage } from './streets.ts';
import { concourse3f, newSouthPassage } from './upper.ts';

/** JR East: two islands on 2F, gates above and below them. North (Shinjuku) is z−. */
export const jrEast = sector([jrMap.id, accessGuide.id, wikipedia.id]);
const { area, bank, gate, lift } = jrEast;
const paid = zoneOf('jr-east');
const jr = names('JR', 'JR', 'JR');

/** The newspaper speaks of the Yamanote Line only; tracks 3 and 4 have no statement either way. */
const yamanoteDoors = doors(
  'planned',
  null,
  [doorPlan.id],
  'No platform doors in March 2025; planned by fiscal 2028.',
);
const yamanote = (towards: ReturnType<typeof names>) => [service('jr-east-yamanote', towards)];

export const platform12 = area(
  'jr-east-platform-1-2',
  '2F',
  paid,
  'platform',
  platformNames(jr, ['1', '2']),
  [-24, 8, -18, 114],
  {
    tracks: [
      track(
        '1',
        'x-',
        yamanote(
          names('新宿・池袋・上野方面', 'Toward Shinjuku, Ikebukuro, Ueno', '往新宿、池袋、上野'),
        ),
        yamanoteDoors,
      ),
      track(
        '2',
        'x+',
        yamanote(
          names(
            '品川・浜松町・東京方面',
            'Toward Shinagawa, Hamamatsucho, Tokyo',
            '往品川、滨松町、东京',
          ),
        ),
        yamanoteDoors,
      ),
    ],
  },
);

export const platform34 = area(
  'jr-east-platform-3-4',
  '2F',
  paid,
  'platform',
  platformNames(jr, ['3', '4']),
  [-12, 12, -6, 124],
  {
    tracks: [
      track('3', 'x-', [
        service(
          'jr-east-saikyo',
          names(
            '新宿・池袋・赤羽・大宮方面',
            'Toward Shinjuku, Ikebukuro, Akabane, Omiya',
            '往新宿、池袋、赤羽、大宫',
          ),
        ),
        service(
          'jr-east-shonan-shinjuku',
          names(
            '大宮・宇都宮・高崎方面',
            'Toward Omiya, Utsunomiya, Takasaki',
            '往大宫、宇都宫、高崎',
          ),
        ),
        service('jr-east-narita-express', names('新宿方面', 'Toward Shinjuku', '往新宿')),
      ]),
      track('4', 'x+', [
        service(
          'jr-east-saikyo',
          names(
            '恵比寿・大崎・りんかい線・相鉄線方面',
            'Toward Ebisu, Osaki, the Rinkai Line and the Sotetsu Line',
            '往惠比寿、大崎、临海线、相铁线',
          ),
        ),
        service(
          'jr-east-shonan-shinjuku',
          names(
            '横浜・大船・小田原・逗子方面',
            'Toward Yokohama, Ofuna, Odawara, Zushi',
            '往横滨、大船、小田原、逗子',
          ),
        ),
        service(
          'jr-east-narita-express',
          names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
        ),
      ]),
    ],
  },
);

const hall = (
  slug: string,
  floor: '1F' | '3F',
  label: ReturnType<typeof names>,
  bounds: Bounds | readonly Bounds[],
) => area(`jr-east-${slug}-hall`, floor, paid, 'concourse', label, bounds);

const newSouthHall = hall(
  'new-south',
  '3F',
  names('JR 新南改札内', 'JR New South Gate hall', 'JR 新南检票口内'),
  [-28, 92, -2, 116],
);
const centralHall = hall(
  'central',
  '3F',
  names('JR 中央改札内', 'JR Central Gate hall', 'JR 中央检票口内'),
  [-28, 52, -2, 86],
);
const southHall = hall(
  'south',
  '1F',
  names('JR 南改札内', 'JR South Gate hall', 'JR 南检票口内'),
  [-26, 52, -4, 74],
);
const hachikoHall = hall(
  'hachiko',
  '1F',
  names('JR ハチ公改札内', 'JR Hachiko Gate hall', 'JR 八公检票口内'),
  [
    [-26, 12, -4, 40],
    [-26, 8, -16, 12],
  ],
);

/** JR says that every gate has a step-free way to every platform. */
gate(
  'jr-east-new-south-gate',
  newSouthPassage,
  newSouthHall,
  names('JR 新南改札', 'JR New South Gate', 'JR 新南检票口'),
  [-15, 116],
  true,
);
gate(
  'jr-east-central-gate',
  concourse3f,
  centralHall,
  names('JR 中央改札', 'JR Central Gate', 'JR 中央检票口'),
  [-2, 66],
  true,
);
gate(
  'jr-east-central-gate-north',
  concourse3f,
  centralHall,
  names('JR 中央改札（北側）', 'JR Central Gate, north side', 'JR 中央检票口（北侧）'),
  [-14, 52],
  true,
);
gate(
  'jr-east-south-gate',
  southPassage,
  southHall,
  names('JR 南改札', 'JR South Gate', 'JR 南检票口'),
  [-15, 52],
  true,
);
gate(
  'jr-east-hachiko-gate',
  hachikoPassage,
  hachikoHall,
  names('JR ハチ公改札', 'JR Hachiko Gate', 'JR 八公检票口'),
  [-9, 12],
  true,
);
gate(
  'jr-east-hachiko-exit-gate',
  hachikoHall,
  hachikoPassage,
  names('JR ハチ公改札（出口専用）', 'JR Hachiko Gate, exit only', 'JR 八公检票口（仅出站）'),
  [-21, 8],
  null,
  {
    oneWay: true,
    note: 'A guide of November 2025 found no wide gate here; wheelchairs use the main line of gates beside it.',
  },
);

/** Stair heads lie on the centre line of each platform; z runs south. */
const side = (platform: '1・2' | '3・4', ja: string, en: string, zh: string) => {
  const numbers = platform.replace('・', '·');
  return names(
    `JR ${platform}番のりば ${ja}`,
    `JR Platforms ${numbers}, ${en}`,
    `JR ${numbers} 号站台 ${zh}`,
  );
};
const both = ['stairs', 'escalator'] as const;
const x12 = -21;
const x34 = -9;

bank(
  'jr-east-1-2-new-south-stairs',
  platform12,
  newSouthHall,
  side('1・2', '新南改札 南側', 'New South Gate, south', '新南检票口 南侧'),
  [x12, 104],
  [x12, 109],
  ['stairs'],
);
bank(
  'jr-east-1-2-new-south-escalators',
  platform12,
  newSouthHall,
  side('1・2', '新南改札 北側', 'New South Gate, north', '新南检票口 北侧'),
  [x12, 93],
  [x12, 98],
  ['escalator'],
);
bank(
  'jr-east-1-2-central',
  platform12,
  centralHall,
  side('1・2', '中央改札', 'Central Gate', '中央检票口'),
  [x12, 76],
  [x12, 70],
  both,
);
bank(
  'jr-east-1-2-south',
  southHall,
  platform12,
  side('1・2', '南改札', 'South Gate', '南检票口'),
  [x12, 71],
  [x12, 66],
  ['stairs'],
);
bank(
  'jr-east-1-2-hachiko',
  hachikoHall,
  platform12,
  side('1・2', 'ハチ公改札 南側', 'Hachiko Gate, south', '八公检票口 南侧'),
  [x12, 32],
  [x12, 37],
  both,
);
bank(
  'jr-east-1-2-hachiko-north',
  hachikoHall,
  platform12,
  side('1・2', 'ハチ公改札 北側', 'Hachiko Gate, north', '八公检票口 北侧'),
  [x12, 19],
  [x12, 14],
  ['stairs'],
);

bank(
  'jr-east-3-4-new-south-stairs',
  platform34,
  newSouthHall,
  side('3・4', '新南改札 南側', 'New South Gate, south', '新南检票口 南侧'),
  [x34, 119],
  [x34, 113],
  ['stairs'],
);
bank(
  'jr-east-3-4-new-south-escalators',
  platform34,
  newSouthHall,
  side('3・4', '新南改札 北側', 'New South Gate, north', '新南检票口 北侧'),
  [x34, 93],
  [x34, 99],
  ['escalator'],
);
bank(
  'jr-east-3-4-central-south',
  platform34,
  centralHall,
  side('3・4', '中央改札 南側', 'Central Gate, south', '中央检票口 南侧'),
  [x34, 82],
  [x34, 76],
  both,
);
bank(
  'jr-east-3-4-central-north',
  platform34,
  centralHall,
  side('3・4', '中央改札 北側', 'Central Gate, north', '中央检票口 北侧'),
  [x34, 50],
  [x34, 55],
  both,
);
bank(
  'jr-east-3-4-south',
  southHall,
  platform34,
  side('3・4', '南改札', 'South Gate', '南检票口'),
  [x34, 65],
  [x34, 70],
  both,
);
bank(
  'jr-east-3-4-hachiko',
  hachikoHall,
  platform34,
  side('3・4', 'ハチ公改札 南側', 'Hachiko Gate, south', '八公检票口 南侧'),
  [x34, 32],
  [x34, 37],
  both,
);
bank(
  'jr-east-3-4-hachiko-north',
  hachikoHall,
  platform34,
  side('3・4', 'ハチ公改札 北側', 'Hachiko Gate, north', '八公检票口 北侧'),
  [x34, 15],
  [x34, 20],
  ['escalator'],
);

const liftName = (letter: string) =>
  names(`JR エレベーター${letter}`, `JR lift ${letter}`, `JR ${letter} 号电梯`);
/** Lifts A and F serve all three floors; the letters are the plan’s. */
lift('jr-east-lift-a', liftName('A'), [
  [southHall, '1F', [x34, 60]],
  [platform34, '2F', [x34, 60]],
  [centralHall, '3F', [x34, 60]],
]);
lift('jr-east-lift-b', liftName('B'), [
  [hachikoHall, '1F', [x12, 26]],
  [platform12, '2F', [x12, 26]],
]);
lift('jr-east-lift-c', liftName('C'), [
  [hachikoHall, '1F', [x34, 26]],
  [platform34, '2F', [x34, 26]],
]);
lift('jr-east-lift-d', liftName('D'), [
  [platform34, '2F', [x34, 106]],
  [newSouthHall, '3F', [x34, 106]],
]);
lift('jr-east-lift-e', liftName('E'), [
  [platform12, '2F', [x12, 112.5]],
  [newSouthHall, '3F', [x12, 112.5]],
]);
lift('jr-east-lift-f', liftName('F'), [
  [southHall, '1F', [x12, 59]],
  [platform12, '2F', [x12, 59]],
  [centralHall, '3F', [x12, 59]],
]);
