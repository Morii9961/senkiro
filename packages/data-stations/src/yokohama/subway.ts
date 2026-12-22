import { installed, sector, service, track } from './model.ts';
import { accessGuide, names, subwayMap, transferGuide } from './sources.ts';

export const subway = sector([subwayMap.id, accessGuide.id, transferGuide.id]);
const { area } = subway;
const paid = 'paid:yokohama-subway';

const doors = installed('2007-04-28');

/** Runs north-west to south-east on the ground; drawn parallel to the other tracks. */
export const subwayPlatform = area(
  'subway-platform-1-2',
  'B3F',
  paid,
  'platform',
  names('ブルーライン 1・2番のりば', 'Blue Line Platforms 1·2', '蓝线 1·2 号站台'),
  [-56, -58, -20, -54],
  {
    tracks: [
      track(
        '1',
        'z+',
        [
          service(
            'yokohama-subway-blue',
            names(
              '関内・戸塚・湘南台方面',
              'Toward Kannai, Totsuka and Shonandai',
              '往关内、户冢、湘南台',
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
            'yokohama-subway-blue',
            names('新横浜・あざみ野方面', 'Toward Shin-Yokohama and Azamino', '往新横滨、あざみ野'),
          ),
        ],
        doors,
      ),
    ],
  },
);
