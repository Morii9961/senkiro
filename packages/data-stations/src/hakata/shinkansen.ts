import { names, platformNames, track } from '../nagoya/hub-builder.ts';
import { jrAccess, jrMap, lines, sector, wikipedia, paid as zoneOf } from './sources.ts';

/** JR West: the Shinkansen station, which JR Kyushu's Shinkansen and the Hakata-Minami Line share. */
export const shinkansen = sector([jrMap.id, jrAccess.id, wikipedia.id]);
const { area } = shinkansen;
const paid = zoneOf('jr-west');

const southbound = [
  {
    railLineId: lines.kyushuShinkansen,
    towards: names('熊本・鹿児島中央方面', 'Toward Kumamoto, Kagoshima-Chuo', '往熊本、鹿儿岛中央'),
  },
  {
    railLineId: lines.hakataMinami,
    towards: names('博多南方面', 'Toward Hakata-Minami', '往博多南'),
  },
];
const sanyo = {
  railLineId: lines.sanyoShinkansen,
  towards: names('新大阪・東京方面', 'Toward Shin-Osaka, Tokyo', '往新大阪、东京'),
};

export const islands = (
  [
    ['11', '12', 12],
    ['13', '14', 20],
    ['15', '16', 28],
  ] as const
).map(([near, far, z]) => ({
  id: `${near}-${far}`,
  z,
  platform: area(
    `shinkansen-platform-${near}-${far}`,
    '3F',
    paid,
    'platform',
    platformNames(names('JR', 'JR', 'JR'), [near, far]),
    [-49, z - 2, 37, z + 2],
    {
      // Track 11 is a bay that starts southbound trains only.
      tracks: [
        track(near, 'z-', near === '11' ? southbound : [...southbound, sanyo]),
        track(far, 'z+', [...southbound, sanyo]),
      ],
      ...(near === '11'
        ? { note: 'Track 11 is an 8-car bay that ends at the Kokura end; track 12 runs through.' }
        : {}),
    },
  ),
}));
