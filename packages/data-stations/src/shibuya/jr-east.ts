import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doorPlan,
  doors,
  jrMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

/** JR East: two islands on 2F, gates above and below them. North (Shinjuku) is z−. */
export const jrEast = sector([jrMap.id, accessGuide.id, wikipedia.id]);
const { area } = jrEast;
const paid = zoneOf('jr-east');
const jr = names('JR', 'JR', 'JR');

/** The newspaper speaks of the Yamanote Line only; tracks 3 and 4 have no statement either way. */
const yamanoteDoors = doors(
  'planned',
  null,
  [doorPlan.id],
  'No platform doors in March 2025; planned by fiscal 2028.',
);
const yamanote = (towards: ReturnType<typeof names>) => [service('jr-east-yamanote', towards)];

export const platform12 = area(
  'jr-east-platform-1-2',
  '2F',
  paid,
  'platform',
  platformNames(jr, ['1', '2']),
  [-24, 8, -18, 114],
  {
    tracks: [
      track(
        '1',
        'x-',
        yamanote(
          names('新宿・池袋・上野方面', 'Toward Shinjuku, Ikebukuro, Ueno', '往新宿、池袋、上野'),
        ),
        yamanoteDoors,
      ),
      track(
        '2',
        'x+',
        yamanote(
          names(
            '品川・浜松町・東京方面',
            'Toward Shinagawa, Hamamatsucho, Tokyo',
            '往品川、滨松町、东京',
          ),
        ),
        yamanoteDoors,
      ),
    ],
  },
);

export const platform34 = area(
  'jr-east-platform-3-4',
  '2F',
  paid,
  'platform',
  platformNames(jr, ['3', '4']),
  [-12, 12, -6, 124],
  {
    tracks: [
      track('3', 'x-', [
        service(
          'jr-east-saikyo',
          names(
            '新宿・池袋・赤羽・大宮方面',
            'Toward Shinjuku, Ikebukuro, Akabane, Omiya',
            '往新宿、池袋、赤羽、大宫',
          ),
        ),
        service(
          'jr-east-shonan-shinjuku',
          names(
            '大宮・宇都宮・高崎方面',
            'Toward Omiya, Utsunomiya, Takasaki',
            '往大宫、宇都宫、高崎',
          ),
        ),
        service('jr-east-narita-express', names('新宿方面', 'Toward Shinjuku', '往新宿')),
      ]),
      track('4', 'x+', [
        service(
          'jr-east-saikyo',
          names(
            '恵比寿・大崎・りんかい線・相鉄線方面',
            'Toward Ebisu, Osaki, the Rinkai Line and the Sotetsu Line',
            '往惠比寿、大崎、临海线、相铁线',
          ),
        ),
        service(
          'jr-east-shonan-shinjuku',
          names(
            '横浜・大船・小田原・逗子方面',
            'Toward Yokohama, Ofuna, Odawara, Zushi',
            '往横滨、大船、小田原、逗子',
          ),
        ),
        service(
          'jr-east-narita-express',
          names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
        ),
      ]),
    ],
  },
);
