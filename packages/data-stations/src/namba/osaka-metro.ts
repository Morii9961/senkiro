import type { PlatformSide } from '@senkiro/contracts';
import { doors, names } from '../hub-kit/hub-model.ts';
import {
  eastLobby,
  middleConcourse,
  northConcourse,
  southConcourse,
  westConcourse,
  westLobby,
  yotsubashiSouth,
} from './public.ts';
import { accessGuide, cityMap, cityText, metroArticle, metroMap, sector } from './sources.ts';

/** One station on three lines: every change between them stays inside the gates. */
export const osakaMetro = sector([metroMap.id, cityMap.id, cityText.id, accessGuide.id]);
const { area, bank, gate, lift, walk } = osakaMetro;
const paid = 'paid:osaka-metro';

const midosuji = names('御堂筋線', 'Midosuji Line', '御堂筋线');
const yotsubashi = names('四つ橋線', 'Yotsubashi Line', '四桥线');
const sennichimae = names('千日前線', 'Sennichimae Line', '千日前线');

const lineDoors = {
  midosuji: doors('2022-03-05', [accessGuide.id, metroArticle.id]),
  yotsubashi: doors('2024-10-03', [accessGuide.id, metroArticle.id]),
  sennichimae: doors('2014-10-11', [accessGuide.id, metroArticle.id]),
};

function track(
  number: string,
  side: PlatformSide,
  line: keyof typeof lineDoors,
  towards: ReturnType<typeof names>,
) {
  return {
    number,
    side,
    services: [{ railLineId: `sk:line:kansai:osaka-metro-${line}` as const, towards }],
    platformDoors: lineDoors[line],
  };
}

/** Platform 1 is the old island; northbound trains moved to platform 2, opened in 1987 to its west. */
const midosuji1 = area(
  'midosuji-platform-1',
  'B2F',
  paid,
  'platform',
  names('御堂筋線 1番のりば', 'Midosuji Line Platform 1', '御堂筋线 1 号站台'),
  [2, -4, 6, 40],
  {
    tracks: [
      track(
        '1',
        'x+',
        'midosuji',
        names('天王寺・なかもず方面', 'Toward Tennoji and Nakamozu', '往天王寺、中百舌鸟'),
      ),
    ],
  },
);
const midosuji2 = area(
  'midosuji-platform-2',
  'B2F',
  paid,
  'platform',
  names('御堂筋線 2番のりば', 'Midosuji Line Platform 2', '御堂筋线 2 号站台'),
  [-5, -4, -1, 40],
  {
    tracks: [
      track(
        '2',
        'x+',
        'midosuji',
        names(
          '梅田・新大阪・箕面萱野方面',
          'Toward Umeda, Shin-Osaka and Minoh-kayano',
          '往梅田、新大阪、箕面萱野',
        ),
      ),
    ],
  },
);
const yotsubashiPlatform = area(
  'yotsubashi-platform-1-2',
  'B2F',
  paid,
  'platform',
  names('四つ橋線 1・2番のりば', 'Yotsubashi Line Platforms 1·2', '四桥线 1·2 号站台'),
  [-62, 8, -58, 44],
  {
    tracks: [
      track('1', 'x+', 'yotsubashi', names('住之江公園方面', 'Toward Suminoekoen', '往住之江公园')),
      track(
        '2',
        'x-',
        'yotsubashi',
        names('本町・西梅田方面', 'Toward Hommachi and Nishi-Umeda', '往本町、西梅田'),
      ),
    ],
  },
);
const sennichimaePlatform = area(
  'sennichimae-platform-1-2',
  'B3F',
  paid,
  'platform',
  names('千日前線 1・2番のりば', 'Sennichimae Line Platforms 1·2', '千日前线 1·2 号站台'),
  [-44, -6, -5, -2],
  {
    tracks: [
      track(
        '1',
        'z-',
        'sennichimae',
        names('鶴橋・南巽方面', 'Toward Tsuruhashi and Minami-tatsumi', '往鹤桥、南巽'),
      ),
      track('2', 'z+', 'sennichimae', names('野田阪神方面', 'Toward Nodahanshin', '往野田阪神')),
    ],
  },
);

