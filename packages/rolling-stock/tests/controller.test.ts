// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  buildVehicleModel,
  disposeObject3DResources,
  RollingStockSceneController,
} from '../src/index.ts';

describe('S1 imperative controller, WebGL fallback and disposal', () => {
  it('handles missing WebGL safely without throwing and disposes cleanly', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    let unavailableNotified = false;
    const controller = new RollingStockSceneController(host, {
      onWebglUnavailable: () => {
        unavailableNotified = true;
      },
    });

    expect(unavailableNotified).toBe(true);
    const beforeDispose = controller.getStats();
    expect(beforeDispose.webglAvailable).toBe(false);
    expect(beforeDispose.disposed).toBe(false);
    expect(beforeDispose.framesRendered).toBe(0);

    // Calling setters in non-WebGL mode must remain no-op safe
    controller.setSeries('sk:vehicle:jp:kintetsu-80000');
    controller.setTheme('dark');
    controller.setLodMode('high');
    controller.setCameraPreset('near');
    controller.resetView();

    controller.dispose();
    const afterDispose = controller.getStats();
    expect(afterDispose.disposed).toBe(true);
    expect(afterDispose.liveGeometries).toBe(0);
    expect(afterDispose.liveMaterials).toBe(0);
    expect(afterDispose.liveTextures).toBe(0);
    host.remove();
  });

  it('disposes every generated mesh geometry and material deterministically', () => {
    const built = buildVehicleModel('sk:vehicle:jp:jr-west-225', 'high');
    const result = disposeObject3DResources(built.group);
    expect(result.disposedGeometries).toBeGreaterThan(10);
    expect(result.disposedMaterials).toBeGreaterThanOrEqual(6);
  });
});
