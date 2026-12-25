import type { LocalizedNames } from '@senkiro/contracts';
import type { Bounds } from '../hub-kit/hub-model.ts';
import { names } from '../hub-kit/hub-model.ts';
import {
  accessGuide,
  cityMap,
  cityText,
  kintetsuAccess,
  kintetsuMap,
  metroMap,
  sector,
} from './sources.ts';

/** Passages outside every gate, and the street corners their lifts and stairs reach. */
export const passages = sector([
  metroMap.id,
  cityMap.id,
  cityText.id,
  accessGuide.id,
  kintetsuMap.id,
  kintetsuAccess.id,
]);
const { area, bank, entrance, lift, walk } = passages;

export const northConcourse = area(
  'midosuji-north-concourse',
  'B1F',
  'unpaid',
  'concourse',
  names('御堂筋線 北改札前', 'Midosuji Line north concourse', '御堂筋线 北侧检票口外'),
  [-14, -13, 16, -3],
);
export const eastConcourse = area(
  'midosuji-east-concourse',
  'B1F',
  'unpaid',
  'passage',
  names('御堂筋線 東側通路', 'Midosuji Line east passage', '御堂筋线 东侧通道'),
  [6, -3, 14, 50],
);
export const middleConcourse = area(
  'midosuji-middle-concourse',
  'B1F',
  'unpaid',
  'concourse',
  names('御堂筋線 中改札前', 'Midosuji Line middle concourse', '御堂筋线 中检票口外'),
  [-8, 16, 6, 27],
);
export const southConcourse = area(
  'midosuji-south-concourse',
  'B1F',
  'unpaid',
  'concourse',
  names('御堂筋線 南南改札前', 'Midosuji Line south concourse', '御堂筋线 南南检票口外'),
  [-8, 40, 6, 50],
);
export const nambaWalk = area(
  'namba-walk',
  'B1F',
  'unpaid',
  'passage',
  names('なんばウォーク', 'Namba Walk', '难波WALK'),
  [-50, -12, -14, -4],
  { manager: 'commercial' },
);
export const westConcourse = area(
  'yotsubashi-north-concourse',
  'B1F',
  'unpaid',
  'concourse',
  names('四つ橋線 北改札前', 'Yotsubashi Line north concourse', '四桥线 北检票口外'),
  [-72, -12, -50, 3],
);
export const yotsubashiPassage = area(
  'yotsubashi-east-passage',
  'B1F',
  'unpaid',
  'passage',
  names('四つ橋線 東側通路', 'Yotsubashi Line east passage', '四桥线 东侧通道'),
  [-54, 3, -48, 48],
);
export const yotsubashiSouth = area(
  'yotsubashi-south-concourse',
  'B1F',
  'unpaid',
  'concourse',
  names('四つ橋線 南改札前', 'Yotsubashi Line south concourse', '四桥线 南检票口外'),
  [-66, 40, -54, 48],
);
export const ocatPassage = area(
  'ocat-passage',
  'B1F',
  'unpaid',
  'passage',
  names('JR難波駅 OCAT連絡通路', 'JR Namba Station / OCAT passage', 'JR难波站・OCAT 连接通道'),
  [-98, -12, -72, -6],
);
/** Each pair of gates faces one shared lobby on B2F. */
export const eastLobby = area(
  'east-gates-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names(
    '近鉄・阪神・千日前線 東改札前',
    'Kintetsu / Hanshin / Sennichimae East Gates lobby',
    '近铁・阪神・千日前线 东检票口外',
  ),
  [-26, -1, -8, 3],
);
export const westLobby = area(
  'west-gates-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names(
    '近鉄・阪神・千日前線 西改札前',
    'Kintetsu / Hanshin / Sennichimae West Gates lobby',
    '近铁・阪神・千日前线 西检票口外',
  ),
  [-58, -1, -36, 3],
);

walk('north-east-concourse', northConcourse, eastConcourse);
walk('middle-east-concourse', middleConcourse, eastConcourse);
walk('south-east-concourse', southConcourse, eastConcourse);
walk('namba-walk-midosuji', nambaWalk, northConcourse);
walk('namba-walk-yotsubashi', nambaWalk, westConcourse);
walk('yotsubashi-north-east', westConcourse, yotsubashiPassage);
walk('yotsubashi-south-east', yotsubashiPassage, yotsubashiSouth);
walk(
  'yotsubashi-ocat',
  westConcourse,
  ocatPassage,
  true,
  { ways: ['ramp', 'moving_walkway'] },
  'A long slope with a moving walkway beside it. The city prints B1F at this end and B2F at the west end; the whole passage is drawn on B1F.',
);

bank(
  'east-gates',
  eastLobby,
  nambaWalk,
  names('東改札側', 'East Gates side', '东检票口侧'),
  [-16, 1],
  [-17, -6],
  ['stairs', 'escalator'],
);
bank(
  'west-gates',
  westLobby,
  westConcourse,
  names('西改札側', 'West Gates side', '西检票口侧'),
  [-46, 1],
  [-51.4, 1],
  ['stairs', 'escalator'],
);
lift(
  'west-gates-lift',
  names('西改札側', 'West Gates side', '西检票口侧'),
  [
    [westLobby, -55, 1],
    [westConcourse, -55, 1],
  ],
  { note: 'City lift 22. A 3 m slope follows it on B2F.' },
);