const northHall = area(
  'midosuji-north-hall',
  'B1F',
  paid,
  'concourse',
  names('御堂筋線 北側改札内', 'Midosuji Line north paid concourse', '御堂筋线 北侧检票口内'),
  [-8, -3, 6, 16],
);
const southHall = area(
  'midosuji-south-hall',
  'B1F',
  paid,
  'concourse',
  names('御堂筋線 南側改札内', 'Midosuji Line south paid concourse', '御堂筋线 南侧检票口内'),
  [-8, 27, 6, 40],
);
const eastHall = area(
  'sennichimae-east-hall',
  'B2F',
  paid,
  'concourse',
  names('千日前線 東改札内', 'Sennichimae Line East Gate concourse', '千日前线 东检票口内'),
  [-26, -10, -8, -1],
);
const slope = area(
  'midosuji-sennichimae-slope',
  'B2F',
  paid,
  'passage',
  names(
    '御堂筋線 2番のりば連絡スロープ',
    'Slope to Midosuji Line Platform 2',
    '御堂筋线 2 号站台连接坡道',
  ),
  [-8, -4, -5, -1],
);
const transferHall = area(
  'midosuji-sennichimae-hall',
  'B3F',
  paid,
  'passage',
  names(
    '御堂筋線・千日前線 乗換通路',
    'Midosuji–Sennichimae transfer passage',
    '御堂筋线・千日前线 换乘通道',
  ),
  [-5, -6, 8, -2],
);
const westHall = area(
  'sennichimae-west-hall',
  'B2F',
  paid,
  'concourse',
  names('千日前線 西改札内', 'Sennichimae Line West Gate concourse', '千日前线 西检票口内'),
  [-58, -10, -36, -1],
);
const lineLink = area(
  'yotsubashi-sennichimae-passage',
  'B2F',
  paid,
  'passage',
  names(
    '四つ橋線・千日前線 乗換通路',
    'Yotsubashi–Sennichimae transfer passage',
    '四桥线・千日前线 换乘通道',
  ),
  [-67, -10, -58, -5],
);
const yotsubashiNorth = area(
  'yotsubashi-north-hall',
  'B1F',
  paid,
  'concourse',
  names('四つ橋線 北改札内', 'Yotsubashi Line North Gate concourse', '四桥线 北检票口内'),
  [-67, 3, -54, 24],
);
const yotsubashiSouthHall = area(
  'yotsubashi-south-hall',
  'B1F',
  paid,
  'concourse',
  names('四つ橋線 南改札内', 'Yotsubashi Line South Gate concourse', '四桥线 南检票口内'),
  [-66, 31, -54, 40],
);
walk('sennichimae-east-slope', eastHall, slope);
walk('midosuji-2-slope', slope, midosuji2, true, { ways: ['ramp'] });
walk('sennichimae-transfer-hall', transferHall, sennichimaePlatform);
walk('sennichimae-west-line-link', westHall, lineLink);

