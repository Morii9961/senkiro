import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SHIN_OKUBO_SHINJUKU_CORRIDOR_ID,
  SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
  SHINJUKU_1F_LEVEL_ID,
  SHINJUKU_PLATFORM_13_14_ID,
} from '../../src/features/rail-3d/coverage.ts';
import { Rail3dViewport } from '../../src/features/rail-3d/Rail3dViewport.tsx';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import {
  RAIL_3D_QA_GLOBAL,
  type Rail3dWindowQaHook,
} from '../../src/features/rail-3d/runtime/corridor-runtime.ts';

describe('M2 · Exhibition Timetable 3D HUD, controls, attribution drawer, and QA hook', () => {
  beforeEach(() => {
    useRail3dStore.getState().reset();
    Reflect.set(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__', true);
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__');
    Reflect.deleteProperty(globalThis, RAIL_3D_QA_GLOBAL);
  });

  it('switches cameras (forward / side_window L&R / platform_side), four solar periods, quality tiers, opens 7-item attribution drawer, and exposes QA hook', async () => {
    const user = userEvent.setup();
    const onCameraChange = vi.fn();
    const onExitToAtlas = vi.fn();
    const onEnterShinjukuStation = vi.fn();
    const onOpenShinjukuFallback = vi.fn();

    const view = render(
      <Rail3dViewport
        corridor={SHIN_OKUBO_SHINJUKU_CORRIDOR_ID}
        sceneVersion={SHIN_OKUBO_SHINJUKU_SCENE_VERSION}
        camera="forward"
        lang="zh-CN"
        theme="dark"
        stepFree={false}
        onCameraChange={onCameraChange}
        onExitToAtlas={onExitToAtlas}
        onEnterShinjukuStation={onEnterShinjukuStation}
        onOpenShinjukuFallback={onOpenShinjukuFallback}
      />,
    );

    const root = view.container.querySelector('[data-rail-3d-viewport]');
    expect(root).not.toBeNull();
    expect(root?.textContent).toContain('示意进站（非实测停车位）');
    expect(root?.textContent).toContain('E235-000');

    // Switch to side_window: default left (Track 14 side), toggle to right (West Shinjuku side)
    await user.click(
      view.container.querySelector('[data-rail-3d-camera="side_window"]') as Element,
    );
    expect(onCameraChange).toHaveBeenCalledWith('side_window');
    expect(root?.getAttribute('data-camera')).toBe('side_window');
    expect(root?.getAttribute('data-side-window')).toBe('left');

    const rightBtn = view.container.querySelector('[data-rail-3d-side-window="right"]');
    expect(rightBtn).not.toBeNull();
    await user.click(rightBtn as Element);
    expect(root?.getAttribute('data-side-window')).toBe('right');

    // Four solar periods
    for (const preset of ['sunset', 'blue_hour', 'night', 'noon'] as const) {
      await user.click(
        view.container.querySelector(`[data-rail-3d-lighting="${preset}"]`) as Element,
      );
      expect(root?.getAttribute('data-lighting')).toBe(preset);
    }

    // Quality tiers
    for (const tier of ['compat', 'high', 'default'] as const) {
      await user.click(view.container.querySelector(`[data-rail-3d-quality="${tier}"]`) as Element);
      expect(root?.getAttribute('data-quality')).toBe(tier);
    }

    // Attribution drawer consumes all 7 SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK attributions
    await user.click(view.container.querySelector('[data-rail-3d-open-attribution]') as Element);
    const drawer = await screen.findByRole('dialog');
    const items = drawer.querySelectorAll('[data-attribution-item]');
    expect(items.length).toBe(7);
    expect(drawer.textContent).toContain('Project PLATEAU');
    expect(drawer.textContent).toContain('国土地理院');
    expect(drawer.textContent).toContain('railTopElevationM = null');

    // Close drawer via close button
    await user.click(view.container.querySelector('[data-rail-3d-attribution-close]') as Element);
    expect(view.container.querySelector('[data-rail-3d-attribution-drawer]')).toBeNull();

    // Seek to K4 (arrived at Shinjuku Track 14) -> arrival banner appears with Track 14 CTA
    await user.click(view.container.querySelector('[data-rail-3d-checkpoint="K4"]') as Element);
    expect(root?.getAttribute('data-arrived')).toBe('true');
    const enterStationBtn = view.container.querySelector('[data-rail-3d-enter-shinjuku="14"]');
    expect(enterStationBtn).not.toBeNull();

    // Verify controlled QA hook exposed on window.__SENKIRO_RAIL_3D_QA__
    const qaHook = Reflect.get(globalThis, RAIL_3D_QA_GLOBAL) as Rail3dWindowQaHook | undefined;
    expect(qaHook).toBeDefined();
    let telemetry = qaHook?.getTelemetry();
    act(() => {
      telemetry = qaHook?.applyDeterministicState({
        checkpointName: 'K2',
        lightingPreset: 'blue_hour',
        cameraPreset: 'side_window',
        sideWindowSide: 'left',
        qualityTier: 'default',
      });
    });
    expect(telemetry?.deterministicLocked).toBe(true);
    expect(telemetry?.doorSyncAllowed).toBe(false);
    expect(qaHook?.getUiState().lightingPreset).toBe('blue_hour');
    expect(qaHook?.getUiState().cameraPreset).toBe('side_window');
    expect(qaHook?.getProvenanceAttributions()).toHaveLength(7);

    // Enter Shinjuku 1F Track 14 station guide
    await user.click(view.container.querySelector('[data-rail-3d-checkpoint="K4"]') as Element);
    await user.click(view.container.querySelector('[data-rail-3d-enter-shinjuku="14"]') as Element);
    expect(onEnterShinjukuStation).toHaveBeenCalledWith({
      level: SHINJUKU_1F_LEVEL_ID,
      selection: SHINJUKU_PLATFORM_13_14_ID,
      trackNumber: '14',
    });
    expect(useRail3dStore.getState().savedPlayback?.scriptTimeMs).toBe(62_000);

    view.unmount();
    expect(Reflect.get(globalThis, RAIL_3D_QA_GLOBAL)).toBeUndefined();
  }, 20_000);
});
