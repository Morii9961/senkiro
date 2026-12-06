import type { AppTheme, SkId } from '@senkiro/contracts';
import {
  BoxGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { measureObjectTrianglesAndBounds } from '../builders/primitives.ts';
import { getRollingStockById } from '../catalog.ts';
import { disposeObject3DResources, getSharedRollingStockGlbCache } from '../glb-cache.ts';
import {
  type CameraPreset,
  computePresetCameraPose,
  THEME_STAGE,
} from './RollingStockSceneController.ts';

export interface PreviewRenderRequest {
  readonly seriesId: SkId<'vehicle'>;
  readonly theme: AppTheme;
  readonly width?: number;
  readonly height?: number;
  readonly preset?: CameraPreset;
}

export interface PreviewRendererStats {
  readonly liveContexts: number;
  readonly totalRenders: number;
  readonly cacheHits: number;
  readonly cachedCount: number;
  readonly queueLength: number;
  readonly webglAvailable: boolean | null;
  readonly disposeCount: number;
}

export interface PreviewRenderBackend {
  render(req: Required<PreviewRenderRequest>): string | null;
  dispose(): void;
}

type BackendFactory = () => PreviewRenderBackend | null;

const DEFAULT_WIDTH = 360;
const DEFAULT_HEIGHT = 202;
const DEFAULT_IDLE_MS = 150;

function createWebglBackend(): PreviewRenderBackend | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }
  if (!('WebGL2RenderingContext' in window || 'WebGLRenderingContext' in window)) {
    return null;
  }
  const canvas = document.createElement('canvas');
  let context: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    context =
      (canvas.getContext('webgl2', {
        antialias: true,
        preserveDrawingBuffer: true,
      }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', {
        antialias: true,
        preserveDrawingBuffer: true,
      }) as WebGLRenderingContext | null);
  } catch {
    return null;
  }
  if (!context) {
    return null;
  }

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      context,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    return null;
  }
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, DEFAULT_WIDTH / DEFAULT_HEIGHT, 0.2, 500);
  const hemiLight = new HemisphereLight('#ffffff', '#d8d0c4', 1.55);
  const keyLight = new DirectionalLight('#fff9ef', 1.85);
  const fillLight = new DirectionalLight('#dce8f8', 0.55);
  keyLight.position.set(22, 26, 20);
  fillLight.position.set(-20, 12, -18);

  const plinthGeo = new BoxGeometry(36, 0.12, 6.4);
  const plinthMat = new MeshStandardMaterial({
    color: THEME_STAGE.light.plinth,
    metalness: 0.05,
    roughness: 0.9,
  });
  const plinthMesh = new Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, -0.06, 0);

  const railGeo = new BoxGeometry(35.4, 0.08, 0.08);
  const railMat = new MeshStandardMaterial({
    color: THEME_STAGE.light.rail,
    metalness: 0.5,
    roughness: 0.4,
  });
  const railLeft = new Mesh(railGeo, railMat);
  const railRight = new Mesh(railGeo, railMat);
  railLeft.position.set(0, 0.04, -0.5335);
  railRight.position.set(0, 0.04, 0.5335);

  scene.add(hemiLight, keyLight, fillLight, plinthMesh, railLeft, railRight);

  let currentWidth = 0;
  let currentHeight = 0;

  return {
    render(req) {
      const cfg = THEME_STAGE[req.theme];
      scene.background = new Color(cfg.backdrop);
      plinthMat.color.set(cfg.plinth);
      railMat.color.set(cfg.rail);
      hemiLight.color.set(cfg.hemiSky);
      hemiLight.groundColor.set(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      keyLight.intensity = cfg.keyIntensity;
      fillLight.intensity = cfg.fillIntensity;

      if (req.width !== currentWidth || req.height !== currentHeight) {
        currentWidth = req.width;
        currentHeight = req.height;
        camera.aspect = req.width / req.height;
        camera.updateProjectionMatrix();
        renderer.setSize(req.width, req.height, false);
      }

      const item = getRollingStockById(req.seriesId);
      const halfGauge = ((item?.dimensionsMm.trackGaugeMm ?? 1067) / 1000) * 0.5;
      railLeft.position.z = -halfGauge;
      railRight.position.z = halfGauge;

      const { group } = getSharedRollingStockGlbCache().instantiateFromCache(req.seriesId, 'high');
      const measured = measureObjectTrianglesAndBounds(group);
      scene.add(group);
      try {
        const pose = computePresetCameraPose(measured.boundingBox, req.preset, camera);
        camera.position.copy(pose.position);
        camera.lookAt(pose.target);
        camera.updateMatrixWorld(true);
        renderer.render(scene, camera);
        return canvas.toDataURL('image/png');
      } finally {
        scene.remove(group);
        disposeObject3DResources(group);
      }
    },
    dispose() {
      plinthGeo.dispose();
      plinthMat.dispose();
      railGeo.dispose();
      railMat.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

interface QueuedEntry {
  readonly key: string;
  readonly request: Required<PreviewRenderRequest>;
  readonly resolvers: Array<(url: string | null) => void>;
}

const imageCache = new Map<string, string>();
const pendingMap = new Map<string, QueuedEntry>();
const queue: QueuedEntry[] = [];

let backend: PreviewRenderBackend | null = null;
let backendFactory: BackendFactory = createWebglBackend;
let idleDelayMs = DEFAULT_IDLE_MS;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let totalRenders = 0;
let cacheHits = 0;
let disposeCount = 0;
let webglAvailable: boolean | null = null;

function cacheKeyOf(req: Required<PreviewRenderRequest>): string {
  return `${req.seriesId}|${req.theme}|${req.width}x${req.height}|${req.preset}`;
}

function clearIdleTimer(): void {
  if (idleTimer !== null) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
}

function scheduleIdleDispose(): void {
  clearIdleTimer();
  if (!backend || queue.length > 0) {
    return;
  }
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (queue.length === 0) {
      disposePreviewRendererNow();
    }
  }, idleDelayMs);
}

function scheduleNextFlush(): void {
  if (flushTimer !== null || queue.length === 0) {
    return;
  }
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushOne();
  }, 0);
}