gate(
  'midosuji-north-east-gate',
  northConcourse,
  northHall,
  names('御堂筋線 北東改札', 'Midosuji Line North East Gate', '御堂筋线 北东检票口'),
  { x: 2, z: -3 },
  true,
);
gate(
  'midosuji-north-west-gate',
  northHall,
  northConcourse,
  names('御堂筋線 北西改札', 'Midosuji Line North West Gate', '御堂筋线 北西检票口'),
  { x: -6, z: -3 },
  true,
  {
    direction: 'forward',
    note: 'Exit only. The operator’s plan does not print this; it comes from the station article.',
  },
);
gate(
  'midosuji-middle-gate',
  middleConcourse,
  northHall,
  names('御堂筋線 中改札', 'Midosuji Line Middle Gate', '御堂筋线 中检票口'),
  { x: 0, z: 16 },
  true,
);
gate(
  'midosuji-south-north-gate',
  middleConcourse,
  southHall,
  names('御堂筋線 南北改札', 'Midosuji Line South-North Gate', '御堂筋线 南北检票口'),
  { x: 0, z: 27 },
  true,
  { direction: 'forward', note: 'Entry only, as printed on the operator’s plan.' },
);
gate(
  'midosuji-south-south-gate',
  southHall,
  southConcourse,
  names('御堂筋線 南南改札', 'Midosuji Line South-South Gate', '御堂筋线 南南检票口'),
  { x: 0, z: 40 },
  true,
  { direction: 'forward', note: 'Exit only, as printed on the operator’s plan.' },
);
gate(
  'sennichimae-east-gate',
  eastLobby,
  eastHall,
  names('千日前線 東改札', 'Sennichimae Line East Gate', '千日前线 东检票口'),
  { x: -20, z: -1 },
  null,
);
gate(
  'sennichimae-west-gate',
  westLobby,
  westHall,
  names('千日前線 西改札', 'Sennichimae Line West Gate', '千日前线 西检票口'),
  { x: -42, z: -1 },
  true,
);
gate(
  'yotsubashi-north-gate',
  westConcourse,
  yotsubashiNorth,
  names('四つ橋線 北改札', 'Yotsubashi Line North Gate', '四桥线 北检票口'),
  { x: -60, z: 3 },
  true,
);
gate(
  'yotsubashi-south-gate',
  yotsubashiSouth,
  yotsubashiSouthHall,
  names('四つ橋線 南改札', 'Yotsubashi Line South Gate', '四桥线 南检票口'),
  { x: -60, z: 40 },
  null,
);

const at = (line: ReturnType<typeof names>, ja: string, en: string, zh: string) =>
  names(`${line.ja} ${ja}`, `${line.en} ${en}`, `${line.zh} ${zh}`);
const one = {
  north: at(midosuji, '1番のりば 北側', 'Platform 1, north side', '1 号站台 北侧'),
  middle: at(midosuji, '1番のりば 中央', 'Platform 1, middle', '1 号站台 中部'),
  south: at(midosuji, '1番のりば 南側', 'Platform 1, south side', '1 号站台 南侧'),
};
const two = {
  north: at(midosuji, '2番のりば 北側', 'Platform 2, north side', '2 号站台 北侧'),
  middle: at(midosuji, '2番のりば 中央', 'Platform 2, middle', '2 号站台 中部'),
  south: at(midosuji, '2番のりば 南側', 'Platform 2, south side', '2 号站台 南侧'),
};
bank('midosuji-1-north', midosuji1, northHall, one.north, [4, 4], [4, 0], ['stairs', 'escalator']);
bank(
  'midosuji-1-middle',
  midosuji1,
  northHall,
  one.middle,
  [4, 12],
  [4, 8],
  ['stairs', 'escalator'],
);
bank(
  'midosuji-1-south',
  midosuji1,
  southHall,
  one.south,
  [4, 34],
  [4, 38],
  ['stairs', 'escalator'],
);
bank(
  'midosuji-2-north',
  midosuji2,
  northHall,
  two.north,
  [-3, 7],
  [-3, 3],
  ['stairs', 'escalator'],
);
bank('midosuji-2-middle', midosuji2, northHall, two.middle, [-3, 10], [-3, 13], ['stairs']);
bank(
  'midosuji-2-south',
  midosuji2,
  southHall,
  two.south,
  [-3, 38],
  [-3, 34],
  ['stairs', 'escalator'],
);

