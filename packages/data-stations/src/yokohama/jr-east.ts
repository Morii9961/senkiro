import type { PlatformTrack } from '@senkiro/contracts';
import { installed, noDoors, sector, service, track } from './model.ts';
import { accessGuide, jrInfo, jrMap, jrTimetable, names, transferGuide } from './sources.ts';

export const jrEast = sector([
  jrMap.id,
  jrInfo.id,
  jrTimetable.id,
  accessGuide.id,
  transferGuide.id,
]);
const { area } = jrEast;
const paid = 'paid:jr-east';

const negishi = service(
  'jr-east-negishi',
  names('桜木町・磯子・大船方面', 'Toward Sakuragicho, Isogo and Ofuna', '往樱木町、矶子、大船'),
);
const keihinTohoku = service(
  'jr-east-keihin-tohoku',
  names('東京・上野・大宮方面', 'Toward Tokyo, Ueno and Omiya', '往东京、上野、大宫'),
);
const yokohamaLine = service(
  'jr-east-yokohama',
  names(
    '新横浜・町田・八王子方面',
    'Toward Shin-Yokohama, Machida and Hachioji',
    '往新横滨、町田、八王子',
  ),
);
const tokaidoSouth = service(
  'jr-east-tokaido',
  names('小田原・熱海・伊東方面', 'Toward Odawara, Atami and Ito', '往小田原、热海、伊东'),
);
const tokaidoNorth = service(
  'jr-east-tokaido',
  names(
    '東京・上野・大宮方面（上野東京ライン）',
    'Toward Tokyo, Ueno and Omiya (Ueno–Tokyo Line)',
    '往东京、上野、大宫（上野东京线）',
  ),
);
const yokosukaSouth = service(
  'jr-east-yokosuka',
  names(
    '保土ケ谷・鎌倉・久里浜方面',
    'Toward Hodogaya, Kamakura and Kurihama',
    '往保土谷、镰仓、久里滨',
  ),
);
const yokosukaNorth = service(
  'jr-east-yokosuka',
  names('品川・東京・千葉方面', 'Toward Shinagawa, Tokyo and Chiba', '往品川、东京、千叶'),
);
const shonanSouth = service(
  'jr-east-shonan-shinjuku',
  names('藤沢・平塚・小田原方面', 'Toward Fujisawa, Hiratsuka and Odawara', '往藤泽、平冢、小田原'),
);
const shonanNorth = service(
  'jr-east-shonan-shinjuku',
  names('渋谷・新宿・大宮方面', 'Toward Shibuya, Shinjuku and Omiya', '往涩谷、新宿、大宫'),
);
const naritaExpress = service(
  'jr-east-narita-express',
  names('成田空港方面', 'Toward Narita Airport', '往成田机场'),
);

const doors = installed('2019-11-13');

/** Four 1F islands, numbered from the Keikyu side (east, z+) to the west. */
function island(numbers: string, z: number, tracks: PlatformTrack[]) {
  return area(
    `jr-east-platform-${numbers}`,
    '1F',
    paid,
    'platform',
    names(
      `JR ${numbers.replace('-', '・')}番のりば`,
      `JR Platforms ${numbers.replace('-', '·')}`,
      `JR ${numbers.replace('-', '·')} 号站台`,
    ),
    [-44, z, 40, z + 4],
    { tracks },
  );
}

export const islands = {
  '3-4': island('3-4', 19, [
    track('3', 'z+', [negishi], doors),
    track('4', 'z-', [keihinTohoku, yokohamaLine], doors),
  ]),
  '5-6': island('5-6', 11, [
    track('5', 'z+', [tokaidoSouth], noDoors),
    track('6', 'z-', [tokaidoSouth], noDoors),
  ]),
  '7-8': island('7-8', 3, [
    track('7', 'z+', [tokaidoNorth], noDoors),
    track('8', 'z-', [tokaidoNorth], noDoors),
  ]),
  '9-10': island('9-10', -5, [
    track('9', 'z+', [yokosukaSouth, shonanSouth], noDoors),
    track('10', 'z-', [yokosukaNorth, shonanNorth, naritaExpress], noDoors),
  ]),
};
