/**
 * Log2 Asymmetric Human-Eye Auto-Exposure (`tauDarkToBright ~ 0.365 s`, `tauBrightToDark ~ 0.76 s`)
 * + Dynamic Resolution Scaler maintaining 60 fps (`P3.5-3D-V3-W1-S2` M2).
 */

export const AUTO_EXPOSURE_TAU_DARK_TO_BRIGHT_SEC = 0.365;
export const AUTO_EXPOSURE_TAU_BRIGHT_TO_DARK_SEC = 0.76;

export interface AutoExposureConfig {
  /** Time constant when scene brightens (tunnel/canopy → daylight). Default: 0.365 s. */
  readonly tauDarkToBrightSec?: number;
  /** Time constant when scene darkens (daylight → canopy/night). Default: 0.76 s. */
  readonly tauBrightToDarkSec?: number;
  /** Target middle-gray key value in linear luminance. Default: 0.18. */
  readonly keyValue?: number;
  /** Minimum clamped linear exposure multiplier. Default: 0.55. */
  readonly minExposure?: number;
  /** Maximum clamped linear exposure multiplier. Default: 2.2. */
  readonly maxExposure?: number;
  /** Initial adapted log2 luminance. Default: Math.log2(0.18). */
  readonly initialLog2Luminance?: number;
}

export interface AutoExposureState {
  readonly adaptedLog2Luminance: number;
  readonly adaptedLuminance: number;
  readonly targetExposure: number;
  readonly exposure: number;
  readonly adaptingDirection: 'brightening' | 'darkening' | 'steady';
}

/**
 * Physically-motivated asymmetric log2 eye-adaptation controller.
 * Uses exact exponential decay `1 - exp(-dt / tau)` in log2 luminance space so adaptation speed
 * is invariant to frame rate and naturally faster going dark→bright (`~0.365 s`) than bright→dark
 * (`~0.76 s`).
 */
export class AsymmetricLog2AutoExposure {
  readonly tauDarkToBrightSec: number;
  readonly tauBrightToDarkSec: number;
  readonly keyValue: number;
  readonly minExposure: number;
  readonly maxExposure: number;

  private adaptedLog2Lum: number;
  private lastDirection: 'brightening' | 'darkening' | 'steady' = 'steady';

  constructor(config: AutoExposureConfig = {}) {
    this.tauDarkToBrightSec = Math.max(
      0.01,
      config.tauDarkToBrightSec ?? AUTO_EXPOSURE_TAU_DARK_TO_BRIGHT_SEC,
    );
    this.tauBrightToDarkSec = Math.max(
      0.01,
      config.tauBrightToDarkSec ?? AUTO_EXPOSURE_TAU_BRIGHT_TO_DARK_SEC,
    );
    this.keyValue = Math.max(0.02, config.keyValue ?? 0.18);
    this.minExposure = Math.max(0.05, config.minExposure ?? 0.55);
    this.maxExposure = Math.max(this.minExposure, config.maxExposure ?? 2.2);
    this.adaptedLog2Lum = config.initialLog2Luminance ?? Math.log2(this.keyValue);
  }

  private clampExposure(rawExposure: number): number {
    return Math.max(this.minExposure, Math.min(this.maxExposure, rawExposure));
  }

  getState(measuredLinearLuminance?: number): AutoExposureState {
    const adaptedLuminance = 2 ** this.adaptedLog2Lum;
    const exposure = this.clampExposure(this.keyValue / Math.max(1e-4, adaptedLuminance));
    const targetLum =
      measuredLinearLuminance !== undefined
        ? Math.max(1e-4, measuredLinearLuminance)
        : adaptedLuminance;
    const targetExposure = this.clampExposure(this.keyValue / targetLum);

    return {
      adaptedLog2Luminance: this.adaptedLog2Lum,
      adaptedLuminance,
      targetExposure,
      exposure,
      adaptingDirection: this.lastDirection,
    };
  }

  /**
   * Advances eye adaptation toward `measuredLinearLuminance` over `dtSec`.
   */
  update(measuredLinearLuminance: number, dtSec: number): AutoExposureState {
    const safeLum = Math.max(1e-4, Math.min(64, measuredLinearLuminance));
    const targetLog2 = Math.log2(safeLum);
    const delta = targetLog2 - this.adaptedLog2Lum;

    if (Math.abs(delta) <= 1e-6 || dtSec <= 0) {
      this.lastDirection = 'steady';
      return this.getState(safeLum);
    }

    const isBrightening = delta > 0;
    this.lastDirection = isBrightening ? 'brightening' : 'darkening';
    const tau = isBrightening ? this.tauDarkToBrightSec : this.tauBrightToDarkSec;
    const alpha = 1 - Math.exp(-Math.max(0, dtSec) / tau);
    this.adaptedLog2Lum += delta * alpha;

    return this.getState(safeLum);
  }

