import type { PlatformSide } from '@senkiro/contracts';
import { type Bounds, names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  metroMap,
  sector,
  service,
  tokyuMap,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

/**
 * The underground station: Den-en-toshi, Hanzomon, Toyoko and Fukutoshin Lines behind one set of gates.
 * Tokyu manages all of it, so the places carry Tokyu's station ID; the tracks name the lines, which is
 * how Tokyo Metro's two lines are found.
 */
export const tokyu = sector([tokyuMap.id, metroMap.id, accessGuide.id, wikipedia.id]);
const { area } = tokyu;
const paid = zoneOf('tokyu');

const denentoshiDoors = doors('installed', '2019-03-23', [accessGuide.id, wikipedia.id]);
/** The guide lists the doors on tracks 3 to 6 without a date. */
const toyokoDoors = doors('installed', null, [accessGuide.id]);

export const denentoshiPlatform = area(
  'tokyu-platform-1-2',
  'B3F',
  paid,
  'platform',
  platformNames(
    names('田園都市線・半蔵門線', 'Den-en-toshi / Hanzomon Line', '田园都市线·半藏门线'),
    ['1', '2'],
  ),
  [-86, -3, 36, 3],
  {
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'tokyu-denentoshi',
            names(
              '二子玉川・長津田・中央林間方面',
              'Toward Futako-tamagawa, Nagatsuta, Chuo-rinkan',
              '往二子玉川、长津田、中央林间',
            ),
          ),
        ],
        denentoshiDoors,
      ),
      track(
        '2',
        'z-',
        [
          service(
            'tokyo-metro-hanzomon',
            names(
              '表参道・大手町・押上方面',
              'Toward Omote-sando, Otemachi, Oshiage',
              '往表参道、大手町、押上',
            ),
          ),
        ],
        denentoshiDoors,
      ),
    ],
  },
);

const toyoko = [
  service(
    'tokyu-toyoko',
    names('横浜・元町・中華街方面', 'Toward Yokohama, Motomachi-Chukagai', '往横滨、元町·中华街'),
  ),
];
const fukutoshin = [
  service(
    'tokyo-metro-fukutoshin',
    names(
      '新宿三丁目・池袋・和光市方面',
      'Toward Shinjuku-sanchome, Ikebukuro, Wakoshi',
      '往新宿三丁目、池袋、和光市',
    ),
  ),
];

function island(
  slug: string,
  prefix: ReturnType<typeof names>,
  services: typeof toyoko,
  [west, east]: readonly [string, string],
  bounds: Bounds,
) {
  const face = (number: string, side: PlatformSide) => track(number, side, services, toyokoDoors);
  return area(slug, 'B5F', paid, 'platform', platformNames(prefix, [east, west]), bounds, {
    tracks: [face(east, 'x+'), face(west, 'x-')],
  });
}

/** Numbered from the east: 3 and 4 toward Yokohama, 5 and 6 toward Shinjuku-sanchome. */
export const toyokoPlatform = island(
  'tokyu-platform-3-4',
  names('東横線', 'Toyoko Line', '东横线'),
  toyoko,
  ['4', '3'],
  [34, -42, 40, 76],
);
export const fukutoshinPlatform = island(
  'tokyu-platform-5-6',
  names('副都心線', 'Fukutoshin Line', '副都心线'),
  fukutoshin,
  ['6', '5'],
  [22, -42, 28, 76],
);
