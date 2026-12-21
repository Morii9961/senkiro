declare module 'n8ao' {
  import type { Pass } from 'postprocessing';
  import type * as THREE from 'three';

  export interface N8AOConfiguration {
    aoSamples: number;
    denoiseSamples: number;
    denoiseRadius: number;
    denoiseIterations: number;
    aoRadius: number;
    distanceFalloff: number;
    intensity: number;
    halfRes: boolean;
    screenSpaceRadius: boolean;
    gammaCorrection: boolean;
    depthMips: boolean;
    color: THREE.Color;
    colorMultiply: boolean;
    renderMode: number;
    transparencyAware: boolean;
  }

  export type N8AOQualityMode = 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra';

  export type N8AODisplayMode = 'Combined' | 'AO' | 'No AO' | 'Split' | 'Split AO';

  export class N8AOPostPass extends Pass {
    readonly configuration: N8AOConfiguration;
    constructor(scene: THREE.Scene, camera: THREE.Camera, width?: number, height?: number);
    setQualityMode(mode: N8AOQualityMode): void;
    setDisplayMode(mode: N8AODisplayMode): void;
    override setSize(width: number, height: number): void;
    override dispose(): void;
  }

  export class N8AOPass {
    readonly configuration: N8AOConfiguration;
    constructor(scene: THREE.Scene, camera: THREE.Camera, width?: number, height?: number);
    setQualityMode(mode: N8AOQualityMode): void;
    setDisplayMode(mode: N8AODisplayMode): void;
    setSize(width: number, height: number): void;
    dispose(): void;
  }
}
