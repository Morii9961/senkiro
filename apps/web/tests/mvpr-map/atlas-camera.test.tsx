/**
 * P3.5-F3 unit tests: Atlas camera memory store, AtlasMapView initialCamera / onCameraChange,
 * no override by initial selection centering, region-switch preset reset, and narrow-screen
 * station action jump control.
 */
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applySearchPatch, parseWebSearch } from '../../src/app/search.ts';
import { JOURNEY_WEB } from '../../src/i18n/journey-web.ts';
import { MESSAGES } from '../../src/i18n/messages.ts';
import { KANSAI_FIXTURE_BUNDLE, KANSAI_FIXTURE_PROVIDER } from '../fixtures/atlas-bundle.ts';
import { renderApp } from '../render-app.tsx';

interface MockMapRecord {
  options: Record<string, unknown>;
  fitBounds: ReturnType<typeof vi.fn>;
  easeTo: ReturnType<typeof vi.fn>;
  project: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  trigger: (event: string, payload?: unknown) => void;
  setCameraState: (lng: number, lat: number, zoom: number) => void;
  setInView: (inView: boolean) => void;
  setMoving: (moving: boolean) => void;
}

const mapMocks = vi.hoisted(() => {
  const instances: MockMapRecord[] = [];
  let nextInitialCenter: [number, number] = [135.525, 34.8];
  let nextInitialZoom = 10;
  let nextInView = false;

  class MockPoint {
    x: number;
    y: number;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
    }
  }

  class MockMap {
    private listeners = new Map<string, Set<(event?: unknown) => void>>();
    private lng: number;
    private lat: number;
    private zoom: number;
    private inView: boolean;
    private moving = false;
    private canvasEl: HTMLCanvasElement;
    fitBounds = vi.fn();
    easeTo = vi.fn();
    project = vi.fn(() => ({ x: 195, y: 422 }));
    stop = vi.fn(() => {
      if (this.moving) {
        this.moving = false;
        this.emit('moveend');
      }
    });
    remove = vi.fn();
    addControl = vi.fn();
    getLayer = vi.fn(() => undefined);
    getSource = vi.fn(() => undefined);
    removeLayer = vi.fn();
    removeSource = vi.fn();
    setStyle = vi.fn();
    queryRenderedFeatures = vi.fn(() => []);
    touchZoomRotate = { disableRotation: vi.fn() };

    constructor(options: Record<string, unknown>) {
      this.options = options;
      const optCenter = options.center as [number, number] | undefined;
      const optZoom = options.zoom as number | undefined;
      this.lng = optCenter?.[0] ?? nextInitialCenter[0];
      this.lat = optCenter?.[1] ?? nextInitialCenter[1];
      this.zoom = optZoom ?? nextInitialZoom;
      this.inView = nextInView;
      this.canvasEl = document.createElement('canvas');

      instances.push({
        options,
        fitBounds: this.fitBounds,
        easeTo: this.easeTo,
        project: this.project,
        stop: this.stop,
        remove: this.remove,
        trigger: (event, payload) => this.emit(event, payload),
        setCameraState: (lng, lat, zoom) => {
          this.lng = lng;
          this.lat = lat;
          this.zoom = zoom;
        },
        setInView: (value) => {
          this.inView = value;
        },
        setMoving: (value) => {
          this.moving = value;
        },
      });
    }

    options: Record<string, unknown>;

    private emit(event: string, payload?: unknown) {
      for (const fn of this.listeners.get(event) ?? []) {
        fn(payload);
      }
    }

    on(event: string, fn: (event?: unknown) => void) {
      let set = this.listeners.get(event);
      if (set === undefined) {
        set = new Set();
        this.listeners.set(event, set);
      }
      set.add(fn);
      return this;
    }

    off(event: string, fn: (event?: unknown) => void) {
      this.listeners.get(event)?.delete(fn);
      return this;
    }

    getCenter() {
      return { lng: this.lng, lat: this.lat };
    }

    getZoom() {
      return this.zoom;
    }

    getBounds() {
      return {
        contains: () => this.inView,
      };
    }

    isMoving() {
      return this.moving;
    }

    getCanvas() {
      return this.canvasEl;
    }
  }

  return {
    instances,
    MockMap,
    MockPoint,
    addProtocol: vi.fn(),
    reset() {
      instances.length = 0;
      nextInitialCenter = [135.525, 34.8];
      nextInitialZoom = 10;
      nextInView = false;
    },
    setDefaults(center: [number, number], zoom: number, inView: boolean) {
      nextInitialCenter = center;
      nextInitialZoom = zoom;
      nextInView = inView;
    },
  };
});