for (const [number, platform, hall, label, z] of [
  [17, midosuji1, northHall, one.middle, 14.5],
  [9, midosuji1, southHall, one.south, 30],
  [16, midosuji2, northHall, two.middle, 15],
  [10, midosuji2, southHall, two.south, 30],
] as const) {
  const x = platform === midosuji1 ? 4 : -3;
  lift(
    `midosuji-lift-${number}`,
    label,
    [
      [platform, x, z],
      [hall, x, z],
    ],
    { note: `City lift ${number}.` },
  );
}

// Midosuji ↔ Sennichimae: platform 1 by a direct lift, platform 2 by stairs or a slope and a lift.
lift(
  'midosuji-1-sennichimae-lift',
  at(midosuji, '1番のりば 千日前線側', 'Platform 1, Sennichimae Line end', '1 号站台 千日前线侧'),
  [
    [transferHall, 4, -3],
    [midosuji1, 4, -3],
  ],
  { note: 'City lift 18, second unit.' },
);
bank(
  'midosuji-2-sennichimae',
  transferHall,
  midosuji2,
  at(midosuji, '2番のりば 千日前線側', 'Platform 2, Sennichimae Line end', '2 号站台 千日前线侧'),
  [0, -3],
  [-3, 0],
  ['stairs', 'escalator'],
);
lift(
  'sennichimae-east-lift',
  at(sennichimae, 'ホーム 東側', 'platform, east end', '站台 东侧'),
  [
    [sennichimaePlatform, -11, -4],
    [eastHall, -11, -4],
  ],
  { note: 'City lift 18, first unit.' },
);
bank(
  'sennichimae-east',
  sennichimaePlatform,
  eastHall,
  at(sennichimae, 'ホーム 東側', 'platform, east end', '站台 东侧'),
  [-21, -4],
  [-17, -4],
  ['stairs', 'escalator'],
);
lift(
  'sennichimae-west-lift',
  at(sennichimae, 'ホーム 西側', 'platform, west end', '站台 西侧'),
  [
    [sennichimaePlatform, -38, -4],
    [westHall, -38, -4],
  ],
  { note: 'City lift 23.' },
);
bank(
  'sennichimae-west',
  sennichimaePlatform,
  westHall,
  at(sennichimae, 'ホーム 西側', 'platform, west end', '站台 西侧'),
  [-42, -4],
  [-46, -4],
  ['stairs', 'escalator'],
);

// Yotsubashi ↔ Sennichimae: up from B2F to B1F, then down to the platform.
const transferSide = at(
  yotsubashi,
  '千日前線乗換側',
  'Sennichimae Line transfer',
  '千日前线换乘侧',
);
lift(
  'yotsubashi-sennichimae-lift',
  transferSide,
  [
    [lineLink, -62, -7.5],
    [yotsubashiNorth, -62, 5],
  ],
  { note: 'City lift 24.' },
);
bank(
  'yotsubashi-sennichimae',
  lineLink,
  yotsubashiNorth,
  transferSide,
  [-65, -7.5],
  [-65, 5],
  ['stairs', 'escalator'],
);
const yotsubashiNorthEnd = at(yotsubashi, 'ホーム 北側', 'platform, north end', '站台 北侧');
lift(
  'yotsubashi-platform-lift',
  yotsubashiNorthEnd,
  [
    [yotsubashiPlatform, -60, 13],
    [yotsubashiNorth, -60, 13],
  ],
  { note: 'City lift 25.' },
);
bank(
  'yotsubashi-north',
  yotsubashiPlatform,
  yotsubashiNorth,
  yotsubashiNorthEnd,
  [-60, 22],
  [-60, 18],
  ['stairs', 'escalator'],
);
bank(
  'yotsubashi-south',
  yotsubashiPlatform,
  yotsubashiSouthHall,
  at(yotsubashi, 'ホーム 南側', 'platform, south end', '站台 南侧'),
  [-60, 32],
  [-60, 36],
  ['stairs', 'escalator'],
);
