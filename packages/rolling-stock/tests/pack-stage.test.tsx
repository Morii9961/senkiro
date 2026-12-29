// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PackStageController, type PackStageParts } from '../src/pack-stage/controller.ts';
import { PackStage, type PackStageCar, type PackStageState } from '../src/pack-stage/index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const payload = (name: string) => new TextEncoder().encode(name);
const packFile = (name: string) => ({
  url: `https://packs.example/${name}`,
  bytes: payload(name).length,
  sha256: createHash('sha256').update(payload(name)).digest('hex'),
});
const spot = (id: string, walkX: readonly [number, number] | null) => ({
  id,
  label: { 'zh-CN': id, ja: id, en: id },
  eye: [2, 2.6, 0] as const,
  look: [-4, 2.1, 0] as const,
  lensMm: 20,
  walkX,
  ceilingY: 3.3,
});

function car(key: string, preview = true): PackStageCar {
  return {
    key,
    title: `Car ${key}`,
    original: packFile(`${key}.glb`),
    preview: preview ? packFile(`${key}.mid.glb`) : null,
    lengthM: 19.5,
    widthM: 2.95,
    topM: 4,
    gaugeM: 1.067,
    bogieCentersM: [6.8, -6.8],
    saloon: [spot('upper', [-4, 4]), spot('lower', [-4, 4])],
    cab: spot('cab', null),
  };
}

/** A graphics card and a pack host that only keep books. */
function bench(missing: readonly string[] = []) {
  const books = {
    live: 0,
    made: 0,
    renderers: 0,
    studios: 0,
    decoders: 0,
    drawn: 0,
    standing: false,
    asked: [] as string[],
  };
  const held: (() => void)[] = [];
  /** `built` settles when the graphics card is done with the shaders it was given. */
  const card = { built: Promise.resolve() };
  const bench = {
    books,
    card,
    /** Set to keep the original from arriving until `release()`. */
    hold: false,
    release: () => {
      for (const go of held.splice(0)) {
        go();
      }
    },
    parts: {
      createRenderer: () => {
        books.renderers += 1;
        let ratio = 1;
        return {
          domElement: document.createElement('canvas'),
          info: { render: { calls: 1 } },
          setPixelRatio: (r: number) => {
            ratio = r;
          },
          getPixelRatio: () => ratio,
          setSize: () => undefined,
          compileAsync: async () => undefined,
          initTexture: () => undefined,
          dispose: () => {
            books.renderers -= 1;
          },
          forceContextLoss: () => undefined,
        } as unknown as WebGLRenderer;
      },
      createStudio: () => {
        books.studios += 1;
        return {
          setCar: () => undefined,
          setTheme: () => undefined,
          setView: () => undefined,
          prepare: () => card.built,
          setStanding: (standing: boolean) => {
            books.standing = standing;
          },
          resize: () => undefined,
          render: () => {
            books.drawn += 1;
          },
          dispose: () => {
            books.studios -= 1;
          },
        };
      },
      createDecoder: () => {
        books.decoders += 1;
        return {
          decode: async () => {
            const geometry = new BoxGeometry();
            const map = new Texture();
            const material = new MeshStandardMaterial({ map });
            books.made += 1;
            books.live += 3;
            for (const part of [geometry, map, material]) {
              part.addEventListener('dispose', () => {
                books.live -= 1;
              });
            }
            return new Group().add(new Mesh(geometry, material));
          },
          dispose: () => {
            books.decoders -= 1;
          },
        };
      },
      fetch: (async (url: string, init: RequestInit) => {
        const name = url.split('/').at(-1) as string;
        books.asked.push(name);
        if (bench.hold && !name.includes('.mid.')) {
          await new Promise<void>((resolve) => held.push(resolve));
        }
        init.signal?.throwIfAborted();
        return missing.includes(name)
          ? new Response(null, { status: 404 })
          : new Response(payload(name));
      }) as unknown as typeof fetch,
    } satisfies PackStageParts,
  };
  return bench;
}

