import type { WorldAdapterSourceKind } from '../adapters/world-adapters.ts';
import type { CameraSnapshot } from '../camera/camera-rig.ts';
import type { SolarEphemerisResult } from '../lighting/solar-ephemeris.ts';
import type {
  GpuResourceCounts,
  LightingPresetId,
  QualityTier,
  SceneCameraPreset,
  SideWindowSide,
  WebGL2Capabilities,
} from '../types.ts';

export interface PercentileStats {
  readonly count: number;
  readonly p50: number;
  readonly p95: number;
  readonly p99: number;
  readonly max: number;
}

export interface DeterministicRegressionConfig {
  readonly scriptTimeMs?: number;
  readonly checkpointName?: string;
  readonly lightingPreset?: LightingPresetId;
  readonly jstIso?: string;
  readonly randomSeed?: number;
  readonly cameraPreset?: SceneCameraPreset;
  readonly sideWindowSide?: SideWindowSide;
  readonly qualityTier?: QualityTier;
  readonly width?: number;
  readonly height?: number;
  readonly dpr?: number;
}

export interface RenderTelemetryStats {
  readonly deterministicLocked: boolean;
  readonly scriptTimeMs: number;
  readonly arcSM: number;
  readonly speedMps: number;
  readonly randomSeed: number;
  readonly qualityTier: QualityTier;
  readonly resolution: { readonly width: number; readonly height: number; readonly dpr: number };
  readonly drawCalls: number;
  readonly triangles: number;
  readonly shadowDrawCalls: number;
  readonly cpuBackingBytes: number;
  readonly gpuMemoryEstimateBytes: number;
  readonly cpuFrameMs: PercentileStats | null;
  /** Real EXT_disjoint_timer_query_webgl2 stats; explicitly null when disjoint or unavailable. */
  readonly gpuTimerQueryMs: PercentileStats | null;
  readonly gpuTimerDisjoint: boolean;
  readonly solar: SolarEphemerisResult;
  readonly camera: CameraSnapshot;
  readonly exposure: number;
  readonly canopyFactor: number;
  readonly canopyFillActiveCount: number;
  readonly canopyFillPeakIntensity: number;
  readonly doorSyncAllowed: boolean;
  readonly doorFraction: number;
  readonly cabinMounted: boolean;
  readonly railSourceKind: WorldAdapterSourceKind;
  readonly citySourceKind: WorldAdapterSourceKind;
  readonly totalStreetLamps: number;
  readonly activeTileIds: readonly string[];
  readonly staleDroppedCount: number;
  readonly resourceCounts: GpuResourceCounts;
  readonly capabilities: WebGL2Capabilities;
}

export interface RailSceneRegressionHook {
  applyDeterministicState(config: DeterministicRegressionConfig): RenderTelemetryStats;
  unlockDeterministicMode(): void;
  recordCpuFrameSample(durationMs: number): void;
  recordGpuTimerSample(durationMs: number | null, disjoint?: boolean): void;
  resetTelemetrySamples(): void;
  getTelemetry(): RenderTelemetryStats;
}

/**
 * Exact empirical quantile calculation (linear interpolation).
 * Never substitutes 1000 / averageFps for real percentiles (technical-research §10.3).
 */
export function computePercentiles(samples: readonly number[]): PercentileStats | null {
  const valid = samples.filter((v) => Number.isFinite(v) && v >= 0);
  if (valid.length === 0) {
    return null;
  }
  const sorted = [...valid].sort((a, b) => a - b);
  const quantile = (q: number): number => {
    if (sorted.length === 1) {
      return sorted[0] ?? 0;
    }
    const pos = q * (sorted.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const weight = pos - lo;
    const a = sorted[lo] ?? 0;
    const b = sorted[hi] ?? a;
    return a + (b - a) * weight;
  };

  return {
    count: sorted.length,
    p50: quantile(0.5),
    p95: quantile(0.95),
    p99: quantile(0.99),
    max: sorted[sorted.length - 1] ?? 0,
  };
}

export class TelemetryCollector {
  private readonly cpuSamples: number[] = [];
  private readonly gpuSamples: number[] = [];
  private gpuDisjoint = false;

  recordCpuSample(ms: number): void {
    if (Number.isFinite(ms) && ms >= 0) {
      this.cpuSamples.push(ms);
    }
  }

  recordGpuSample(ms: number | null, disjoint = false): void {
    if (disjoint) {
      this.gpuDisjoint = true;
      return;
    }
    if (ms !== null && Number.isFinite(ms) && ms >= 0) {
      this.gpuSamples.push(ms);
    }
  }

  reset(): void {
    this.cpuSamples.length = 0;
    this.gpuSamples.length = 0;
    this.gpuDisjoint = false;
  }

  getCpuStats(): PercentileStats | null {
    return computePercentiles(this.cpuSamples);
  }

  getGpuStats(timerQuerySupported: boolean): {
    readonly stats: PercentileStats | null;
    readonly disjoint: boolean;
  } {
    if (!timerQuerySupported || this.gpuDisjoint || this.gpuSamples.length === 0) {
      return { stats: null, disjoint: this.gpuDisjoint };
    }
    return { stats: computePercentiles(this.gpuSamples), disjoint: false };
  }
}
