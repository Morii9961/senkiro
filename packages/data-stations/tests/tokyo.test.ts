import { tokyoHubDataset as data, tokyoHub } from '@senkiro/data-stations/tokyo';
import { validateStationHubDataset } from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { tokyoHubDataset as barrelData, tokyoHub as barrelHub } from '../src/index.ts';
import { doorSync } from '../src/tokyo/unconfirmed.ts';

const stations = [
  'sk:station:kanto:jr-east-tokyo',
  'sk:station:kanto:jr-central-tokyo',
  'sk:station:kanto:tokyo-metro-tokyo',
  'sk:station:kanto:tokyo-metro-otemachi',
  'sk:station:kanto:toei-otemachi',
] as const;
const platforms = data.places.filter(({ kind }) => kind === 'platform');

describe('Tokyo and Otemachi stations', () => {
  it('validates both package exports and the registry of five stations', () => {
    expect(barrelHub).toBe(tokyoHub);
    expect(barrelData).toBe(data);
    expect(tokyoHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:tokyo',
      stationIds: stations,
      wardOrCity: '東京都千代田区',
    });
    expect(data.stations.map(({ id, externalIds }) => [id, externalIds.ksj])).toEqual([
      [stations[0], '003770,003766,003785,003760,003769'],
      [stations[1], '003768'],
      [stations[2], '003758'],
      [stations[3], '003717,003738,003730,003719'],
      [stations[4], '003742'],
    ]);
    expect(data.operators).toHaveLength(4);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B4F', -4],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['M2F', 1],
      ['2F', 2],
    ]);
  });

  it('gives every station its official tracks on the official floor', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const served: Record<string, string[]> = {};
    for (const { levelId, stationId, tracks } of platforms) {
      const key = `${stationId?.replace('sk:station:kanto:', '')} ${floors.get(levelId)}`;
      served[key] = [
        ...(served[key] ?? []),
        ...(tracks ?? []).map(({ number }) => number),
      ].toSorted((a, b) => Number(a) - Number(b));
    }
    expect(served).toEqual({
      'jr-east-tokyo 2F': [
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        '10',
        '20',
        '21',
        '22',
        '23',
      ],
      'jr-east-tokyo B5F': ['1', '2', '3', '4'],
      'jr-east-tokyo B4F': ['1', '2', '3', '4'],
      'jr-central-tokyo 2F': ['14', '15', '16', '17', '18', '19'],
      'tokyo-metro-tokyo B2F': ['1', '2'],
      'tokyo-metro-otemachi B1F': ['1', '2'],
      'tokyo-metro-otemachi B3F': ['3', '4'],
      'tokyo-metro-otemachi B2F': ['5', '6'],
      'tokyo-metro-otemachi B4F': ['7', '8'],
      'toei-otemachi B2F': ['1', '2'],
    });
  });

  it('records platform doors per track and never claims measured door positions', () => {
    const doors: Record<string, string[]> = {};
    for (const { names, tracks } of platforms) {
      for (const { number, platformDoors } of tracks ?? []) {
        const status = platformDoors?.status ?? 'not stated';
        doors[status] = [...(doors[status] ?? []), `${names.ja?.split(' ')[0]} ${number}`];
      }
    }
    expect(doors.planned?.toSorted()).toEqual(
      ['20', '21', '22', '23'].map((number) => `JR東日本 ${number}`),
    );
    expect(doors['not stated']?.every((entry) => entry.startsWith('JR東日本'))).toBe(true);
    expect(doors['not stated']).toHaveLength(14);
    expect(doors.installed?.filter((entry) => entry.startsWith('JR東日本'))).toEqual([
      'JR東日本 3',
      'JR東日本 4',
      'JR東日本 5',
      'JR東日本 6',
    ]);
    expect(doors.installed).toHaveLength(22);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    for (const { names, tracks } of platforms) {
      const numbers = tracks?.map(({ number }) => number).toSorted((a, b) => +a - +b) ?? [];
      expect(names.ja).toMatch(new RegExp(`^\\S.* ${numbers.join('・')}番のりば$`));
      expect(names.en).toMatch(
        new RegExp(`^\\S.* Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}$`),
      );
      expect(names.zh).toMatch(new RegExp(`^\\S.* ${numbers.join('·')} 号站台$`));
    }
  });
});
