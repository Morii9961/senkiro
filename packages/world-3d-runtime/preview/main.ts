import '../../../apps/web/src/assets/fonts/fonts-cjk.css';
import { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { StationBoard } from '../src/boards/board.ts';
import { housingMeshes } from '../src/boards/housing.ts';
import { NAME_SIGN_LAYOUTS, NameSign } from '../src/boards/index.ts';
import type { SignLanguage } from '../src/boards/layout.ts';
import type { BoardPhase } from '../src/signage.ts';
import { NAME_SIGNS } from './name-samples.ts';
import { BOARDS, type Sample } from './samples.ts';

// ?kind=board|name&id=<layout id>&language=ja|en&phase=idle|approaching|dwelling&turn=1&angle=30&pitch=15
const query = new URLSearchParams(location.search);
const pick = <T extends string>(name: string, all: readonly T[]): readonly T[] => {
  const value = query.get(name);
  return value ? all.filter((v) => v === value) : all;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const registry = new GpuResourceRegistry();
const radians = (name: string) => (Number(query.get(name) ?? 0) * Math.PI) / 180;
/** Where the camera stands: to the side and below, as on a photograph. */
const angle = radians('angle');
const pitch = radians('pitch');

/** Draws one object head-on, or turned by `angle`, into a figure of its own. */
function snapshot(body: THREE.Object3D, label: string, width: number): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8c9296);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 3));
  scene.add(body);
  const size = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
  const tall = size.y * Math.cos(pitch) + size.z * Math.sin(pitch) + (pitch || angle ? 0.25 : 0.05);
  const height = Math.round((width * tall) / (size.x + (angle ? 0.2 : 0.05)));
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
    snapshot(new NameSign(registry, layout, fields, (m) => m).body(), id, width);
  }
}

await Promise.all(
  ['300', '500'].map((weight) =>
    document.fonts.load(`${weight} 32px "Noto Sans JP"`, JSON.stringify([BOARDS, NAME_SIGNS])),
  ),
);
const samples = BOARDS.filter((b) => !query.has('id') || b.layout.id === query.get('id')).filter(
  (_, i) => !query.has('nth') || i === Number(query.get('nth')),
);
const languages = pick('language', ['ja', 'en'] as const);
const phases = pick('phase', ['idle', 'approaching', 'dwelling'] as const);
const one = samples.length * languages.length * phases.length === 1;
for (const sample of query.get('kind') === 'name' ? [] : samples) {
  for (const phase of phases) {
    for (const language of languages) {
      show(sample, language, phase, Number(query.get('width') ?? (one ? 1476 : 733)));
    }
  }
}
if (query.get('kind') !== 'board') {
  const names = Object.keys(NAME_SIGN_LAYOUTS).filter(
    (id) => !query.has('id') || id === query.get('id'),
  );
  for (const id of names) {
    showName(id, Number(query.get('width') ?? 733));
  }
}
document.body.dataset.ready = 'true';
