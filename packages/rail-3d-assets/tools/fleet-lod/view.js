/** Page side of shots.ts and frames.ts: loads levels of a car, draws them, compares and times them. */
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.AgXToneMapping;
document.body.append(renderer.domElement);
const gl = renderer.getContext();
const loader = new GLTFLoader().setDRACOLoader(
  new DRACOLoader().setDecoderPath('/three/examples/jsm/libs/draco/gltf/'),
);
const scene = new THREE.Scene();
// The runtime uses the same near plane outside; it decides which close layers flicker.
const camera = new THREE.PerspectiveCamera(45, 1, 0.2, 3000);
const sun = new THREE.DirectionalLight(0xfff2dd, 3);
sun.position.set(40, 60, 50);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(1500, 48).rotateX(-Math.PI / 2).translate(0, -0.3, 0),
  new THREE.MeshStandardMaterial({ color: 0x5d5a55, roughness: 1 }),
);
scene.add(sun, ground);

function sky(night) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { k: { value: night ? 0.015 : 1 } },
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform float k;
        void main() {
          float y = normalize(d).y;
          vec3 c = y > 0.0 ? mix(vec3(0.82, 0.88, 0.95), vec3(0.22, 0.42, 0.8), pow(y, 0.6)) : vec3(0.2, 0.19, 0.18);
          gl_FragColor = vec4(c * k, 1.0);
        }`,
    }),
  );
  s.add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(s, 0, 0.1, 1000);
  pmrem.dispose();
  return texture;
}
const skies = [sky(false), sky(true)];
function light(night) {
  scene.environment = skies[night ? 1 : 0];
  scene.background = scene.environment;
  sun.intensity = night ? 0.02 : 3;
}

const templates = new Map();
/** Cars of a series carry the same pictures; the runtime uploads each once, and so does this. */
const pictures = new Map();
async function load(url) {
  let t = templates.get(url);
  if (!t) {
    const { scene: root, parser } = await loader.loadAsync(url);
    const { textures, images, bufferViews } = parser.json;
    t = root;
    t.traverse((n) => {
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
        const texture = n.material?.[key];
        const index = texture && parser.associations.get(texture)?.textures;
        if (typeof index === 'number') {
          const image = images[textures[index].source];
          const id = `${image.name}|${bufferViews[image.bufferView].byteLength}`;
          pictures.set(id, pictures.get(id) ?? texture.source);
          texture.source = pictures.get(id);
          texture.anisotropy = 8;
        }
      }
    });
    templates.set(url, t);
  }
  return t;
}

const settle = () => new Promise((done) => requestAnimationFrame(() => done()));

/** Draws one car in several levels from one place; returns the pictures and how they differ. */
async function compare({ urls, distance, azimuth, height, night, width, height_px: h }) {
  renderer.setPixelRatio(1);
  renderer.setSize(width, h);
  camera.aspect = width / h;
  const flat = Math.sqrt(Math.max(0, distance ** 2 - (height - 2) ** 2));
  const a = (azimuth * Math.PI) / 180;
  camera.position.set(Math.cos(a) * flat, height, Math.sin(a) * flat);
  camera.lookAt(0, 2, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  light(night);
  const draw = (root) => {
    if (root) {
      scene.add(root);
    }
    renderer.render(scene, camera);
    root?.removeFromParent();
    const c = new OffscreenCanvas(width, h);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(renderer.domElement, 0, 0);
    return { c, px: ctx.getImageData(0, 0, width, h).data };
  };
  const roots = [];
  for (const url of urls) {
    roots.push(await load(url));
  }
  const empty = draw(null);
  const shots = roots.map(draw);
  const near = shots[0];
  const bounds = [width, h, 0, 0];
  const mask = new Uint8Array(width * h);
  for (let i = 0; i < mask.length; i += 1) {
    const away = (p) =>
      Math.abs(p[i * 4] - empty.px[i * 4]) +
      Math.abs(p[i * 4 + 1] - empty.px[i * 4 + 1]) +
      Math.abs(p[i * 4 + 2] - empty.px[i * 4 + 2]);
    if (shots.some((s) => away(s.px) > 6)) {
      mask[i] = 1;
      const [x, y] = [i % width, Math.floor(i / width)];
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
  }
  const diff = shots.map((s) => {
    let [sum, far, bias, count] = [0, 0, 0, 0];
    for (let i = 0; i < mask.length; i += 1) {
      if (mask[i]) {
        const l = [0.2126, 0.7152, 0.0722].reduce(
          (n, w, k) => n + w * (s.px[i * 4 + k] - near.px[i * 4 + k]),
          0,
        );
        sum += Math.abs(l);
        bias += l;
        far += Math.abs(l) > 25 ? 1 : 0;
        count += 1;
      }
    }
    return { mean: sum / count, bias: bias / count, over25: far / count, pixels: count };
  });
  // Near, then each level, then the difference of each level, cut to the car.
  const pad = 6;
  const x = Math.max(0, bounds[0] - pad);
  const y = Math.max(0, bounds[1] - pad);
  const w = Math.min(width, bounds[2] + pad) - x;
  const tall = Math.min(h, bounds[3] + pad) - y;
  const zoom = Math.max(1, Math.floor(900 / w));
  const sheet = new OffscreenCanvas(w * zoom, tall * zoom * shots.length);
  const ctx = sheet.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  shots.forEach((s, i) => {
    ctx.drawImage(s.c, x, y, w, tall, 0, i * tall * zoom, w * zoom, tall * zoom);
  });
  const blob = await sheet.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return { diff, png: btoa(text) };
}

/** Joins equal materials of a car, bogies and all, as the runtime does. */
function bake(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((n) => {
    if (n.isMesh) {
      const list = groups.get(n.material) ?? [];
      groups.set(n.material, list);
      list.push(n);
    }
  });
  const out = [];
  for (const [material, meshes] of groups) {
    const total = meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0);
    const position = new Float32Array(total * 3);
    const normal = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    const index = new Uint32Array(meshes.reduce((n, m) => n + m.geometry.index.count, 0));
    let to = 0;
    const v = new THREE.Vector3();
    let at = 0;
    for (const m of meshes) {
      const [p, n, t] = ['position', 'normal', 'uv'].map((k) => m.geometry.getAttribute(k));
      const turn = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < p.count; i += 1) {
        v.fromBufferAttribute(p, i)
          .applyMatrix4(m.matrixWorld)
          .toArray(position, (at + i) * 3);
        v.fromBufferAttribute(n, i)
          .applyMatrix3(turn)
          .toArray(normal, (at + i) * 3);
        if (t) {
          uv.set([t.getX(i), t.getY(i)], (at + i) * 2);
        }
      }
      for (let i = 0; i < m.geometry.index.count; i += 1) {
        index[to] = m.geometry.index.getX(i) + at;
        to += 1;
      }
      at += p.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    out.push({ g, material });
  }
  return out;
}

const trains = new THREE.Group();
scene.add(trains);

/** Puts trains beside each other: `cars` are urls with x and turn. */
async function park({ cars, tracks, baked }) {
  const parts = new Map();
  for (const { url } of cars) {
    if (!parts.has(url)) {
      const root = await load(url);
      parts.set(url, baked ? bake(root) : root);
    }
  }
  for (let k = 0; k < tracks; k += 1) {
    for (const { url, x, turned } of cars) {
      const part = parts.get(url);
      const car = baked ? new THREE.Group() : part.clone();
      if (baked) {
        for (const { g, material } of part) {
          car.add(new THREE.Mesh(g, material));
        }
      }
      car.position.set(x, 0, k * -4);
      car.rotation.y = turned ? Math.PI : 0;
      trains.add(car);
    }
  }
}

/** Median time the GPU and the main thread need for one picture. */
async function time({ width, height, eye, target, frames }) {
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.position.set(...eye);
  camera.lookAt(...target);
  light(false);
  renderer.render(scene, camera);
  gl.finish();
  await settle();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const [gpu, cpu, whole] = [[], [], []];
  const one = new Uint8Array(4);
  for (let i = 0; i < frames; i += 1) {
    const q = ext && gl.createQuery();
    const t0 = performance.now();
    if (q) {
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    }
    renderer.render(scene, camera);
    cpu.push(performance.now() - t0);
    if (q) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
    }
    // Reading a pixel waits until the picture is finished.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    whole.push(performance.now() - t0);
    await settle();
    if (q) {
      for (let k = 0; k < 5 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k += 1) {
        await settle();
      }
      if (
        gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) &&
        !gl.getParameter(ext.GPU_DISJOINT_EXT)
      ) {
        gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      }
      gl.deleteQuery(q);
    }
  }
  const median = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : null);
  return {
    gpuMs: median(gpu),
    cpuMs: median(cpu),
    frameMs: median(whole),
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    textures: renderer.info.memory.textures,
  };
}

function about() {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

window.bench = { about, compare, park, time };
