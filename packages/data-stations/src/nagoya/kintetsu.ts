import type { StationPlace } from '@senkiro/contracts';
import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import { kintetsuTransferHall } from './jr-central.ts';
import { kintetsuLobby, kintetsuStreet } from './public.ts';
import {
  accessGuide,
  jrMap,
  kintetsuJrRoute,
  kintetsuMap,
  lines,
  sector,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

export const kintetsu = sector([kintetsuMap.id, kintetsuJrRoute.id]);
const { area, bank, entrance, gate, walk } = kintetsu;
const paid = zoneOf('kintetsu');

const prefix = names('近鉄', 'Kintetsu', '近铁');
const services = [
  {
    railLineId: lines.kintetsu,
    towards: names('大阪・伊勢志摩方面', 'Toward Osaka and Ise-Shima', '往大阪、伊势志摩'),
  },
];
const terminus: NonNullable<StationPlace['terminus']> = {
  end: 'x-',
  sourceIds: [kintetsuMap.id],
  note: 'Terminal end. Buffer and track details are schematic.',
};
const track3Doors = {
  status: 'installed' as const,
  since: '2025-12-20',
  sourceIds: [accessGuide.id, wikipedia.id],
  note: 'Track 2 is planned to follow in fiscal 2026. Door positions are schematic.',
};

/** The face across the same pair of rails. */
const face = (slug: string, number: string) => ({
  placeId: `sk:place:nagoya:kintetsu-platform-${slug}` as const,
  number,
});

/** Four platform faces from west (z+) to east. The second one is for getting off only. */
const platforms = {
  '4-5': [
    [66, 1, 104, 4.5],
    platformNames(prefix, ['4', '5']),
    [
      { ...track('4', 'z-', services), sameTrackAs: [face('3-4-arrivals', '4')] },
      track('5', 'z+', services),
    ],
  ],
  '3-4-arrivals': [
    [66, -6, 104, -2.5],
    platformNames(prefix, ['3', '4'], true),
    [
      { ...track('3', 'z-', []), sameTrackAs: [face('2-3', '3')] },
      { ...track('4', 'z+', []), sameTrackAs: [face('4-5', '4')] },
    ],
  ],
  '2-3': [
    [66, -13, 104, -9.5],
    platformNames(prefix, ['2', '3']),
    [
      track('2', 'z-', services),
      {
        ...track('3', 'z+', services, track3Doors),
        sameTrackAs: [face('3-4-arrivals', '3')],
      },
    ],
  ],
  '1': [[66, -20, 104, -16.5], platformNames(prefix, ['1']), [track('1', 'z-', services)]],
} as const satisfies Record<
  string,
  readonly [Bounds, ReturnType<typeof names>, NonNullable<StationPlace['tracks']>]
>;

/** The head of the platforms, level with them and with the underground gate. */
export const kintetsuHall = area(
  'kintetsu-hall',
  'B1F',
  paid,
  'concourse',
  names('近鉄 地下改札口内', 'Kintetsu Underground Gate concourse', '近铁 地下检票口内'),
  [60, -15, 66, 5],
);
/** The east end of the head, past the shops: track 1 and the way to Meitetsu. */
export const kintetsuEastHall = area(
  'kintetsu-east-hall',
  'B1F',
  paid,
  'concourse',
  names(
    '近鉄 1番のりば・名鉄線側',
    'Kintetsu concourse, track 1 and Meitetsu side',
    '近铁 1 号站台、名铁侧',
  ),
  [60, -26.5, 66, -15],
);
walk('kintetsu-hall-east-hall', kintetsuHall, kintetsuEastHall);
const footbridge = area(
  'kintetsu-footbridge',
  'M1F',
  paid,
  'passage',
  names('近鉄 正面改札口内 連絡橋', 'Kintetsu Front Gate footbridge', '近铁 正面检票口内天桥'),
  [82, -20, 86, 5],
  {
    note: 'The plan also draws a small gated landing half-way along the bridge without a name or a way out of it; it is not modelled.',
  },
);
export const kintetsuFront = area(
  'kintetsu-front-lobby',
  'M1F',
  'unpaid',
  'concourse',
  names('近鉄 正面改札口外', 'Kintetsu Front Gate lobby', '近铁 正面检票口外'),
  [80, -27, 98, -20],
);

for (const [id, [bounds, label, tracks]] of Object.entries(platforms)) {
  const platform = area(`kintetsu-platform-${id}`, 'B1F', paid, 'platform', label, bounds, {
    tracks: [...tracks],
    terminus,
  });
  walk(`kintetsu-platform-${id}-hall`, platform, id === '1' ? kintetsuEastHall : kintetsuHall);
  const z = (bounds[1] + bounds[3]) / 2;
  const side = (ja: string, en: string, zh: string) =>
    names(`${label.ja} ${ja}`, `${label.en}, ${en}`, `${label.zh} ${zh}`);
  bank(
    `kintetsu-${id}-bridge-north`,
    platform,
    footbridge,
    side('連絡橋 改札側', 'footbridge, gate side', '天桥 检票口侧'),
    [78, z],
    [83, z],
    ['stairs', 'escalator'],
  );
  if (id !== '2-3') {
    bank(
      `kintetsu-${id}-bridge-south`,
      platform,
      footbridge,
      side('連絡橋 奥側', 'footbridge, far side', '天桥 里侧'),
      [90, z],
      [85, z],
      ['stairs'],
    );
  }
}

gate(
  'kintetsu-underground-gate',
  kintetsuHall,
  kintetsuLobby,
  names('近鉄 地下改札口', 'Kintetsu Underground Gate', '近铁 地下检票口'),
  [60, -12],
  true,
);
gate(
  'kintetsu-front-gate',
  footbridge,
  kintetsuFront,
  names('近鉄 正面改札口', 'Kintetsu Front Gate', '近铁 正面检票口'),
  [84, -20],
  null,
);

const jrSide = sector([kintetsuMap.id, jrMap.id]);
jrSide.gate(
  'kintetsu-jr-transfer-gate',
  kintetsuHall,
  kintetsuTransferHall,
  names(
    '近鉄 JR線・新幹線連絡改札口',
    'Kintetsu–JR and Shinkansen Transfer Gate',
    '近铁–JR、新干线换乘检票口',
  ),
  [60, 2],
  null,
  {
    gateKind: 'transfer',
    note: 'Reached from JR by stairs and escalators only, so no step-free route uses it.',
  },
);
export const kintetsuJr = jrSide;

bank(
  'kintetsu-front-access',
  kintetsuFront,
  kintetsuStreet,
  names('近鉄 正面改札口 1階方面', 'Kintetsu Front Gate, way up to 1F', '近铁 正面检票口 往 1 层'),
  [95, -23.5],
  [95, -29],
  [
    'stairs',
    {
      kind: 'escalator',
      note: 'The January 2026 transfer guide also drew a lift here; the plan of 1 August 2026 does not.',
    },
  ],
);
entrance(
  'kintetsu-front-exit',
  kintetsuStreet,
  names('近鉄 正面出入口', 'Kintetsu Front Entrance', '近铁 正面出入口'),
  [93, -48],
);
