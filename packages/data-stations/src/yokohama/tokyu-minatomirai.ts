import { installed, sector, service, track } from './model.ts';
import { tokyuMainFree, tokyuSouthFree } from './public.ts';
import { accessGuide, minatomiraiMap, names, tokyuMap, transferGuide } from './sources.ts';

/**
 * One island platform and one fare area for two operators. The property line runs through the middle
 * of the station, Tokyu manages the whole of it, and trains run through, so the places carry Tokyu's
 * station ID. Track 1 names the Minatomirai Line, which is how its operator is found.
 */
export const tokyuMinatomirai = sector([
  tokyuMap.id,
  minatomiraiMap.id,
  accessGuide.id,
  transferGuide.id,
]);
const { area, bank, gate, lift } = tokyuMinatomirai;
const paid = 'paid:tokyu';

const doors = installed('2015-03-07');

export const tokyuPlatform = area(
  'tokyu-minatomirai-platform-1-2',
  'B5F',
  paid,
  'platform',
  names(
    '東急東横線・みなとみらい線 1・2番のりば',
    'Tokyu Toyoko Line / Minatomirai Line Platforms 1·2',
    '东急东横线・港未来线 1·2 号站台',
  ),
  [-12, -15, 32, -11],
  {
    sharedStationIds: ['sk:station:kanto:yokohama-minatomirai-yokohama'],
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'yokohama-minatomirai',
            names(
              'みなとみらい・元町・中華街方面',
              'Toward Minatomirai and Motomachi-Chukagai',
              '往港未来、元町·中华街',
            ),
          ),
        ],
        doors,
      ),
      track(
        '2',
        'z-',
        [
          service(
            'tokyu-toyoko',
            names('武蔵小杉・渋谷方面', 'Toward Musashi-Kosugi and Shibuya', '往武藏小杉、涩谷'),
          ),
        ],
        doors,
      ),
    ],
  },
);

const hall = area(
  'tokyu-minatomirai-hall',
  'B3F',
  paid,
  'concourse',
  names(
    '東急・みなとみらい線 改札内コンコース',
    'Tokyu / Minatomirai concourse',
    '东急・港未来线 检票口内大厅',
  ),
  [-4, -19, 22, -7],
);

gate(
  'tokyu-south-gate',
  tokyuSouthFree,
  hall,
  names('東急・みなとみらい線 南改札', 'Tokyu / Minatomirai South Gate', '东急・港未来线 南检票口'),
  { x: -4, z: -13 },
  true,
);
gate(
  'tokyu-main-gate',
  tokyuMainFree,
  hall,
  names(
    '東急・みなとみらい線 正面改札',
    'Tokyu / Minatomirai Main Gate',
    '东急・港未来线 正面检票口',
  ),
  { x: 22, z: -13 },
  true,
);

function platformBank(
  slug: string,
  label: ReturnType<typeof names>,
  low: number,
  high: number,
  flights: Parameters<typeof bank>[6],
) {
  bank(`tokyu-platform-${slug}`, tokyuPlatform, hall, label, [low, -13], [high, -13], flights);
}

platformBank(
  'south',
  names('東急ホーム 南端', 'Tokyu platform south end', '东急站台 南端'),
  -5,
  0,
  [
    'stairs',
    {
      kind: 'escalator',
      note: 'Two escalators. Both run up from the first train to about 09:00 on weekdays and from 09:00 to 13:00 on weekends and holidays.',
    },
  ],
);
platformBank(
  'middle-south',
  names('東急ホーム 中央南寄り', 'Tokyu platform middle, south', '东急站台 中部偏南'),
  3,
  7,
  ['escalator'],
);
platformBank(
  'middle-north',
  names('東急ホーム 中央北寄り', 'Tokyu platform middle, north', '东急站台 中部偏北'),
  10,
  14,
  ['escalator'],
);
platformBank(
  'north',
  names('東急ホーム 正面改札側', 'Tokyu platform, Main Gate end', '东急站台 正面检票口侧'),
  26,
  20.5,
  [
    { kind: 'stairs', note: 'Turns on a B4F landing, which is not modelled as a floor.' },
    {
      kind: 'escalator',
      note: 'Two flights with a B4F landing, which is not modelled as a floor.',
    },
  ],
);
lift('tokyu-platform-lift', names('東急ホーム', 'Tokyu platform', '东急站台'), [
  [tokyuPlatform, 'B5F', 17.5, -13],
  [hall, 'B3F', 17.5, -13],
]);
