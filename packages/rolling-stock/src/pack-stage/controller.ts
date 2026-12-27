import type { AppTheme } from '@senkiro/contracts';
import {
  type Material,
  MathUtils,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  type CameraPose,
  EXTERIOR_FOV,
  exteriorPose,
  type InteriorLook,
  interiorPose,
  interiorStart,
  keepOutside,
  MAX_DISTANCE_M,
  swing,
  turnInterior,
  walkInterior,
} from './camera.ts';
import {
  countTriangles,
  createModelDecoder,
  fetchPackFile,
  type ModelDecoder,
  modelTextures,
  PackLoadError,
  releaseModel,
} from './load.ts';
import { type Inside, PhotoStudio, type Studio, type StudioQuality } from './studio.ts';
import type {
  ExteriorAngle,
  InteriorSpot,
  PackFailure,
  PackFile,
  PackStageCar,
  PackStageState,
  PackStageStats,
  PackStageView,
} from './types.ts';

const SWING_MS = 520;
const TURN_STEP = MathUtils.degToRad(9);
const WALK_STEP_M = 0.8;
const ZOOM_STEP = 1.18;
const INTERIOR_FOV = [28, 80] as const;
const UP = new Vector3(0, 1, 0);

/** What the stage needs from the outside; tests put stand-ins here. */
export interface PackStageParts {
  createRenderer(host: HTMLElement): WebGLRenderer | null;
  createStudio(renderer: WebGLRenderer, scene: Scene, quality: StudioQuality): Studio;
  createDecoder(): ModelDecoder;
  readonly fetch?: typeof fetch;
}

function createRenderer(host: HTMLElement): WebGLRenderer | null {
  const win = host.ownerDocument.defaultView;
  if (!win || !('WebGL2RenderingContext' in win)) {
    return null;
  }
  const canvas = host.ownerDocument.createElement('canvas');
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    return context ? new WebGLRenderer({ canvas, context, alpha: true, antialias: true }) : null;
  } catch {
    return null;
  }
}

const PARTS: PackStageParts = {
  createRenderer,
  createStudio: (renderer, scene, quality) => new PhotoStudio(renderer, scene, quality),
  createDecoder: createModelDecoder,
};

export interface PackStageOptions {
  readonly quality?: StudioQuality;
  readonly reducedMotion?: boolean;
  readonly onState?: (state: PackStageState) => void;
  readonly parts?: PackStageParts;
}

const IDLE: PackStageState = { phase: 'loading', download: null, failure: null };

