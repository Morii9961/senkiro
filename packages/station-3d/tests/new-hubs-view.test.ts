// @vitest-environment jsdom
/** P4-S6-F: zone tints of the ten hubs, Yokohama's fixed camera and Otemachi's opening view. */
import { Color, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as hubs from '../../data-stations/src/index.ts';
import { homeDirection } from '../src/scene/camera.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildLabelCandidates } from '../src/scene/labelModel.ts';
import { StationSceneController } from '../src/scene/StationSceneController.ts';
import { OPERATOR_TINTS, STATION_PALETTES } from '../src/theme.ts';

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
    render() {}
    dispose() {}
    forceContextLoss() {}
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const TEN = [
  hubs.yokohamaHubDataset,
  hubs.nagoyaHubDataset,
  hubs.sapporoHubDataset,
  hubs.nambaHubDataset,
  hubs.sannomiyaHubDataset,
  hubs.tokyoHubDataset,
  hubs.hakataHubDataset,
  hubs.shinagawaHubDataset,
  hubs.ikebukuroHubDataset,
  hubs.shibuyaHubDataset,
];

function lab(hex: string) {
  const { r, g, b } = new Color(hex);
  const f = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : ((24389 / 27) * v + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
}
const distance = (a: string, b: string) => {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

describe.each(TEN.map((dataset) => [dataset.complex.id, dataset] as const))('%s', (_, dataset) => {
  it.each(['light', 'dark'] as const)('tells its companies apart in %s', (theme) => {
    const zones = [...new Set(dataset.places.map(({ fareZone }) => fareZone))]
      .filter((zone) => zone.startsWith('paid:'))
      .map((zone) => {
        const tint = OPERATOR_TINTS[zone.slice(5)]?.[theme === 'dark' ? 1 : 0];
        expect(tint, zone).toBeDefined();
        return [zone, tint ?? ''] as const;
      });
    const fills = [...zones, ['unpaid', STATION_PALETTES[theme].unpaid] as const];
    fills.forEach(([a, x], i) => {
      for (const [b, y] of fills.slice(i + 1)) {
        expect(distance(x, y), `${a} / ${b}`).toBeGreaterThanOrEqual(6);
      }
    });
  });
});

it('keeps Yokohama on its reviewed camera whichever floor is largest', () => {
  const dataset = hubs.yokohamaHubDataset;
  const before = homeDirection(dataset);
  const onlyOneFloor = {
    ...dataset,
    places: dataset.places.filter(({ levelId }) => levelId === dataset.places[0]?.levelId),
  };
  expect(homeDirection(onlyOneFloor).direction.distanceTo(before.direction)).toBe(0);
  expect(before.direction.distanceTo(new Vector3(-0.805, 0.465, 0.369).normalize())).toBeLessThan(
    1e-9,
  );
});

describe('Tokyo opened from Otemachi', () => {
  function open(selection: string | null, level: number | null = -1) {
    vi.stubGlobal('WebGL2RenderingContext', class {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      {} as WebGL2RenderingContext,
    );
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((draw) => frames.push(draw));
    const host = document.createElement('div');
    Object.defineProperties(host, { clientWidth: { value: 800 }, clientHeight: { value: 600 } });
    const scene = new StationSceneController(host);
    scene.setDataset(hubs.tokyoHubDataset);
    scene.setActiveLevel(level);
    scene.setSelection(selection as never);
    scene.setExploded(level === null);
    const draw = () => {
      for (const frame of frames.splice(0)) {
        frame(0);
      }
    };
    const pose = () => {
      const view = scene.captureView();
      if (!view) {
        throw new Error('no camera');
      }
      return view.pose;
    };
    return { scene, draw, pose };
  }

  const HALL = 'sk:place:tokyo:otemachi-otemon-hall';

  it('starts on the Otemachi stations, and resetting shows the whole floor', () => {
    const whole = open(null).pose();
    const { scene, draw, pose } = open(HALL);
    expect(pose().span).toBeLessThan(whole.span * 0.8);
    draw();
    scene.resetView();
    expect(pose().span).toBeCloseTo(whole.span);
    scene.dispose();
  });

  it('leaves the camera alone for a Tokyo Station place and for a later pick', () => {
    const { scene, draw, pose } = open(null);
    const whole = pose();
    draw();
    scene.setSelection(HALL as never);
    expect(pose().span).toBe(whole.span);
    scene.dispose();
    const jr = hubs.tokyoHubDataset.places.find(
      (place) => place.stationId === 'sk:station:kanto:jr-east-tokyo',
    );
    expect(open(jr?.id ?? '').pose().span).toBeCloseTo(whole.span);
  });
});

it.each([
  ['Yokohama', hubs.yokohamaHubDataset, 'tokyu-yokohama', 'yokohama-minatomirai-yokohama'],
  ['Osaka-Namba', hubs.nambaHubDataset, 'kintetsu-osaka-namba', 'hanshin-osaka-namba'],
] as const)(
  '%s: a company on a shared platform is named on its host label',
  (_, hub, host, guest) => {
    const labels = buildLabelCandidates(
      hub,
      {
        anchors: buildStationInstances(hub, null, true).anchors,
        tier: 0,
        selection: null,
        currentLink: null,
        endpoints: [null, null],
      },
      'zh-CN',
    ).filter(({ kind }) => kind === 'station');
    const line = hub.stations.find(({ id }) => id.endsWith(`:${guest}`))?.railLineIds[0];
    const code = hub.lines.find(({ id }) => id === line)?.stationCodePrefix;
    expect(code).toBeTruthy();
    expect(labels.some(({ key }) => key.endsWith(`:${guest}`))).toBe(false);
    expect(
      labels.find(({ key }) => key.endsWith(`:${host}`))?.chips.map(({ label }) => label),
    ).toContain(code);
  },
);
