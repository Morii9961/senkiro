import type { AppRegion, LocalizedNames, SkId, Station, TrackGraph } from '@senkiro/contracts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  getCorridorById,
  getCorridorForStation,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
  SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
  SHIN_OKUBO_STATION_ID,
  SHINJUKU_STATION_ID,
} from '../../src/features/rail-3d/coverage.ts';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import type { RegionalAtlasBundleProvider } from '../../src/slots/slots.tsx';
import { renderApp } from '../render-app.tsx';

function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

function makeKantoAtlasProvider(): RegionalAtlasBundleProvider {
  const provenance = {
    sourceIds: ['sk:source:test:kanto'],
    dataNature: 'derived' as const,
    lastVerifiedAt: '2026-12-13',
  };
  const base = {
    externalIds: {},
    provenance,
    validFrom: null,
    validTo: null,
  };
  const yamanoteId: SkId<'line'> = 'sk:line:kanto:jr-east-yamanote';
  const stations: Station[] = [
    {
      ...base,
      id: SHIN_OKUBO_STATION_ID,
      operatorId: 'sk:operator:jp:jr-east',
      stationComplexId: null,
      stationCode: 'JY16',
      names: names('新大久保', 'Shin-Okubo', '新大久保'),
      coordinates: [139.7002, 35.7007],
      railLineIds: [yamanoteId],
      municipalityCode: '13104',
      wardOrCity: 'Shinjuku',
      fareZoneTags: [],
    },
    {
      ...base,
      id: SHINJUKU_STATION_ID,
      operatorId: 'sk:operator:jp:jr-east',
      stationComplexId: 'sk:complex:kanto:shinjuku',
      stationCode: 'JY17',
      names: names('新宿', 'Shinjuku', '新宿'),
      coordinates: [139.7003, 35.6909],
      railLineIds: [yamanoteId],
      municipalityCode: '13104',
      wardOrCity: 'Shinjuku',
      fareZoneTags: [],
    },
    {
      ...base,
      id: 'sk:station:kanto:jr-east-takadanobaba',
      operatorId: 'sk:operator:jp:jr-east',
      stationComplexId: null,
      stationCode: 'JY15',
      names: names('高田馬場', 'Takadanobaba', '高田马场'),
      coordinates: [139.7038, 35.7123],
      railLineIds: [yamanoteId],
      municipalityCode: '13104',
      wardOrCity: 'Shinjuku',
      fareZoneTags: [],
    },
  ];
  const trackGraph: TrackGraph = {
    sources: [
      {
        id: 'sk:source:test:kanto',
        title: 'Test Kanto Source',
        publisher: 'SENKIRO',
        url: null,
        retrievedAt: '2026-12-13',
        sourceDate: null,
        license: 'PDL 1.0',
        licenseUrl: null,
        commercialUse: 'yes',
        redistribution: 'yes',
        shareAlike: false,
        attributionText: 'Test Kanto Attribution',
        notes: 'Test fixture',
      },
    ],
    operators: [
      {
        ...base,
        id: 'sk:operator:jp:jr-east',
        names: names('JR東日本', 'JR East', 'JR东日本'),
        category: 'jr',
        brandColor: '#008803',
        coverageStatus: 'partial',
        coverageNotes: 'Test fixture',
      },
    ],
    lines: [
      {
        ...base,
        id: yamanoteId,
        operatorId: 'sk:operator:jp:jr-east',
        names: names('山手線', 'Yamanote Line', '山手线'),
        color: '#9ACD32',
        lineClass: 'trunk',
        stationCodePrefix: 'JY',
        coverageStatus: 'partial',
        stationIds: [
          'sk:station:kanto:jr-east-takadanobaba',
          SHIN_OKUBO_STATION_ID,
          SHINJUKU_STATION_ID,
        ],
      },
    ],
    complexes: [
      {
        ...base,
        id: 'sk:complex:kanto:shinjuku',
        names: names('新宿', 'Shinjuku', '新宿'),
        coordinates: [139.7003, 35.6909],
        wardOrCity: 'Shinjuku',
        stationIds: [SHINJUKU_STATION_ID],
        explicitlyExcluded: [],
      },
    ],
    stations,
    segments: [],
    interchanges: [],
  };

  return {
    regions: ['kanto'] as readonly AppRegion[],
    load: async (region) => {
      if (region !== 'kanto') {
        throw new Error(`No fixture for ${region}`);
      }
      return {
        region: 'kanto',
        trackGraph,
        throughServices: [],
        pmtilesUrl: '',
      };
    },
  };
}

