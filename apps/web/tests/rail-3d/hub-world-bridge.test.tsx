/**
 * P4-S6-F: data-driven hub <-> 3D platform bidirectional bridge.
 * Registered hubs support seamless fullscreen bidirectional jumps (keeping all floors expanded);
 * unregistered hubs and unlisted places stay completely silent (no placeholder buttons).
 */
import { APP_HUBS, type StationPlace } from '@senkiro/contracts';
import type { StationExplorerProps } from '@senkiro/station-3d';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildHubWorldSearchPatch,
  getHubWorldBridge,
  HUB_WORLD_BRIDGES,
  isHubPlaceEligibleForWorld,
  resolveHubWorldBridgeTarget,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
  TOKYO_CORE_SANDBOX_SCENE_VERSION,
} from '../../src/features/rail-3d/coverage.ts';
import {
  HUB_WORLD_BRIDGE_TRACK_PLACES,
  hasHubWorldBridge,
  isHubWorldTrackPlace,
  SHINJUKU_PLATFORM_13_14_ID,
} from '../../src/features/rail-3d/coverage-ids.ts';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import { loadHubDataset } from '../../src/slots/adapters/station-explorer.tsx';
import { renderApp } from '../render-app.tsx';

const captured: { props: StationExplorerProps | null } = { props: null };
const getCaptured = (): StationExplorerProps | null => captured.props;

vi.mock('@senkiro/station-3d', () => ({
  StationExplorer: (props: StationExplorerProps) => {
    captured.props = props;
    return (
      <div
        data-captured-explorer={props.dataset.complex.id}
        data-default-fullscreen={String(Boolean(props.defaultFullscreen))}
        data-level={props.level ?? ''}
        data-default-platform={props.platform3dDefaultPlaceId ?? ''}
        data-has-enter={String(typeof props.onEnterPlatform3d === 'function')}
      >
        {props.onEnterPlatform3d && props.platform3dDefaultPlaceId ? (
          <button
            type="button"
            data-captured-enter={props.platform3dDefaultPlaceId}
            onClick={() => props.onEnterPlatform3d?.(props.platform3dDefaultPlaceId ?? '')}
          >
            enter-3d
          </button>
        ) : null}
      </div>
    );
  },
}));