  /** Snaps adaptation immediately (e.g. on teleporting across time-of-day presets). */
  resetToLuminance(linearLuminance: number): AutoExposureState {
    const safeLum = Math.max(1e-4, Math.min(64, linearLuminance));
    this.adaptedLog2Lum = Math.log2(safeLum);
    this.lastDirection = 'steady';
    return this.getState(safeLum);
  }
}

export interface DynamicResolutionScalerConfig {
  /** Target frame time budget in ms. Default: 16.67 ms (60 fps). */
  readonly targetFrameMs?: number;
  /** Minimum render resolution scale factor. Default: 0.65. */
  readonly minScale?: number;
  /** Maximum render resolution scale factor. Default: 1.0. */
  readonly maxScale?: number;
  /** Initial render resolution scale factor. Default: 1.0. */
  readonly initialScale?: number;
  /** Downscale step when over budget. Default: 0.05. */
  readonly downStep?: number;
  /** Upscale step when comfortably under budget. Default: 0.025. */
  readonly upStep?: number;
  /** Minimum frames between scale adjustments to prevent thrashing. Default: 12. */
  readonly cooldownFrames?: number;
  /** EMA smoothing factor (0..1) for frame time. Default: 0.15. */
  readonly emaAlpha?: number;
}

export interface DynamicResolutionState {
  readonly scale: number;
  readonly emaFrameMs: number;
  readonly scaledWidth: number;
  readonly scaledHeight: number;
  readonly changed: boolean;
}

/**
 * Hysteresis-stabilized dynamic resolution scaler keeping WebGL2 frame times near 60 fps.
 */
export class DynamicResolutionScaler {
  readonly targetFrameMs: number;
  readonly minScale: number;
  readonly maxScale: number;
  readonly downStep: number;
  readonly upStep: number;
  readonly cooldownFrames: number;
  readonly emaAlpha: number;

  private currentScale: number;
  private emaFrameMs: number;
  private framesSinceChange = 0;

  constructor(config: DynamicResolutionScalerConfig = {}) {
    this.targetFrameMs = Math.max(4, config.targetFrameMs ?? 1000 / 60);
    this.minScale = Math.max(0.35, Math.min(1.0, config.minScale ?? 0.65));
    this.maxScale = Math.max(this.minScale, Math.min(2.0, config.maxScale ?? 1.0));
    this.currentScale = Math.max(
      this.minScale,
      Math.min(this.maxScale, config.initialScale ?? 1.0),
    );
    this.downStep = Math.max(0.01, config.downStep ?? 0.05);
    this.upStep = Math.max(0.005, config.upStep ?? 0.025);
    this.cooldownFrames = Math.max(1, Math.floor(config.cooldownFrames ?? 12));
    this.emaAlpha = Math.max(0.01, Math.min(0.9, config.emaAlpha ?? 0.15));
    this.emaFrameMs = this.targetFrameMs;
  }

  get scale(): number {
    return this.currentScale;
  }

  recordFrame(frameTimeMs: number, baseWidth: number, baseHeight: number): DynamicResolutionState {
    const safeMs = Math.max(0.5, Math.min(250, frameTimeMs));
    this.emaFrameMs = this.emaFrameMs * (1 - this.emaAlpha) + safeMs * this.emaAlpha;
    this.framesSinceChange += 1;

    let changed = false;
    if (this.framesSinceChange >= this.cooldownFrames) {
      const highThreshold = this.targetFrameMs * 1.12;
      const lowThreshold = this.targetFrameMs * 0.82;

      if (this.emaFrameMs > highThreshold && this.currentScale > this.minScale) {
        this.currentScale = Math.max(
          this.minScale,
          Number((this.currentScale - this.downStep).toFixed(4)),
        );
        this.framesSinceChange = 0;
        changed = true;
      } else if (this.emaFrameMs < lowThreshold && this.currentScale < this.maxScale) {
        this.currentScale = Math.min(
          this.maxScale,
          Number((this.currentScale + this.upStep).toFixed(4)),
        );
        this.framesSinceChange = 0;
        changed = true;
      }
    }

    return {
      scale: this.currentScale,
      emaFrameMs: this.emaFrameMs,
      scaledWidth: Math.max(1, Math.round(baseWidth * this.currentScale)),
      scaledHeight: Math.max(1, Math.round(baseHeight * this.currentScale)),
      changed,
    };
  }

  reset(scale = this.maxScale): void {
    this.currentScale = Math.max(this.minScale, Math.min(this.maxScale, scale));
    this.emaFrameMs = this.targetFrameMs;
    this.framesSinceChange = 0;
  }
}
