/**
 * Core renderer configuration types shared across materials, shaders, lighting and post-processing.
 * 100% city-agnostic: no city identifiers, coordinates or regional assumptions live here.
 */

export type QualityTier = 'high' | 'default' | 'compat';

export interface WebGL2Capabilities {
  readonly webgl2Supported: boolean;
  readonly floatRenderTargetSupported: boolean;
  readonly halfFloatLinearSupported: boolean;
  readonly maxTextureSize: number;
  readonly maxArrayTextureLayers: number;
  readonly max3DTextureSize: number;
  readonly maxAnisotropy: number;
}

export interface GpuResourceCounts {
  readonly geometries: number;
  readonly materials: number;
  readonly textures: number;
  readonly renderTargets: number;
  readonly disposables: number;
  readonly timerQueries: number;
  readonly domListeners: number;
  readonly inFlightJobs: number;
}

export interface DisposableHandle {
  dispose(): void;
}
