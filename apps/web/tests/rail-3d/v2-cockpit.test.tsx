import type { SkId } from '@senkiro/contracts';
import type { StationLiveBoardSnapshot } from '@senkiro/rail-3d-core/v2';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Rail3dAttributionDrawer } from '../../src/features/rail-3d/Rail3dAttributionDrawer.tsx';
import { useRail3dStore } from '../../src/features/rail-3d/rail-3d-store.ts';
import { StationLiveBoardCard } from '../../src/features/rail-3d/StationLiveBoardCard.tsx';
import { TokyoV2SandboxViewport } from '../../src/features/rail-3d/TokyoV2SandboxViewport.tsx';

vi.mock('../../src/features/rail-3d/runtime/v2-sandbox-runtime.ts', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../src/features/rail-3d/runtime/v2-sandbox-runtime.ts')
    >();
  return {
    ...actual,
    readLocalTokyoRiddenSegments: vi.fn(async () => ({
      rides: [
        {
          rideId: 'sk:ride:kanto:test-1' as SkId<'ride'>,
          segmentId:
            'sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo' as SkId<'segment'>,
        },
      ],
      source: 'local_sqlite' as const,
      persistenceMode: 'memory-fallback',
    })),
  };
});

const SAMPLE_BOARD: StationLiveBoardSnapshot = {
  platformId: 'hero:shinjuku:jy-track-14',
  labelJa: '新宿 14番線 山手線（内回り）',
  stationId: 'sk:station:kanto:jr-east-shinjuku' as SkId<'station'>,
  serviceId: 'yamanote-inner',
  lineId: 'sk:line:kanto:jr-east-yamanote' as SkId<'line'>,
  trackNumber: '14',
  scheduleMode: 'frequency_simulation',
  simTimeS: 43_200,
  boardPhase: 'approaching',
  languagePhase: 'ja',
  next: {
    trainId: 'yamanote-inner#0',
    vehicleSeriesLabel: 'E235-0',
    carCount: 11,
    etaS: 24,
    distanceM: 180,
    state: 'running',
  },
  following: {
    trainId: 'yamanote-inner#1',
    vehicleSeriesLabel: 'E235-0',
    carCount: 11,
    etaS: 190,
    distanceM: 1450,
    state: 'running',
  },
  approach: { thresholdM: 250, active: true, flashOn: true },
  stopped: null,
  departureTimingIndicator: { state: 'off', countdownS: null },
  departureSignal: 'red',
  conductorRepeater: 'off',
  platformClock: { hourDeg: 0, minuteDeg: 0, secondDeg: 0 },
  doorSyncAllowed: false,
};

