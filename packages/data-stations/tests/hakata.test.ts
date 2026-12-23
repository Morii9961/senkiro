import { hakataHubDataset as data, hakataHub } from '@senkiro/data-stations/hakata';
import { validateStationHubDataset } from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { doorSync } from '../src/hakata/unconfirmed.ts';
import { hakataHubDataset as barrelData, hakataHub as barrelHub } from '../src/index.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const short = (id: string) => id.replace(/^sk:(?:link|place):hakata:/, '');

describe('Hakata Station', () => {
  it('validates both package exports and the three-operator registry', () => {
    expect(barrelHub).toBe(hakataHub);
    expect(barrelData).toBe(data);
    expect(hakataHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kyushu:hakata',
      wardOrCity: '福岡市博多区',
    });
    // The national registry IDs that the city pack and the route engine already use.
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:jp:ksj-009030', '009030,009033', '00'],
      ['sk:station:jp:ksj-009034', '009034,009035', null],
      ['sk:station:jp:ksj-009029', '009029,010163', 'K11'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B4F', -4],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['M2F', 1],
      ['2F', 2],
      ['3F', 3],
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
          "jr-kyushu-platform-1-2",
          "2F",
          [
            "1 鹿児島線 香椎・黒崎・小倉方面",
            "2 鹿児島線 香椎・黒崎・小倉方面 / 鹿児島線 特急 小倉・門司港方面 / 日豊線 特急 大分・佐伯・宮崎方面",
          ],
        ],
        [
          "jr-kyushu-platform-3-4",
          "2F",
          [
            "3 鹿児島線 香椎・黒崎・小倉方面 / 長崎線 特急 長崎・佐世保方面",
            "4 鹿児島線 香椎・黒崎・小倉方面 / 長崎線 特急 長崎・佐世保・ハウステンボス方面",
          ],
        ],
        [
          "jr-kyushu-platform-5-6",
          "2F",
          [
            "5 鹿児島線 久留米・大牟田方面 / 久大線 特急 由布院・大分方面",
            "6 鹿児島線 久留米・大牟田方面",
          ],
        ],
        [
          "jr-kyushu-platform-7-8",
          "2F",
          [
            "7 鹿児島線 久留米・大牟田方面 / 篠栗線（福北ゆたか線） 特急 直方方面",
            "8 篠栗線（福北ゆたか線） 篠栗・新飯塚・直方方面",
          ],
        ],
        [
          "shinkansen-platform-11-12",
          "3F",
          [
            "11 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面",
            "12 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "shinkansen-platform-13-14",
          "3F",
          [
            "13 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
            "14 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "shinkansen-platform-15-16",
          "3F",
          [
            "15 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
            "16 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "subway-airport-platform-1-2",
          "B3F",
          [
            "1 空港線 福岡空港方面",
            "2 空港線 天神方面",
          ],
        ],
        [
          "subway-nanakuma-platform-3-4",
          "B5F",
          [
            "3 七隈線 天神南方面",
            "4 七隈線 天神南方面",
          ],
        ],
      ]
    `);
  });

  it('records platform doors only where a source states them', () => {
    const doors = platforms.flatMap(({ id, tracks }) =>
      (tracks ?? []).flatMap(({ number, platformDoors }) =>
        platformDoors ? [[short(id), number, platformDoors.status, platformDoors.since]] : [],
      ),
    );
    expect(doors).toEqual([
      ['subway-airport-platform-1-2', '1', 'installed', null],
      ['subway-airport-platform-1-2', '2', 'installed', null],
      ['subway-nanakuma-platform-3-4', '3', 'installed', null],
      ['subway-nanakuma-platform-3-4', '4', 'installed', null],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    const prefixes = new Map<string, Set<string>>();
    for (const { names, tracks, stationId } of platforms) {
      const numbers = tracks?.map(({ number }) => number) ?? [];
      expect(names.ja).toMatch(new RegExp(`^\\S.* ${numbers.join('・')}番のりば$`));
      expect(names.en).toMatch(new RegExp(`^\\S.* Platforms ${numbers.join('·')}$`));
      expect(names.zh).toMatch(new RegExp(`^\\S.* ${numbers.join('·')} 号站台$`));
      const prefix = names.en?.replace(/ Platforms .*$/u, '') ?? '';
      prefixes.set(stationId ?? '', (prefixes.get(stationId ?? '') ?? new Set()).add(prefix));
    }
    expect([...prefixes.values()].map((set) => [...set])).toEqual([['JR'], ['JR'], ['Subway']]);
  });
});
