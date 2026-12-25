import '../../../apps/web/src/assets/fonts/fonts-cjk.css';
import { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { StationBoard } from '../src/boards/board.ts';
import { housingMeshes } from '../src/boards/housing.ts';
import {
  analogClockPanel,
  BoardingLampBar,
  FIVE_COLOR_BOARDING_LAMPS,
  FOUR_COLOR_BOARDING_LAMPS,
  GUIDE_SIGN_LAYOUTS,
  GuideSign,
  NAME_SIGN_LAYOUTS,
  NameSign,
  paintPanel,
} from '../src/boards/index.ts';
import type { SignLanguage } from '../src/boards/layout.ts';
import type { BoardPhase } from '../src/signage.ts';
import { GUIDE_SIGNS } from './guide-samples.ts';
import { NAME_SIGNS } from './name-samples.ts';
import { BOARDS, type Sample } from './samples.ts';

// ?kind=board|name|guide|facility|bench&id=<layout id>&language=ja|en&phase=idle|approaching|dwelling&turn=1&angle=30&pitch=15
const query = new URLSearchParams(location.search);
const kind = query.get('kind');
const pick = <T extends string>(name: string, all: readonly T[]): readonly T[] => {
  const value = query.get(name);
  return value ? all.filter((v) => v === value) : all;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const registry = new GpuResourceRegistry();
const radians = (name: string) => (Number(query.get(name) ?? 0) * Math.PI) / 180;
const angle = radians('angle');
const pitch = radians('pitch');

function snapshot(body: THREE.Object3D, label: string, width: number): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8c9296);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 3));
  scene.add(body);
  const size = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
  const tall = size.y * Math.cos(pitch) + size.z * Math.sin(pitch) + (pitch || angle ? 0.25 : 0.05);
  const height = Math.max(80, Math.round((width * tall) / (size.x + (angle ? 0.2 : 0.05))));
  const camera = new THREE.PerspectiveCamera(12, width / height, 0.1, 100);
  const distance = tall / 2 / Math.tan((6 * Math.PI) / 180) + size.z / 2;
  const middle = new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3());
  camera.position.set(
    Math.sin(angle) * Math.cos(pitch) * distance,
    middle.y - Math.sin(pitch) * distance,
    Math.cos(angle) * Math.cos(pitch) * distance,
  );
  camera.lookAt(middle);
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const caption = document.createElement('figcaption');
  caption.textContent = label;
  figure.append(caption, canvas);
  document.querySelector('main')?.append(figure);
  renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  canvas.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
}

function show(sample: Sample, language: SignLanguage, phase: BoardPhase, width: number): void {
  const { layout } = sample;
  const fields = { ...sample.fields, phase };
  const board = new StationBoard(registry, layout, fields, (m) => m);
  board.setGlow({ led: 1, lcd: 1, lightbox: 1, print: 0.5 });
  let before = 0;
  for (const [l, seconds] of layout.languages) {
    if (l === language) {
      break;
    }
    before += seconds;
  }
  before += Number(query.get('turn') ?? 0) * 2;
  board.update(before, fields);
  const body = new THREE.Group();
  body.add(board.faces(), ...housingMeshes(layout.housing ?? [], registry, (m) => m)());
  snapshot(
    body,
    `${layout.id} / ${language} / ${phase}${sample.note ? ` / ${sample.note}` : ''}`,
    width,
  );
}

function showName(id: string, width: number): void {
  const layout = NAME_SIGN_LAYOUTS[id];
  const fields = NAME_SIGNS[id];
  if (layout && fields) {
    snapshot(new NameSign(registry, layout, fields, (m) => m).body(), `name: ${id}`, width);
  }
}

function showGuide(id: string, width: number): void {
  const layout = GUIDE_SIGN_LAYOUTS[id];
  const fields = GUIDE_SIGNS[id];
  if (layout && fields) {
    snapshot(new GuideSign(registry, layout, fields, (m) => m).body(), `guide: ${id}`, width);
  }
}

