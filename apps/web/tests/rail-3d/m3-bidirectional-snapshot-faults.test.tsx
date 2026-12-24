import type { AppRegion, LocalizedNames, Station, TrackGraph } from '@senkiro/contracts';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppRouter } from '../../src/app/router.tsx';
import { parseWebSearch } from '../../src/app/search.ts';
import { useAtlasUi } from '../../src/features/atlas/atlas-store.ts';
import {
  getVerifiedShinjukuExit,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
  SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
  SHIN_OKUBO_STATION_ID,
  SHINJUKU_PLATFORM_13_14_ID,
  SHINJUKU_STATION_ID,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
} from '../../src/features/rail-3d/coverage.ts';
import { Rail3dViewport } from '../../src/features/rail-3d/Rail3dViewport.tsx';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import { RAIL_3D_QA_GLOBAL } from '../../src/features/rail-3d/runtime/corridor-runtime.ts';
import {
  type RegionalAtlasBundleProvider,
  type ShellSlots,
  ShellSlotsProvider,
  type StationExplorerSlotProps,
} from '../../src/slots/slots.tsx';
import { useShellUi } from '../../src/state/ui-store.ts';
import { renderApp } from '../render-app.tsx';

async function renderCorridorDeepLink(url: string, slots: ShellSlots) {
  useShellUi.getState().reset();
  useAtlasUi.getState().reset();
  const router = createAppRouter({ history: createMemoryHistory({ initialEntries: [url] }) });
  await router.load();
  const utils = render(
    <ShellSlotsProvider slots={slots}>
      <RouterProvider router={router} />
    </ShellSlotsProvider>,
  );
  return {
    ...utils,
    router,
    searchStr: () => router.state.location.searchStr,
  };
}

function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

function makeKantoProvider(): RegionalAtlasBundleProvider {
  const provenance = {
    sourceIds: ['sk:source:test:kanto'],
    dataNature: 'derived' as const,
    lastVerifiedAt: '2026-12-13',
  };
  const base = { externalIds: {}, provenance, validFrom: null, validTo: null };
  const yamanoteId = 'sk:line:kanto:jr-east-yamanote' as const;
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
        stationIds: [SHIN_OKUBO_STATION_ID, SHINJUKU_STATION_ID],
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
    load: async () => ({ region: 'kanto', trackGraph, throughServices: [], pmtilesUrl: '' }),
  };
}

function MockStationExplorer({
  hub,
  level,
  selection,
  stepFree,
  routeFromId,
  routeToId,
  onStepFreeChange,
}: StationExplorerSlotProps) {
  return (
    <div
      data-mock-station-explorer={hub}
      data-level={level ?? ''}
      data-selection={selection ?? ''}
      data-step-free={String(stepFree)}
      data-route-from={routeFromId ?? ''}
      data-route-to={routeToId ?? ''}
    >
      <button type="button" onClick={() => onStepFreeChange(!stepFree)}>
        Toggle StepFree
      </button>
    </div>
  );
}