vi.mock('maplibre-gl', () => ({
  default: {
    Map: mapMocks.MockMap,
    Point: mapMocks.MockPoint,
    AttributionControl: class {},
    addProtocol: mapMocks.addProtocol,
  },
}));

vi.mock('pmtiles', () => ({
  Protocol: class {
    tile = vi.fn();
  },
}));

import { hasWebGL } from '../../src/features/atlas/AtlasMapLayer.tsx';
import AtlasMapView from '../../src/features/atlas/AtlasMapView.tsx';
import { buildAtlasIndex } from '../../src/features/atlas/atlas-index.ts';
import { useAtlasUi } from '../../src/features/atlas/atlas-store.ts';

const index = buildAtlasIndex(KANSAI_FIXTURE_BUNDLE);
const COMPLEX_KYOTO = 'sk:complex:kansai:kyoto';
const COMPLEX_KAWARAMACHI = 'sk:complex:kansai:shijo-kawaramachi';
const LINE_HANKYU = 'sk:line:kansai:hankyu-kyoto';
const LINE_KARASUMA = 'sk:line:kansai:kyoto-subway-karasuma';
const STATION_JR_KYOTO = 'sk:station:kansai:jr-west-kyoto';
const STATION_KAWARAMACHI = 'sk:station:kansai:hankyu-kyoto-kawaramachi';

class FakeWebGL2RenderingContext {}

