import type { SkId } from '@senkiro/contracts';
import { JAPAN_LINES } from '@senkiro/data-japan/lines';
import { getJapanStation, JAPAN_STATIONS } from '@senkiro/data-japan/stations';
import { describe, expect, it } from 'vitest';
import { DESIGNATED_SECTIONS } from '../src/long-distance/designated-sections.ts';
import { JR_OPERATORS } from '../src/long-distance/route.ts';
import * as tables from '../src/long-distance/station-tables.ts';
import {
  CENTRAL_TOKYO_NETWORK,
  FARE_CITY_ZONES,
  NAGOYA_ACCESSIBILITY_SECTION,
  OSAKA_URBAN_SECTION,
  parseStationTable,
  RULE_STATIONS,
  SHARED_STATION_IDS,
  SUBURBAN_AREAS,
  YAMANOTE_ZONE,
} from '../src/long-distance/stations.ts';

const normalized = (name: string) =>
  name.normalize('NFKC').replaceAll('ケ', 'ヶ').replaceAll('祇', '祗');
const jrOperators = new Set<string>(Object.values(JR_OPERATORS));
const allTables: [string, string][] = Object.entries(tables).flatMap(([group, content]) =>
  typeof content === 'string'
    ? [[group, content] as [string, string]]
    : Object.entries<string>(content).map(([key, table]): [string, string] => [
        `${group} ${key}`,
        table,
      ]),
);

describe('station tables of the JR rules against the national catalogue', () => {
  it.each(allTables)('%s names existing JR stations', (_, table) => {
    const stations = parseStationTable(table);
    expect(stations.size).toBeGreaterThan(0);
    const wrong = [...stations].filter(([id, name]) => {
      const station = getJapanStation(id);
      return (
        station === undefined ||
        normalized(station.nameJa) !== normalized(name) ||
        !jrOperators.has(station.operatorId)
      );
    });
    expect(wrong).toEqual([]);
  });

  it('has every station the articles name', () => {
    const wrong = Object.entries(RULE_STATIONS).filter(
      ([name, id]) => normalized(getJapanStation(id)?.nameJa ?? '') !== normalized(name),
    );
    expect(wrong).toEqual([]);
  });

  it('joins only stations of one name that lie next to each other', () => {
    for (const pair of SHARED_STATION_IDS) {
      const [a, b] = pair.map((id) => getJapanStation(id));
      expect(a?.nameJa, pair.join()).toBe(b?.nameJa);
      const [lonA = 0, latA = 0] = a?.coordinates ?? [];
      const [lonB = 1, latB = 1] = b?.coordinates ?? [];
      expect(Math.hypot(lonA - lonB, latA - latB), a?.nameJa).toBeLessThan(0.012);
    }
  });

  it('joins every JR station that two companies share', () => {
    const joined = new Set(SHARED_STATION_IDS.map((pair) => [...pair].sort().join()));
    const byName = new Map<string, (typeof JAPAN_STATIONS)[number][]>();
    for (const station of JAPAN_STATIONS) {
      if (jrOperators.has(station.operatorId)) {
        byName.set(station.nameJa, [...(byName.get(station.nameJa) ?? []), station]);
      }
    }
    const missing = [...byName.values()].flatMap((stations) =>
      stations.flatMap((a, index) =>
        stations.slice(index + 1).flatMap((b) => {
          const distance = Math.hypot(
            a.coordinates[0] - b.coordinates[0],
            a.coordinates[1] - b.coordinates[1],
          );
          return distance < 0.012 && !joined.has([a.id, b.id].sort().join())
            ? [`${a.nameJa} ${a.id} ${b.id}`]
            : [];
        }),
      ),
    );
    expect(missing).toEqual([]);
  });
});