describe('data-driven hub world bridge registry', () => {
  beforeEach(() => {
    captured.props = null;
    useRail3dStore.getState().reset();
  });

  it('keeps entry-chunk bridge IDs strictly aligned with HUB_WORLD_BRIDGES', () => {
    const idKeys = Object.keys(HUB_WORLD_BRIDGE_TRACK_PLACES).sort();
    const bridgeKeys = Object.keys(HUB_WORLD_BRIDGES).sort();
    expect(idKeys).toEqual(bridgeKeys);
    for (const [hub, entry] of Object.entries(HUB_WORLD_BRIDGES)) {
      if (!entry) {
        continue;
      }
      const expectedTrackIds = entry.platforms
        .filter((p) => p.keepsTrackNumber)
        .map((p) => p.placeId)
        .sort();
      expect(
        [...(HUB_WORLD_BRIDGE_TRACK_PLACES[hub as keyof typeof HUB_WORLD_BRIDGES] ?? [])].sort(),
      ).toEqual(expectedTrackIds);
      expect(hasHubWorldBridge(entry.hub)).toBe(true);
      for (const placeId of expectedTrackIds) {
        expect(isHubWorldTrackPlace(entry.hub, placeId)).toBe(true);
      }
    }
    expect(isHubWorldTrackPlace('yokohama', SHINJUKU_PLATFORM_13_14_ID)).toBe(false);
  });

  it('resolves registered places and stays null for unregistered hubs and unlisted places', () => {
    const target = resolveHubWorldBridgeTarget('shinjuku', SHINJUKU_PLATFORM_13_14_ID);
    expect(target?.kind).toBe('platform');
    if (target) {
      expect(buildHubWorldSearchPatch(target)).toEqual({
        region: 'kanto',
        module: 'atlas',
        corridor: TOKYO_CORE_SANDBOX_CORRIDOR_ID,
        sceneVersion: TOKYO_CORE_SANDBOX_SCENE_VERSION,
        camera: 'platform_side',
        hub: undefined,
        level: undefined,
        selection: undefined,
        hubFrom: undefined,
        hubTo: undefined,
        trackNumber: undefined,
      });
    }
    expect(isHubPlaceEligibleForWorld('shinjuku', SHINJUKU_PLATFORM_13_14_ID, true)).toBe(true);
    expect(isHubPlaceEligibleForWorld('shinjuku', 'sk:place:shinjuku:jr-east-exit', true)).toBe(
      false,
    );
    expect(isHubPlaceEligibleForWorld('shinjuku', 'sk:place:shinjuku:jr-east-exit', false)).toBe(
      true,
    );
    expect(
      isHubPlaceEligibleForWorld('shinjuku', 'sk:place:shinjuku:subnade-underground-mall', false),
    ).toBe(false);

    for (const hub of APP_HUBS) {
      if (HUB_WORLD_BRIDGES[hub] !== undefined) {
        continue;
      }
      expect(hasHubWorldBridge(hub), hub).toBe(false);
      expect(getHubWorldBridge(hub), hub).toBeNull();
      expect(resolveHubWorldBridgeTarget(hub, SHINJUKU_PLATFORM_13_14_ID), hub).toBeNull();
      expect(isHubPlaceEligibleForWorld(hub, SHINJUKU_PLATFORM_13_14_ID, false), hub).toBe(false);
    }
  });

  it('wires StationExplorerBridgeSlot fullscreen round-trip for registered hubs and stays silent for unregistered hubs', async () => {
    const user = userEvent.setup();
    const { StationExplorerBridgeSlot } = await import(
      '../../src/modules/rail-3d/StationExplorerBridgeSlot.tsx'
    );
    // Warm dataset cache so the lazy bridge reads synchronously without suspending.
    await loadHubDataset('shinjuku');
    await loadHubDataset('hakata');

    // 1. Registered hub (shinjuku): opens fullscreen with all floors and jumps back to 3D.
    useRail3dStore.getState().setOpenStationFullscreen(true);
    const shinjukuApp = await renderApp(
      `/?region=kanto&hub=shinjuku&selection=${SHINJUKU_PLATFORM_13_14_ID}`,
      {
        stationExplorer: StationExplorerBridgeSlot,
        rail3d: ({ camera }) => <div data-mock-world={camera} />,
      },
    );
    const shinjukuExplorer = await screen.findByText('enter-3d');
    expect(shinjukuExplorer).toBeInTheDocument();
    expect(captured.props?.defaultFullscreen).toBe(true);
    expect(captured.props?.level).toBeNull();
    expect(captured.props?.platform3dDefaultPlaceId).toBe(SHINJUKU_PLATFORM_13_14_ID);
    expect(useRail3dStore.getState().openStationFullscreen).toBe(false);
    expect(
      captured.props?.canEnterPlatform3d?.({
        id: SHINJUKU_PLATFORM_13_14_ID,
      } as unknown as StationPlace),
    ).toBe(true);
    expect(
      captured.props?.canEnterPlatform3d?.({
        id: 'sk:place:shinjuku:subnade-underground-mall',
      } as unknown as StationPlace),
    ).toBe(false);

    await user.click(shinjukuExplorer);
    expect(shinjukuApp.container.querySelector('[data-mock-world="platform_side"]')).not.toBeNull();
    shinjukuApp.unmount();

    // 2. Unregistered hub (hakata): stays silent, no fullscreen bridge, no placeholder text.
    captured.props = null;
    useRail3dStore.getState().setOpenStationFullscreen(true);
    const hakataApp = await renderApp('/?hub=hakata', {
      stationExplorer: StationExplorerBridgeSlot,
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(getCaptured()).not.toBeNull();
    expect(getCaptured()?.defaultFullscreen).toBe(false);
    expect(getCaptured()?.onEnterPlatform3d).toBeUndefined();
    expect(getCaptured()?.platform3dDefaultPlaceId).toBeUndefined();
    expect(hakataApp.container.querySelector('[data-station-enter-world]')).toBeNull();
    expect(hakataApp.container.querySelector('[data-hub-street-exit]')).toBeNull();
    expect(hakataApp.container.textContent).not.toMatch(/敬请期待|即将推出|coming soon/i);
    hakataApp.unmount();
  });

  it('keeps the drawer bridge completely silent for every unregistered hub', async () => {
    const unregistered = APP_HUBS.filter((hub) => HUB_WORLD_BRIDGES[hub] === undefined);
    expect(unregistered).toContain('hakata');
    for (const hub of unregistered) {
      const app = await renderApp(`/?hub=${hub}`, {
        stationExplorer: ({ hub: h }) => <div data-mock-hub={h} />,
      });
      expect(app.container.querySelector('[data-station-enter-world]'), hub).toBeNull();
      expect(app.container.querySelector('[data-hub-street-exit]'), hub).toBeNull();
      expect(app.container.querySelector('[data-hub-exit-blocked]'), hub).toBeNull();
      expect(app.container.textContent, hub).not.toMatch(/敬请期待|即将推出|coming soon/i);
      app.unmount();
    }
  });

  it.each([
    ['shibuya', 'sk:place:shibuya:jr-east-platform-1-2', 'tokyo-core-sandbox', 'shibuya'],
    ['namba', 'sk:place:namba:sennichimae-platform-1-2', 'osaka-namba', 'namba'],
    ['sapporo', 'sk:place:sapporo:subway-odori-namboku-platform-2', 'sapporo-chuo', 'odori'],
  ])(
    'leaves %s for its own line and stands at the platform it came from',
    async (hub, place, corridor, anchor) => {
      const user = userEvent.setup();
      const app = await renderApp(`/?hub=${hub}&selection=${place}`, {
        stationExplorer: ({ hub: h }) => <div data-mock-hub={h} />,
        rail3d: (props) => <div data-mock-world={props.corridor} />,
      });
      const enter = app.container.querySelector('[data-station-enter-world]');
      expect(enter).not.toBeNull();
      await user.click(enter as Element);
      expect(app.container.querySelector(`[data-mock-world="${corridor}"]`)).not.toBeNull();
      expect(useRail3dStore.getState().startAnchorId).toBe(anchor);
      // The search contract keeps a corridor on the Kanto map only, wherever the city is.
      expect(app.router.state.location.search).toMatchObject({ region: 'kanto', corridor });
      app.unmount();
    },
  );
});