beforeEach(() => {
  mapMocks.reset();
  useAtlasUi.getState().reset();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('WebGL capability probe', () => {
  it.each(['webgl2', 'webgl'] as const)('releases the temporary %s context', (version) => {
    vi.stubGlobal('WebGL2RenderingContext', FakeWebGL2RenderingContext);
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    const context = { getExtension } as unknown as WebGLRenderingContext;
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((id) => (id === version ? context : null));

    expect(hasWebGL()).toBe(true);
    expect(getContext.mock.calls.map(([id]) => id)).toEqual(
      version === 'webgl2' ? ['webgl2'] : ['webgl2', 'webgl'],
    );
    expect(getContext.mock.contexts[0]).toBeInstanceOf(HTMLCanvasElement);
    expect((getContext.mock.contexts[0] as HTMLCanvasElement).isConnected).toBe(false);
    expect(getExtension).toHaveBeenCalledExactlyOnceWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('keeps WebGL available without the context loss extension', () => {
    vi.stubGlobal('WebGL2RenderingContext', FakeWebGL2RenderingContext);
    const context = { getExtension: vi.fn(() => null) } as unknown as WebGL2RenderingContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);

    expect(hasWebGL()).toBe(true);
  });

  it('reports no WebGL when neither context can be created', () => {
    vi.stubGlobal('WebGL2RenderingContext', FakeWebGL2RenderingContext);
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    expect(hasWebGL()).toBe(false);
    expect(getContext.mock.calls.map(([id]) => id)).toEqual(['webgl2', 'webgl']);
  });
});

describe('AtlasMapView camera props', () => {
  it('keeps initial region bounds and selection centering unchanged when new props are omitted', () => {
    const onStatus = vi.fn();
    const onPick = vi.fn();
    const { rerender } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_HANKYU }}
        onStatus={onStatus}
        onPick={onPick}
      />,
    );

    expect(mapMocks.instances).toHaveLength(1);
    const map = mapMocks.instances[0];
    expect(map?.options.bounds).toEqual([
      [135.05, 34.45],
      [136, 35.15],
    ]);
    expect(map?.options.center).toBeUndefined();
    expect(map?.options.zoom).toBeUndefined();
    expect(map?.fitBounds).toHaveBeenCalledTimes(1);

    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_JR_KYOTO }}
        onStatus={onStatus}
        onPick={onPick}
      />,
    );

    expect(map?.easeTo).toHaveBeenCalledTimes(1);
    expect(map?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: index.stations.get(STATION_JR_KYOTO)?.coordinates,
        zoom: 13,
      }),
    );
  });

  it('keeps the station clear as the sheet grows until the user moves the camera', async () => {
    mapMocks.setDefaults([135.75, 34.98], 13, true);
    let sheetTop = 422;
    let resize = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
        constructor(callback: () => void) {
          resize = callback;
        }
      },
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.getAttribute('role') === 'dialog') {
        return new DOMRect(0, sheetTop, 390, 844 - sheetTop);
      }
      if (this.tagName === 'SECTION') {
        return new DOMRect(0, 0, 390, 170);
      }
      return new DOMRect(0, 0, 390, 844);
    });

    render(
      <div data-pane="half" data-module="atlas">
        <section data-layout="map" />
        <main>
          <div role="dialog" data-side="left" />
        </main>
        <AtlasMapView
          bundle={KANSAI_FIXTURE_BUNDLE}
          index={index}
          region="kansai"
          theme="light"
          lang="zh-CN"
          hiddenOperatorIds={[]}
          selection={{ stationId: STATION_JR_KYOTO }}
          onStatus={vi.fn()}
          onPick={vi.fn()}
        />
      </div>,
    );

    const map = mapMocks.instances[0];
    const target = index.stations.get(STATION_JR_KYOTO)?.coordinates;
    expect(map?.easeTo).toHaveBeenLastCalledWith({
      center: target,
      zoom: 13,
      duration: 800,
      offset: [0, -126],
    });

    map?.project.mockReturnValue({ x: 195, y: 296 });
    sheetTop = 320;
    resize();
    await waitFor(() => expect(map?.easeTo).toHaveBeenCalledTimes(2));
    expect(map?.easeTo).toHaveBeenLastCalledWith({
      center: target,
      zoom: 13,
      duration: 800,
      offset: [0, -177],
    });

    map?.trigger('movestart', { originalEvent: new MouseEvent('mousemove') });
    sheetTop = 290;
    await act(async () => {
      resize();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(map?.easeTo).toHaveBeenCalledTimes(2);
  });

  it('opens with initialCamera and skips initial line fitBounds only when returning to the same line', () => {
    const onStatus = vi.fn();
    const onPick = vi.fn();
    const restored = {
      center: [135.6123, 34.7456] as const,
      zoom: 12.4,
      selection: { lineId: LINE_HANKYU },
    };

    // Simulate async bundle load: index starts null on mount, then resolves with lineId in URL.
    const { rerender } = render(
      <AtlasMapView
        bundle={null}
        index={null}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_HANKYU }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restored}
      />,
    );

    expect(mapMocks.instances).toHaveLength(1);
    const map = mapMocks.instances[0];
    expect(map?.options.center).toEqual([135.6123, 34.7456]);
    expect(map?.options.zoom).toBe(12.4);
    expect(map?.options.bounds).toBeUndefined();

    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_HANKYU }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restored}
      />,
    );

    // First selection centering after remount must NOT overwrite the restored camera for the same entity.
    expect(map?.fitBounds).not.toHaveBeenCalled();
    expect(map?.easeTo).not.toHaveBeenCalled();

    // Selecting a different line afterwards should still frame it.
    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_KARASUMA }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restored}
      />,
    );

    expect(map?.fitBounds).toHaveBeenCalledTimes(1);
  });

  it('skips initial station or complex easeTo when returning to the same entity, then centers subsequent picks', () => {
    const onStatus = vi.fn();
    const onPick = vi.fn();
    const restoredStation = {
      center: [135.42, 34.61] as const,
      zoom: 11.2,
      selection: { stationId: STATION_JR_KYOTO },
    };

    const { rerender, unmount } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_JR_KYOTO }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restoredStation}
      />,
    );

    const stationMap = mapMocks.instances[0];
    expect(stationMap?.easeTo).not.toHaveBeenCalled();

    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_KAWARAMACHI }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restoredStation}
      />,
    );

    expect(stationMap?.easeTo).toHaveBeenCalledTimes(1);
    unmount();

    const restoredComplex = {
      center: [135.42, 34.61] as const,
      zoom: 11.2,
      selection: { complexId: COMPLEX_KYOTO },
    };
    render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ complexId: COMPLEX_KYOTO }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={restoredComplex}
      />,
    );

    const complexMap = mapMocks.instances[1];
    expect(complexMap?.easeTo).not.toHaveBeenCalled();
  });

  it('centers on initial mount when initialCamera selection differs (station, complex, line, or none to selected)', () => {
    const onStatus = vi.fn();
    const onPick = vi.fn();

    // 1. Station A on leave -> Station B on return.
    const { unmount: u1 } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_KAWARAMACHI }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{
          center: [135.42, 34.61],
          zoom: 11.2,
          selection: { stationId: STATION_JR_KYOTO },
        }}
      />,
    );
    expect(mapMocks.instances[0]?.easeTo).toHaveBeenCalledTimes(1);
    expect(mapMocks.instances[0]?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: index.stations.get(STATION_KAWARAMACHI)?.coordinates,
        zoom: 13,
      }),
    );
    u1();

    // 2. Complex A on leave -> Complex B on return.
    const { unmount: u2 } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ complexId: COMPLEX_KAWARAMACHI }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{
          center: [135.42, 34.61],
          zoom: 11.2,
          selection: { complexId: COMPLEX_KYOTO },
        }}
      />,
    );
    expect(mapMocks.instances[1]?.easeTo).toHaveBeenCalledTimes(1);
    expect(mapMocks.instances[1]?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: index.complexes.get(COMPLEX_KAWARAMACHI)?.coordinates,
        zoom: 13,
      }),
    );
    u2();

    // 3. Line A on leave -> Line B on return.
    const { unmount: u3 } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_KARASUMA }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{
          center: [135.61, 34.74],
          zoom: 11.5,
          selection: { lineId: LINE_HANKYU },
        }}
      />,
    );
    expect(mapMocks.instances[2]?.fitBounds).toHaveBeenCalledTimes(1);
    u3();

    // 4. Empty selection on leave -> station selected on return (async bundle load).
    const { rerender, unmount: u4 } = render(
      <AtlasMapView
        bundle={null}
        index={null}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_JR_KYOTO }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{ center: [135.42, 34.61], zoom: 11.2, selection: {} }}
      />,
    );
    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ stationId: STATION_JR_KYOTO }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{ center: [135.42, 34.61], zoom: 11.2, selection: {} }}
      />,
    );
    expect(mapMocks.instances[3]?.easeTo).toHaveBeenCalledTimes(1);
    expect(mapMocks.instances[3]?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: index.stations.get(STATION_JR_KYOTO)?.coordinates,
        zoom: 13,
      }),
    );
    u4();

    // 5. Omitted selection on leave -> line selected on return.
    render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{ lineId: LINE_HANKYU }}
        onStatus={onStatus}
        onPick={onPick}
        initialCamera={{ center: [135.42, 34.61], zoom: 11.2 }}
      />,
    );
    expect(mapMocks.instances[4]?.fitBounds).toHaveBeenCalledTimes(1);
  });

  it('reports camera on moveend and loaded unmount, and still flies to region preset on region switch', () => {
    const onStatus = vi.fn();
    const onPick = vi.fn();
    const onCameraChange = vi.fn();

    const { rerender, unmount } = render(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kansai"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{}}
        onStatus={onStatus}
        onPick={onPick}
        onCameraChange={onCameraChange}
      />,
    );

    const map = mapMocks.instances[0];
    act(() => {
      map?.trigger('load');
      map?.setCameraState(135.75, 34.98, 13.5);
      map?.trigger('moveend');
    });

    expect(onCameraChange).toHaveBeenLastCalledWith({
      center: [135.75, 34.98],
      zoom: 13.5,
      selection: {},
    });

    // Moving during region switch stops the old animation without reporting old coordinates.
    map?.setMoving(true);
    rerender(
      <AtlasMapView
        bundle={KANSAI_FIXTURE_BUNDLE}
        index={index}
        region="kanto"
        theme="light"
        lang="zh-CN"
        hiddenOperatorIds={[]}
        selection={{}}
        onStatus={onStatus}
        onPick={onPick}
        onCameraChange={onCameraChange}
      />,
    );

    expect(map?.stop).toHaveBeenCalledTimes(1);
    expect(map?.fitBounds).toHaveBeenCalledWith(
      [
        [139.55, 35.5],
        [139.95, 35.8],
      ],
      { padding: 32, duration: 1200 },
    );
    expect(onCameraChange).toHaveBeenCalledTimes(1);

    act(() => {
      map?.setCameraState(139.76, 35.68, 12.1);
      unmount();
    });

    expect(onCameraChange).toHaveBeenLastCalledWith({
      center: [139.76, 35.68],
      zoom: 12.1,
      selection: {},
    });
  });
});