function stage(parts: PackStageParts) {
  const host = document.createElement('div');
  Object.defineProperty(host, 'clientWidth', { value: 960 });
  Object.defineProperty(host, 'clientHeight', { value: 540 });
  document.body.append(host);
  const states: PackStageState[] = [];
  const controller = new PackStageController(host, {
    parts,
    reducedMotion: true,
    onState: (s) => states.push(s),
  });
  return { host, controller, states };
}

const phase = (controller: PackStageController, wanted: string) =>
  vi.waitFor(() => expect(controller.getState().phase).toBe(wanted));

afterEach(() => {
  document.body.replaceChildren();
});

describe('PackStageController', () => {
  it('shows the preview first and changes to the original without moving the camera', async () => {
    const b = bench();
    b.hold = true;
    const { controller, states } = stage(b.parts);
    controller.setCar(car('a'), { original: true });
    await phase(controller, 'preview');
    controller.turn(0.4, 0.1);
    controller.zoom(1);
    const before = controller.getStats().camera;
    await vi.waitFor(() => expect(controller.getState().download).not.toBeNull());
    b.release();
    await phase(controller, 'original');
    expect(controller.getStats().camera).toEqual(before);
    expect(b.books.asked).toEqual(['a.mid.glb', 'a.glb']);
    expect(states.at(-1)).toEqual({ phase: 'original', download: null, failure: null });
    expect(controller.getStats().liveModels).toBe(1);
    expect(b.books.live).toBe(3);
    controller.dispose();
  });

  it('draws nothing and shows no car until the shaders are built', async () => {
    const b = bench();
    let built: () => void = () => undefined;
    b.card.built = new Promise<void>((resolve) => {
      built = resolve;
    });
    const { controller } = stage(b.parts);
    controller.setCar(car('a'), { original: false });
    await vi.waitFor(() => expect(b.books.made).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(b.books.drawn).toBe(0);
    expect(controller.getState().phase).toBe('loading');
    built();
    await phase(controller, 'preview');
    await vi.waitFor(() => expect(b.books.drawn).toBeGreaterThan(0));
    controller.dispose();
  });

  it('releases the car before when another one comes, also while it is still loading', async () => {
    const b = bench();
    const { controller } = stage(b.parts);
    controller.setCar(car('a'), { original: true });
    await phase(controller, 'original');
    b.hold = true;
    expect(b.books.standing).toBe(true);
    controller.setCar(car('b'), { original: true });
    expect(b.books.live).toBe(0);
    expect(b.books.standing).toBe(false);
    await phase(controller, 'preview');
    controller.setCar(car('c'), { original: false });
    b.release();
    await phase(controller, 'preview');
    expect(controller.getStats().key).toBe('c');
    expect(controller.getStats().liveModels).toBe(1);
    expect(b.books.live).toBe(3);
    controller.dispose();
  });

  it('gives everything back on dispose and draws no more', async () => {
    const b = bench();
    const { controller, host } = stage(b.parts);
    controller.setCar(car('a'), { original: true });
    await phase(controller, 'original');
    controller.dispose();
    controller.dispose();
    expect(b.books).toMatchObject({ live: 0, renderers: 0, studios: 0, decoders: 0 });
    expect(host.children).toHaveLength(0);
    expect(controller.getStats()).toMatchObject({ disposed: true, liveModels: 0 });
    expect(controller.getStats().framePending).toBe(false);
  });

  it('drops a model that arrives after the page was left', async () => {
    const b = bench();
    b.hold = true;
    const { controller } = stage(b.parts);
    controller.setCar(car('a', false), { original: true });
    await vi.waitFor(() => expect(b.books.asked).toEqual(['a.glb']));
    controller.dispose();
    b.release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(b.books.live).toBe(0);
  });

  it('keeps the preview when the original fails, and says when there is nothing at all', async () => {
    const half = stage(bench(['a.glb']).parts);
    half.controller.setCar(car('a'), { original: true });
    await vi.waitFor(() => expect(half.controller.getState().failure).toBe('missing'));
    expect(half.controller.getState().phase).toBe('preview');
    half.controller.dispose();

    const none = stage(bench(['a.glb', 'a.mid.glb']).parts);
    none.controller.setCar(car('a'), { original: true });
    await phase(none.controller, 'failed');
    expect(none.controller.getState().failure).toBe('missing');
    none.controller.dispose();
  });

  it('leaves the original alone until it is asked for', async () => {
    const b = bench();
    const { controller } = stage(b.parts);
    controller.setCar(car('a'), { original: false });
    await phase(controller, 'preview');
    expect(b.books.asked).toEqual(['a.mid.glb']);
    controller.loadOriginal();
    await phase(controller, 'original');
    controller.setCar(car('b', false), { original: false });
    await phase(controller, 'empty');
    expect(b.books.asked).toEqual(['a.mid.glb', 'a.glb']);
    controller.dispose();
  });

  it('reports a machine without WebGL instead of throwing', () => {
    const { controller, states } = stage({ ...bench().parts, createRenderer: () => null });
    controller.setCar(car('a'), { original: true });
    expect(states).toEqual([{ phase: 'failed', download: null, failure: 'webgl' }]);
    controller.dispose();
  });

  it('keeps the eye on the aisle in the saloon and at its place in the cab', () => {
    const { controller, host } = stage(bench().parts);
    controller.setView('saloon');
    controller.setCar(car('a'), { original: false });
    const canvas = host.querySelector('canvas') as HTMLCanvasElement;
    const press = (key: string, times = 1) => {
      for (let i = 0; i < times; i += 1) {
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      }
    };
    press('ArrowUp', 40);
    expect(controller.getStats().camera).toEqual([-4, 2.6, 0]);
    press('ArrowDown', 40);
    expect(controller.getStats().camera).toEqual([4, 2.6, 0]);
    press('0');
    expect(controller.getStats().camera).toEqual([2, 2.6, 0]);
    controller.setView('cab');
    press('ArrowUp', 40);
    press('+', 10);
    expect(controller.getStats().camera).toEqual([2, 2.6, 0]);
    controller.dispose();
  });
});

describe('PackStage', () => {
  let root: Root;
  let box: HTMLDivElement;
  beforeEach(() => {
    box = document.createElement('div');
    document.body.append(box);
    root = createRoot(box);
  });

  const show = (parts: PackStageParts, props: Partial<Parameters<typeof PackStage>[0]> = {}) =>
    act(async () => {
      root.render(
        <PackStage
          car={car('a')}
          view="exterior"
          theme="light"
          lang="zh-CN"
          autoOriginal={false}
          parts={parts}
          {...props}
        />,
      );
    });
  const button = (name: string) =>
    [...box.querySelectorAll('button')].find((b) => b.textContent?.startsWith(name));
  const stageIs = (wanted: string) =>
    vi.waitFor(async () => {
      await act(async () => undefined);
      expect(box.querySelector('[data-pack-stage]')?.getAttribute('data-pack-stage')).toBe(wanted);
    });

  it('offers the original with its size and loads it on demand', async () => {
    const b = bench();
    const parts = b.parts;
    await show(parts);
    await stageIs('preview');
    expect(button('载入原件')?.textContent).toBe('载入原件（0.0 MB）');
    await act(async () => button('载入原件')?.click());
    await stageIs('original');
    expect(button('载入原件')).toBeUndefined();
    await act(async () => root.unmount());
    expect(b.books).toMatchObject({ live: 0, renderers: 0 });
  });

  it('has buttons for everything the mouse can do', async () => {
    const parts = bench().parts;
    await show(parts, { lang: 'en' });
    for (const name of ['Front', 'Side', 'Rear', 'Roof', 'Bogie', 'Zoom in', 'Zoom out', 'Reset']) {
      expect(button(name), name).toBeDefined();
    }
    await act(async () => button('Roof')?.click());
    expect(button('Roof')?.getAttribute('aria-pressed')).toBe('true');
    await show(parts, { lang: 'en', view: 'saloon' });
    for (const name of ['upper', 'lower', 'Forward', 'Back']) {
      expect(button(name), name).toBeDefined();
    }
    await show(parts, { lang: 'en', view: 'cab' });
    expect(button('Forward')).toBeUndefined();
    expect(box.querySelector('canvas')?.getAttribute('aria-label')).toContain('Car a, cab');
    await act(async () => root.unmount());
  });
});
