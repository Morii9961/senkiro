import { installed, sector, service, track } from './model.ts';
import { accessGuide, minatomiraiMap, names, tokyuMap, transferGuide } from './sources.ts';

/**
 * One island platform and one fare area for two operators. The property line runs through the middle
 * of the station, Tokyu manages the whole of it, and trains run through, so the places carry Tokyu's
 * station ID. Track 1 names the Minatomirai Line, which is how its operator is found.
 */
export const tokyuMinatomirai = sector([
  tokyuMap.id,
  minatomiraiMap.id,
  accessGuide.id,
  transferGuide.id,
]);
const { area } = tokyuMinatomirai;
const paid = 'paid:tokyu';

const doors = installed('2015-03-07');

export const tokyuPlatform = area(
  'tokyu-minatomirai-platform-1-2',
  'B5F',
  paid,
  'platform',
  names(
    '東急東横線・みなとみらい線 1・2番のりば',
    'Tokyu Toyoko Line / Minatomirai Line Platforms 1·2',
    '东急东横线・港未来线 1·2 号站台',
  ),
  [-12, -15, 32, -11],
  {
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'yokohama-minatomirai',
            names(
              'みなとみらい・元町・中華街方面',
              'Toward Minatomirai and Motomachi-Chukagai',
              '往港未来、元町·中华街',
            ),
          ),
        ],
        doors,
      ),
      track(
        '2',
        'z-',
        [
          service(
            'tokyu-toyoko',
            names('武蔵小杉・渋谷方面', 'Toward Musashi-Kosugi and Shibuya', '往武藏小杉、涩谷'),
          ),
        ],
        doors,
      ),
    ],
  },
);
