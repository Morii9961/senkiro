import { ikebukuroHubDataset as data, ikebukuroHub } from '@senkiro/data-stations/ikebukuro';
import { validateStationHubDataset } from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { ikebukuroHubDataset as barrelData, ikebukuroHub as barrelHub } from '../src/index.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const short = (id: string) => id.replace(/^sk:(?:link|place):ikebukuro:/, '');

describe('Ikebukuro Station', () => {
  it('validates both package exports and the four-operator registry', () => {
    expect(barrelHub).toBe(ikebukuroHub);
    expect(barrelData).toBe(data);
    expect(ikebukuroHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:ikebukuro',
      wardOrCity: '東京都豊島区',
    });
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:kanto:jr-east-ikebukuro', '003390,003391', 'JY13'],
      ['sk:station:kanto:tobu-ikebukuro', '003381', 'TJ01'],
      ['sk:station:kanto:seibu-ikebukuro', '003418', 'SI01'],
      ['sk:station:kanto:tokyo-metro-ikebukuro', '003389,003400,003379', 'M25'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B4F', -4],
      ['MB2F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['2F', 1],
    ]);
  });

  it('keeps stable platform IDs with the official tracks, floors and directions', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const lines = new Map(data.lines.map(({ id, names }) => [id, names.ja]));
    expect(
      platforms.map(({ id, levelId, tracks }) => [
        short(id),
        floors.get(levelId),
        tracks?.map(
          ({ number, services }) =>
            `${number} ${services.map((s) => `${lines.get(s.railLineId)} ${s.towards?.ja}`).join(' / ')}`,
        ),
      ]),
    ).toMatchInlineSnapshot(`
      [
        [
          "jr-east-platform-1-2",
          "1F",
          [
            "1 埼京線 新宿・渋谷・大崎・りんかい線・相鉄線方面",
            "2 湘南新宿ライン 横浜・小田原・鎌倉方面",
          ],
        ],
        [
          "jr-east-platform-3-4",
          "1F",
          [
            "3 湘南新宿ライン 大宮・宇都宮・高崎方面",
            "4 埼京線 赤羽・武蔵浦和・大宮・川越方面",
          ],
        ],
        [
          "jr-east-platform-5-6",
          "1F",
          [
            "5 山手線 新宿・渋谷・品川方面",
            "6 山手線 新宿・渋谷・品川方面",
          ],
        ],
        [
          "jr-east-platform-7-8",
          "1F",
          [
            "7 山手線 日暮里・上野・東京方面",
            "8 山手線 日暮里・上野・東京方面",
          ],
        ],
        [
          "tobu-platform-5",
          "1F",
          [
            "5 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "tobu-platform-3-4",
          "1F",
          [
            "3 東武東上線 川越・小川町方面",
            "4 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "tobu-platform-1-2",
          "1F",
          [
            "1 東武東上線 川越・小川町方面",
            "2 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "seibu-platform-1",
          "1F",
          [
            "1 西武池袋線 降車専用",
          ],
        ],
        [
          "seibu-platform-2-3",
          "1F",
          [
            "2 西武池袋線 所沢・飯能・西武秩父方面",
            "3 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-4-5",
          "1F",
          [
            "4 西武池袋線 降車専用",
            "5 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-6-7",
          "1F",
          [
            "6 西武池袋線 降車専用",
            "7 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-limited-express",
          "1F",
          [
            "特急 西武池袋線 特急 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "metro-marunouchi-platform-1-2",
          "B2F",
          [
            "1 丸ノ内線 荻窪方面",
            "2 丸ノ内線 荻窪方面",
          ],
        ],
        [
          "metro-yurakucho-platform-3-4",
          "B2F",
          [
            "3 有楽町線 新木場方面",
            "4 有楽町線 和光市方面",
          ],
        ],
        [
          "metro-fukutoshin-platform-5-6",
          "B4F",
          [
            "5 副都心線 渋谷方面",
            "6 副都心線 和光市方面",
          ],
        ],
      ]
    `);
  });
});