/** Lets the browser draw and answer input between two slices of work, also in a hidden tab. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class PackStageController {
  private readonly win: Window;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(EXTERIOR_FOV, 16 / 9, 0.3, 400);
  private readonly parts: PackStageParts;
  private readonly renderer: WebGLRenderer | null;
  private readonly studio: Studio | null = null;
  private readonly decoder: ModelDecoder | null = null;
  private readonly orbit: OrbitControls | null = null;
  private readonly observer: ResizeObserver | null = null;

  private car: PackStageCar | null = null;
  private model: Object3D | null = null;
  private triangles = 0;
  private liveModels = 0;
  private loading: AbortController | null = null;
  private state: PackStageState = IDLE;

  private theme: AppTheme = 'light';
  private view: PackStageView = 'exterior';
  private angle: ExteriorAngle = 'quarter';
  private spotId: string | null = null;
  private look: InteriorLook | null = null;
  private outside: CameraPose | null = null;
  private motion: { from: CameraPose; to: CameraPose; start: number } | null = null;
  private drag: { id: number; x: number; y: number } | null = null;
  /** True until the reader has moved the exterior camera, so that a resize may frame it again. */
  private framed = true;

  private readonly heading = new Vector3();
  private frame: number | null = null;
  private framesRendered = 0;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: PackStageOptions = {},
  ) {
    this.win = host.ownerDocument.defaultView ?? window;
    this.parts = options.parts ?? PARTS;
    this.renderer = this.parts.createRenderer(host);
    if (!this.renderer) {
      this.publish({ phase: 'failed', download: null, failure: 'webgl' });
      return;
    }
    const quality = options.quality ?? 'full';
    this.renderer.setPixelRatio(Math.min(this.win.devicePixelRatio || 1, 2));
    this.studio = this.parts.createStudio(this.renderer, this.scene, quality);
    this.decoder = this.parts.createDecoder();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);

    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.enablePan = false;
    this.orbit.minDistance = 1.2;
    this.orbit.maxDistance = MAX_DISTANCE_M;
    this.orbit.maxPolarAngle = Math.PI * 0.497;
    // The wheel scrolls the page until the reader has picked the picture.
    this.orbit.enableZoom = false;
    this.orbit.addEventListener('change', this.onOrbit);
    this.orbit.addEventListener('start', this.onOrbitStart);
    // A vertical swipe scrolls the page, a horizontal one turns the car.
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('focus', this.onFocus);
    canvas.addEventListener('blur', this.onBlur);
    canvas.addEventListener('keydown', this.onKeyDown);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerEnd);
    canvas.addEventListener('pointercancel', this.onPointerEnd);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('webglcontextlost', this.onContextLost);

    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(host);
    }
    this.resize();
  }

  /** Puts another car on the stage. The one before is released at once. */
  setCar(car: PackStageCar, { original }: { readonly original: boolean }): void {
    if (this.disposed || !this.renderer || this.car?.key === car.key) {
      return;
    }
    this.loading?.abort();
    this.loading = new AbortController();
    this.dropModel();
    this.car = car;
    this.studio?.setCar(car);
    if (this.spots().length === 0) {
      this.setView('exterior');
    }
    this.lightView();
    this.frameView();
    this.publish(IDLE);
    void this.load(car, original, this.loading.signal);
    this.invalidate();
  }

  /** Fetches the full model after the reader has asked for it. */
  loadOriginal(): void {
    const { car, loading, state } = this;
    if (!car || !loading || state.download || state.phase === 'original') {
      return;
    }
    void this.loadFile(car, 'original', loading.signal);
  }

  setView(view: PackStageView): void {
    if (this.disposed || this.view === view) {
      return;
    }
    this.view = view;
    this.spotId = null;
    this.motion = null;
    this.drag = null;
    this.lightView();
    this.clearGlass();
    if (this.orbit) {
      this.orbit.enabled = view === 'exterior';
    }
    this.frameView();
    this.invalidate();
  }

  /** Swings the exterior camera to one of the fixed angles. */
  setAngle(angle: ExteriorAngle): void {
    this.angle = angle;
    const { car, outside } = this;
    if (!car || this.view !== 'exterior' || !outside) {
      return;
    }
    this.framed = true;
    this.moveOutside(exteriorPose(car, angle, this.camera.aspect));
  }

  setSpot(id: string): void {
    this.spotId = id;
    this.lightView();
    this.frameView();
    this.invalidate();
  }

  setTheme(theme: AppTheme): void {
    if (this.disposed || this.theme === theme) {
      return;
    }
    this.theme = theme;
    this.studio?.setTheme(theme);
    this.invalidate();
  }

  setLabel(label: string): void {
    this.renderer?.domElement.setAttribute('aria-label', label);
  }

  /** `direction` 1 comes closer, -1 goes back. */
  zoom(direction: 1 | -1): void {
    const factor = direction === 1 ? 1 / ZOOM_STEP : ZOOM_STEP;
    if (this.view === 'exterior') {
      this.framed = false;
      const pose = this.motion?.to ?? this.outside;
      if (pose && this.car) {
        const ray = pose.position.clone().sub(pose.target);
        ray.setLength(MathUtils.clamp(ray.length() * factor, 1.2, MAX_DISTANCE_M));
        const position = keepOutside(ray.add(pose.target), pose.target, this.car);
        this.moveOutside({ target: pose.target, position });
      }
    } else if (this.look) {
      const fov = MathUtils.clamp(this.look.fov * factor, ...INTERIOR_FOV);
      this.look = { ...this.look, fov };
      this.placeInside();
    }
  }

  /** Steps along the aisle; `direction` 1 goes where the eye is looking. */
  walk(direction: 1 | -1, metres = WALK_STEP_M): void {
    const spot = this.spot();
    if (spot && this.look) {
      this.look = walkInterior(this.look, spot, direction * metres);
      this.placeInside();
    }
  }

  turn(left: number, up: number): void {
    if (this.view === 'exterior') {
      const pose = this.motion?.to ?? this.outside;
      if (!pose || !this.car) {
        return;
      }
      this.framed = false;
      const offset = pose.position.clone().sub(pose.target);
      const length = offset.length();
      const yaw = Math.atan2(offset.x, offset.z) + left;
      const pitch = MathUtils.clamp(Math.asin(offset.y / length) + up, 0.01, 1.5);
      offset.set(
        Math.sin(yaw) * Math.cos(pitch) * length,
        Math.sin(pitch) * length,
        Math.cos(yaw) * Math.cos(pitch) * length,
      );
      const position = keepOutside(offset.add(pose.target), pose.target, this.car);
      this.moveOutside({ target: pose.target, position });
    } else if (this.look) {
      this.look = turnInterior(this.look, left, up);
      this.placeInside();
    }
  }

  reset(): void {
    if (this.view === 'exterior') {
      this.setAngle(this.angle);
    } else {
      this.frameView();
      this.invalidate();
    }
  }

  getState(): PackStageState {
    return this.state;
  }

  getStats(): PackStageStats {
    const { x, y, z } = this.camera.position;
    return {
      key: this.car?.key ?? null,
      view: this.view,
      theme: this.theme,
      triangles: this.triangles,
      drawCalls: this.disposed ? 0 : (this.renderer?.info.render.calls ?? 0),
      framesRendered: this.framesRendered,
      framePending: this.frame !== null,
      liveModels: this.liveModels,
      camera: [x, y, z],
      disposed: this.disposed,
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.loading?.abort();
    if (this.frame !== null) {
      this.win.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.observer?.disconnect();
    this.dropModel();
    this.decoder?.dispose();
    this.studio?.dispose();
    this.orbit?.dispose();
    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('focus', this.onFocus);
      canvas.removeEventListener('blur', this.onBlur);
      canvas.removeEventListener('keydown', this.onKeyDown);
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.removeEventListener('pointermove', this.onPointerMove);
      canvas.removeEventListener('pointerup', this.onPointerEnd);
      canvas.removeEventListener('pointercancel', this.onPointerEnd);
      canvas.removeEventListener('wheel', this.onWheel);
      canvas.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      canvas.remove();
    }
  }

  private publish(state: PackStageState): void {
    this.state = state;
    this.options.onState?.(state);
  }

  private async load(car: PackStageCar, original: boolean, signal: AbortSignal): Promise<void> {
    // The preview goes first and alone: it is what ends the empty stage.
    const shown = car.preview !== null && (await this.loadFile(car, 'preview', signal));
    if (signal.aborted) {
      return;
    }
    if (original) {
      await this.loadFile(car, 'original', signal);
    } else if (!shown) {
      this.publish({ phase: 'empty', download: null, failure: this.state.failure });
    }
  }

  private async loadFile(
    car: PackStageCar,
    level: 'preview' | 'original',
    signal: AbortSignal,
  ): Promise<boolean> {
    const file = car[level] as PackFile;
    const total = file.bytes;
    const progress = (loaded: number) => {
      if (level === 'original' && !signal.aborted) {
        const phase = this.model ? 'preview' : 'loading';
        this.publish({ phase, download: { loaded, total }, failure: null });
      }
    };
    let arrived: Object3D | null = null;
    try {
      progress(0);
      const bytes = await fetchPackFile(file, {
        signal,
        onProgress: progress,
        ...(this.parts.fetch ? { fetch: this.parts.fetch } : {}),
      });
      arrived = await this.decode(bytes);
      signal.throwIfAborted();
      await this.prepare(arrived, signal);
      this.dropModel();
      this.model = arrived;
      this.triangles = countTriangles(arrived);
      this.scene.add(arrived);
      this.clearGlass();
      this.lightView();
      this.publish({ phase: level, download: null, failure: null });
      this.invalidate();
      return true;
    } catch (error) {
      if (arrived) {
        releaseModel(arrived);
        this.liveModels -= 1;
      }
      if (signal.aborted) {
        return false;
      }
      const failure: PackFailure = error instanceof PackLoadError ? error.reason : 'decode';
      if (level === 'original') {
        this.publish({ phase: this.model ? 'preview' : 'failed', download: null, failure });
      } else {
        this.state = { ...this.state, failure };
      }
      return false;
    }
  }

  private async decode(bytes: ArrayBuffer): Promise<Object3D> {
    const root = await (this.decoder as ModelDecoder).decode(bytes);
    this.liveModels += 1;
    root.traverse((node) => {
      if (node instanceof Mesh) {
        const glass = [node.material].flat().every((m) => m.transparent);
        node.castShadow = !glass;
        node.receiveShadow = true;
      }
    });
    return root;
  }

  /**
   * Hands shaders and pictures to the graphics card while the old picture is still up, so that
   * the change takes one frame.
   */
  private async prepare(root: Object3D, signal: AbortSignal): Promise<void> {
    const renderer = this.renderer as WebGLRenderer;
    await renderer.compileAsync(root, this.camera, this.scene);
    for (const texture of modelTextures(root)) {
      signal.throwIfAborted();
      renderer.initTexture(texture);
      await breathe();
    }
    signal.throwIfAborted();
  }

  /** Tells the studio which room to light: the lamps go under the ceiling above the eye. */
  private lightView(): void {
    const spot = this.spot();
    if (this.view === 'exterior' || !spot) {
      this.studio?.setView(this.view, null);
      return;
    }
    const [eyeX, eyeY] = spot.eye;
    const inside: Inside = {
      eyeX,
      ceilingY: this.ceilingAbove(spot) ?? eyeY + 0.6,
      lamp: this.car?.lampColor ?? '#ffffff',
    };
    this.studio?.setView(this.view, inside);
  }

  /** Beside the middle, clear of ducts; the median, since posters hang and hatches are open. */
  private ceilingAbove({ eye, walkX }: InteriorSpot): number | null {
    if (!this.model) {
      return null;
    }
    const [from, to] = walkX ?? [eye[0], eye[0]];
    const found: number[] = [];
    this.model.updateMatrixWorld(true);
    for (const part of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const start = new Vector3(from + (to - from) * part, eye[1], 0.36);
      const hit = new Raycaster(start, UP, 0, 1.4).intersectObject(this.model, true)[0];
      if (hit) {
        found.push(hit.point.y);
      }
    }
    return found.sort((a, b) => a - b)[Math.floor(found.length / 2)] ?? null;
  }

  /** The panes are made dark to be looked at from outside; from a seat one looks through them. */
  private clearGlass(): void {
    this.model?.traverse((node) => {
      if (node instanceof Mesh) {
        for (const material of [node.material].flat() as Material[]) {
          if (material.transparent) {
            material.userData.outsideOpacity ??= material.opacity;
            const opacity = material.userData.outsideOpacity as number;
            material.opacity = this.view === 'exterior' ? opacity : opacity * 0.35;
          }
        }
      }
    });
  }

  private dropModel(): void {
    if (this.model) {
      releaseModel(this.model);
      this.model = null;
      this.triangles = 0;
      this.liveModels -= 1;
    }
  }

  private spots(): readonly InteriorSpot[] {
    if (!this.car || this.view === 'exterior') {
      return [];
    }
    return this.view === 'saloon' ? this.car.saloon : this.car.cab ? [this.car.cab] : [];
  }

  private spot(): InteriorSpot | null {
    const spots = this.spots();
    return spots.find((s) => s.id === this.spotId) ?? spots[0] ?? null;
  }

  /** Puts the camera where the current view begins. */
  private frameView(): void {
    if (!this.car) {
      return;
    }
    const spot = this.spot();
    if (spot) {
      this.look = interiorStart(spot, this.camera.aspect);
      this.placeInside();
      return;
    }
    this.look = null;
    this.motion = null;
    this.framed = true;
    this.camera.near = 0.3;
    this.camera.fov = EXTERIOR_FOV;
    this.camera.updateProjectionMatrix();
    this.placeOutside(exteriorPose(this.car, this.angle, this.camera.aspect));
  }

  private placeInside(): void {
    const spot = this.spot();
    if (!spot || !this.look) {
      return;
    }
    const pose = interiorPose(this.look, spot);
    this.camera.near = 0.04;
    this.camera.fov = this.look.fov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(pose.position);
    this.camera.lookAt(pose.target);
    this.invalidate();
  }

  private placeOutside(pose: CameraPose): void {
    this.outside = pose;
    this.camera.position.copy(pose.position);
    this.camera.lookAt(pose.target);
    this.orbit?.target.copy(pose.target);
    this.invalidate();
  }

  private moveOutside(to: CameraPose): void {
    if (this.options.reducedMotion || !this.outside) {
      this.motion = null;
      this.placeOutside(to);
      return;
    }
    this.motion = { from: this.outside, to, start: this.win.performance.now() };
    this.invalidate();
  }

  private readonly onOrbitStart = () => {
    this.motion = null;
    this.framed = false;
  };

  private readonly onOrbit = () => {
    if (!this.orbit || !this.car || this.view !== 'exterior' || this.motion) {
      return;
    }
    const target = this.orbit.target.clone();
    const position = keepOutside(this.camera.position.clone(), target, this.car);
    this.placeOutside({ target, position });
  };

  private readonly onFocus = () => {
    if (this.orbit) {
      this.orbit.enableZoom = true;
    }
  };

  private readonly onBlur = () => {
    if (this.orbit) {
      this.orbit.enableZoom = false;
    }
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const outside = this.view === 'exterior';
    const walks = !outside && this.spot()?.walkX != null;
    switch (event.key) {
      case 'ArrowLeft':
        this.turn(outside ? -TURN_STEP : TURN_STEP, 0);
        break;
      case 'ArrowRight':
        this.turn(outside ? TURN_STEP : -TURN_STEP, 0);
        break;
      case 'ArrowUp':
        walks ? this.walk(1) : this.turn(0, TURN_STEP);
        break;
      case 'ArrowDown':
        walks ? this.walk(-1) : this.turn(0, -TURN_STEP);
        break;
      case '+':
      case '=':
        this.zoom(1);
        break;
      case '-':
      case '_':
        this.zoom(-1);
        break;
      case '0':
        this.reset();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  private readonly onPointerDown = (event: PointerEvent) => {
    if (this.view === 'exterior' || event.button !== 0) {
      return;
    }
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.renderer?.domElement.setPointerCapture?.(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (this.drag?.id !== event.pointerId || !this.look) {
      return;
    }
    // The picture follows the finger: one height of the canvas is one field of view.
    const scale = MathUtils.degToRad(this.look.fov) / Math.max(1, this.host.clientHeight);
    this.turn((event.clientX - this.drag.x) * scale, (event.clientY - this.drag.y) * scale);
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  private readonly onPointerEnd = (event: PointerEvent) => {
    if (this.drag?.id === event.pointerId) {
      this.drag = null;
    }
  };

  private readonly onWheel = (event: WheelEvent) => {
    const picked = this.host.ownerDocument.activeElement === this.renderer?.domElement;
    if (this.view === 'exterior' || !picked) {
      return;
    }
    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : -1;
    if (this.spot()?.walkX) {
      this.walk(direction, 0.4);
    } else {
      this.zoom(direction);
    }
  };

  private readonly onContextLost = (event: Event) => {
    event.preventDefault();
    if (!this.disposed) {
      this.loading?.abort();
      this.publish({ phase: 'failed', download: null, failure: 'webgl' });
    }
  };

  private readonly resize = () => {
    if (this.disposed || !this.renderer) {
      return;
    }
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width < 1 || height < 1) {
      return;
    }
    this.renderer.setSize(width, height, false);
    this.studio?.resize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (this.view === 'exterior' && this.framed) {
      this.frameView();
    }
    this.invalidate();
  };

  private invalidate(): void {
    if (!this.disposed && this.renderer && this.frame === null) {
      this.frame = this.win.requestAnimationFrame(this.renderFrame);
    }
  }

  private readonly renderFrame = () => {
    this.frame = null;
    if (this.disposed || this.host.clientWidth < 1) {
      return;
    }
    const { motion } = this;
    if (motion) {
      const t = MathUtils.clamp((this.win.performance.now() - motion.start) / SWING_MS, 0, 1);
      const pose = swing(motion.from, motion.to, 1 - (1 - t) ** 3);
      if (t >= 1) {
        this.motion = null;
      }
      if (this.car) {
        keepOutside(pose.position, pose.target, this.car);
      }
      this.placeOutside(pose);
    }
    // The page behind the canvas is the studio wall: keep it on the line where the floor ends.
    const slope = Math.tan(Math.asin(this.camera.getWorldDirection(this.heading).y));
    const horizon = 0.5 + (0.5 * slope) / Math.tan(MathUtils.degToRad(this.camera.fov) / 2);
    this.host.style.setProperty('--pack-horizon', `${Math.round(horizon * 100)}%`);
    this.studio?.render(this.camera);
    this.framesRendered += 1;
  };
}
