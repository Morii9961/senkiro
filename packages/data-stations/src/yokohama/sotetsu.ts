import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, buffer, installed, sector, service, track } from './model.ts';
import { gobangai, sotetsuLobby, southWestPlaza } from './public.ts';
import { accessGuide, names, sotetsuMap, transferGuide } from './sources.ts';

export const sotetsu = sector([sotetsuMap.id, accessGuide.id, transferGuide.id]);
const { area, bank, gate, lift, walk } = sotetsu;
const paid = 'paid:sotetsu';

const main = service(
  'sotetsu-main',
  names(
    '海老名・湘南台・新横浜・羽沢横浜国大方面',
    'Toward Ebina, Shonandai, Shin-Yokohama and Hazawa Yokohama-Kokudai',
    '往海老名、湘南台、新横滨、羽泽横滨国大',
  ),
);
const doors = {
  '1': installed('2017-02-21'),
  '2': installed('2016-12-20'),
  '3': installed('2016-03-06'),
};

/**
 * Every track has a boarding face on one side and an alighting-only face on the other. Sources list
 * platform doors per track, so only the boarding faces carry them.
 */
function platform(
  numbers: string,
  alighting: boolean,
  z: readonly [number, number],
  tracks: PlatformTrack[],
) {
  const plural = numbers.includes('-') ? 'Platforms' : 'Platform';
  const bounds: Bounds = [-70, z[0], -34, z[1]];
  return area(
    `sotetsu-platform-${numbers}${alighting ? '-alighting' : ''}`,
    '2F',
    paid,
    'platform',
    names(
      `相鉄線 ${numbers.replace('-', '・')}番のりば${alighting ? '（降車専用）' : ''}`,
      `Sotetsu Line ${plural} ${numbers.replace('-', '·')}${alighting ? ' (arrivals only)' : ''}`,
      `相铁线 ${numbers.replace('-', '·')} 号站台${alighting ? '（仅下车）' : ''}`,
    ),
    bounds,
    { tracks, terminus: buffer('x+', sotetsuMap.id) },
  );
}

export const alighting3 = platform('3', true, [-44, -41], [track('3', 'z+', [])]);
export const boarding23 = platform(
  '2-3',
  false,
  [-37, -33],
  [track('2', 'z+', [main], doors['2']), track('3', 'z-', [main], doors['3'])],
);
export const alighting12 = platform(
  '1-2',
  true,
  [-29, -25.5],
  [track('1', 'z+', []), track('2', 'z-', [])],
);
export const boarding1 = platform(
  '1',
  false,
  [-21.5, -18.5],
  [track('1', 'z-', [main], doors['1'])],
);

const upperHall = area(
  'sotetsu-2f-hall',
  '2F',
  paid,
  'concourse',
  names('相鉄線 2階改札内', 'Sotetsu 2F Gate concourse', '相铁线 2F 检票口内'),
  [-34, -44, -27, -18.5],
);
const lowerHall = area(
  'sotetsu-1f-hall',
  '1F',
  paid,
  'concourse',
  names('相鉄線 1階改札内', 'Sotetsu 1F Gate concourse', '相铁线 1F 检票口内'),
  [-64, -44, -48, -18],
);

gate(
  'sotetsu-2f-gate',
  sotetsuLobby,
  upperHall,
  names('相鉄線 2階改札', 'Sotetsu 2F Gate', '相铁线 2F 检票口'),
  { x: -27, z: -27 },
  true,
);
gate(
  'sotetsu-1f-gate',
  southWestPlaza,
  lowerHall,
  names('相鉄線 1階改札', 'Sotetsu 1F Gate', '相铁线 1F 检票口'),
  { x: -55, z: -44 },
  true,
  {
    note: 'On the step-free route outside JOINUS lift hours. No wide lane is listed for this gate.',
  },
);
gate(
  'sotetsu-gobangai-gate',
  gobangai,
  lowerHall,
  names('相鉄線 五番街口', 'Sotetsu Gobangai Gate', '相铁线 五番街口'),
  { x: -64, z: -32 },
  null,
  { hoursNote: '10:00–22:00 JST' },
);

/** All four platforms meet behind the buffers; stairs lead down to the 1F hall. */
for (const [slug, platform, z] of [
  ['3-alighting', alighting3, -42.5],
  ['2-3', boarding23, -35],
  ['1-2-alighting', alighting12, -27.25],
  ['1', boarding1, -20],
] as const) {
  walk(`sotetsu-hall-${slug}`, upperHall, platform);
  const at = (side: ReturnType<typeof names>) =>
    names(
      `${platform.names.ja} ${side.ja}`,
      `${platform.names.en} ${side.en}`,
      `${platform.names.zh} ${side.zh}`,
    );
  bank(
    `sotetsu-1f-${slug}-front`,
    lowerHall,
    platform,
    at(names('改札寄り 1F連絡', 'to 1F, gate end', '靠检票口侧 通往 1F')),
    [-51, z],
    [-47, z],
    ['stairs'],
  );
  if (slug !== '3-alighting') {
    bank(
      `sotetsu-1f-${slug}-rear`,
      lowerHall,
      platform,
      at(names('後方 1F連絡', 'to 1F, far end', '远端 通往 1F')),
      [-60, z],
      [-64, z],
      ['stairs'],
    );
  }
}
lift(
  'sotetsu-paid-lift',
  names('相鉄線 改札内', 'Sotetsu paid area', '相铁线 检票口内'),
  [
    [lowerHall, '1F', -57, -42.5],
    [alighting3, '2F', -57, -42.5],
  ],
  {
    note: 'On the track 3 alighting platform near car 4. Also used to board, by way of the platform ends.',
  },
);