function showFacilities(): void {
  for (const [title, palette] of [
    ['5-color boarding lamps (Track 1)', FIVE_COLOR_BOARDING_LAMPS],
    ['4-color boarding lamps (Track 4)', FOUR_COLOR_BOARDING_LAMPS],
  ] as const) {
    for (const phase of ['idle', 'approaching', 'dwelling'] as const) {
      const bar = new BoardingLampBar(registry, palette, (m) => m);
      bar.update({ phase, activeLampId: 'green', elapsedS: 0 });
      snapshot(bar.body(), `${title} / ${phase} (target: green)`, 733);
      bar.dispose();
    }
  }
  const clockPanel = analogClockPanel('preview-clock', 320);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  paintPanel(ctx, clockPanel, { clock: '12:08' }, { language: 'ja', phase: 'idle', elapsedS: 0 });
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = 'analog clock / 12:08';
  figure.append(caption, canvas);
  document.querySelector('main')?.append(figure);
}

function runBench16(): void {
  const pool = Array.from({ length: 16 }, (_, i) => {
    const sample = BOARDS[i % BOARDS.length] as Sample;
    const fields = { ...sample.fields, phase: 'idle' as BoardPhase };
    return { board: new StationBoard(registry, sample.layout, fields, (m) => m), fields };
  });
  const initRedraws = pool.reduce((sum, x) => sum + x.board.redraws, 0);
  const t0Idle = performance.now();
  for (let frame = 0; frame < 120; frame += 1) {
    for (const item of pool) {
      item.board.update(0.016, item.fields);
    }
  }
  const idleTotalMs = performance.now() - t0Idle;
  const afterIdleRedraws = pool.reduce((sum, x) => sum + x.board.redraws, 0);

  const times: number[] = [];
  for (let step = 0; step < 20; step += 1) {
    const phase: BoardPhase = step % 3 === 0 ? 'approaching' : step % 3 === 1 ? 'dwelling' : 'idle';
    const dt = step % 2 === 0 ? 5.1 : 0.75;
    const t0 = performance.now();
    for (const item of pool) {
      item.board.update(dt, { ...item.fields, phase });
    }
    times.push(performance.now() - t0);
  }
  const afterSwitchRedraws = pool.reduce((sum, x) => sum + x.board.redraws, 0);
  const sorted = [...times].sort((a, b) => a - b);
  const result = {
    boards: 16,
    initRedraws,
    idleFrames: 120,
    idleRedrawDelta: afterIdleRedraws - initRedraws,
    idleAvgFrameMs: Number((idleTotalMs / 120).toFixed(4)),
    switchFrames: 20,
    switchRedrawDelta: afterSwitchRedraws - afterIdleRedraws,
    switchAvgFrameMs: Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)),
    switchP95FrameMs: Number((sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(3)),
    switchMaxFrameMs: Number((sorted.at(-1) ?? 0).toFixed(3)),
  };
  const pre = document.createElement('pre');
  pre.id = 'bench-result';
  pre.style.fontSize = '16px';
  pre.textContent = JSON.stringify(result, null, 2);
  document.querySelector('main')?.append(pre);
  document.body.dataset.bench = JSON.stringify(result);
  for (const item of pool) {
    item.board.dispose();
  }
}

await Promise.all(
  ['300', '500', '700'].map((weight) =>
    document.fonts.load(
      `${weight} 32px "Noto Sans JP"`,
      JSON.stringify([BOARDS, NAME_SIGNS, GUIDE_SIGNS]),
    ),
  ),
);

if (kind === 'bench') {
  runBench16();
} else if (kind === 'facility') {
  showFacilities();
} else {
  const samples = BOARDS.filter((b) => !query.has('id') || b.layout.id === query.get('id')).filter(
    (_, i) => !query.has('nth') || i === Number(query.get('nth')),
  );
  const languages = pick('language', ['ja', 'en'] as const);
  const phases = pick('phase', ['idle', 'approaching', 'dwelling'] as const);
  const one = samples.length * languages.length * phases.length === 1;
  if (!kind || kind === 'board') {
    for (const sample of samples) {
      for (const phase of phases) {
        for (const language of languages) {
          show(sample, language, phase, Number(query.get('width') ?? (one ? 1476 : 733)));
        }
      }
    }
  }
  if (!kind || kind === 'name') {
    const names = Object.keys(NAME_SIGN_LAYOUTS).filter(
      (id) => !query.has('id') || id === query.get('id'),
    );
    for (const id of names) {
      showName(id, Number(query.get('width') ?? 733));
    }
  }
  if (!kind || kind === 'guide') {
    const guides = Object.keys(GUIDE_SIGN_LAYOUTS).filter(
      (id) => !query.has('id') || id === query.get('id'),
    );
    for (const id of guides) {
      showGuide(id, Number(query.get('width') ?? 733));
    }
  }
}
document.body.dataset.ready = 'true';
