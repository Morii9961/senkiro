import type { LocalMetricPosition, RailSceneCamera } from '@senkiro/contracts';

export const QUALITY_TIERS = ['compat', 'default', 'high'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const LIGHTING_PRESETS = ['noon', 'sunset', 'blue_hour', 'night'] as const;
export type LightingPresetId = (typeof LIGHTING_PRESETS)[number];

export const SCENE_CAMERA_PRESETS = [
  'forward',
  'side_window',
  'platform_side',
  'k0_overview',
] as const;
export type SceneCameraPreset = RailSceneCamera | 'k0_overview';

export type SideWindowSide = 'left' | 'right';

export type TextureFallbackMode = 'compressed' | 'fallback_rgba8_512';

export interface WebGL2Capabilities {
  readonly webgl2Supported: boolean;
  readonly maxAnisotropy: number;
  readonly bptcSupported: boolean;
  readonly rgtcSupported: boolean;
  readonly etc2Supported: boolean;
  readonly astcSupported: boolean;
  readonly timerQuerySupported: boolean;
  readonly floatRenderTargetSupported: boolean;
  readonly textureFallbackMode: TextureFallbackMode;
  readonly maxFallbackTextureSize: number;
  readonly renderer: string | null;
  readonly vendor: string | null;
}

export interface GpuResourceCounts {
  readonly geometries: number;
  readonly materials: number;
  readonly textures: number;
  readonly renderTargets: number;
  readonly timerQueries: number;
  readonly domListeners: number;
  readonly inFlightJobs: number;
}

export type DegradationStep =
  | 'shed_optional_props'
  | 'shed_distant_high_res'
  | 'shed_clouds'
  | 'shed_reflections';

export type SceneEngineEvent =
  | { readonly type: 'webgl2_unavailable'; readonly reason: string }
  | { readonly type: 'context_lost'; readonly timestampMs: number }
  | { readonly type: 'context_restored'; readonly timestampMs: number }
  | {
      readonly type: 'asset_load_degraded';
      readonly assetId: string;
      readonly reason: string;
      readonly statusCode?: number;
      readonly fallbackApplied: string;
    }
  | {
      readonly type: 'tile_budget_degraded';
      readonly activeSteps: readonly DegradationStep[];
      readonly estimatedGpuBytes: number;
    }
  | { readonly type: 'quality_changed'; readonly tier: QualityTier }
  | {
      readonly type: 'camera_changed';
      readonly preset: SceneCameraPreset;
      readonly sideWindowSide: SideWindowSide;
    };

export type SceneEngineEventListener = (event: SceneEngineEvent) => void;

export interface TileDescriptor {
  readonly tileId: string;
  readonly ix: number;
  readonly iz: number;
  readonly contentHash: string;
  readonly center: LocalMetricPosition;
  readonly radiusM: number;
  readonly isStationZone?: boolean;
  readonly estimatedGpuBytes?: number;
  readonly url?: string;
}
