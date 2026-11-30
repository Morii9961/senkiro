import { buffer, sector, service, track } from './model.ts';
import { spineSouth } from './public-bus.ts';
import { kintetsuAccess, kintetsuMap, names } from './sources.ts';

export const kintetsu = sector([kintetsuMap.id, kintetsuAccess.id]);
const { area, gate, walk } = kintetsu;
const paid = 'paid:kintetsu';

const hall = area(
  'kintetsu-concourse',
  '2F',
  paid,
  'concourse',
  names('近鉄 改札内コンコース', 'Kintetsu paid concourse', '近铁闸内站厅'),
  [-28, 12, -24, 37],
);
const direction = service(
  'kintetsu-kyoto',
  names(
    '近鉄奈良・橿原神宮前方面',
    'Toward Kintetsu-Nara and Kashiharajingu-mae',
    '往近铁奈良、橿原神宫前',
  ),
);

gate(
  'kintetsu-gate',
  spineSouth,
  hall,
  names('近鉄 京都駅改札', 'Kintetsu Kyoto Ticket Gate', '近铁京都站检票闸'),
  { x: -24, z: 25 },
  true,
);
// Kintetsu's platforms and gate are on the same storey. The Hachijo elevators and stairs are public.
for (const [number, z] of [
  ['1', 33],
  ['2', 26],
  ['3', 19],
  ['4', 12],
] as const) {
  const platform = area(
    `kintetsu-platform-${number}`,
    '2F',
    paid,
    'platform',
    names(`近鉄 ${number}番のりば`, `Kintetsu Platform ${number}`, `近铁 ${number} 号站台`),
    [-54, z, -28, z + 4],
    { tracks: [track(number, 'z-', [direction])], terminus: buffer('x+', kintetsuMap.id) },
  );
  walk(`kintetsu-concourse-to-${number}`, hall, platform);
}
