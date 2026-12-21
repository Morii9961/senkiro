import type * as THREE from 'three';

import type { DisposableHandle, GpuResourceCounts, WebGL2Capabilities } from '../types.ts';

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

export function isZeroGpuResourceCounts(counts: GpuResourceCounts): boolean {
  return (
    counts.geometries === 0 &&
    counts.materials === 0 &&
    counts.textures === 0 &&
    counts.renderTargets === 0 &&
    counts.disposables === 0 &&
    counts.timerQueries === 0 &&
    counts.domListeners === 0 &&
    counts.inFlightJobs === 0
  );
}

/**
 * Probes WebGL2 hardware limits and float/half-float extensions needed by DataArrayTexture,
 * Data3DTexture GI volumes, and HDR post-processing.
 */
export function detectWebGL2Capabilities(
  gl: WebGL2RenderingContext | WebGLRenderingContext | null,
): WebGL2Capabilities {
  if (!gl) {
    return {
      webgl2Supported: false,
      floatRenderTargetSupported: false,
      halfFloatLinearSupported: false,
      maxTextureSize: 2048,
      maxArrayTextureLayers: 0,
      max3DTextureSize: 0,
      maxAnisotropy: 1,
    };
  }

  const isWebGL2 =
    typeof (gl as WebGL2RenderingContext).texStorage3D === 'function' ||
    typeof (gl as WebGL2RenderingContext).texImage3D === 'function';

  const colorBufferFloat =
    Boolean(gl.getExtension('EXT_color_buffer_float')) ||
    Boolean(gl.getExtension('EXT_color_buffer_half_float'));
  const halfFloatLinear = isWebGL2 || Boolean(gl.getExtension('OES_texture_half_float_linear'));

  const maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048;
  const maxArrayTextureLayers = isWebGL2
    ? Number(gl.getParameter((gl as WebGL2RenderingContext).MAX_ARRAY_TEXTURE_LAYERS)) || 256
    : 0;
  const max3DTextureSize = isWebGL2
    ? Number(gl.getParameter((gl as WebGL2RenderingContext).MAX_3D_TEXTURE_SIZE)) || 256
    : 0;

  const anisoExt =
    gl.getExtension('EXT_texture_filter_anisotropic') ??
    gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const maxAnisotropy =
    anisoExt && typeof anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT === 'number'
      ? Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1
      : 1;

  return {
    webgl2Supported: isWebGL2,
    floatRenderTargetSupported: colorBufferFloat,
    halfFloatLinearSupported: halfFloatLinear,
    maxTextureSize,
    maxArrayTextureLayers,
    max3DTextureSize,
    maxAnisotropy,
  };
}

/**
 * Deterministic GPU resource registry tracking every geometry, material, texture (2D, DataArray,
 * Data3D, Cube), render target, PMREM/composer disposable, timer query, DOM listener, and abortable
 * job so 10× mount/unmount cycles release every allocation back to exact 0.
 */
export class GpuResourceRegistry {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly renderTargets = new Set<THREE.WebGLRenderTarget>();
  private readonly disposables = new Set<DisposableHandle>();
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

  trackDisposable<T extends DisposableHandle>(handle: T): T {
    this.disposables.add(handle);
    return handle;
  }

  untrackAndDispose(handle: DisposableHandle): void {
    this.disposables.delete(handle);
    handle.dispose();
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
      disposables: this.disposables.size,
      timerQueries: this.timerQueries.size,
      domListeners: this.domListeners.size,
      inFlightJobs: this.inFlightCancels.size,
    };
  }

  disposeAll(): GpuResourceCounts {
    for (const cancel of this.inFlightCancels.values()) {
      cancel();
    }
    this.inFlightCancels.clear();

    for (const listener of this.domListeners) {
      listener.target.removeEventListener(listener.type, listener.listener);
    }
    this.domListeners.clear();

    for (const query of this.timerQueries) {
      query.gl.deleteQuery(query.query);
    }
    this.timerQueries.clear();

    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables.clear();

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

    return this.getCounts();
  }
}
