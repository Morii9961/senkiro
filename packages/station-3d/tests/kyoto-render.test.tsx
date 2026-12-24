// @vitest-environment jsdom
import { Color, InstancedMesh, type Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { STATION_PALETTES, StationExplorer, StationPlan2D } from '../src/index.ts';
import { render } from './render.tsx';

const draw = vi.hoisted(() => vi.fn<(scene: Scene) => void>());

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: class {
    readonly domElement: HTMLCanvasElement;
    constructor({ canvas }: { canvas: HTMLCanvasElement }) {
      this.domElement = canvas;
    }
    setPixelRatio() {}
    setSize() {}
    render = draw;
    dispose() {}
    forceContextLoss() {}
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('renders the Kyoto 3D scene and 2D track plan as locale and theme change', () => {
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGL2RenderingContext);
  let frame: FrameRequestCallback | undefined;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => {
    frame = next;
    return 1;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
    frame = undefined;
  });

  const locales = [
    { locale: 'zh-CN', title: '京都站', floorLabel: '楼层 3F' },
    { locale: 'ja', title: '京都駅', floorLabel: 'フロア 3F' },
    { locale: 'en', title: 'Kyoto Station', floorLabel: 'Floor 3F' },
  ] as const;
  const view = (locale: (typeof locales)[number]['locale'], theme: 'light' | 'dark') => (
    <>
      <StationExplorer dataset={kyotoHubDataset} locale={locale} theme={theme} />
      <StationPlan2D
        dataset={kyotoHubDataset}
        locale={locale}
        theme={theme}
        activeFloor={2}
        selectedId={null}
        planNorth="z-"
      />
    </>
  );
  const { container, rerender, unmount } = render(view('zh-CN', 'light'));
  try {
    for (const { locale, title, floorLabel } of locales) {
      for (const theme of ['light', 'dark'] as const) {
        rerender(view(locale, theme));
        const viewport = container.querySelector('[data-station-explorer]');
        expect(viewport?.getAttribute('data-view')).toBe('3d');
        expect(viewport?.getAttribute('data-theme')).toBe(theme);
        expect(viewport?.querySelector('h1')?.textContent).toBe(title);
        expect(viewport?.querySelector('canvas')?.getAttribute('aria-label')).toBe(`${title} · 3D`);

        const countBefore = draw.mock.calls.length;
        frame?.(performance.now());
        expect(draw).toHaveBeenCalledTimes(countBefore + 1);
        const scene = draw.mock.lastCall?.[0];
        const instanced = scene?.children.find((entry) => entry instanceof InstancedMesh);
        expect(instanced?.count).toBeGreaterThan(0);
        expect(scene?.background).toEqual(new Color(STATION_PALETTES[theme].background));

        const plan = container.querySelector('[data-station-plan-2d]');
        expect(plan?.querySelector('svg')?.getAttribute('aria-label')).toContain(
          `${floorLabel} · `,
        );
        expect(plan?.querySelector('svg > rect')?.getAttribute('fill')).toBe(
          STATION_PALETTES[theme].background,
        );
        expect(plan?.querySelector('[data-compass="known"]')).not.toBeNull();
        expect(
          [...container.querySelectorAll('[data-track]')].map((track) =>
            track.getAttribute('data-track'),
          ),
        ).toEqual(['11', '12', '13', '14']);
      }
    }
  } finally {
    unmount();
  }
}, 30_000);