describe('atlas-store and AtlasMapLayer memory camera', () => {
  it('stores cameras and leaving selections per region in memory only without writing web storage', () => {
    useAtlasUi.getState().setCamera('kansai', {
      center: [135.51, 34.68],
      zoom: 14.2,
      selection: { stationId: STATION_JR_KYOTO },
    });
    useAtlasUi.getState().setCamera('kanto', {
      center: [139.77, 35.69],
      zoom: 13.1,
      selection: {},
    });

    expect(useAtlasUi.getState().cameras.kansai).toEqual({
      center: [135.51, 34.68],
      zoom: 14.2,
      selection: { stationId: STATION_JR_KYOTO },
    });
    expect(useAtlasUi.getState().cameras.kanto).toEqual({
      center: [139.77, 35.69],
      zoom: 13.1,
      selection: {},
    });
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    useAtlasUi.getState().reset();
    expect(useAtlasUi.getState().cameras).toEqual({ kansai: null, kanto: null });
  });

  it('restores saved camera when AtlasMapLayer unmounts and remounts', async () => {
    vi.stubGlobal('WebGL2RenderingContext', FakeWebGL2RenderingContext);
    const getContextSpy = vi.fn(() => ({ getExtension: () => null }));
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'canvas') {
        Object.defineProperty(el, 'getContext', { value: getContextSpy, configurable: true });
      }
      return el;
    });

    const user = userEvent.setup();
    const { router } = await renderApp(`/?line=${LINE_HANKYU}`, {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    });

    await waitFor(() => expect(mapMocks.instances.length).toBeGreaterThanOrEqual(1));
    const map1 = mapMocks.instances[0];
    act(() => {
      map1?.trigger('load');
      map1?.setCameraState(135.5888, 34.7222, 13.75);
      map1?.trigger('moveend');
    });

    expect(useAtlasUi.getState().cameras.kansai).toEqual({
      center: [135.5888, 34.7222],
      zoom: 13.75,
      selection: { lineId: LINE_HANKYU },
    });

    // Navigate to full-page Route (unmounts AtlasMapLayer), then go Back.
    const nav = screen.getByRole('navigation', { name: MESSAGES['zh-CN'].shell.moduleNavLabel });
    await user.click(within(nav).getByRole('link', { name: /SENKIRO Route/ }));
    await screen.findByRole('main', { name: 'SENKIRO Route' });
    // Route opens in its half pane (P3.5-W4-S1); its full page is what unmounts the map. The
    // switch is a history entry of its own, so Back to Atlas is two steps.
    await user.click(screen.getByRole('button', { name: MESSAGES['zh-CN'].shell.paneFull }));
    await screen.findByRole('button', { name: MESSAGES['zh-CN'].shell.paneHalf });
    expect(document.querySelector('[data-map-mount]')).toBeNull();

    act(() => {
      router.history.go(-2);
    });

    await waitFor(() => expect(mapMocks.instances).toHaveLength(2));
    const map2 = mapMocks.instances[1];
    expect(map2?.options.center).toEqual([135.5888, 34.7222]);
    expect(map2?.options.zoom).toBe(13.75);
    expect(map2?.options.bounds).toBeUndefined();
    expect(map2?.fitBounds).not.toHaveBeenCalled();
  });

  it('centers on the returning station when history goes back to a different Atlas URL after Route', async () => {
    vi.stubGlobal('WebGL2RenderingContext', FakeWebGL2RenderingContext);
    const getContextSpy = vi.fn(() => ({ getExtension: () => null }));
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'canvas') {
        Object.defineProperty(el, 'getContext', { value: getContextSpy, configurable: true });
      }
      return el;
    });

    const user = userEvent.setup();
    const { router } = await renderApp(`/?station=${STATION_KAWARAMACHI}`, {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    });

    await waitFor(() => expect(mapMocks.instances.length).toBeGreaterThanOrEqual(1));
    await act(async () => {
      await router.navigate({
        to: '.',
        search: (prev) => applySearchPatch(parseWebSearch(prev), { station: STATION_JR_KYOTO }),
      });
    });

    const map1 = mapMocks.instances[0];
    act(() => {
      map1?.trigger('load');
      map1?.setCameraState(135.42, 34.61, 11.2);
      map1?.trigger('moveend');
    });

    expect(useAtlasUi.getState().cameras.kansai).toEqual({
      center: [135.42, 34.61],
      zoom: 11.2,
      selection: { stationId: STATION_JR_KYOTO },
    });

    const nav = screen.getByRole('navigation', { name: MESSAGES['zh-CN'].shell.moduleNavLabel });
    await user.click(within(nav).getByRole('link', { name: /SENKIRO Route/ }));
    await screen.findByRole('main', { name: 'SENKIRO Route' });
    // Route opens in its half pane (P3.5-W4-S1); its full page is what unmounts the map. The
    // switch is a history entry of its own, so going back past it takes one step more.
    await user.click(screen.getByRole('button', { name: MESSAGES['zh-CN'].shell.paneFull }));
    await screen.findByRole('button', { name: MESSAGES['zh-CN'].shell.paneHalf });
    expect(document.querySelector('[data-map-mount]')).toBeNull();

    act(() => {
      router.history.go(-3);
    });

    await waitFor(() => expect(mapMocks.instances).toHaveLength(2));
    const map2 = mapMocks.instances[1];
    expect(map2?.options.center).toEqual([135.42, 34.61]);
    expect(map2?.options.zoom).toBe(11.2);
    await waitFor(() => expect(map2?.easeTo).toHaveBeenCalledTimes(1));
    expect(map2?.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: index.stations.get(STATION_KAWARAMACHI)?.coordinates,
        zoom: 13,
      }),
    );
  });
});

