import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { taikoSouthHall } from './jr-central.ts';
import { taikoSouthConcourse } from './public.ts';
import { accessGuide, aonamiMap, jrMap, lines, sector, paid as zoneOf } from './sources.ts';

export const aonami = sector([aonamiMap.id, jrMap.id]);
const { area, bank, gate, lift } = aonami;
const paid = zoneOf('aonami');

const services = [
  {
    railLineId: lines.aonami,
    towards: names('金城ふ頭方面', 'Toward Kinjo-futo', '往金城ふ頭'),
  },
];
const doors = {
  status: 'installed' as const,
  since: null,
  sourceIds: [accessGuide.id],
  note: 'The accessibility guide lists doors on both tracks. Door positions are schematic.',
};
const platform = area(
  'aonami-platform-1-2',
  '2F',
  paid,
  'platform',
  platformNames(names('あおなみ線', 'Aonami Line', '青波线'), ['1', '2']),
  [52, 29, 92, 33],
  { tracks: [track('1', 'z-', services, doors), track('2', 'z+', services, doors)] },
);
const hall = area(
  'aonami-hall',
  '1F',
  paid,
  'concourse',
  names('あおなみ線 改札内', 'Aonami Line concourse', '青波线 检票口内'),
  [50, 28, 82, 38],
);
gate(
  'aonami-gate',
  hall,
  taikoSouthConcourse,
  names('あおなみ線 改札口', 'Aonami Line Gate', '青波线 检票口'),
  [55, 38],
  true,
);
gate(
  'aonami-jr-transfer-gate',
  hall,
  taikoSouthHall,
  names('あおなみ線 JR線連絡改札口', 'Aonami Line–JR Transfer Gate', '青波线–JR 换乘检票口'),
  [50, 33],
  true,
  { gateKind: 'transfer' },
);
bank(
  'aonami-north-access',
  hall,
  platform,
  names('あおなみ線ホーム 改札側', 'Aonami Line platform, gate end', '青波线站台 检票口侧'),
  [57, 31],
  [62, 31],
  ['stairs', 'escalator'],
);
bank(
  'aonami-south-access',
  hall,
  platform,
  names('あおなみ線ホーム 奥側', 'Aonami Line platform, far end', '青波线站台 里侧'),
  [78, 31],
  [84, 31],
  ['stairs'],
);
lift('aonami-lift', names('あおなみ線ホーム', 'Aonami Line platform', '青波线站台'), [
  [hall, '1F', [71, 31]],
  [platform, '2F', [71, 31]],
]);
