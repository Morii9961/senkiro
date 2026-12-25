import type { LocalizedNames, PlatformTrack, SkId } from '@senkiro/contracts';
import { buffer, doors, names } from '../hub-kit/hub-model.ts';
import { eastConcourse } from './public.ts';
import { cityMap, cityText, nankaiArticle, nankaiMap, osm, sector } from './sources.ts';

export const nankai = sector([nankaiMap.id, cityMap.id, cityText.id, nankaiArticle.id, osm.id]);
const { area, bank, entrance, gate, lift, walk } = nankai;
const paid = 'paid:nankai';

const line = (id: SkId<'line'>, towards: LocalizedNames) => ({ railLineId: id, towards });
const koya = line(
  'sk:line:jp:ksj-c22da2867a',
  names('高野山・和泉中央方面', 'Toward Koyasan and Izumi-Chuo', '往高野山、和泉中央'),
);
const main = line(
  'sk:line:jp:ksj-fbd393afc0',
  names('和歌山市方面', 'Toward Wakayamashi', '往和歌山市'),
);
const airport = line(
  'sk:line:jp:ksj-ab14f6ce36',
  names('関西空港方面', 'Toward Kansai Airport', '往关西机场'),
);
const none: ReturnType<typeof line>[] = [];
const track1Doors = doors(
  '2019-03-16',
  [nankaiArticle.id],
  'Doors for four-door trains. Door positions are schematic.',
);

/**
 * Nine platforms for eight terminal tracks, numbered from east to west. Tracks 2–7 have a boarding
 * platform on one side and an arrivals platform on the other; 0 and 1 share a track, as do 8 and 9.
 */
type Face = [number: string, services: PlatformTrack['services']];
const rows: { width: number; west?: Face; east?: Face; arrivals?: true }[] = [
  { width: 2.9, east: ['9', [main, airport]] },
  { width: 3.8, west: ['8', [main, airport]], east: ['7', [main, airport]] },
  { width: 2.6, west: ['7', none], east: ['6', none], arrivals: true },
  { width: 3.8, west: ['6', [main, airport]], east: ['5', [main, airport]] },
  { width: 2.6, west: ['5', none], east: ['4', none], arrivals: true },
  { width: 3.8, west: ['4', [koya]], east: ['3', [koya]] },
  { width: 2.6, west: ['3', none], east: ['2', none], arrivals: true },
  { width: 3.8, west: ['2', [koya]], east: ['1', [koya]] },
  { width: 2.9, west: ['0', [koya]] },
];
const slugOf = ({ east, west, arrivals }: (typeof rows)[number]) =>
  [east, west].flatMap((face) => face?.[0] ?? []).join('-') + (arrivals ? '-arrivals' : '');
/** The face on the other side of the same pair of rails: 0 and 1, 8 and 9, or an arrivals face. */
function acrossTrack(number: string, arrivals = false) {
  const other = { '0': '1', '1': '0', '8': '9', '9': '8' }[number] ?? number;
  const row = rows.find(
    (entry) =>
      [entry.east?.[0], entry.west?.[0]].includes(other) &&
      (other !== number || (entry.arrivals ?? false) !== arrivals),
  );
  if (!row) {
    throw new Error(`Nankai ${number} has no face across its track`);
  }
  return { placeId: `sk:place:namba:nankai-platform-${slugOf(row)}` as const, number: other };
}
const trackGap = 1.4;
const zFar = 114;