describe('P3.5-3D-V2-W3-S1 · Exhibition Timetable 3D V2 Cockpit', () => {
  beforeEach(() => {
    Reflect.set(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__', true);
    useRail3dStore.getState().reset();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__');
    vi.restoreAllMocks();
  });

  it('renders StationLiveBoardCard with honest frequency simulation & door-sync-off markers', () => {
    render(<StationLiveBoardCard snapshot={SAMPLE_BOARD} lang="zh-CN" />);
    const card = document.querySelector('[data-rail-3d-live-board="hero:shinjuku:jy-track-14"]');
    expect(card).not.toBeNull();
    expect(card?.getAttribute('data-schedule-mode')).toBe('frequency_simulation');
    expect(card?.getAttribute('data-door-sync')).toBe('false');
    expect(screen.getByText(/频次推演 · 轨顶未实测 · 门同步关闭/)).toBeInTheDocument();
    expect(screen.getByText(/即将进站/)).toBeInTheDocument();
  });

  it('discloses 7-ward PLATEAU 2025, GSI DEM, Poly Haven CC0, and Yamanote 7 missing stations + 3 straight chords', () => {
    render(<Rail3dAttributionDrawer open lang="zh-CN" onClose={() => {}} />);
    expect(document.querySelector('[data-v2-plateau-attribution]')).not.toBeNull();
    expect(document.querySelector('[data-v2-gsi-attribution]')).not.toBeNull();
    expect(document.querySelector('[data-v2-polyhaven-attribution]')).not.toBeNull();
    expect(document.querySelector('[data-v2-yamanote-missing="7"]')).not.toBeNull();
    expect(document.querySelector('[data-v2-yamanote-chords="3"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-attribution-item]').length).toBe(7);
  });

  it('drives 8-hub fly-to, continuous 00:00–24:00 solar slider, follow-train placard, footprint toggle & diorama mode', async () => {
    const onSwitchToCorridor = vi.fn();
    const onSwitchV2View = vi.fn();
    const onExitToAtlas = vi.fn();
    const onEnterShinjukuStation = vi.fn();

    const { rerender } = render(
      <TokyoV2SandboxViewport
        view="sandbox"
        lang="zh-CN"
        theme="light"
        onSwitchToCorridor={onSwitchToCorridor}
        onSwitchV2View={onSwitchV2View}
        onExitToAtlas={onExitToAtlas}
        onEnterShinjukuStation={onEnterShinjukuStation}
        onOpenShinjukuFallback={() => {}}
      />,
    );

    // Wait for lazy corridors + headless V2 engine mount
    await waitFor(() => {
      expect(Reflect.get(globalThis, '__SENKIRO_RAIL_3D_V2_QA__')).toBeDefined();
    });

    // All 8 Tokyo hub fly-to buttons rendered
    expect(document.querySelectorAll('[data-rail-3d-hub]').length).toBe(8);

    // Fly to Shibuya hub
    fireEvent.click(document.querySelector('[data-rail-3d-hub="shibuya"]') as HTMLElement);
    expect(
      document.querySelector('[data-rail-3d-hub="shibuya"]')?.getAttribute('aria-pressed'),
    ).toBe('true');

    // Scrub continuous 00:00–24:00 solar slider to 19:30 (1170 min)
    const slider = document.querySelector('[data-rail-3d-solar-slider]') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '1170' } });
    expect(document.querySelector('[data-rail-3d-solar-readout]')?.textContent).toBe('19:30');

    // Footprint night glow reflects local SQLite ridden Tokyo segment & toggles cleanly
    const fpToggle = document.querySelector('[data-rail-3d-footprint-toggle]') as HTMLElement;
    expect(fpToggle.textContent).toContain('已点亮 1 区间');
    fireEvent.click(fpToggle);
    expect(fpToggle.getAttribute('aria-pressed')).toBe('false');

    // Follow Yamanote Inner train and verify follow placard
    fireEvent.click(document.querySelector('[data-rail-3d-follow-toggle]') as HTMLElement);
    expect(document.querySelector('[data-rail-3d-follow-card]')).not.toBeNull();
    fireEvent.click(document.querySelector('[data-rail-3d-release-follow]') as HTMLElement);
    expect(document.querySelector('[data-rail-3d-follow-card]')).toBeNull();

    // Switch to Shinjuku diorama view -> 5 free diorama shots + Shinjuku 1F station guide button
    rerender(
      <TokyoV2SandboxViewport
        view="diorama_shinjuku"
        lang="zh-CN"
        theme="dark"
        onSwitchToCorridor={onSwitchToCorridor}
        onSwitchV2View={onSwitchV2View}
        onExitToAtlas={onExitToAtlas}
        onEnterShinjukuStation={onEnterShinjukuStation}
        onOpenShinjukuFallback={() => {}}
      />,
    );
    expect(document.querySelectorAll('[data-rail-3d-diorama-shot]').length).toBe(5);
    fireEvent.click(document.querySelector('[data-rail-3d-enter-shinjuku="14"]') as HTMLElement);
    expect(onEnterShinjukuStation).toHaveBeenCalledTimes(1);

    // Exit button calls onExitToAtlas
    fireEvent.click(document.querySelector('[data-rail-3d-exit="atlas"]') as HTMLElement);
    expect(onExitToAtlas).toHaveBeenCalledTimes(1);
  });
});
