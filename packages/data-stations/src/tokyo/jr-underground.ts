import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, buffer, sector, service, track } from './model.ts';
import { accessGuide, jrMap, jrMapEn, names } from './sources.ts';

/** JR East underground: Sobu and Yokosuka Lines on B5F, Keiyo and Musashino Lines on B4F. */
export const jrUnderground = sector([jrMap.id, jrMapEn.id, accessGuide.id], 'jr-east-tokyo');
const paid = 'paid:jr-east';

const yokosuka = service(
  'jr-east-yokosuka',
  names(
    '横浜・大船・逗子・久里浜方面',
    'Toward Yokohama, Ofuna, Zushi and Kurihama',
    '往横滨、大船、逗子、久里滨',
  ),
);
const sobuRapid = service(
  'jr-east-yokosuka',
  names('千葉・成田空港方面', 'Toward Chiba and Narita Airport', '往千叶、成田机场'),
);
const naritaExpress = service(
  'jr-east-narita-express',
  names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
);

function underground(
  line: 'sobu' | 'keiyo',
  a: string,
  b: string,
  bounds: Bounds,
  tracks: PlatformTrack[],
) {
  const label =
    line === 'sobu'
      ? names('総武地下', 'Sobu Underground', '总武地下')
      : names('京葉地下', 'Keiyo Underground', '京叶地下');
  return jrUnderground.area(
    `jr-east-${line}-platform-${a}-${b}`,
    line === 'sobu' ? 'B5F' : 'B4F',
    paid,
    'platform',
    names(
      `JR東日本 ${label.ja} ${a}・${b}番のりば`,
      `JR East ${label.en} Platforms ${a}·${b}`,
      `JR东日本 ${label.zh} ${a}·${b} 号站台`,
    ),
    bounds,
    { tracks, ...(line === 'keiyo' ? { terminus: buffer('z-', jrMap.id) } : {}) },
  );
}

/** Track 1 lies nearest to Yaesu, track 4 nearest to Marunouchi. */
export const sobu = {
  '1-2': underground(
    'sobu',
    '1',
    '2',
    [-46, -54, 46, -50],
    [track('2', 'z-', [yokosuka, sobuRapid]), track('1', 'z+', [yokosuka, sobuRapid])],
  ),
  '3-4': underground(
    'sobu',
    '3',
    '4',
    [-46, -62, 46, -58],
    [
      track('4', 'z-', [yokosuka, sobuRapid, naritaExpress]),
      track('3', 'z+', [yokosuka, sobuRapid, naritaExpress]),
    ],
  ),
};

const keiyoLine = service(
  'jr-east-keiyo',
  names(
    '舞浜・海浜幕張・蘇我方面',
    'Toward Maihama, Kaihimmakuhari and Soga',
    '往舞滨、海滨幕张、苏我',
  ),
);
const musashino = service(
  'jr-east-musashino',
  names('舞浜・西船橋方面', 'Toward Maihama and Nishi-Funabashi', '往舞滨、西船桥'),
);
/** These platforms run east–west: buffers at the Marunouchi end, trains leave toward Yaesu. */
export const keiyo = {
  '1-2': underground(
    'keiyo',
    '1',
    '2',
    [-98, -50, -94, 20],
    [track('2', 'x-', [keiyoLine, musashino]), track('1', 'x+', [keiyoLine, musashino])],
  ),
  '3-4': underground(
    'keiyo',
    '3',
    '4',
    [-106, -50, -102, 20],
    [track('4', 'x-', [keiyoLine, musashino]), track('3', 'x+', [keiyoLine, musashino])],
  ),
};
