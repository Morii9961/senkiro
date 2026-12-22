import { yokohamaHubDataset as data, yokohamaHub } from '@senkiro/data-stations/yokohama';
import { validateStationHubDataset } from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { yokohamaHubDataset as barrelData, yokohamaHub as barrelHub } from '../src/index.ts';
import { doorSync } from '../src/yokohama/unconfirmed.ts';

const stations = [
  'sk:station:kanto:jr-east-yokohama',
  'sk:station:kanto:tokyu-yokohama',
  'sk:station:kanto:yokohama-minatomirai-yokohama',
  'sk:station:kanto:keikyu-yokohama',
  'sk:station:kanto:sotetsu-yokohama',
  'sk:station:kanto:yokohama-subway-yokohama',
] as const;
const platforms = data.places.filter(({ kind }) => kind === 'platform');

describe('Yokohama Station', () => {
  it('validates both package exports and the six-operator registry', () => {
    expect(barrelHub).toBe(yokohamaHub);
    expect(barrelData).toBe(data);
    expect(yokohamaHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:yokohama',
      stationIds: stations,
      wardOrCity: '横浜市西区',
    });
    expect(
      data.stations.map(({ externalIds, stationCode }) => [externalIds.ksj, stationCode]),
    ).toEqual([
      ['004634,004635', 'JT05'],
      ['004628', 'TY21'],
      ['004629', 'MM01'],
      ['004631', 'KK37'],
      ['004633', 'SO01'],
      ['004636', 'B20'],
    ]);
    expect(data.operators).toHaveLength(6);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['2F', 1],
    ]);
  });

  it('gives every operator its official tracks on the official floor', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const lines = new Map(data.lines.map((line) => [line.id, line]));
    const served = new Map<string, string[]>();
    for (const { levelId, tracks } of platforms) {
      for (const { number, services } of tracks ?? []) {
        for (const { railLineId } of services) {
          const owner = lines.get(railLineId)?.operatorId.replace('sk:operator:jp:', '') ?? '?';
          const entry = `${floors.get(levelId)} ${number}`;
          served.set(owner, [...new Set([...(served.get(owner) ?? []), entry])].toSorted());
        }
      }
    }
    expect(Object.fromEntries(served)).toEqual({
      'jr-east': ['1F 10', '1F 3', '1F 4', '1F 5', '1F 6', '1F 7', '1F 8', '1F 9'],
      tokyu: ['B5F 2'],
      'yokohama-minatomirai': ['B5F 1'],
      keikyu: ['1F 1', '1F 2'],
      sotetsu: ['2F 1', '2F 2', '2F 3'],
      'yokohama-subway': ['B3F 1', 'B3F 2'],
    });
    // Tokyu manages the through platform, so the Minatomirai Line station holds no place of its own.
    expect(data.places.some(({ stationId }) => stationId === stations[2])).toBe(false);
    // Sotetsu separates alighting from boarding: four platforms for three terminal tracks.
    const sotetsu = platforms.filter(({ stationId }) => stationId === stations[4]);
    expect(sotetsu.map(({ terminus }) => terminus?.end)).toEqual(['x+', 'x+', 'x+', 'x+']);
    const alighting = sotetsu.filter(({ tracks }) =>
      tracks?.every(({ services }) => services.length === 0),
    );
    expect(alighting.map(({ names }) => names.ja)).toEqual([
      '相鉄線 3番のりば（降車専用）',
      '相鉄線 1・2番のりば（降車専用）',
    ]);
  });

  it('records platform doors per track and never claims measured door positions', () => {
    for (const { names, tracks } of platforms) {
      for (const { number, platformDoors } of tracks ?? []) {
        const without = names.ja?.startsWith('JR') && Number(number) >= 5;
        expect(platformDoors?.status, `${names.ja} ${number}`).toBe(without ? 'none' : 'installed');
        expect(platformDoors?.since === null, `${names.ja} ${number}`).toBe(Boolean(without));
      }
    }
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    for (const { names, tracks } of platforms) {
      const numbers = tracks?.map(({ number }) => number).toSorted((a, b) => +a - +b) ?? [];
      const arrivals = tracks?.every(({ services }) => services.length === 0);
      expect(names.ja).toMatch(
        new RegExp(`^\\S.* ${numbers.join('・')}番のりば${arrivals ? '（降車専用）' : ''}$`),
      );
      expect(names.en).toMatch(
        new RegExp(
          `^\\S.* Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}${arrivals ? ' [(]arrivals only[)]' : ''}$`,
        ),
      );
      expect(names.zh).toMatch(
        new RegExp(`^\\S.* ${numbers.join('·')} 号站台${arrivals ? '（仅下车）' : ''}$`),
      );
    }
  });
});