describe('M1 · Rail 3D coverage table and 2D Atlas entry card', () => {
  beforeEach(() => {
    useRail3dStore.getState().reset();
  });

  it('exposes coverage strictly for Shin-Okubo in Kanto and never for uncovered stations or Kansai', () => {
    const covered = getCorridorForStation(SHIN_OKUBO_STATION_ID, 'kanto');
    expect(covered).not.toBeNull();
    expect(covered?.corridorId).toBe(SHIN_OKUBO_SHINJUKU_CORRIDOR_ID);
    expect(covered?.sceneVersion).toBe(SHIN_OKUBO_SHINJUKU_SCENE_VERSION);
    expect(covered?.arrivalFidelity).toBe('schematic');
    expect(covered?.doorSyncAllowed).toBe(false);
    expect(covered?.representativeVehicle).toBe('E235-000');

    expect(getCorridorForStation(SHIN_OKUBO_STATION_ID, 'kansai')).toBeNull();
    expect(
      getCorridorForStation('sk:station:kanto:jr-east-takadanobaba' as SkId<'station'>, 'kanto'),
    ).toBeNull();
    expect(getCorridorForStation(SHINJUKU_STATION_ID, 'kanto')).toBeNull();
    expect(getCorridorById('unknown-corridor')).toBeNull();
  });

  it('renders the 3D entry card on Shin-Okubo with E235-000 & D3D-1 disclosure, hides it on uncovered stations, and enters the lazy slot on click', async () => {
    const user = userEvent.setup();
    const provider = makeKantoAtlasProvider();

    const uncovered = await renderApp(
      '/?region=kanto&station=sk:station:kanto:jr-east-takadanobaba',
      { atlasDataSource: provider },
    );
    await screen.findByRole('heading', { name: '高田马场' });
    expect(uncovered.container.querySelector('[data-rail-3d-entry]')).toBeNull();
    uncovered.unmount();

    const app = await renderApp(`/?region=kanto&station=${SHIN_OKUBO_STATION_ID}`, {
      atlasDataSource: provider,
      rail3d: ({ corridor, onExitToAtlas }) => (
        <div data-mock-rail-3d={corridor}>
          <button type="button" onClick={onExitToAtlas}>
            Mock Exit
          </button>
        </div>
      ),
    });

    await screen.findByRole('heading', { name: '新大久保' });
    const entry = app.container.querySelector(
      `[data-rail-3d-entry="${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}"]`,
    );
    expect(entry).not.toBeNull();
    expect(entry?.textContent).toContain('E235-000');
    expect(entry?.textContent).toContain('示意进站（非实测停车位）');
    expect(entry?.textContent).toContain('不生成乘车记录');

    const enterButton = app.container.querySelector<HTMLButtonElement>(
      `[data-enter-rail-3d="${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}"]`,
    );
    expect(enterButton).not.toBeNull();
    await user.click(enterButton as HTMLButtonElement);

    await screen.findByRole('button', { name: 'Mock Exit' });
    expect(app.searchStr()).toContain(`corridor=${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}`);
    expect(app.searchStr()).toContain(`sceneVersion=${SHIN_OKUBO_SHINJUKU_SCENE_VERSION}`);
    expect(app.searchStr()).toContain('camera=forward');
    expect(useRail3dStore.getState().returnSnapshot?.stationId).toBe(SHIN_OKUBO_STATION_ID);
  });
});