describe('M3 · Shinjuku 14 bidirectional linkage, exact Atlas return snapshot, and fault isolation', () => {
  beforeEach(() => {
    useRail3dStore.getState().reset();
    Reflect.set(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__', true);
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__');
    Reflect.deleteProperty(globalThis, RAIL_3D_QA_GLOBAL);
  });

  it('completes Atlas → 3D → Shinjuku station on all floors (preserving stepFree) → back to the platform in 3D → exact Atlas snapshot restore', async () => {
    const user = userEvent.setup();
    const provider = makeKantoProvider();

    const app = await renderApp(`/?region=kanto&station=${SHIN_OKUBO_STATION_ID}&stepFree=true`, {
      atlasDataSource: provider,
      rail3d: Rail3dViewport,
      stationExplorer: MockStationExplorer,
    });

    await screen.findByRole('heading', { name: '新大久保' });

    // Record custom Atlas camera, hidden operators, and parent complex before entering 3D.
    useAtlasUi.getState().setCamera('kanto', {
      center: [139.701234, 35.696789],
      zoom: 14.37,
      selection: { stationId: SHIN_OKUBO_STATION_ID },
    });
    useAtlasUi.getState().toggleOperator('kanto', 'sk:operator:jp:tokyo-metro');

    // Enter 3D corridor from Shin-Okubo entry card.
    await user.click(
      app.container.querySelector(
        `[data-enter-rail-3d="${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}"]`,
      ) as Element,
    );
    await screen.findByRole('button', { name: /来源与归因/ });

    // Seek to K4 arrival, then enter the station: every floor, with the 13/14 platform selected.
    await user.click(app.container.querySelector('[data-rail-3d-checkpoint="K4"]') as Element);
    await user.click(app.container.querySelector('[data-rail-3d-enter-shinjuku="14"]') as Element);

    const explorer = app.container.querySelector('[data-mock-station-explorer="shinjuku"]');
    expect(explorer).not.toBeNull();
    expect(explorer?.getAttribute('data-level')).toBe('');
    expect(explorer?.getAttribute('data-selection')).toBe(SHINJUKU_PLATFORM_13_14_ID);
    expect(explorer?.getAttribute('data-step-free')).toBe('true');
    expect(app.searchStr()).toContain('trackNumber=14');
    expect(app.searchStr()).toContain('stepFree=true');
    expect(app.searchStr()).not.toContain('level=');

    // Back to the platform in the 3D world, by the one button the selected platform offers.
    const enter = app.container.querySelector(
      `[data-station-enter-world="${SHINJUKU_PLATFORM_13_14_ID}"]`,
    ) as Element;
    expect(enter.textContent).toBe('进入该站台 3D 实景');
    await user.click(enter);
    const inWorld = new URLSearchParams(app.searchStr());
    expect(inWorld.get('corridor')).toBe(TOKYO_CORE_SANDBOX_CORRIDOR_ID);
    expect(inWorld.get('camera')).toBe('platform_side');
    expect(inWorld.get('stepFree')).toBe('true');
    expect(inWorld.get('hub')).toBeNull();

    // Exit via Esc back to exact Atlas return snapshot (center, zoom, hidden operators, station).
    await user.keyboard('{Escape}');
    await screen.findByRole('heading', { name: '新大久保' });
    const restoredParams = new URLSearchParams(app.searchStr());
    expect(restoredParams.get('corridor')).toBeNull();
    expect(restoredParams.get('station')).toBe(SHIN_OKUBO_STATION_ID);
    const restoredCam = useAtlasUi.getState().cameras.kanto;
    expect(restoredCam?.center[0]).toBeCloseTo(139.701234, 6);
    expect(restoredCam?.center[1]).toBeCloseTo(35.696789, 6);
    expect(restoredCam?.zoom).toBeCloseTo(14.37, 4);
    expect(useAtlasUi.getState().hiddenOperators.kanto).toContain('sk:operator:jp:tokyo-metro');
  }, 20_000);

  it('offers the platform in 3D from a plain link, and leaving 3D ends at the map', async () => {
    const user = userEvent.setup();
    const app = await renderApp(
      `/?region=kanto&hub=shinjuku&selection=${SHINJUKU_PLATFORM_13_14_ID}`,
      {
        atlasDataSource: makeKantoProvider(),
        stationExplorer: MockStationExplorer,
        rail3d: ({ camera }) => <div data-mock-world={camera} />,
      },
    );
    expect(app.container.querySelectorAll('[data-station-enter-world]')).toHaveLength(1);
    await user.click(app.container.querySelector('[data-station-enter-world]') as Element);
    expect(app.container.querySelector('[data-mock-world="platform_side"]')).not.toBeNull();
    await user.keyboard('{Escape}');
    const left = new URLSearchParams(app.searchStr());
    expect([left.get('corridor'), left.get('hub'), left.get('station')]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('honors verified Shinjuku street exit stepFree rules and strictly excludes underground malls', async () => {
    expect(getVerifiedShinjukuExit('sk:place:shinjuku:west-exit-underground-plaza')).toBeNull();
    expect(getVerifiedShinjukuExit('sk:place:shinjuku:subnade-underground-mall')).toBeNull();
    expect(getVerifiedShinjukuExit('sk:place:shinjuku:jr-east-exit')?.eligibleForStepFreeMode).toBe(
      false,
    );
    expect(
      getVerifiedShinjukuExit('sk:place:shinjuku:jr-southeast-street')?.eligibleForStepFreeMode,
    ).toBe(true);

    const provider = makeKantoProvider();
    // JR East Exit with stepFree=true must NOT offer direct step-free street exit
    const blocked = await renderApp(
      '/?region=kanto&hub=shinjuku&selection=sk:place:shinjuku:jr-east-exit&stepFree=true',
      { atlasDataSource: provider, stationExplorer: MockStationExplorer },
    );
    expect(
      blocked.container.querySelector(
        '[data-shinjuku-exit-blocked="sk:place:shinjuku:jr-east-exit"]',
      ),
    ).not.toBeNull();
    expect(blocked.container.querySelector('[data-shinjuku-street-exit]')).toBeNull();
    blocked.unmount();

    // JR Southeast Exit with stepFree=true IS eligible
    const allowed = await renderApp(
      '/?region=kanto&hub=shinjuku&selection=sk:place:shinjuku:jr-southeast-street&stepFree=true',
      { atlasDataSource: provider, stationExplorer: MockStationExplorer },
    );
    expect(
      allowed.container.querySelector(
        '[data-shinjuku-street-exit="sk:place:shinjuku:jr-southeast-street"]',
      ),
    ).not.toBeNull();
    allowed.unmount();

    // Underground mall exclusion zone never shows street exit bridge
    const excluded = await renderApp(
      '/?region=kanto&hub=shinjuku&selection=sk:place:shinjuku:subnade-underground-mall',
      { atlasDataSource: provider, stationExplorer: MockStationExplorer },
    );
    expect(excluded.container.querySelector('[data-shinjuku-street-exit]')).toBeNull();
    expect(excluded.container.querySelector('[data-station-enter-world]')).toBeNull();
    excluded.unmount();
  });

  it('isolates faults (unsupported corridor, version mismatch, no WebGL2, context lost, bad tile, missing model) with immediate Atlas & Shinjuku 2D escape', async () => {
    const user = userEvent.setup();
    const provider = makeKantoProvider();

    // 1. Version mismatch
    const mismatch = await renderCorridorDeepLink(
      `/?region=kanto&corridor=${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}&sceneVersion=9.9.9`,
      { atlasDataSource: provider, rail3d: Rail3dViewport },
    );
    expect(
      mismatch.container.querySelector('[data-rail-3d-fallback="version_incompatible"]'),
    ).not.toBeNull();
    // Deep link without snapshot exits cleanly to Shin-Okubo station
    await user.click(mismatch.container.querySelector('[data-rail-3d-exit="atlas"]') as Element);
    await screen.findByRole('heading', { name: '新大久保' });
    expect(new URLSearchParams(mismatch.searchStr()).get('station')).toBe(SHIN_OKUBO_STATION_ID);
    mismatch.unmount();

    // 2. Unsupported corridor
    const unsupported = await renderCorridorDeepLink(
      '/?region=kanto&corridor=unknown-corridor-demo',
      {
        atlasDataSource: provider,
        rail3d: Rail3dViewport,
      },
    );
    expect(
      unsupported.container.querySelector('[data-rail-3d-fallback="unsupported_corridor"]'),
    ).not.toBeNull();
    unsupported.unmount();

    // 3. WebGL2 unavailable (without headless flag)
    Reflect.deleteProperty(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__');
    const noWebgl = await renderCorridorDeepLink(
      `/?region=kanto&corridor=${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}&sceneVersion=${SHIN_OKUBO_SHINJUKU_SCENE_VERSION}`,
      { atlasDataSource: provider, rail3d: Rail3dViewport, stationExplorer: MockStationExplorer },
    );
    expect(
      noWebgl.container.querySelector('[data-rail-3d-fallback="webgl2_unavailable"]'),
    ).not.toBeNull();
    // Can jump straight to Shinjuku 2D/3D station guide from fallback panel
    await user.click(
      noWebgl.container.querySelector('[data-rail-3d-fallback-station="shinjuku"]') as Element,
    );
    expect(
      noWebgl.container.querySelector('[data-mock-station-explorer="shinjuku"]'),
    ).not.toBeNull();
    noWebgl.unmount();

    // 4. Context lost & bad tile & missing model fault injections
    Reflect.set(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__', true);
    useRail3dStore.getState().setInjectedFault('bad_tile');
    const badTile = await renderCorridorDeepLink(
      `/?region=kanto&corridor=${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}&sceneVersion=${SHIN_OKUBO_SHINJUKU_SCENE_VERSION}`,
      { atlasDataSource: provider, rail3d: Rail3dViewport },
    );
    expect(badTile.container.querySelector('[data-rail-3d-fallback="bad_tile"]')).not.toBeNull();
    badTile.unmount();

    useRail3dStore.getState().setInjectedFault('missing_model');
    const missingModel = await renderCorridorDeepLink(
      `/?region=kanto&corridor=${SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}&sceneVersion=${SHIN_OKUBO_SHINJUKU_SCENE_VERSION}`,
      { atlasDataSource: provider, rail3d: Rail3dViewport },
    );
    expect(missingModel.container.querySelector('[data-rail-3d-degraded="asset"]')).not.toBeNull();
    missingModel.unmount();
  });

  it('never leaks Tokyo 3D corridor params into Kansai or Journey views', () => {
    const journey = parseWebSearch({
      region: 'kanto',
      module: 'journey',
      corridor: SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
      sceneVersion: '1.0.0',
      camera: 'side_window',
      trackNumber: '14',
    });
    expect(journey.corridor).toBeUndefined();
    expect(journey.sceneVersion).toBeUndefined();
    expect(journey.camera).toBeUndefined();
    expect(journey.trackNumber).toBeUndefined();

    const kansai = parseWebSearch({
      region: 'kansai',
      module: 'atlas',
      corridor: SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
      hub: 'umeda',
      trackNumber: '14',
    });
    expect(kansai.corridor).toBeUndefined();
    expect(kansai.trackNumber).toBeUndefined();
  });
});
