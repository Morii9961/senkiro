import type { Locale, StationHubDataset, StationRouteFound } from '@senkiro/contracts';
import {
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MeshBasicMaterial,
  MOUSE,
  NeutralToneMapping,
  NoToneMapping,
  OrthographicCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { nameText, t } from '../i18n.ts';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { STATION_PALETTES, type StationTheme, zoneFill } from '../theme.ts';
import {
  type CameraPose,
  easeInOut,
  focusPose,
  homePose,
  refitPose,
  sceneExtent,
} from './camera.ts';
import { buildEdges, edgeColor } from './edges.ts';
import { buildStationInstances, type SceneLayer, type StationInstance } from './geometry.ts';
import { StationLabels } from './labels.ts';
import { architecturalMaterial, contactMaterial } from './materials.ts';
import { presentationOf } from './presentation.ts';
import { buildRoutePoints, routeMeshes, routeSegments } from './route3d.ts';

interface SceneOptions {
  onFrame?: (
    stats: Readonly<{
      drawCalls: number;
      triangles: number;
      cameraDirection: readonly [number, number, number] | null;
    }>,
  ) => void;
  onSelect?: (id: StationSelectionId | null) => void;
}

interface SceneCameraView {
  pose: CameraPose;
  homeZoom: number;
  atHome: boolean;
}

const FOCUS_MS = 320;

function createRenderer(host: HTMLElement): WebGLRenderer | null {
  if (
    !host.ownerDocument.defaultView ||
    !('WebGL2RenderingContext' in host.ownerDocument.defaultView)
  ) {
    return null;
  }
  const canvas = host.ownerDocument.createElement('canvas');
  try {
    const context = canvas.getContext('webgl2', { antialias: true });
    if (context === null) {
      return null;
    }
    const renderer = new WebGLRenderer({ canvas, context });
    if (renderer.shadowMap) {
      renderer.shadowMap.enabled = false;
    }
    return renderer;
  } catch {
    return null;
  }
}

export class StationSceneController {
  private readonly window: Window;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-60, 60, 60, -60, 0.1, 5000);
  private aspect = 1;
  private width = 0;
  private height = 0;
  private pixelRatio = 0;
  private extent: ReturnType<typeof sceneExtent> = [];
  private panBounds = new Box3();
  private homeZoom = 1;
  private readonly geometry = new BoxGeometry();
  private readonly materials = {
    architecture: architecturalMaterial(),
    glass: architecturalMaterial(true),
    contact: contactMaterial(),
  };
  private readonly edgesMaterial = new LineBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    opacity: 0.98,
    transparent: true,
    depthWrite: false,
  });
  private edges: LineSegments | null = null;
  private readonly outlineColor = new Color();
  private readonly routeOutline = new MeshBasicMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  private readonly routeDisc = new CylinderGeometry(0.48, 0.48, 0.12, 20);
  private readonly selectionMaterial = new MeshBasicMaterial({ side: BackSide, toneMapped: false });
  private selectionMesh: InstancedMesh | null = null;
  private readonly routeDim = this.routeOutline.clone();
  private readonly backdrop = new Color();
  private readonly selectedColor = new Color();
  private readonly routeAccent = new MeshBasicMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  private readonly renderer: WebGLRenderer | null;
  private readonly controls: OrbitControls | null;
  private readonly labelLayer: StationLabels | null;
  private readonly observer: ResizeObserver | null = null;
  private readonly ray = new Raycaster();
  private readonly light = new HemisphereLight('#f3f6ff', '#c9bdad', 1.6);
  private readonly key = new DirectionalLight('#fff3dd', 2.0);
  private readonly fill = new DirectionalLight('#dce6f5', 0.35);
  private readonly color = new Color();
  private dataset: StationHubDataset | null = null;
  private model: ReturnType<typeof buildStationInstances> | null = null;
  private readonly batches = new Map<
    SceneLayer,
    { mesh: InstancedMesh; parts: StationInstance[] }
  >();
  private routeBatches: InstancedMesh[] = [];
  /** Model size of one screen pixel the route meshes were built for. */
  private routePixel = 0;
  private visibleRoute: ReturnType<typeof routeSegments> = [];
  private atHome = true;
  private activeLevel: number | null = null;
  private exploded = false;
  private selection: StationSelectionId | null = null;
  private route: StationRouteFound | null = null;
  private routeOwners = new Set<StationSelectionId>();
  private focusedStep: number | undefined;
  /** True until the first frame of a dataset: only then may the selection place the camera. */
  private opening = false;
  private stepLevels: ReadonlySet<number> | null = null;
  private theme: StationTheme = 'light';
  private locale: Locale = 'ja';
  private disposed = false;
  private frame: number | null = null;
  private framesRendered = 0;
  private presses = new Map<number, Vector2>();
  private focus: {
    start: number;
    from: CameraPose;
    to: CameraPose;
  } | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: SceneOptions = {},
  ) {
    this.window = host.ownerDocument.defaultView ?? window;
    this.key.position.set(-44, 98, 48);
    this.fill.position.set(60, 40, -70);
    this.scene.add(this.light, this.key, this.fill);
    this.scene.background = new Color(STATION_PALETTES.light.background);
    this.renderer = createRenderer(host);
    if (!this.renderer) {
      this.controls = null;
      this.labelLayer = null;
      return;
    }

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);
    host.style.position = 'relative';
    this.labelLayer = new StationLabels(host);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false;
    this.controls.minZoom = 0.55;
    this.controls.maxZoom = 5;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = 1.44;
    this.controls.mouseButtons.MIDDLE = MOUSE.PAN;
    this.controls.mouseButtons.RIGHT = MOUSE.PAN;
    this.controls.addEventListener('change', this.cameraChanged);
    this.controls.addEventListener('start', this.startInteraction);
    this.controls.listenToKeyEvents(canvas);
    canvas.addEventListener('keydown', this.keyDown);
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointerup', this.pointerUp);
    canvas.addEventListener('pointercancel', this.clearPress);
    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(host);
    } else {
      this.window.addEventListener('resize', this.resize);
    }
    this.updateLabel();
    this.resize();
    this.resetView();
  }

  getState() {
    return Object.freeze({
      datasetId: this.dataset?.complex.id ?? null,
      activeLevel: this.activeLevel,
      visibleLevels: this.stepLevels
        ? [...this.stepLevels]
        : this.activeLevel === null
          ? null
          : [this.activeLevel],
      exploded: this.exploded,
      selectedId: this.selection,
      theme: this.theme,
      locale: this.locale,
      webglAvailable: this.renderer !== null && !this.disposed,
      disposed: this.disposed,
    });
  }

  getStats() {
    return Object.freeze({
      instances: this.model?.instances.length ?? 0,
      drawCalls: this.disposed ? 0 : (this.renderer?.info?.render.calls ?? 0),
      triangles: this.disposed ? 0 : (this.renderer?.info?.render.triangles ?? 0),
      cameraDirection: this.controls ? this.currentPose().direction.toArray() : null,
      framesRendered: this.framesRendered,
      framePending: this.frame !== null,
    });
  }

  setDataset(dataset: StationHubDataset): void {
    if (this.disposed || dataset === this.dataset) {
      return;
    }
    if (dataset.complex.id !== this.dataset?.complex.id) {
      this.activeLevel = null;
      this.selection = null;
      this.route = null;
      this.routeOwners.clear();
      this.stepLevels = null;
      this.focusedStep = undefined;
      this.opening = true;
    }
    this.dataset = dataset;
    this.updateLabel();
    this.rebuild();
    this.resetView();
  }

  /** Level ordinal shared by operators on the same storey. Null shows all storeys. */
  setActiveLevel(ordinal: number | null): void {
    if (this.disposed || this.activeLevel === ordinal) {
      return;
    }
    this.activeLevel = ordinal;
    this.stepLevels = null;
    this.focusedStep = undefined;
    this.rebuild();
    this.refit();
  }

  setExploded(exploded: boolean): void {
    if (this.disposed || this.exploded === exploded) {
      return;
    }
    this.exploded = exploded;
    this.rebuild();
    this.refit();
  }

  setSelection(id: StationSelectionId | null): void {
    if (this.disposed || this.selection === id) {
      return;
    }
    this.selection = id;
    this.paint();
    if (this.openingExtent()) {
      this.refit();
    }
  }

  setRoute(route: StationRouteFound | null): void {
    if (this.disposed || this.route === route) {
      return;
    }
    this.route = route;
    this.routeOwners = new Set(
      route?.steps.flatMap(({ fromPlaceId, toPlaceId, linkId }) => [
        fromPlaceId,
        toPlaceId,
        linkId,
      ]),
    );
    if (this.stepLevels) {
      this.focusStep(null);
    } else {
      this.rebuildRoute();
      this.paint();
    }
  }

  focusStep(index: number | null): void {
    if (!this.dataset || this.disposed || (index ?? undefined) === this.focusedStep) {
      return;
    }
    if (index === null) {
      this.focusedStep = undefined;
      this.stepLevels = null;
      this.rebuild();
      this.refit();
      return;
    }
    const step = this.route?.steps.find((candidate) => candidate.index === index);
    if (!step) {
      return;
    }
    const ids = new Set([step.fromPlaceId, step.toPlaceId]);
    const stops = new Set(
      this.dataset.places.filter(({ id }) => ids.has(id)).map(({ levelId }) => levelId),
    );
    this.focusedStep = index;
    this.stepLevels = new Set(
      this.dataset.levels.filter(({ id }) => stops.has(id)).map(({ ordinal }) => ordinal),
    );
    this.rebuild();
    this.atHome = false;
    const segment = this.visibleRoute.filter(([, end]) => end.leg === index);
    const box = new Box3().setFromPoints(
      segment.flatMap((points) => points.map(({ x, y, z }) => new Vector3(x, y, z))),
    );
    if (!box.isEmpty()) {
      this.transition(focusPose(box, this.aspect, this.currentPose(), true));
    }
  }

  setTheme(theme: StationTheme): void {
    if (this.disposed || this.theme === theme) {
      return;
    }
    this.theme = theme;
    this.scene.background = new Color(STATION_PALETTES[theme].background);
    const dark = theme === 'dark';
    this.light.color.set(dark ? '#ffffff' : '#f3f6ff');
    this.light.groundColor.set(dark ? '#8f959e' : '#c9bdad');
    this.light.intensity = dark ? 2.1 : 1.6;
    this.key.color.set(dark ? '#fff7ec' : '#fff3dd');
    this.key.intensity = dark ? 2.1 : 2.0;
    this.fill.intensity = dark ? 0.4 : 0.35;
    this.materials.contact.opacity = dark ? 1.45 : 1;
    if (this.renderer) {
      this.renderer.toneMapping = dark ? NeutralToneMapping : NoToneMapping;
      this.renderer.toneMappingExposure = dark ? 1.06 : 1;
    }
    this.paint();
  }

  setLocale(locale: Locale): void {
    if (this.disposed || this.locale === locale) {
      return;
    }
    this.locale = locale;
    this.updateLabel();
    this.invalidate();
  }

  focusPlace(id: StationSelectionId): void {
    const anchor = this.model?.anchors.get(id);
    const controls = this.controls;
    if (!anchor || !controls || this.disposed) {
      return;
    }
    this.atHome = false;
    const box = new Box3().setFromPoints([anchor]);
    this.transition(focusPose(box, this.aspect, this.currentPose()));
  }

  /** A hub opened at one of its smaller stations starts on that station, not on the whole. */
  private openingExtent() {
    const dataset = this.dataset;
    if (!this.opening || !dataset) {
      return null;
    }
    const near = new Set<string>(presentationOf(dataset).openOnStations);
    const inside = (place: StationHubDataset['places'][number]) =>
      place.stationId !== null && near.has(place.stationId);
    const picked = dataset.places.find(({ id }) => id === this.selection);
    if (!picked || !inside(picked)) {
      return null;
    }
    const places = dataset.places.filter(inside);
    const extent = sceneExtent(
      { ...dataset, places },
      { activeLevel: this.activeLevel, exploded: this.exploded },
    );
    return extent.length ? extent : null;
  }

  zoomBy(factor: number): void {
    if (this.disposed || !this.controls) {
      return;
    }
    this.startInteraction();
    this.camera.zoom = Math.min(5, Math.max(0.55, this.camera.zoom * factor));
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.invalidate();
  }

  captureView(): SceneCameraView | null {
    return this.controls
      ? { pose: this.currentPose(), homeZoom: this.homeZoom, atHome: this.atHome }
      : null;
  }

  restoreView({ pose, homeZoom, atHome }: SceneCameraView): void {
    this.cancelFocus();
    this.atHome = false;
    this.resize();
    // Apply the saved pose verbatim, including a target from a focused route step.
    this.atHome = true;
    this.applyPose(pose);
    this.atHome = atHome;
    this.homeZoom = homeZoom;
    this.invalidate();
  }

  resetView(): void {
    if (!this.controls || !this.dataset || this.disposed) {
      return;
    }
    this.cancelFocus();
    this.atHome = true;
    const next = homePose(
      this.dataset,
      { activeLevel: this.stepLevels ?? this.activeLevel, exploded: this.exploded },
      this.aspect,
    );
    this.homeZoom = next.zoom;
    this.applyPose(next);
    this.invalidate();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.frame !== null) {
      this.window.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.cancelFocus();
    this.observer?.disconnect();
    this.window.removeEventListener('resize', this.resize);
    this.controls?.removeEventListener('change', this.cameraChanged);
    this.controls?.removeEventListener('start', this.startInteraction);
    this.controls?.dispose();
    const canvas = this.renderer?.domElement;
    canvas?.removeEventListener('keydown', this.keyDown);
    canvas?.removeEventListener('pointerdown', this.pointerDown);
    canvas?.removeEventListener('pointerup', this.pointerUp);
    canvas?.removeEventListener('pointercancel', this.clearPress);
    this.presses.clear();
    this.clearMeshes();
    this.scene.clear();
    this.geometry.dispose();
    for (const material of Object.values(this.materials)) {
      material.dispose();
    }
    this.routeOutline.dispose();
    this.edgesMaterial.dispose();
    this.routeAccent.dispose();
    this.routeDim.dispose();
    this.selectionMaterial.dispose();
    this.routeDisc.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    canvas?.remove();
    this.labelLayer?.dispose();
    this.dataset = null;
    this.model = null;
    this.route = null;
    this.selection = null;
  }

  private updateLabel(): void {
    if (this.renderer) {
      const name = this.dataset && nameText(this.dataset.complex.names, this.locale);
      this.renderer.domElement.setAttribute(
        'aria-label',
        [name, t(this.locale, 'view3d')].filter(Boolean).join(' · '),
      );
    }
  }

  private clearMeshes(): void {
    for (const { mesh } of this.batches.values()) {
      this.scene.remove(mesh);
      mesh.dispose();
      if (mesh.geometry !== this.geometry) {
        mesh.geometry.dispose();
      }
    }
    this.batches.clear();
    this.clearSelection();
    if (this.edges) {
      this.scene.remove(this.edges);
      this.edges.geometry.dispose();
      this.edges = null;
    }
    this.clearRoute();
  }

  private clearSelection(): void {
    if (this.selectionMesh) {
      this.scene.remove(this.selectionMesh);
      this.selectionMesh.dispose();
      this.selectionMesh = null;
    }
  }

  private clearRoute(): void {
    for (const mesh of this.routeBatches) {
      this.scene.remove(mesh);
      mesh.dispose();
    }
    this.routeBatches = [];
    this.visibleRoute = [];
  }

  private rebuildRoute(): void {
    this.clearRoute();
    this.routePixel = this.pixelSize();
    if (this.renderer && this.dataset && this.route) {
      const active =
        this.stepLevels ?? (this.activeLevel === null ? null : new Set([this.activeLevel]));
      const points = buildRoutePoints(this.dataset, this.route, active === null && this.exploded);
      const activeLevels =
        active === null
          ? undefined
          : new Set(
              this.dataset.levels.filter(({ ordinal }) => active.has(ordinal)).map(({ id }) => id),
            );
      this.visibleRoute = routeSegments(points, activeLevels);
      this.routeBatches = routeMeshes(
        points,
        this.visibleRoute,
        { box: this.geometry, disc: this.routeDisc },
        { halo: this.routeOutline, accent: this.routeAccent, dim: this.routeDim },
        activeLevels,
        this.focusedStep,
        this.routePixel,
      );
      for (const mesh of this.routeBatches) {
        this.scene.add(mesh);
      }
    }
  }

  private rebuild(): void {
    if (!this.dataset) {
      return;
    }
    this.clearMeshes();
    this.model = buildStationInstances(
      this.dataset,
      this.stepLevels ?? this.activeLevel,
      this.exploded,
    );
    this.extent = sceneExtent(this.dataset, {
      activeLevel: this.stepLevels ?? this.activeLevel,
      exploded: this.exploded,
    });
    this.panBounds = new Box3().setFromPoints(this.extent);
    if (this.renderer) {
      const layers = ['architecture', 'contact', 'glass'] as const;
      for (const [layerIndex, layer] of layers.entries()) {
        const parts = this.model.instances.filter((part) => part.layer === layer);
        if (parts.length === 0) {
          continue;
        }
        const shaded = layer === 'architecture' || layer === 'glass';
        const geometry = shaded ? this.geometry.clone() : this.geometry;
        if (shaded) {
          geometry.setAttribute(
            'ambientOcclusion',
            new InstancedBufferAttribute(
              Float32Array.from(parts, ({ role }) =>
                role === 'deck' ? 0.62 : role === 'pilaster' ? 0.75 : 0.8,
              ),
              1,
            ),
          );
          geometry.setAttribute(
            'finish',
            new InstancedBufferAttribute(
              Float32Array.from(parts, ({ finish }) => finish),
              1,
            ),
          );
        }
        const mesh = new InstancedMesh(geometry, this.materials[layer], parts.length);
        mesh.name = layer;
        mesh.renderOrder = layerIndex;
        for (const [index, instance] of parts.entries()) {
          mesh.setMatrixAt(index, instance.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        this.batches.set(layer, { mesh, parts });
        this.scene.add(mesh);
        if (layer === 'architecture') {
          this.edges = new LineSegments(
            buildEdges(parts.map(({ matrix }) => matrix)),
            this.edgesMaterial,
          );
          this.edges.renderOrder = 5;
          this.scene.add(this.edges);
        }
      }
      this.rebuildRoute();
    }
    this.paint();
  }

  private paint(): void {
    const palette = STATION_PALETTES[this.theme];
    this.outlineColor.set(palette.outline);
    this.backdrop.set(palette.background);
    this.selectedColor.set(palette.selection);
    this.clearSelection();
    const highlight = [];
    for (const [layer, { mesh, parts }] of this.batches) {
      for (const [index, part] of parts.entries()) {
        const color =
          (part.tone === 'paid' || part.tone === 'platform') && part.fareZone
            ? zoneFill(palette, part.fareZone, part.tone === 'platform')
            : palette[part.tone];
        this.color.set(color);
        if (layer === 'architecture' && part.owner === this.selection) {
          this.color.lerp(this.selectedColor, 0.55);
          if (part.role === 'deck') {
            highlight.push(part.matrix);
          }
        } else if (
          this.routeOwners.size &&
          !this.routeOwners.has(part.owner) &&
          layer !== 'contact'
        ) {
          this.color.lerp(this.backdrop, 0.3);
        }
        mesh.setColorAt(index, this.color);
        if (layer === 'architecture' && this.edges) {
          edgeColor(this.edges.geometry, index, this.color.lerp(this.outlineColor, 0.3));
        }
      }
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }
    if (highlight.length) {
      this.selectionMaterial.color.copy(this.selectedColor);
      const outline = new InstancedMesh(this.geometry, this.selectionMaterial, highlight.length);
      const scale = new Vector3(1.03, 1.03, 1.03);
      for (const [index, matrix] of highlight.entries()) {
        outline.setMatrixAt(index, matrix.clone().scale(scale));
      }
      outline.name = 'selection outline';
      outline.computeBoundingSphere();
      this.scene.add(outline);
      this.selectionMesh = outline;
    }
    this.routeOutline.color.set(palette.routeHalo);
    this.routeAccent.color.set(palette.route);
    this.routeDim.color.set(palette.routeDim);
    this.invalidate();
  }

  private readonly resize = () => {
    if (!this.renderer || this.disposed) {
      return;
    }
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const ratio = Math.min(this.window.devicePixelRatio, 2);
    if (width === this.width && height === this.height && ratio === this.pixelRatio) {
      return;
    }
    this.width = width;
    this.height = height;
    this.aspect = width / height;
    this.updateLens(this.camera.top - this.camera.bottom);
    if (ratio !== this.pixelRatio) {
      this.pixelRatio = ratio;
      this.renderer.setPixelRatio(ratio);
    }
    this.renderer.setSize(width, height, false);
    if (this.atHome) {
      this.resetView();
    }
    this.invalidate();
  };

  private readonly invalidate = () => {
    if (this.disposed || !this.renderer || this.frame !== null) {
      return;
    }
    this.frame = this.window.requestAnimationFrame(this.draw);
  };

  private readonly draw = (now: number) => {
    if (!this.renderer || !this.controls || this.disposed) {
      this.frame = null;
      return;
    }
    if (this.focus) {
      const { from, to, start } = this.focus;
      const progress = Math.max(0, Math.min(1, (now - start) / FOCUS_MS));
      const eased = easeInOut(progress);
      this.applyPose({
        target: from.target.clone().lerp(to.target, eased),
        direction: to.direction,
        zoom: from.zoom + (to.zoom - from.zoom) * eased,
        span: from.span + (to.span - from.span) * eased,
      });
      if (progress === 1) {
        this.focus = null;
      }
    }
    // Keep the route at least a few pixels wide: rebuild it when the zoom has moved on.
    const pixel = this.pixelSize();
    if (this.route && Math.abs(pixel - this.routePixel) > this.routePixel * 0.1) {
      this.rebuildRoute();
    }
    this.renderer.render(this.scene, this.camera);
    if (this.dataset && this.model) {
      this.labelLayer?.update(
        {
          dataset: this.dataset,
          anchors: this.model.anchors,
          extent: this.extent,
          step: this.focusedStep,
          singleLevel: this.stepLevels ? this.stepLevels.size === 1 : this.activeLevel !== null,
          selection: this.selection,
          route: this.route,
          routeSegments: this.visibleRoute,
          locale: this.locale,
          theme: this.theme,
        },
        this.camera,
        this.camera.zoom / this.homeZoom,
      );
    }
    this.framesRendered += 1;
    this.opening = false;
    this.frame = null;
    this.options.onFrame?.(this.getStats());
    if (this.focus) {
      this.invalidate();
    }
  };

  private currentPose(): CameraPose {
    const target = this.controls?.target.clone() ?? this.camera.position.clone();
    return {
      target,
      direction: this.camera.position.clone().sub(target).normalize(),
      span: this.camera.top - this.camera.bottom,
      zoom: this.camera.zoom,
    };
  }

  private pixelSize() {
    return (
      (this.camera.top - this.camera.bottom) /
      (Math.max(this.camera.zoom, 1e-6) * Math.max(1, this.host.clientHeight))
    );
  }

  private updateLens(span: number) {
    this.camera.top = span / 2;
    this.camera.bottom = -this.camera.top;
    this.camera.right = this.camera.top * this.aspect;
    this.camera.left = -this.camera.right;
    this.camera.updateProjectionMatrix();
  }

  private applyPose(pose: CameraPose) {
    if (this.controls) {
      this.controls.target.copy(pose.target);
      this.camera.position.copy(pose.target).addScaledVector(pose.direction, 1000);
      this.camera.zoom = pose.zoom;
      this.updateLens(pose.span);
      this.controls.update();
    }
  }

  private transition(next: CameraPose) {
    if (this.window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      this.cancelFocus();
      this.applyPose(next);
    } else {
      this.focus = { start: this.window.performance.now(), from: this.currentPose(), to: next };
    }
    this.invalidate();
  }

  private refit() {
    if (!this.controls || !this.dataset) {
      return;
    }
    const opening = this.openingExtent();
    if (opening) {
      this.atHome = false;
    }
    const next = refitPose(this.currentPose(), opening ?? this.extent, this.aspect);
    this.homeZoom = next.zoom;
    // Also move synchronously until the first frame, before the initial layout is visible.
    if (this.framesRendered === 0) {
      this.applyPose(next);
    } else {
      this.transition(next);
    }
  }

  private readonly cameraChanged = () => {
    const target = this.controls?.target;
    if (target && !this.atHome && !this.focus && !this.panBounds.isEmpty()) {
      const limited = this.panBounds.clampPoint(target, target.clone());
      this.camera.position.add(limited.clone().sub(target));
      target.copy(limited);
    }
    this.invalidate();
  };

  private readonly keyDown = (event: KeyboardEvent) => {
    if (event.key.startsWith('Arrow')) {
      this.startInteraction();
      this.cameraChanged();
    }
    if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault();
      this.zoomBy(event.key === '-' ? 0.9 : 1.12);
    }
  };

  private readonly startInteraction = () => {
    this.atHome = false;
    this.cancelFocus();
  };

  private readonly cancelFocus = () => {
    this.focus = null;
  };

  private readonly pointerDown = (event: PointerEvent) => {
    if (event.button === 0 && event.isPrimary) {
      this.presses.set(event.pointerId, new Vector2(event.clientX, event.clientY));
    } else {
      this.presses.clear();
    }
  };

  private readonly clearPress = (event: PointerEvent) => {
    this.presses.delete(event.pointerId);
  };

  private readonly pointerUp = (event: PointerEvent) => {
    const press = this.presses.get(event.pointerId);
    this.clearPress(event);
    const bounds = this.renderer?.domElement.getBoundingClientRect();
    if (
      !press ||
      Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5 ||
      !bounds?.width ||
      !bounds.height
    ) {
      return;
    }
    const cursor = new Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(cursor, this.camera);
    const batch = this.batches.get('architecture');
    const instance = batch && this.ray.intersectObject(batch.mesh, false)[0]?.instanceId;
    this.options.onSelect?.(
      typeof instance === 'number' ? (batch?.parts[instance]?.owner ?? null) : null,
    );
  };
}