describe('zones and areas', () => {
  const names = (tag: string) => {
    const zone = FARE_CITY_ZONES.find(({ zoneTag }) => zoneTag === tag);
    return new Set(zone?.stationIds.map((id) => normalized(getJapanStation(id)?.nameJa ?? '')));
  };

  it('has the eleven cities of Article 86 and the Yamanote zone of Article 87', () => {
    expect(
      FARE_CITY_ZONES.map(({ zoneTag, centralStationId, stationIds }) => [
        zoneTag,
        getJapanStation(centralStationId)?.nameJa,
        names(zoneTag).size,
        stationIds.includes(centralStationId),
      ]),
    ).toMatchInlineSnapshot(`
      [
        [
          "city-zone:tokyo",
          "東京",
          77,
          true,
        ],
        [
          "city-zone:yokohama",
          "横浜",
          44,
          true,
        ],
        [
          "city-zone:nagoya",
          "名古屋",
          13,
          true,
        ],
        [
          "city-zone:kyoto",
          "京都",
          16,
          true,
        ],
        [
          "city-zone:osaka",
          "大阪",
          54,
          true,
        ],
        [
          "city-zone:kobe",
          "神戸",
          19,
          true,
        ],
        [
          "city-zone:hiroshima",
          "広島",
          39,
          true,
        ],
        [
          "city-zone:kitakyushu",
          "小倉",
          28,
          true,
        ],
        [
          "city-zone:fukuoka",
          "博多",
          18,
          true,
        ],
        [
          "city-zone:sendai",
          "仙台",
          27,
          true,
        ],
        [
          "city-zone:sapporo",
          "札幌",
          26,
          true,
        ],
        [
          "city-zone:tokyo-yamanote",
          "東京",
          37,
          true,
        ],
      ]
    `);
  });

  it('counts Kobe, Kitakyushu and Fukuoka from Kobe, Kokura and Hakata', () => {
    const central = (tag: string) =>
      getJapanStation(
        FARE_CITY_ZONES.find(({ zoneTag }) => zoneTag === tag)?.centralStationId ?? '',
      )?.nameJa;
    expect(central('city-zone:kobe')).toBe('神戸');
    expect(central('city-zone:kitakyushu')).toBe('小倉');
    expect(central('city-zone:fukuoka')).toBe('博多');
  });

  it('leaves out the stations the drawings leave out', () => {
    expect(names('city-zone:kobe')).not.toContain('道場');
    for (const name of ['姪浜', '下山門', '今宿', '九大学研都市', '周船寺']) {
      expect(names('city-zone:fukuoka')).not.toContain(name);
    }
    expect(names('city-zone:tokyo-yamanote')).not.toContain('蒲田');
    expect(names('city-zone:tokyo-yamanote')).not.toContain('大久保');
  });

  it('keeps the Yamanote zone inside the thick lines of Article 70', () => {
    expect(YAMANOTE_ZONE.stationIds.every((id) => CENTRAL_TOKYO_NETWORK.has(id))).toBe(true);
  });

  it('has areas of a plausible size', () => {
    expect([...SUBURBAN_AREAS].map(([tag, { size }]) => [tag, size])).toMatchInlineSnapshot(`
      [
        [
          "suburban:tokyo",
          751,
        ],
        [
          "suburban:osaka",
          363,
        ],
        [
          "suburban:fukuoka",
          120,
        ],
        [
          "suburban:niigata",
          107,
        ],
        [
          "suburban:sendai",
          225,
        ],
      ]
    `);
    expect([OSAKA_URBAN_SECTION.size, NAGOYA_ACCESSIBILITY_SECTION.size]).toMatchInlineSnapshot(`
      [
        209,
        67,
      ]
    `);
    expect(DESIGNATED_SECTIONS).toHaveLength(8);
  });

  it('knows no Shinkansen-only station inside the Fukuoka, Niigata, Sendai and Tokyo areas', () => {
    const shinkansenOnly = JAPAN_STATIONS.filter(
      ({ id, lineIds, operatorId }) =>
        jrOperators.has(operatorId) &&
        !SHARED_STATION_IDS.flat().some((shared) => shared === id) &&
        lineIds.length > 0 &&
        lineIds.every((id) =>
          JAPAN_LINES.find((line) => line.id === id)?.nameJa.includes('新幹線'),
        ),
    );
    expect(shinkansenOnly.length).toBeGreaterThan(10);
    expect(
      shinkansenOnly.filter(({ id }) =>
        [...SUBURBAN_AREAS.values()].some((area) => area.has(id as SkId<'station'>)),
      ),
    ).toEqual([]);
  });
});
