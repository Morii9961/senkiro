import '../../../apps/web/src/assets/fonts/fonts-cjk.css';
import TileWorker from '@senkiro/city-3d-compiler/worker?worker';
import { getBuiltinCityPack } from '@senkiro/city-3d-core';
import { parseRailAlignment, type SixViewMode, WorldRuntime } from '../src/index.ts';

// world.html?alignment=<file in rail-alignments>&hub=<anchor>&mode=<view>&hour=12
declare global {
  interface Window {
    world?: WorldRuntime;
  }
}

const query = new URLSearchParams(location.search);
const files = import.meta.glob('../rail-alignments/*.json', { import: 'default' });
const load = files[`../rail-alignments/${query.get('alignment') ?? 'osaka-namba'}.json`];
if (!load) {
  throw new Error('No such alignment.');
}
const doc = (await load()) as { cityId: string };
const config = getBuiltinCityPack(doc.cityId);
const url = (path: string) => new URL(`/world-3d/${path}`, location.href).href;
const world = await WorldRuntime.create({
  canvas: document.querySelector('canvas') as HTMLCanvasElement,
  config,
  packUrl: url(`packs/${config.cityId}`),
  alignment: parseRailAlignment(doc, config),
  assets: { pbr: url('materials'), models: url('models'), draco: url('draco/') },
  createWorker: () => new TileWorker(),
  localHour: Number(query.get('hour') ?? 12),
  startMode: (query.get('mode') ?? 'platform_walk') as SixViewMode,
  ...(query.get('hub') ? { startHubId: query.get('hub') as string } : {}),
  reducedMotion: true,
  events: {
    onError: (error) => {
      document.body.dataset.error = error.message;
    },
  },
});
window.world = world;
world.start();
addEventListener('resize', () => world.resize());