describe('Station entry jump-to-actions control', () => {
  it('provides trilingual jump copy and scrolls/focuses the station actions heading on click', async () => {
    expect(JOURNEY_WEB['zh-CN'].jumpToStationActions).toBeTruthy();
    expect(JOURNEY_WEB.ja.jumpToStationActions).toBeTruthy();
    expect(JOURNEY_WEB.en.jumpToStationActions).toBeTruthy();

    const user = userEvent.setup();
    await renderApp(`/?station=${STATION_JR_KYOTO}`, {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    });

    const jumpBtn = await screen.findByRole('button', {
      name: JOURNEY_WEB['zh-CN'].jumpToStationActions,
    });
    const actionsSection = document.querySelector<HTMLElement>(
      `[data-station-actions="${STATION_JR_KYOTO}"]`,
    );
    expect(actionsSection).not.toBeNull();
    const heading = actionsSection?.querySelector('h3');
    expect(heading).not.toBeNull();

    const scrollSpy = vi.fn();
    if (heading !== null && heading !== undefined) {
      heading.scrollIntoView = scrollSpy;
    }

    await user.click(jumpBtn);
    expect(scrollSpy).toHaveBeenCalledWith({ block: 'start' });
    expect(heading).toHaveFocus();
  });

  it('does not render the jump control for complex or line entries', async () => {
    const complexView = await renderApp('/?complex=sk:complex:kansai:kyoto', {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    });
    await screen
      .findByText(JOURNEY_WEB['zh-CN'].stationActions, {}, { timeout: 1000 })
      .catch(() => null);
    await waitFor(() =>
      expect(document.querySelector('[data-atlas-entry="complex"]')).not.toBeNull(),
    );
    expect(document.querySelector('[data-station-actions-jump]')).toBeNull();
    complexView.unmount();

    await renderApp(`/?line=${LINE_HANKYU}`, {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    });
    await waitFor(() => expect(document.querySelector('[data-atlas-entry="line"]')).not.toBeNull());
    expect(document.querySelector('[data-station-actions-jump]')).toBeNull();
  });
});
