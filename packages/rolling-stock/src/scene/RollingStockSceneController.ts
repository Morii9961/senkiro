import type { AppTheme, Locale, SkId } from '@senkiro/contracts';
import {
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  type Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { measureObjectTrianglesAndBounds } from '../builders/primitives.ts';
import { FEATURED_VEHICLE_SERIES_IDS, getRollingStockById } from '../catalog.ts';
import { disposeObject3DResources, RollingStockGlbCache } from '../glb-cache.ts';
import type { LodLevel } from '../types.ts';

export type LodMode = 'auto' | LodLevel;
export type CameraPreset = 'showcase' | 'front' | 'far' | 'mid' | 'near';

export interface ProjectedBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly clipped: boolean;
}

export interface RollingStockControllerStats {
  readonly seriesId: SkId<'vehicle'> | null;
  readonly lodMode: LodMode;
  readonly activeLod: LodLevel;
  readonly cacheSource: 'memory-hit' | 'store-hit' | 'generated' | null;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly framesRendered: number;
  readonly framePending: boolean;
  readonly webglAvailable: boolean;
  readonly rendererBackend: string | null;
  readonly disposed: boolean;
  readonly liveGeometries: number;
  readonly liveMaterials: number;
  readonly liveTextures: number;
  readonly cameraPreset: CameraPreset;
  readonly cameraDistance: number;
  readonly projectedBounds: ProjectedBounds | null;
}

export interface RollingStockControllerOptions {
  readonly cache?: RollingStockGlbCache;
  readonly onStats?: (stats: RollingStockControllerStats) => void;
  readonly onWebglUnavailable?: () => void;
}

export const THEME_STAGE = {
  light: {
    backdrop: '#f4f1ea',
    plinth: '#e4dfd3',
    rail: '#6b7280',
    hemiSky: '#ffffff',
    hemiGround: '#d8d0c4',
    hemiIntensity: 1.55,
    keyIntensity: 1.85,
    fillIntensity: 0.55,
  },
  dark: {
    backdrop: '#181c22',
    plinth: '#262b33',
    rail: '#8c95a3',
    hemiSky: '#f3f6fc',
    hemiGround: '#3d4552',
    hemiIntensity: 1.75,
    keyIntensity: 1.9,
    fillIntensity: 0.65,
  },
} as const;

// Consistent 3/4 front-right viewing direction across all 6 series
export const VIEW_DIRECTION = new Vector3(0.76, 0.28, 0.585).normalize();
// Front-quarter direction (~26 deg off nose, low pitch) so cab faces read clearly in thumbnails
export const FRONT_VIEW_DIRECTION = new Vector3(0.88, 0.2, 0.43).normalize();

export function computePresetCameraPose(
  bounds: Box3,
  preset: CameraPreset,
  camera: PerspectiveCamera,
): { target: Vector3; position: Vector3; fitDistance: number; distance: number } {
  const center = new Vector3();
  const size = new Vector3();
  bounds.getCenter(center);
  bounds.getSize(size);

  const dir = preset === 'front' ? FRONT_VIEW_DIRECTION : VIEW_DIRECTION;
  const aspect = Math.max(0.4, camera.aspect);
  const vFovRad = (camera.fov * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

  const projectedHalfWidth = (size.x * Math.abs(dir.z) + size.z * Math.abs(dir.x)) * 0.56;
  const projectedHalfHeight = size.y * 0.65 + projectedHalfWidth * 0.22;

  const fillW = preset === 'front' ? 0.8 : 0.72;
  const fillH = preset === 'front' ? 0.76 : 0.68;
  const minDist = preset === 'front' ? 14 : 20;
  const distForWidth = projectedHalfWidth / Math.max(0.08, Math.tan(hFovRad / 2) * fillW);
  const distForHeight = projectedHalfHeight / Math.max(0.08, Math.tan(vFovRad / 2) * fillH);
  let fitDistance = Math.max(minDist, distForWidth, distForHeight);

  const target =
    preset === 'front'
      ? new Vector3(center.x + size.x * 0.12, center.y + 0.05, 0)
      : preset === 'near'
        ? new Vector3(center.x + size.x * 0.1, center.y + 0.1, 0)
        : new Vector3(center.x, center.y, 0);

  // Iteratively fit showcase/front/mid/far so all 8 bounding-box corners stay inside viewport margin
  if (preset !== 'near') {
    const marginMin = preset === 'front' ? 0.05 : 0.09;
    const marginMax = 1 - marginMin;
    const { min, max } = bounds;
    const corners = [
      new Vector3(min.x, min.y, min.z),
      new Vector3(min.x, min.y, max.z),
      new Vector3(min.x, max.y, min.z),
      new Vector3(min.x, max.y, max.z),
      new Vector3(max.x, min.y, min.z),
      new Vector3(max.x, min.y, max.z),
      new Vector3(max.x, max.y, min.z),
      new Vector3(max.x, max.y, max.z),
    ];
    for (let attempt = 0; attempt < 20; attempt += 1) {
      camera.position.copy(target).addScaledVector(dir, fitDistance);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);
      let fits = true;
      for (const corner of corners) {
        const p = corner.clone().project(camera);
        const sx = (p.x + 1) * 0.5;
        const sy = (1 - p.y) * 0.5;
        if (sx < marginMin || sx > marginMax || sy < marginMin || sy > marginMax) {
          fits = false;
          break;
        }
      }
      if (fits) {
        break;
      }
      fitDistance *= 1.07;
    }
  }

  const multiplier =
    preset === 'far' ? 1.85 : preset === 'mid' ? 1.28 : preset === 'near' ? 0.82 : 1.0;
  const distance = fitDistance * multiplier;
  const position = target.clone().addScaledVector(dir, distance);
  return { target, position, fitDistance, distance };
}

