import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, buffer, installed, sector, service, track } from './model.ts';
import { accessGuide, names, sotetsuMap, transferGuide } from './sources.ts';

export const sotetsu = sector([sotetsuMap.id, accessGuide.id, transferGuide.id]);
const { area } = sotetsu;
const paid = 'paid:sotetsu';

const main = service(
  'sotetsu-main',
  names(
    '海老名・湘南台・新横浜・羽沢横浜国大方面',
    'Toward Ebina, Shonandai, Shin-Yokohama and Hazawa Yokohama-Kokudai',
    '往海老名、湘南台、新横滨、羽泽横滨国大',
  ),
);
const doors = {
  '1': installed('2017-02-21'),
  '2': installed('2016-12-20'),
  '3': installed('2016-03-06'),
};

/** Every track has a boarding face on one side and an alighting-only face on the other. */
function platform(
  numbers: string,
  alighting: boolean,
  z: readonly [number, number],
  tracks: PlatformTrack[],
) {
  const plural = numbers.includes('-') ? 'Platforms' : 'Platform';
  const bounds: Bounds = [-70, z[0], -34, z[1]];
  return area(
    `sotetsu-platform-${numbers}${alighting ? '-alighting' : ''}`,
    '2F',
    paid,
    'platform',
    names(
      `相鉄線 ${numbers.replace('-', '・')}番のりば${alighting ? '（降車専用）' : ''}`,
      `Sotetsu Line ${plural} ${numbers.replace('-', '·')}${alighting ? ' (arrivals only)' : ''}`,
      `相铁线 ${numbers.replace('-', '·')} 号站台${alighting ? '（仅下车）' : ''}`,
    ),
    bounds,
    { tracks, terminus: buffer('x+', sotetsuMap.id) },
  );
}

export const alighting3 = platform('3', true, [-44, -41], [track('3', 'z+', [], doors['3'])]);
export const boarding23 = platform(
  '2-3',
  false,
  [-37, -33],
  [track('2', 'z+', [main], doors['2']), track('3', 'z-', [main], doors['3'])],
);
export const alighting12 = platform(
  '1-2',
  true,
  [-29, -25.5],
  [track('1', 'z+', [], doors['1']), track('2', 'z-', [], doors['2'])],
);
export const boarding1 = platform(
  '1',
  false,
  [-21.5, -18.5],
  [track('1', 'z-', [main], doors['1'])],
);
