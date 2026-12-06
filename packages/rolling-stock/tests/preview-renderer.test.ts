// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPreviewImageCache,
  configurePreviewRendererForTest,
  disposePreviewRendererNow,
  getPreviewRendererStats,
  getSharedRollingStockGlbCache,
  requestVehiclePreviewImage,
  resetSharedRollingStockGlbCache,
} from '../src/index.ts';

describe('P3.5-W1-S5 S1 shared offscreen preview renderer & singleton GLB cache', () => {
  beforeEach(() => {
    clearPreviewImageCache();
    resetSharedRollingStockGlbCache();
  });

  afterEach(() => {
    configurePreviewRendererForTest({});
    disposePreviewRendererNow();
    vi.useRealTimers();
  });

  it('reuses a module-level singleton RollingStockGlbCache across calls', () => {
    const cacheA = getSharedRollingStockGlbCache();
    const cacheB = getSharedRollingStockGlbCache();
    expect(cacheA).toBe(cacheB);

    const first = cacheA.getOrBuildGlb('sk:vehicle:jp:jr-west-223', 'high');
    expect(first.source).toBe('generated');
    const second = cacheB.getOrBuildGlb('sk:vehicle:jp:jr-west-223', 'high');
    expect(second.source).toBe('memory-hit');
    expect(cacheB.getStats().memoryHits).toBe(1);
  });

  it('returns null without throwing or leaking contexts when WebGL is unavailable', async () => {
    const url = await requestVehiclePreviewImage({
      seriesId: 'sk:vehicle:jp:jr-west-225',
      theme: 'light',
    });
    expect(url).toBeNull();
    const stats = getPreviewRendererStats();
    expect(stats.liveContexts).toBe(0);
    expect(stats.webglAvailable).toBe(false);
  });

  it('queues renders on one shared context, deduplicates cache keys and disposes after idle', async () => {
    vi.useFakeTimers();
    let activeContexts = 0;
    let renderedCount = 0;
    let backendCreated = 0;

    configurePreviewRendererForTest({
      idleDelayMs: 80,
      backendFactory: () => {
        backendCreated += 1;
        activeContexts += 1;
        return {
          render(req) {
            renderedCount += 1;
            return `data:image/png;base64,${req.seriesId}:${req.theme}`;
          },
          dispose() {
            activeContexts -= 1;
          },
        };
      },
    });

    const p1 = requestVehiclePreviewImage({
      seriesId: 'sk:vehicle:jp:jr-west-223',
      theme: 'light',
    });
    const p1Dup = requestVehiclePreviewImage({
      seriesId: 'sk:vehicle:jp:jr-west-223',
      theme: 'light',
    });
    const p2 = requestVehiclePreviewImage({
      seriesId: 'sk:vehicle:jp:jr-west-225',
      theme: 'light',
    });

    await vi.runAllTimersAsync();
    const [u1, u1Dup, u2] = await Promise.all([p1, p1Dup, p2]);

    expect(u1).toBe('data:image/png;base64,sk:vehicle:jp:jr-west-223:light');
    expect(u1Dup).toBe(u1);
    expect(u2).toBe('data:image/png;base64,sk:vehicle:jp:jr-west-225:light');
    expect(backendCreated).toBe(1);
    expect(renderedCount).toBe(2);
    expect(activeContexts).toBe(0);

    const statsAfterIdle = getPreviewRendererStats();
    expect(statsAfterIdle.liveContexts).toBe(0);
    expect(statsAfterIdle.totalRenders).toBe(2);
    expect(statsAfterIdle.disposeCount).toBe(1);
    expect(statsAfterIdle.cachedCount).toBe(2);

    // Cached entry returns immediately without recreating any WebGL context
    const cachedUrl = await requestVehiclePreviewImage({
      seriesId: 'sk:vehicle:jp:jr-west-223',
      theme: 'light',
    });
    expect(cachedUrl).toBe(u1);
    expect(backendCreated).toBe(1);
    expect(getPreviewRendererStats().cacheHits).toBe(1);
    expect(getPreviewRendererStats().liveContexts).toBe(0);
  });
});