function flushOne(): void {
  const entry = queue.shift();
  if (!entry) {
    scheduleIdleDispose();
    return;
  }
  clearIdleTimer();

  const cached = imageCache.get(entry.key);
  if (cached !== undefined) {
    cacheHits += 1;
    pendingMap.delete(entry.key);
    for (const resolve of entry.resolvers) {
      resolve(cached);
    }
    if (queue.length > 0) {
      scheduleNextFlush();
    } else {
      scheduleIdleDispose();
    }
    return;
  }

  if (!backend) {
    backend = backendFactory();
    webglAvailable = backend !== null;
  }

  let dataUrl: string | null = null;
  if (backend) {
    try {
      dataUrl = backend.render(entry.request);
      if (dataUrl) {
        totalRenders += 1;
        imageCache.set(entry.key, dataUrl);
      }
    } catch {
      dataUrl = null;
    }
  }

  pendingMap.delete(entry.key);
  for (const resolve of entry.resolvers) {
    resolve(dataUrl);
  }

  if (queue.length > 0) {
    scheduleNextFlush();
  } else {
    scheduleIdleDispose();
  }
}

export function requestVehiclePreviewImage(request: PreviewRenderRequest): Promise<string | null> {
  const normalized: Required<PreviewRenderRequest> = {
    seriesId: request.seriesId,
    theme: request.theme,
    width: request.width ?? DEFAULT_WIDTH,
    height: request.height ?? DEFAULT_HEIGHT,
    preset: request.preset ?? 'front',
  };
  const key = cacheKeyOf(normalized);
  const cached = imageCache.get(key);
  if (cached !== undefined) {
    cacheHits += 1;
    return Promise.resolve(cached);
  }

  if (webglAvailable === false) {
    return Promise.resolve(null);
  }

  const existing = pendingMap.get(key);
  if (existing) {
    return new Promise((resolve) => {
      existing.resolvers.push(resolve);
    });
  }

  return new Promise((resolve) => {
    const entry: QueuedEntry = { key, request: normalized, resolvers: [resolve] };
    pendingMap.set(key, entry);
    queue.push(entry);
    clearIdleTimer();
    scheduleNextFlush();
  });
}

export function getPreviewRendererStats(): PreviewRendererStats {
  return Object.freeze({
    liveContexts: backend ? 1 : 0,
    totalRenders,
    cacheHits,
    cachedCount: imageCache.size,
    queueLength: queue.length,
    webglAvailable,
    disposeCount,
  });
}

export function disposePreviewRendererNow(): void {
  clearIdleTimer();
  if (backend) {
    backend.dispose();
    backend = null;
    disposeCount += 1;
  }
}

export function clearPreviewImageCache(): void {
  imageCache.clear();
  totalRenders = 0;
  cacheHits = 0;
  disposeCount = 0;
  webglAvailable = null;
}

export function configurePreviewRendererForTest(options: {
  readonly backendFactory?: BackendFactory;
  readonly idleDelayMs?: number;
}): void {
  disposePreviewRendererNow();
  if (options.backendFactory) {
    backendFactory = options.backendFactory;
  } else {
    backendFactory = createWebglBackend;
  }
  idleDelayMs = options.idleDelayMs ?? DEFAULT_IDLE_MS;
}

interface PreviewStatsWindow extends Window {
  __SENKIRO_PREVIEW_STATS__?: () => PreviewRendererStats;
}

if (typeof window !== 'undefined') {
  (window as PreviewStatsWindow).__SENKIRO_PREVIEW_STATS__ = getPreviewRendererStats;
}
