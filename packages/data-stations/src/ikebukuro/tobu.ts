import { names, type Point } from '../hub-kit/hub-builder.ts';
import { tobu5, tobu12, tobu34, tobuRailway } from './platforms.ts';
import { centralPassage, northPassage, orangeRoad, southGateSquare } from './public.ts';
import { paid } from './sources.ts';

/** Tobu: the South Gate on 1F at the closed end of the tracks, and two halls below the platforms. */
const { area, bank, gate, lift, walk } = tobuRailway;
const zone = paid('tobu');

const southHall = area(
  'tobu-south-hall',
  '1F',
  zone,
  'concourse',
  names('東武 南改札口 改札内', 'Tobu South Gate hall', '东武 南检票口 检票口内'),
  [-12, -41, 0, -27.2],
);
const central1Hall = area(
  'tobu-central-1-hall',
  'B1F',
  zone,
  'concourse',
  names('東武 中央1改札口 改札内', 'Tobu Central 1 Gate hall', '东武 中央1检票口 检票口内'),
  [0, -41, 21, -26],
);
const northHall = area(
  'tobu-north-hall',
  'B1F',
  zone,
  'concourse',
  names(
    '東武 中央2・北改札口 改札内',
    'Tobu hall of the Central 2 and North Gates',
    '东武 中央2·北检票口 检票口内',
  ),
  [33, -41, 50, -26],
);

gate(
  'tobu-south-gate',
  southHall,
  southGateSquare,
  names('東武 南改札口', 'Tobu South Gate', '东武 南检票口'),
  [-12, -34],
  true,
  { note: 'On Tobu’s wheelchair route.' },
);
gate(
  'tobu-central-1-gate',
  central1Hall,
  centralPassage,
  names('東武 中央1改札口', 'Tobu Central 1 Gate', '东武 中央1检票口'),
  [21, -33],
  true,
  { note: 'On Tobu’s wheelchair route. JR’s 中央1改札 is a different gate.' },
);
gate(
  'tobu-jr-transfer-gate',
  central1Hall,
  orangeRoad,
  names('東武 JR線のりかえ改札口', 'Tobu gate toward JR', '东武 JR线换乘检票口'),
  [12, -26],
  true,
  {
    note: 'A ticket gate onto Orange Road, in spite of its name. JR’s Central Gate 1 stands across the road.',
  },
);
gate(
  'tobu-central-2-gate',
  northHall,
  centralPassage,
  names('東武 中央2改札口', 'Tobu Central 2 Gate', '东武 中央2检票口'),
  [33, -33],
  null,
  { note: 'Stairs only behind this gate; JR’s 中央2改札 is a different gate.' },
);
gate(
  'tobu-north-gate',
  northHall,
  northPassage,
  names('東武 北改札口', 'Tobu North Gate', '东武 北检票口'),
  [50, -33],
  null,
  { note: 'Stairs only behind this gate.' },
);

const platforms = [
  { platform: tobu5, slug: 'tobu-5', z: -39.5, north: 2 },
  { platform: tobu34, slug: 'tobu-3-4', z: -34.6, north: 2 },
  { platform: tobu12, slug: 'tobu-1-2', z: -29.2, north: 3 },
] as const;
for (const { platform, slug, z, north } of platforms) {
  walk(`${slug}-slope`, southHall, platform, true, 'Slopes on Tobu’s wheelchair route.', {
    ways: ['ramp'],
  });
  const { ja, en, zh } = platform.names;
  const point = (x: number): Point => [x, z];
  lift(`${slug}-lift`, names(`${ja} エレベーター`, `${en}, lift`, `${zh} 电梯`), [
    [central1Hall, 'B1F', point(3)],
    [platform, '1F', point(3)],
  ]);
  for (const [index, x] of [8, 15].entries()) {
    bank(
      `${slug}-central-1-${index + 1}`,
      central1Hall,
      platform,
      names(
        `${ja} 中央1改札口側 ${index + 1}`,
        `${en}, Central 1 Gate ${index + 1}`,
        `${zh} 中央1检票口一侧 ${index + 1}`,
      ),
      point(x),
      point(x + 4),
      ['stairs'],
    );
  }
  for (let index = 0; index < north; index += 1) {
    const x = 35 + index * 5.5;
    bank(
      `${slug}-north-${index + 1}`,
      northHall,
      platform,
      names(
        `${ja} 中央2・北改札口側 ${index + 1}`,
        `${en}, Central 2 and North Gates ${index + 1}`,
        `${zh} 中央2·北检票口一侧 ${index + 1}`,
      ),
      point(x),
      point(x + 3),
      ['stairs'],
    );
  }
}

/** Read through this module, so that a bundler cannot drop the gates and stairs entered above. */
export const tobuParts = { places: tobuRailway.places, links: tobuRailway.links };
