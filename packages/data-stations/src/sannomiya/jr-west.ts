import { doors, names } from '../hub-kit/hub-model.ts';
import { jrCentralSquare, jrEastSquare, jrWestLobby } from './public.ts';
import { accessGuide, cityMap, jrArticle, jrNews, osm, sector } from './sources.ts';

/** JR West refuses scripted requests, so everything here comes from the city and open sources. */
export const jrWest = sector([accessGuide.id, cityMap.id, jrArticle.id, jrNews.id, osm.id]);
const { area, bank, gate, lift } = jrWest;
const paid = 'paid:jr-west';

const service = (ja: string, en: string, zh: string) => ({
  railLineId: 'sk:line:kansai:jr-west-kobe' as const,
  towards: names(ja, en, zh),
});
const east = service(
  '尼崎・大阪・京都方面',
  'Toward Amagasaki, Osaka and Kyoto',
  '往尼崎、大阪、京都',
);
const west = service('西明石・姫路方面', 'Toward Nishi-Akashi and Himeji', '往西明石、姬路');
const fence = (since: string) =>
  doors(since, [jrArticle.id], 'Rope-type platform fence. Opening positions are schematic.');

const platform12 = area(
  'jr-platform-1-2',
  '3F',
  paid,
  'platform',
  names('JR神戸線 1・2番のりば', 'JR Kobe Line Platforms 1·2', 'JR神户线 1·2 号站台'),
  [0, -10, 46, -6],
  {
    tracks: [
      { number: '1', side: 'z-', services: [east], platformDoors: fence('2023-05-27') },
      { number: '2', side: 'z+', services: [east], platformDoors: fence('2019-11-22') },
    ],
  },
);
const platform34 = area(
  'jr-platform-3-4',
  '3F',
  paid,
  'platform',
  names('JR神戸線 3・4番のりば', 'JR Kobe Line Platforms 3·4', 'JR神户线 3·4 号站台'),
  [0, -2.8, 46, 1.2],
  {
    tracks: [
      { number: '3', side: 'z-', services: [west], platformDoors: fence('2019-10-20') },
      { number: '4', side: 'z+', services: [west], platformDoors: fence('2022-12-20') },
    ],
  },
);
const westHall = area(
  'jr-west-hall',
  '2F',
  paid,
  'concourse',
  names('JR 西口改札内', 'JR West Gate paid concourse', 'JR 西口检票口内'),
  [2, -11, 14, 2],
);
const hall = area(
  'jr-hall',
  '1F',
  paid,
  'concourse',
  names(
    'JR 中央口・東口改札内',
    'JR Central / East Gate paid concourse',
    'JR 中央口・东口检票口内',
  ),
  [8, -11, 30, 2],
);

gate(
  'jr-west-gate',
  jrWestLobby,
  westHall,
  names('JR 西口改札', 'JR West Gate', 'JR 西口检票口'),
  { x: 2, z: -5 },
  null,
);
gate(
  'jr-central-gate',
  jrCentralSquare,
  hall,
  names('JR 中央口改札', 'JR Central Gate', 'JR 中央口检票口'),
  { x: 8, z: -4.5 },
  true,
);
gate(
  'jr-east-gate',
  jrEastSquare,
  hall,
  names('JR 東口改札', 'JR East Gate', 'JR 东口检票口'),
  { x: 30, z: -4.5 },
  null,
);

for (const [platform, z, slug, numbers] of [
  [platform12, -8, 'jr-1-2', ['1・2', '1·2']],
  [platform34, -0.8, 'jr-3-4', ['3・4', '3·4']],
] as const) {
  const side = (ja: string, en: string, zh: string) =>
    names(
      `JR ${numbers[0]}番のりば ${ja}`,
      `JR Platforms ${numbers[1]}, ${en}`,
      `JR ${numbers[1]} 号站台 ${zh}`,
    );
  bank(
    `${slug}-west-gate`,
    westHall,
    platform,
    side('西口', 'West Gate side', '西口侧'),
    [6, z],
    [11, z],
    ['stairs', 'escalator'],
  );
  bank(
    `${slug}-central`,
    hall,
    platform,
    side('中央口側', 'Central Gate side', '中央口侧'),
    [12, z],
    [17, z],
    ['stairs'],
  );
  bank(
    `${slug}-east`,
    hall,
    platform,
    side('東口側', 'East Gate side', '东口侧'),
    [28, z],
    [24, z],
    ['stairs'],
  );
  lift(`${slug}-lift`, platform.names, [
    [hall, 20.5, z],
    [platform, 20.5, z],
  ]);
}
