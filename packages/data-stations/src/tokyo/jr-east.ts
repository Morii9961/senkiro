import type { PlatformTrack } from '@senkiro/contracts';
import { type Bounds, buffer, installed, sector, service, track } from './model.ts';
import { accessGuide, jrMap, jrMapEn, names } from './sources.ts';

/** JR East conventional lines above ground: tracks 1–10, the 1F passages and the B1F concourses. */
export const jrEast = sector([jrMap.id, jrMapEn.id, accessGuide.id], 'jr-east-tokyo');
const { area } = jrEast;
const paid = 'paid:jr-east';

const chuo = service(
  'jr-east-chuo-rapid',
  names(
    '御茶ノ水・新宿・立川方面',
    'Toward Ochanomizu, Shinjuku and Tachikawa',
    '往御茶之水、新宿、立川',
  ),
);
const keihinNorth = service(
  'jr-east-keihin-tohoku',
  names('上野・大宮方面', 'Toward Ueno and Omiya', '往上野、大宫'),
);
const keihinSouth = service(
  'jr-east-keihin-tohoku',
  names('蒲田・関内方面', 'Toward Kamata and Kannai', '往蒲田、关内'),
);
const yamanoteUeno = service(
  'jr-east-yamanote',
  names('上野・池袋方面', 'Toward Ueno and Ikebukuro', '往上野、池袋'),
);
const yamanoteShinagawa = service(
  'jr-east-yamanote',
  names('品川・渋谷方面', 'Toward Shinagawa and Shibuya', '往品川、涩谷'),
);
const uenoTokyo = [
  service('jr-east-joban', names('上野・水戸方面', 'Toward Ueno and Mito', '往上野、水户')),
  service(
    'jr-east-utsunomiya',
    names('上野・大宮・宇都宮方面', 'Toward Ueno, Omiya and Utsunomiya', '往上野、大宫、宇都宫'),
  ),
  service(
    'jr-east-takasaki',
    names('上野・大宮・高崎方面', 'Toward Ueno, Omiya and Takasaki', '往上野、大宫、高崎'),
  ),
];
const tokaido = service(
  'jr-east-tokaido',
  names(
    '品川・横浜・小田原・熱海・伊東方面',
    'Toward Shinagawa, Yokohama, Odawara, Atami and Ito',
    '往品川、横滨、小田原、热海、伊东',
  ),
);

/** 2F, from Marunouchi (z−) to Yaesu (z+). Every island is 4 units deep with 4 units of track between. */
function island(pair: string, [x0, z0, x1, z1]: Bounds, tracks: PlatformTrack[], south = false) {
  const [a, b] = pair.split('-');
  return area(
    `jr-east-platform-${pair}`,
    '2F',
    paid,
    'platform',
    names(
      `JR東日本 ${a}・${b}番のりば`,
      `JR East Platforms ${a}·${b}`,
      `JR东日本 ${a}·${b} 号站台`,
    ),
    [x0, z0, x1, z1],
    { tracks, ...(south ? { terminus: buffer('x-', jrMap.id) } : {}) },
  );
}
export const islands = {
  '1-2': island(
    '1-2',
    [-44, -36, 50, -32],
    [track('1', 'z-', [chuo]), track('2', 'z+', [chuo])],
    true,
  ),
  '3-4': island(
    '3-4',
    [-50, -28, 44, -24],
    [track('3', 'z-', [keihinNorth], installed()), track('4', 'z+', [yamanoteUeno], installed())],
  ),
  '5-6': island(
    '5-6',
    [-50, -20, 44, -16],
    [
      track('5', 'z-', [yamanoteShinagawa], installed()),
      track('6', 'z+', [keihinSouth], installed()),
    ],
  ),
  '7-8': island(
    '7-8',
    [-50, -12, 44, -8],
    [track('7', 'z-', uenoTokyo), track('8', 'z+', uenoTokyo)],
  ),
  '9-10': island(
    '9-10',
    [-50, -4, 44, 0],
    [track('9', 'z-', [tokaido]), track('10', 'z+', [tokaido])],
  ),
};
