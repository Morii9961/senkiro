// @vitest-environment jsdom
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  type Scene,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { findStationRoute } from '../src/route/search.ts';
import { labelTier } from '../src/scene/labels.ts';
import { StationSceneController } from '../src/scene/StationSceneController.ts';
import { STATION_PALETTES } from '../src/theme.ts';
import { COMPLEX, fixtureHub, pl } from './fixtures.ts';

const gpu = vi.hoisted(() => ({
  render: vi.fn(),
  release: vi.fn(),
  loseContext: vi.fn(),
}));

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: class {
    readonly domElement: HTMLCanvasElement;
    readonly info = { render: { calls: 1 } };
    constructor({ canvas }: { canvas: HTMLCanvasElement }) {
      this.domElement = canvas;
    }
    setPixelRatio() {}
    setSize() {}
    render = gpu.render;
    dispose = gpu.release;
    forceContextLoss = gpu.loseContext;
  },
}));

function setup(onSelect = vi.fn()) {
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
  const raf = new Map<number, FrameRequestCallback>();
  let next = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((draw) => {
    next += 1;
    raf.set(next, draw);
    return next;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((key) => {
    raf.delete(key);
  });
  const tick = (time: number) => {
    const batch = [...raf.values()];
    raf.clear();
    for (const draw of batch) {
      draw(time);
    }
  };
  const host = document.createElement('div');
  Object.defineProperties(host, { clientWidth: { value: 800 }, clientHeight: { value: 600 } });
  const scene = new StationSceneController(host, { onSelect });
  return { scene, raf, tick, host, onSelect };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('keeps the label tier stable inside both zoom hysteresis bands', () => {
  expect(labelTier(0, 3.3)).toBe(0);
  expect(labelTier(1, 3.3)).toBe(1);
  expect(labelTier(1, 8.8)).toBe(1);
  expect(labelTier(2, 8.8)).toBe(2);
  expect(labelTier(1, 10)).toBe(2);
  expect(labelTier(2, 2)).toBe(0);
});

describe('StationSceneController', () => {
  it('exposes state without a WebGL context', () => {
    const host = document.createElement('div');
    const scene = new StationSceneController(host);
    const hub = fixtureHub();
    scene.setDataset(hub);
    scene.setLocale('zh-CN');
    scene.setTheme('dark');
    expect(scene.getState()).toMatchObject({
      datasetId: hub.complex.id,
      webglAvailable: false,
      locale: 'zh-CN',
      theme: 'dark',
    });
    expect(scene.getStats()).toMatchObject({ framesRendered: 0, framePending: false });
    expect(host.children).toHaveLength(0);
    scene.dispose();
  });

  it('coalesces invalidations into batched draws and stays idle afterwards', () => {
    const { scene, raf, tick, host } = setup();
    const hub = fixtureHub();
    scene.setDataset(hub);
    const allInstances = scene.getStats().instances;
    scene.setActiveLevel(0);
    scene.setSelection(pl('hall'));
    scene.setTheme('dark');
    scene.setLocale('en');
    expect(raf.size).toBe(1);
    tick(0);
    expect(scene.getStats()).toMatchObject({
      drawCalls: 1,
      framesRendered: 1,
      framePending: false,
    });
    expect(scene.getStats().instances).toBeLessThan(allInstances);
    expect(host.querySelector('canvas')?.getAttribute('aria-label')).toBe('Test hub · 3D');
    tick(1000);
    expect(gpu.render).toHaveBeenCalledTimes(1);
    const world = gpu.render.mock.calls[0]?.[0] as Scene;
    const meshes = world.children.filter((object) => object instanceof InstancedMesh);
    const rendered = meshes.filter(({ name }) => name !== 'selection outline');
    expect(rendered.length).toBeLessThanOrEqual(3);
    expect(meshes.map(({ name }) => name)).not.toContain('ghost');
    expect(rendered.reduce((total, mesh) => total + mesh.count, 0)).toBe(
      scene.getStats().instances,
    );
    const outline = meshes.find(({ name }) => name === 'selection outline');
    const architecture = meshes.find(({ name }) => name === 'architecture');
    if (!outline || !architecture) {
      throw new Error('Expected the selected deck outline and architecture');
    }
    const transform = new Matrix4();
    outline.getMatrixAt(0, transform);
    const selectedCenter = new Vector3().setFromMatrixPosition(transform);
    const placeCenter = new Vector3();
    const matching = Array.from({ length: architecture.count }, (_, index) => index).find(
      (index) => {
        architecture.getMatrixAt(index, transform);
        return placeCenter.setFromMatrixPosition(transform).equals(selectedCenter);
      },
    );
    expect(matching).toBeDefined();
    const actual = new Color();
    architecture.getColorAt(matching ?? 0, actual);
    const { unpaid, selection } = STATION_PALETTES.dark;
    expect(actual.getHexString()).toBe(
      new Color(unpaid).lerp(new Color(selection), 0.55).getHexString(),
    );
    scene.setSelection(pl('hall'));
    expect(raf.size).toBe(0);
    scene.dispose();
  });

  it('focuses the two floors of a vertical step and one floor for a same-level step', () => {
    const { scene } = setup();
    const hub = fixtureHub();
    const route = findStationRoute(buildIndoorGraph(hub), {
      complexId: COMPLEX,
      fromPlaceId: pl('entrance'),
      toPlaceId: pl('a-plat'),
      mode: 'step_free',
    });
    if (!route.reachable) {
      throw new Error('Expected fixture elevator route');
    }
    scene.setDataset(hub);
    scene.setRoute(route);
    const lift = route.steps.find(({ kind }) => kind === 'elevator');
    if (!lift) {
      throw new Error('Expected elevator step');
    }
    scene.focusStep(lift.index);
    expect(scene.getState().visibleLevels).toEqual([0, -1]);
    scene.focusStep(0);
    expect(scene.getState().visibleLevels).toEqual([0]);
    scene.focusStep(null);
    expect(scene.getState().visibleLevels).toBeNull();
    scene.dispose();
  });

  it('picks an instance by ray and ignores a drag', () => {
    const { scene, host, tick, onSelect } = setup();
    const hub = fixtureHub();
    hub.places = hub.places.filter((place) => place.id === pl('hall'));
    hub.links = [];
    scene.setDataset(hub);
    tick(0);
    const canvas = host.querySelector('canvas');
    if (!canvas) {
      throw new Error('Missing scene canvas');
    }
    canvas.setPointerCapture = () => {};
    canvas.releasePointerCapture = () => {};
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
    const pointer = (type: string, clientX: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          button: 0,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          clientX,
          clientY: 300,
        }),
      );
    pointer('pointerdown', 400);
    pointer('pointerup', 400);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(pl('hall'));
    pointer('pointerdown', 400);
    pointer('pointerup', 470);
    expect(onSelect).toHaveBeenCalledTimes(1);
    scene.dispose();
  });

  it('schedules focus only until the camera settles', () => {
    const { scene, raf, tick } = setup();
    scene.setDataset(fixtureHub());
    tick(0);
    scene.focusPlace(pl('hall'));
    const now = performance.now();
    tick(now + 120);
    expect(raf.size).toBe(1);
    tick(now + 400);
    expect(raf.size).toBe(0);
    expect(scene.getStats().framesRendered).toBe(3);
    scene.dispose();
  });

  it('disposes mesh buffers, shared geometry and material, canvas, and GPU once', () => {
    const { scene, raf, host } = setup();
    const instances = vi.spyOn(InstancedMesh.prototype, 'dispose');
    const geometry = vi.spyOn(BoxGeometry.prototype, 'dispose');
    const material = vi.spyOn(MeshStandardMaterial.prototype, 'dispose');
    scene.setDataset(fixtureHub());
    scene.setActiveLevel(0);
    const rebuilt = instances.mock.calls.length;
    expect(rebuilt).toBeGreaterThan(0);
    scene.dispose();
    scene.dispose();
    expect(instances.mock.calls.length).toBeGreaterThan(rebuilt);
    expect(geometry.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(material).toHaveBeenCalledTimes(2);
    expect(gpu.release).toHaveBeenCalledTimes(1);
    expect(gpu.loseContext).toHaveBeenCalledTimes(1);
    expect(host.children).toHaveLength(0);
    expect(raf.size).toBe(0);
    window.dispatchEvent(new Event('resize'));
    expect(raf.size).toBe(0);
    expect(scene.getState().disposed).toBe(true);
  });
});
