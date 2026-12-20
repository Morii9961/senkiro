import type * as THREE from 'three';

import type { GpuResourceCounts, SceneEngineEvent } from '../types.ts';

export interface DisposableHandle {
  dispose(): void;
}

export interface TimerQueryHandle {
  readonly query: WebGLQuery;
  readonly gl: Pick<WebGL2RenderingContext, 'deleteQuery'>;
}

export interface DomEventTargetLike {
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

interface RegisteredListener {
  readonly target: DomEventTargetLike;
  readonly type: string;
  readonly listener: EventListenerOrEventListenerObject;
}

/**
 * Tracks all GPU allocations, TimerQueries, DOM event listeners, and in-flight abort handles
 * so exit / dispose() deterministically releases every resource back to exact 0.
 */
export class GpuResourceRegistry {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly renderTargets = new Set<THREE.WebGLRenderTarget>();
  private readonly timerQueries = new Set<TimerQueryHandle>();
  private readonly domListeners = new Set<RegisteredListener>();
  private readonly inFlightCancels = new Map<string, () => void>();

  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  untrackAndDisposeGeometry(geometry: THREE.BufferGeometry): void {
    this.geometries.delete(geometry);
    geometry.dispose();
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  untrackAndDisposeMaterial(material: THREE.Material): void {
    this.materials.delete(material);
    material.dispose();
  }

  trackTexture<T extends THREE.Texture>(texture: T): T {
    this.textures.add(texture);
    return texture;
  }

  untrackAndDisposeTexture(texture: THREE.Texture): void {
    this.textures.delete(texture);
    texture.dispose();
  }

  trackRenderTarget<T extends THREE.WebGLRenderTarget>(target: T): T {
    this.renderTargets.add(target);
    return target;
  }

  untrackAndDisposeRenderTarget(target: THREE.WebGLRenderTarget): void {
    this.renderTargets.delete(target);
    target.dispose();
  }

  trackTimerQuery(handle: TimerQueryHandle): TimerQueryHandle {
    this.timerQueries.add(handle);
    return handle;
  }

  releaseTimerQuery(handle: TimerQueryHandle): void {
    if (this.timerQueries.delete(handle)) {
      handle.gl.deleteQuery(handle.query);
    }
  }

  trackDomListener(
    target: DomEventTargetLike,
    type: string,
    listener: EventListenerOrEventListenerObject,
  ): () => void {
    target.addEventListener(type, listener);
    const entry: RegisteredListener = { target, type, listener };
    this.domListeners.add(entry);
    return () => {
      if (this.domListeners.delete(entry)) {
        target.removeEventListener(type, listener);
      }
    };
  }

  trackInFlightJob(jobId: string, cancel: () => void): () => void {
    this.inFlightCancels.set(jobId, cancel);
    return () => {
      this.inFlightCancels.delete(jobId);
    };
  }

  trackObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const meshLike = obj as Partial<THREE.Mesh>;
      if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
        this.geometries.add(meshLike.geometry);
      }
      if (meshLike.material) {
        const mats = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
        for (const mat of mats) {
          this.materials.add(mat);
          this.trackMaterialTextures(mat);
        }
      }
    });
  }

  private trackMaterialTextures(material: THREE.Material): void {
    const record = material as unknown as Record<string, unknown>;
    const textureKeys = [
      'map',
      'alphaMap',
      'aoMap',
      'bumpMap',
      'displacementMap',
      'emissiveMap',
      'envMap',
      'lightMap',
      'metalnessMap',
      'normalMap',
      'roughnessMap',
    ] as const;
    for (const key of textureKeys) {
      const candidate = record[key];
      if (
        typeof candidate === 'object' &&
        candidate !== null &&
        'isTexture' in candidate &&
        (candidate as { isTexture?: unknown }).isTexture === true
      ) {
        this.textures.add(candidate as THREE.Texture);
      }
    }
  }

  getCounts(): GpuResourceCounts {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
      renderTargets: this.renderTargets.size,
      timerQueries: this.timerQueries.size,
      domListeners: this.domListeners.size,
      inFlightJobs: this.inFlightCancels.size,
    };
  }

  measureGeometryCpuBytes(): number {
    const seenBuffers = new Set<ArrayBufferLike>();
    let total = 0;

    const addBuffer = (array: ArrayLike<number> | undefined) => {
      if (!array || !ArrayBuffer.isView(array)) {
        return;
      }
      const backing = array.buffer;
      if (!seenBuffers.has(backing)) {
        seenBuffers.add(backing);
        total += backing.byteLength;
      }
    };

    for (const geom of this.geometries) {
      for (const attr of Object.values(geom.attributes)) {
        addBuffer(attr.array);
      }
      if (geom.index) {
        addBuffer(geom.index.array);
      }
    }
    return total;
  }

  estimateGpuMemoryBytes(): number {
    let total = this.measureGeometryCpuBytes();
    for (const tex of this.textures) {
      const img = tex.image as { width?: number; height?: number } | undefined;
      const w = img?.width ?? 256;
      const h = img?.height ?? 256;
      // RGBA8 with mip chain (~1.33x)
      total += Math.ceil(w * h * 4 * (tex.generateMipmaps ? 1.333 : 1));
    }
    for (const rt of this.renderTargets) {
      // RGBA16F / depth estimate (~12 bytes/pixel)
      total += rt.width * rt.height * 12;
    }
    return total;
  }

  disposeAll(): void {
    for (const cancel of this.inFlightCancels.values()) {
      cancel();
    }
    this.inFlightCancels.clear();

    for (const entry of this.domListeners) {
      entry.target.removeEventListener(entry.type, entry.listener);
    }
    this.domListeners.clear();

    for (const handle of this.timerQueries) {
      handle.gl.deleteQuery(handle.query);
    }
    this.timerQueries.clear();

    for (const rt of this.renderTargets) {
      rt.dispose();
    }
    this.renderTargets.clear();

    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.clear();

    for (const mat of this.materials) {
      mat.dispose();
    }
    this.materials.clear();

    for (const geom of this.geometries) {
      geom.dispose();
    }
    this.geometries.clear();
  }
}

export interface ContextLossCallbacks {
  readonly onEmit: (event: SceneEngineEvent) => void;
  readonly onSuspend?: () => void;
  readonly onRestore?: () => void;
  readonly now?: () => number;
}

export function attachContextLossHandlers(
  canvas: DomEventTargetLike,
  registry: GpuResourceRegistry,
  callbacks: ContextLossCallbacks,
): () => void {
  const now = callbacks.now ?? (() => Date.now());
  const onLost: EventListener = (event) => {
    if (typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    callbacks.onSuspend?.();
    callbacks.onEmit({ type: 'context_lost', timestampMs: now() });
  };

  const onRestored: EventListener = () => {
    callbacks.onRestore?.();
    callbacks.onEmit({ type: 'context_restored', timestampMs: now() });
  };

  const unsubLost = registry.trackDomListener(canvas, 'webglcontextlost', onLost);
  const unsubRestored = registry.trackDomListener(canvas, 'webglcontextrestored', onRestored);

  return () => {
    unsubLost();
    unsubRestored();
  };
}
