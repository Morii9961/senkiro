import type { PlatformTrack } from '@senkiro/contracts';
import { installed, sector, service, track } from './model.ts';
import { accessGuide, keikyuMap, names, transferGuide } from './sources.ts';

export const keikyu = sector([keikyuMap.id, accessGuide.id, transferGuide.id]);
const { area } = keikyu;
const paid = 'paid:keikyu';

const doors = installed('2019-09-19');

/** Two one-track platforms, not an island: changing direction means going down to a gate hall. */
function platform(number: string, bounds: readonly [number, number], tracks: PlatformTrack[]) {
  return area(
    `keikyu-platform-${number}`,
    '1F',
    paid,
    'platform',
    names(`京急線 ${number}番のりば`, `Keikyu Line Platform ${number}`, `京急线 ${number} 号站台`),
    [-20, bounds[0], 40, bounds[1]],
    { tracks },
  );
}

export const platform1 = platform(
  '1',
  [36, 39],
  [
    track(
      '1',
      'z-',
      [
        service(
          'keikyu-main',
          names(
            '上大岡・横須賀中央・三浦海岸方面',
            'Toward Kami-Ooka, Yokosuka-Chuo and Miurakaigan',
            '往上大冈、横须贺中央、三浦海岸',
          ),
        ),
      ],
      doors,
    ),
  ],
);
export const platform2 = platform(
  '2',
  [28.5, 31.5],
  [
    track(
      '2',
      'z-',
      [
        service(
          'keikyu-main',
          names('品川・羽田空港方面', 'Toward Shinagawa and Haneda Airport', '往品川、羽田机场'),
        ),
      ],
      doors,
    ),
  ],
);