/** Street corners are separate islands: the roads between them are outside the station plans. */
function corner(slug: string, label: LocalizedNames, bounds: Bounds, x: number, z: number) {
  const place = area(`${slug}-street`, '1F', 'unpaid', 'concourse', label, bounds);
  entrance(
    slug,
    place,
    names(`${label.ja}（地上）`, `${label.en} (street)`, `${label.zh}（地面）`),
    x,
    z,
  );
  return place;
}

const exit15 = corner(
  'exit-15-b',
  names('出口15-B・なんばHIPS', 'Exit 15-B / Namba HIPS', '15-B 号出入口・难波HIPS'),
  [0, -14, 10, -6],
  8,
  -12.5,
);
const exit24 = corner(
  'exit-24',
  names(
    '出口24・御堂筋グランドビル',
    'Exit 24 / Midosuji Grand Building',
    '24 号出入口・御堂筋Grand大楼',
  ),
  [-14, -14, -4, -6],
  -6,
  -12.5,
);
const exit22 = corner(
  'exit-22',
  names('出口22・近鉄難波ビル', 'Exit 22 / Kintetsu Namba Building', '22 号出入口・近铁难波大楼'),
  [-28, -12, -18, -5],
  -26.5,
  -6.5,
);
const exit13 = corner(
  'exit-13',
  names(
    '出口13・難波御堂筋ビル',
    'Exit 13 / Namba Midosuji Building',
    '13 号出入口・难波御堂筋大楼',
  ),
  [-15, 17, -4, 25],
  -13.5,
  18.5,
);
const exit1 = corner('exit-1', names('出口1', 'Exit 1', '1 号出入口'), [9, 26, 19, 34], 17.5, 27.5);
const exit10 = corner(
  'exit-10',
  names(
    '出口10・難波御堂筋センタービル',
    'Exit 10 / Namba Midosuji Center Building',
    '10 号出入口・难波御堂筋中心大楼',
  ),
  [-16, 41, -4, 49],
  -14.5,
  42.5,
);
const exit26 = corner(
  'exit-26-b',
  names(
    '出口26-B・湊町リバープレイス',
    'Exit 26-B / Minatomachi River Place',
    '26-B 号出入口・湊町リバープレイス',
  ),
  [-72, -17, -61, -9],
  -70.5,
  -15.5,
);
const exit30 = corner(
  'exit-30',
  names(
    '出口30・マルイト難波ビル',
    'Exit 30 / Maruito Namba Building',
    '30 号出入口・マルイト難波ビル',
  ),
  [-74, -5, -63, 3],
  -72.5,
  1.5,
);
const exit31 = corner(
  'exit-31',
  names('出口31', 'Exit 31', '31 号出入口'),
  [-52, 40, -43, 48],
  -44.5,
  41.5,
);
const exit32 = corner(
  'exit-32',
  names('出口32', 'Exit 32', '32 号出入口'),
  [-68, 42, -58, 51],
  -66.5,
  49.5,
);

for (const [slug, from, to, label, number, x, z, hoursNote] of [
  ['exit-15-b', northConcourse, exit15, exit15.names, 15, 3, -10.5, undefined],
  ['exit-24', northConcourse, exit24, exit24.names, 14, -9, -10.5, '08:00–20:00 JST'],
  ['exit-22', nambaWalk, exit22, exit22.names, 13, -23, -9, '07:30–20:00 JST'],
  ['exit-13', middleConcourse, exit13, exit13.names, 12, -6, 20, '05:00–24:00 JST'],
  ['exit-1', eastConcourse, exit1, exit1.names, 8, 11, 29, undefined],
  ['exit-10', southConcourse, exit10, exit10.names, 7, -6, 44, '05:00–24:00 JST'],
  ['exit-26-b', westConcourse, exit26, exit26.names, 20, -67, -10.5, undefined],
  ['exit-30', westConcourse, exit30, exit30.names, 19, -68, -1, undefined],
] as const) {
  lift(
    `${slug}-lift`,
    label,
    [
      [from, x, z],
      [to, x, z],
    ],
    { ...(hoursNote ? { hoursNote } : {}), note: `City lift ${number}.` },
  );
}
for (const [slug, from, to, label, low, high, flights] of [
  ['exit-15-b', northConcourse, exit15, exit15.names, [7, -5], [7, -8], ['stairs']],
  ['exit-24', northConcourse, exit24, exit24.names, [-6, -5], [-6, -8], ['stairs']],
  ['exit-22', nambaWalk, exit22, exit22.names, [-20, -10.5], [-20, -7], ['stairs']],
  ['exit-13', middleConcourse, exit13, exit13.names, [-5.5, 24], [-10, 23], ['stairs']],
  ['exit-1', eastConcourse, exit1, exit1.names, [11, 33], [15, 32], ['stairs']],
  ['exit-10', southConcourse, exit10, exit10.names, [-6, 48], [-11, 47], ['stairs']],
  ['exit-26-b', westConcourse, exit26, exit26.names, [-63, -8], [-63, -11], ['stairs']],
  ['exit-30', westConcourse, exit30, exit30.names, [-65, 1], [-69, 1.8], ['stairs', 'escalator']],
  ['exit-31', yotsubashiPassage, exit31, exit31.names, [-50, 45], [-46, 45], ['stairs']],
  ['exit-32', yotsubashiSouth, exit32, exit32.names, [-60, 46], [-63, 47], ['stairs']],
] as const) {
  bank(slug, from, to, label, low, high, flights);
}
