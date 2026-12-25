import { installed, sector, service, track } from './model.ts';
import { southPassage, southWestPlaza, westPlaza } from './public.ts';
import { accessGuide, names, subwayMap, transferGuide } from './sources.ts';

export const subway = sector([subwayMap.id, accessGuide.id, transferGuide.id]);
const { area, bank, gate, lift, walk } = subway;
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

const hall = area(
  'subway-hall',
  'B2F',
  paid,
  'concourse',
  names('ブルーライン 改札内', 'Blue Line concourse', '蓝线 检票口内'),
  [-50, -60, -26, -52],
);
const southLobby = area(
  'subway-south-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names(
    'ブルーライン JR・相鉄方面改札前',
    'Blue Line JR / Sotetsu Gate lobby',
    '蓝线 JR・相铁方向检票口外',
  ),
  [-62, -60, -50, -49],
);
const northLobby = area(
  'subway-north-lobby',
  'B2F',
  'unpaid',
  'concourse',
  names(
    'ブルーライン 改札口前（あざみ野寄り）',
    'Blue Line gate lobby, Azamino end',
    '蓝线 检票口外（あざみ野侧）',
  ),
  [-26, -60, -14, -49],
);
const southUnderpass = area(
  'subway-south-underpass',
  'B1F',
  'unpaid',
  'passage',
  names(
    'ブルーライン 地下通路（出口1〜5）',
    'Blue Line underpass, Exits 1–5',
    '蓝线 地下通道（出口 1–5）',
  ),
  [-64, -60, -40, -28],
);
const northUnderpass = area(
  'subway-north-underpass',
  'B1F',
  'unpaid',
  'passage',
  names(
    'ブルーライン 地下通路（出口6〜10）',
    'Blue Line underpass, Exits 6–10',
    '蓝线 地下通道（出口 6–10）',
  ),
  [-26, -60, -8, -46],
);

gate(
  'subway-south-gate',
  southLobby,
  hall,
  names('ブルーライン JR・相鉄方面改札', 'Blue Line JR / Sotetsu Gate', '蓝线 JR・相铁方向检票口'),
  { x: -50, z: -56 },
  true,
);
gate(
  'subway-north-gate',
  northLobby,
  hall,
  names(
    'ブルーライン 改札口（あざみ野寄り）',
    'Blue Line gate, Azamino end',
    '蓝线 检票口（あざみ野侧）',
  ),
  { x: -26, z: -56 },
  null,
);

bank(
  'subway-platform-north',
  subwayPlatform,
  hall,
  names(
    'ブルーラインホーム あざみ野寄り',
    'Blue Line platform, Azamino end',
    '蓝线站台 あざみ野侧',
  ),
  [-33, -56],
  [-37, -56],
  ['stairs', 'escalator'],
);
bank(
  'subway-platform-south',
  subwayPlatform,
  hall,
  names('ブルーラインホーム 湘南台寄り', 'Blue Line platform, Shonandai end', '蓝线站台 湘南台侧'),
  [-47, -56],
  [-43, -56],
  ['stairs', 'escalator'],
);
lift('subway-platform-lift', names('ブルーラインホーム', 'Blue Line platform', '蓝线站台'), [
  [subwayPlatform, 'B3F', -29, -56],
  [hall, 'B2F', -29, -56],
]);

bank(
  'subway-exit-3-side',
  southLobby,
  southUnderpass,
  names('ブルーライン 出口3側', 'Blue Line, Exit 3 side', '蓝线 出口 3 侧'),
  [-59, -52],
  [-59, -44],
  ['stairs', 'escalator'],
);
bank(
  'subway-exit-1-side',
  southLobby,
  southUnderpass,
  names('ブルーライン 出口1・2側', 'Blue Line, Exit 1 and 2 side', '蓝线 出口 1、2 侧'),
  [-53, -58],
  [-47, -58],
  ['stairs'],
);
lift('subway-exit-5-lift', names('ブルーライン 出口5', 'Blue Line Exit 5', '蓝线 出口 5'), [
  [southLobby, 'B2F', -53, -51],
  [southUnderpass, 'B1F', -53, -51],
  [southWestPlaza, '1F', -53, -51],
]);
bank(
  'subway-exit-5',
  southUnderpass,
  southWestPlaza,
  names('ブルーライン 出口5 階段側', 'Blue Line Exit 5 stairway', '蓝线 出口 5 楼梯侧'),
  [-46, -50],
  [-42, -50],
  ['stairs'],
);
// Exit 3 has a ramp beside its stairs; the transfer guide uses it between JR, Keikyu and the subway.
walk('subway-exit-3-south-passage', southUnderpass, southPassage, true, {
  ways: ['steps', 'ramp'],
});

bank(
  'subway-exit-7-side',
  northLobby,
  northUnderpass,
  names('ブルーライン 出口6〜10側', 'Blue Line, Exits 6–10 side', '蓝线 出口 6–10 侧'),
  [-22, -54],
  [-18, -54],
  ['stairs', 'escalator'],
);
bank(
  'subway-exit-8',
  northUnderpass,
  westPlaza,
  names('ブルーライン 出口8', 'Blue Line Exit 8', '蓝线 出口 8'),
  [-10, -48],
  [-9, -40],
  ['stairs'],
);