let x = 38;
const platforms = rows.map(({ width, west, east, arrivals }) => {
  const x0 = x;
  const x1 = Math.round((x0 + width) * 10) / 10;
  x = Math.round((x1 + trackGap) * 10) / 10;
  const tracks: PlatformTrack[] = [];
  for (const [face, side] of [
    [east, 'x+'],
    [west, 'x-'],
  ] as const) {
    if (face) {
      const [number, services] = face;
      tracks.push({
        number,
        side,
        services,
        ...(number === '1' && !arrivals ? { platformDoors: track1Doors } : {}),
        sameTrackAs: [acrossTrack(number, arrivals)],
      });
    }
  }
  const numbers = tracks.map(({ number }) => number);
  const plural = numbers.length > 1 ? 's' : '';
  const outer = numbers.some((number) => number === '0' || number === '1');
  const place = area(
    `nankai-platform-${numbers.join('-')}${arrivals ? '-arrivals' : ''}`,
    '3F',
    paid,
    'platform',
    names(
      `南海 ${numbers.join('・')}番のりば${arrivals ? '（降車専用）' : ''}`,
      `Nankai Platform${plural} ${numbers.join('·')}${arrivals ? ' (arrivals only)' : ''}`,
      `南海 ${numbers.join('·')} 号站台${arrivals ? '（仅下车）' : ''}`,
    ),
    [x0, 72, x1, zFar],
    {
      tracks,
      terminus: buffer(
        'z-',
        nankaiMap.id,
        outer
          ? 'Terminal face. The buffers of tracks 0 and 1 stand about 80 m further south than drawn.'
          : undefined,
      ),
    },
  );
  return { place, x: (x0 + x1) / 2, slug: numbers.join('-') + (arrivals ? '-arrivals' : '') };
});

const metroSide = area(
  'nankai-b1f',
  'B1F',
  'unpaid',
  'passage',
  names('南海なんば駅 地下1階', 'Nankai Namba B1F', '南海难波站 B1F'),
  [14, 44, 58, 54],
);
walk(
  'exit-4-slope',
  eastConcourse,
  metroSide,
  true,
  {},
  'Exit 4: three slopes in a row, with stairs and an escalator beside them.',
);
const street = area(
  'nankai-1f',
  '1F',
  'unpaid',
  'concourse',
  names('南海なんば駅 1階', 'Nankai Namba 1F', '南海难波站 1F'),
  [42, 47, 74, 66],
);
const centralLobby = area(
  'nankai-2f-lobby',
  '2F',
  'unpaid',
  'concourse',
  names('南海 2階中央改札前', 'Nankai 2F Central Gate lobby', '南海 2F 中央检票口外'),
  [40, 48, 78, 66],
);
const northLobby = area(
  'nankai-3f-lobby',
  '3F',
  'unpaid',
  'concourse',
  names('南海 3階北改札前', 'Nankai 3F North Gate lobby', '南海 3F 北检票口外'),
  [38, 48, 78, 66],
);
const southLobby = area(
  'nankai-2f-south-lobby',
  '2F',
  'unpaid',
  'concourse',
  names('南海 2階南改札前', 'Nankai 2F South Gate lobby', '南海 2F 南检票口外'),
  [40, 112, 78, 118],
);
const northHall = area(
  'nankai-3f-hall',
  '3F',
  paid,
  'concourse',
  names('南海 3階北改札内', 'Nankai 3F North Gate concourse', '南海 3F 北检票口内'),
  [38, 66, 78, 72],
);
const centralHall = area(
  'nankai-2f-hall',
  '2F',
  paid,
  'concourse',
  names('南海 2階中央改札内', 'Nankai 2F Central Gate concourse', '南海 2F 中央检票口内'),
  [38, 66, 78, 86],
);
const hallPassage = area(
  'nankai-2f-passage',
  '2F',
  paid,
  'passage',
  names('南海 2階改札内連絡通路', 'Nankai 2F paid passage', '南海 2F 检票口内连接通道'),
  [54, 86, 62, 97],
);
const southHall = area(
  'nankai-2f-south-hall',
  '2F',
  paid,
  'concourse',
  names('南海 2階南改札内', 'Nankai 2F South Gate concourse', '南海 2F 南检票口内'),
  [38, 97, 78, 112],
);
walk('nankai-hall-passage-north', centralHall, hallPassage, false);
walk('nankai-hall-passage-south', hallPassage, southHall, false);