function probeWebglRenderer(
  host: HTMLElement,
): { renderer: WebGLRenderer; backend: string } | null {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  if (!win || !('WebGL2RenderingContext' in win || 'WebGLRenderingContext' in win)) {
    return null;
  }
  const canvas = doc.createElement('canvas');
  try {
    const context =
      (canvas.getContext('webgl2', { antialias: true }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', { antialias: true }) as WebGLRenderingContext | null);
    if (!context) {
      return null;
    }
    let backend = String(context.getParameter(context.RENDERER) ?? 'WebGL');
    const debugInfo = context.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const unmasked = context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.trim() !== '') {
        backend = unmasked;
      }
    }
    const renderer = new WebGLRenderer({ canvas, context, antialias: true });
    renderer.toneMapping = NoToneMapping;
    renderer.shadowMap.enabled = false;
    return { renderer, backend };
  } catch {
    return null;
  }
}

export class RollingStockSceneController {
  private readonly win: Window;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 16 / 9, 0.2, 500);
  private readonly hemiLight = new HemisphereLight('#ffffff', '#d8d0c4', 1.55);
  private readonly keyLight = new DirectionalLight('#fff9ef', 1.85);
  private readonly fillLight = new DirectionalLight('#dce8f8', 0.55);
  private readonly plinthGeo = new BoxGeometry(36, 0.12, 6.4);
  private readonly plinthMat = new MeshStandardMaterial({
    color: THEME_STAGE.light.plinth,
    metalness: 0.05,
    roughness: 0.9,
  });
  private readonly plinthMesh = new Mesh(this.plinthGeo, this.plinthMat);
  private readonly railGeo = new BoxGeometry(35.4, 0.08, 0.08);
  private readonly railMat = new MeshStandardMaterial({
    color: THEME_STAGE.light.rail,
    metalness: 0.5,
    roughness: 0.4,
  });
  private readonly railLeft = new Mesh(this.railGeo, this.railMat);
  private readonly railRight = new Mesh(this.railGeo, this.railMat);
  private readonly renderer: WebGLRenderer | null;
  private readonly rendererBackend: string | null;
  private readonly controls: OrbitControls | null;
  private readonly observer: ResizeObserver | null = null;
  private readonly cache: RollingStockGlbCache;

  private seriesId: SkId<'vehicle'> | null = null;
  private lodMode: LodMode = 'auto';
  private activeLod: LodLevel = 'high';
  private cacheSource: 'memory-hit' | 'store-hit' | 'generated' | null = null;
  private vehicleGroup: Group | null = null;
  private detailedGroup: Group | null = null;
  private vehicleBounds = new Box3();
  private vehicleTriangles = 0;
  private theme: AppTheme = 'light';
  private locale: Locale = 'zh-CN';
  private cameraPreset: CameraPreset = 'showcase';
  private baseDistance = 24;
  private currentDistance = 24;
  private disposed = false;
  private frame: number | null = null;
  private framesRendered = 0;
  private disposedStaticResources = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: RollingStockControllerOptions = {},
  ) {
    this.win = host.ownerDocument.defaultView ?? window;
    this.cache = options.cache ?? new RollingStockGlbCache();

    this.keyLight.position.set(22, 26, 20);
    this.fillLight.position.set(-20, 12, -18);
    this.plinthMesh.position.set(0, -0.06, 0);
    this.railLeft.position.set(0, 0.04, -0.62);
    this.railRight.position.set(0, 0.04, 0.62);
    this.scene.add(
      this.hemiLight,
      this.keyLight,
      this.fillLight,
      this.plinthMesh,
      this.railLeft,
      this.railRight,
    );
    this.scene.background = new Color(THEME_STAGE.light.backdrop);

    const probed = probeWebglRenderer(host);
    if (!probed) {
      this.renderer = null;
      this.rendererBackend = null;
      this.controls = null;
      this.options.onWebglUnavailable?.();
      return;
    }

    this.renderer = probed.renderer;
    this.rendererBackend = probed.backend;
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 120;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.addEventListener('change', this.onControlsChange);
    canvas.addEventListener('keydown', this.onKeyDown);

    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(host);
    } else {
      this.win.addEventListener('resize', this.resize);
    }
    this.resize();
  }

  setSeries(seriesId: SkId<'vehicle'>): void {
    if (this.disposed) {
      return;
    }
    const changed = this.seriesId !== seriesId;
    this.seriesId = seriesId;
    const item = getRollingStockById(seriesId);
    const halfGauge = ((item?.dimensionsMm.trackGaugeMm ?? 1067) / 1000) * 0.5;
    this.railLeft.position.z = -halfGauge;
    this.railRight.position.z = halfGauge;
    this.updateAriaLabel();

    if (changed) {
      this.releaseDetail();
      this.loadActiveMesh(this.resolveLodForPreset(this.cameraPreset));
      this.applyCameraPreset(this.cameraPreset);
    }
    this.invalidate();
  }

  setTheme(theme: AppTheme): void {
    if (this.disposed || this.theme === theme) {
      return;
    }
    this.theme = theme;
    const cfg = THEME_STAGE[theme];
    this.scene.background = new Color(cfg.backdrop);
    this.plinthMat.color.set(cfg.plinth);
    this.railMat.color.set(cfg.rail);
    this.hemiLight.color.set(cfg.hemiSky);
    this.hemiLight.groundColor.set(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.keyLight.intensity = cfg.keyIntensity;
    this.fillLight.intensity = cfg.fillIntensity;
    this.invalidate();
  }

  setLocale(locale: Locale): void {
    if (this.disposed || this.locale === locale) {
      return;
    }
    this.locale = locale;
    this.updateAriaLabel();
  }

  setLodMode(mode: LodMode): void {
    if (this.disposed || this.lodMode === mode) {
      return;
    }
    this.lodMode = mode;
    const nextLod = mode === 'auto' ? this.resolveLodForPreset(this.cameraPreset) : mode;
    if (nextLod !== this.activeLod && this.seriesId) {
      this.loadActiveMesh(nextLod);
    }
    this.invalidate();
  }

  setCameraPreset(preset: CameraPreset): void {
    if (this.disposed) {
      return;
    }
    this.cameraPreset = preset;
    if (this.lodMode === 'auto' && this.seriesId) {
      const targetLod = this.resolveLodForPreset(preset);
      if (targetLod !== this.activeLod) {
        this.loadActiveMesh(targetLod);
      }
    }
    this.applyCameraPreset(preset);
    this.invalidate();
  }

  resetView(): void {
    this.setCameraPreset('showcase');
  }

  zoomBy(factor: number): void {
    if (this.disposed || !this.controls) {
      return;
    }
    const target = this.controls.target;
    const offset = this.camera.position.clone().sub(target);
    const nextDist = Math.min(120, Math.max(8, offset.length() * factor));
    offset.setLength(nextDist);
    this.camera.position.copy(target).add(offset);
    this.currentDistance = nextDist;
    this.controls.update();
    this.maybeSwitchAutoLod();
    this.invalidate();
  }

  getStats(): RollingStockControllerStats {
    const resourceCounts = this.countLiveResources();
    return Object.freeze({
      seriesId: this.seriesId,
      lodMode: this.lodMode,
      activeLod: this.activeLod,
      cacheSource: this.cacheSource,
      triangles: this.vehicleTriangles,
      drawCalls: this.disposed ? 0 : (this.renderer?.info.render.calls ?? 0),
      framesRendered: this.framesRendered,
      framePending: this.frame !== null,
      webglAvailable: this.renderer !== null && !this.disposed,
      rendererBackend: this.rendererBackend,
      disposed: this.disposed,
      liveGeometries: resourceCounts.geometries,
      liveMaterials: resourceCounts.materials,
      liveTextures: resourceCounts.textures,
      cameraPreset: this.cameraPreset,
      cameraDistance: Number(this.currentDistance.toFixed(2)),
      projectedBounds: this.computeProjectedBounds(),
    });
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.frame !== null) {
      this.win.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.observer?.disconnect();
    this.win.removeEventListener('resize', this.resize);
    this.controls?.removeEventListener('change', this.onControlsChange);
    this.controls?.dispose();

    const canvas = this.renderer?.domElement;
    canvas?.removeEventListener('keydown', this.onKeyDown);

    this.clearVehicle();
    this.releaseDetail();
    if (!this.disposedStaticResources) {
      this.plinthGeo.dispose();
      this.plinthMat.dispose();
      this.railGeo.dispose();
      this.railMat.dispose();
      this.disposedStaticResources = true;
    }
    this.scene.clear();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    canvas?.remove();
    this.options.onStats?.(this.getStats());
  }

  private resolveLodForPreset(preset: CameraPreset): LodLevel {
    if (this.lodMode !== 'auto') {
      return this.lodMode;
    }
    switch (preset) {
      case 'far':
        return 'low';
      case 'mid':
        return 'medium';
      case 'near':
      case 'front':
      case 'showcase':
        return 'high';
    }
  }

  private loadActiveMesh(lod: LodLevel): void {
    if (!this.seriesId) {
      return;
    }
    this.activeLod = lod;
    if (lod === 'high' && this.detailedGroup) {
      this.showMesh(this.detailedGroup, null);
      return;
    }
    const { group, source } = this.cache.instantiateFromCache(this.seriesId, lod);
    this.showMesh(group, source);

    if (
      this.renderer &&
      lod === 'high' &&
      FEATURED_VEHICLE_SERIES_IDS.some((id) => id === this.seriesId)
    ) {
      void this.loadDetail(this.seriesId, group);
    }
  }

  private async loadDetail(seriesId: SkId<'vehicle'>, fallback: Group): Promise<void> {
    let detail: Group | null;
    try {
      const { loadVehicleDetail } = await import('./vehicle-detail.ts');
      detail = await loadVehicleDetail(seriesId);
      if (!detail) {
        return;
      }
    } catch {
      // The procedural model is already visible and remains fully interactive.
      return;
    }
    // A different series, LOD or unmount can supersede this request.
    if (this.vehicleGroup !== fallback) {
      disposeObject3DResources(detail);
      return;
    }
    this.detailedGroup = detail;
    this.showMesh(detail, null);
    this.invalidate();
  }

  private showMesh(group: Group, source: RollingStockControllerStats['cacheSource']): void {
    this.clearVehicle();
    const measured = measureObjectTrianglesAndBounds(group);
    this.vehicleGroup = group;
    this.vehicleBounds = measured.boundingBox;
    this.vehicleTriangles = measured.triangles;
    this.cacheSource = source;
    this.scene.add(group);
  }

  private releaseDetail(): void {
    if (this.detailedGroup) {
      if (this.vehicleGroup !== this.detailedGroup) {
        disposeObject3DResources(this.detailedGroup);
      }
      this.detailedGroup = null;
    }
  }

  private clearVehicle(): void {
    if (this.vehicleGroup) {
      this.scene.remove(this.vehicleGroup);
      if (this.vehicleGroup !== this.detailedGroup) {
        disposeObject3DResources(this.vehicleGroup);
      }
      this.vehicleGroup = null;
      this.vehicleTriangles = 0;
    }
  }

  private applyCameraPreset(preset: CameraPreset): void {
    if (!this.controls || this.vehicleBounds.isEmpty()) {
      return;
    }
    const pose = computePresetCameraPose(this.vehicleBounds, preset, this.camera);
    this.baseDistance = pose.fitDistance;
    this.currentDistance = pose.distance;
    this.controls.target.copy(pose.target);
    this.camera.position.copy(pose.position);
    this.camera.lookAt(pose.target);
    this.controls.update();
  }

  private maybeSwitchAutoLod(): void {
    if (this.lodMode !== 'auto' || !this.seriesId || this.baseDistance <= 0) {
      return;
    }
    const ratio = this.currentDistance / this.baseDistance;
    const nextLod: LodLevel = ratio >= 1.85 ? 'low' : ratio >= 1.25 ? 'medium' : 'high';
    if (nextLod !== this.activeLod) {
      this.loadActiveMesh(nextLod);
    }
  }

  private computeProjectedBounds(): ProjectedBounds | null {
    if (!this.renderer || this.vehicleBounds.isEmpty() || this.disposed) {
      return null;
    }
    this.camera.updateMatrixWorld(true);
    const { min, max } = this.vehicleBounds;
    const corners = [
      new Vector3(min.x, min.y, min.z),
      new Vector3(min.x, min.y, max.z),
      new Vector3(min.x, max.y, min.z),
      new Vector3(min.x, max.y, max.z),
      new Vector3(max.x, min.y, min.z),
      new Vector3(max.x, min.y, max.z),
      new Vector3(max.x, max.y, min.z),
      new Vector3(max.x, max.y, max.z),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const corner of corners) {
      const p = corner.project(this.camera);
      const sx = (p.x + 1) * 0.5;
      const sy = (1 - p.y) * 0.5;
      if (sx < minX) {
        minX = sx;
      }
      if (sx > maxX) {
        maxX = sx;
      }
      if (sy < minY) {
        minY = sy;
      }
      if (sy > maxY) {
        maxY = sy;
      }
    }
    return {
      minX: Number(minX.toFixed(3)),
      maxX: Number(maxX.toFixed(3)),
      minY: Number(minY.toFixed(3)),
      maxY: Number(maxY.toFixed(3)),
      clipped: minX < 0 || maxX > 1 || minY < 0 || maxY > 1,
    };
  }

  private countLiveResources(): { geometries: number; materials: number; textures: number } {
    if (this.disposed) {
      return { geometries: 0, materials: 0, textures: 0 };
    }
    let geometries = this.disposedStaticResources ? 0 : 2; // plinthGeo, railGeo
    let materials = this.disposedStaticResources ? 0 : 2; // plinthMat, railMat
    if (this.vehicleGroup) {
      const geos = new Set<unknown>();
      const mats = new Set<unknown>();
      this.vehicleGroup.traverse((obj) => {
        if (obj instanceof Mesh) {
          geos.add(obj.geometry);
          mats.add(obj.material);
        }
      });
      geometries += geos.size;
      materials += mats.size;
    }
    return {
      geometries,
      materials,
      textures: this.renderer?.info.memory.textures ?? 0,
    };
  }

  private updateAriaLabel(): void {
    if (!this.renderer || !this.seriesId) {
      return;
    }
    const item = getRollingStockById(this.seriesId);
    const label =
      item?.names[this.locale === 'zh-CN' ? 'zh' : this.locale] ?? item?.names.ja ?? this.seriesId;
    this.renderer.domElement.setAttribute('aria-label', `${label} · 3D`);
  }

  private readonly resize = (): void => {
    if (!this.renderer || this.disposed) {
      return;
    }
    const width = Math.max(1, this.host.clientWidth || 640);
    const height = Math.max(1, this.host.clientHeight || 360);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(this.win.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    if (this.seriesId && (this.cameraPreset === 'showcase' || this.cameraPreset === 'front')) {
      this.applyCameraPreset(this.cameraPreset);
    }
    this.invalidate();
  };

  private readonly onControlsChange = (): void => {
    if (!this.controls) {
      return;
    }
    this.currentDistance = this.camera.position.distanceTo(this.controls.target);
    this.maybeSwitchAutoLod();
    this.invalidate();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.zoomBy(0.86);
    } else if (event.key === '-') {
      event.preventDefault();
      this.zoomBy(1.16);
    } else if (event.key === '0') {
      event.preventDefault();
      this.resetView();
    }
  };

  private readonly invalidate = (): void => {
    if (this.disposed || !this.renderer || this.frame !== null) {
      return;
    }
    this.frame = this.win.requestAnimationFrame(this.draw);
  };

  private readonly draw = (): void => {
    this.frame = null;
    if (this.disposed || !this.renderer) {
      return;
    }
    this.renderer.render(this.scene, this.camera);
    this.framesRendered += 1;
    this.options.onStats?.(this.getStats());
  };
}