entrance(
  'nankai-north-exit',
  street,
  names('南海 北出口', 'Nankai North Exit', '南海 北出口'),
  43.5,
  48.5,
);
entrance(
  'nankai-east-exit',
  street,
  names('南海 東出口', 'Nankai East Exit', '南海 东出口'),
  72.5,
  64.5,
);
entrance(
  'nankai-west-exit',
  street,
  names('南海 西出口', 'Nankai West Exit', '南海 西出口'),
  43.5,
  64.5,
);

gate(
  'nankai-north-gate',
  northLobby,
  northHall,
  names('南海 3階北改札口', 'Nankai 3F North Gate', '南海 3F 北检票口'),
  { x: 58, z: 66 },
  true,
);
gate(
  'nankai-central-gate',
  centralLobby,
  centralHall,
  names('南海 2階中央改札口', 'Nankai 2F Central Gate', '南海 2F 中央检票口'),
  { x: 58, z: 66 },
  null,
  { note: 'No lift to the platforms behind this gate.' },
);
gate(
  'nankai-south-gate',
  southLobby,
  southHall,
  names('南海 2階南改札口', 'Nankai 2F South Gate', '南海 2F 南检票口'),
  { x: 58, z: 112 },
  null,
  { hoursNote: '07:00–23:30 JST', note: 'No lift to the platforms behind this gate.' },
);

for (const { place, x: middle, slug } of platforms) {
  walk(`nankai-hall-${slug}`, northHall, place);
  const from = (hall: LocalizedNames) =>
    names(
      `${place.names.ja} ${hall.ja}`,
      `${place.names.en}, ${hall.en}`,
      `${place.names.zh} ${hall.zh}`,
    );
  bank(
    `nankai-central-${slug}`,
    centralHall,
    place,
    from(names('中央改札側', 'Central Gate side', '中央检票口侧')),
    [middle, 76],
    [middle, 82],
    ['stairs', 'escalator'],
  );
  bank(
    `nankai-south-${slug}`,
    southHall,
    place,
    from(names('南改札側', 'South Gate side', '南检票口侧')),
    [middle, 108],
    [middle, 102],
    ['stairs'],
  );
}

lift(
  'nankai-lift-6',
  names('南海 地下鉄連絡側', 'Nankai, subway side', '南海 地铁连接侧'),
  [
    [metroSide, 48, 52],
    [street, 48, 52],
  ],
  { note: 'City lift 6.' },
);
bank(
  'nankai-metro-side',
  metroSide,
  street,
  names('南海 地下鉄連絡側', 'Nankai, subway side', '南海 地铁连接侧'),
  [53, 49],
  [53, 53],
  ['stairs', 'escalator'],
);
lift(
  'nankai-direct-lift',
  names('南海 北改札直通', 'Nankai, North Gate direct', '南海 北检票口直达'),
  [
    [street, 52, 62],
    [northLobby, 52, 62],
  ],
  { note: 'City lift 2. It does not stop at 2F.' },
);
lift(
  'nankai-lift-1',
  names('南海 なんばCITY側', 'Nankai, Namba CITY side', '南海 なんばCITY侧'),
  [
    [street, 66, 52],
    [centralLobby, 66, 52],
    [northLobby, 66, 52],
  ],
  { note: 'City lift 1. Its B1F stop at Namba CITY is left out.' },
);
bank(
  'nankai-grand-stairs',
  street,
  northLobby,
  names('南海 大階段', 'Nankai grand stairway', '南海 大楼梯'),
  [58, 50],
  [58, 60],
  ['stairs', 'escalator'],
);
bank(
  'nankai-central-street',
  street,
  centralLobby,
  names('南海 1階・2階間', 'Nankai 1F–2F', '南海 1F–2F 之间'),
  [62, 60],
  [62, 56],
  ['stairs', 'escalator'],
);
