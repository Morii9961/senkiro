import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  ATOS_HARDWARE_SPEC_IDS,
  ATOS_HARDWARE_SPECS,
  ATOS_LED_FRAGMENT_SHADER,
  ATOS_LED_VERTEX_SHADER,
  AtosDisplayController,
  computeAtosActiveViewportRect,
  createAtosLedMaterial,
  createDemoAtosPlatformState,
  validateAtosLedShaderSource,
} from '../src/materials-v2/index.ts';

function sumBufferBytes(texture: THREE.Texture): number {
  const data = (texture as THREE.DataTexture).image?.data as Uint8Array | undefined;
  if (!data) {
    return 0;
  }
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    total += (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0);
  }
  return total;
}

function copyBufferSnapshot(texture: THREE.Texture): Uint8Array {
  const data = (texture as THREE.DataTexture).image?.data as Uint8Array;
  return new Uint8Array(data);
}

describe('P3.5-3D-V2-W1-S2 M2 · Multi-spec ATOS LED Dot-Matrix Shader & Bilingual State Driver', () => {
  it('defines 4 distinct hardware specs with positive non-emissive black bezels and realistic red luminance scaling', () => {
    expect(ATOS_HARDWARE_SPEC_IDS).toEqual([
      '16dot-3color',
      '16dot-fullcolor',
      '24dot-fullcolor',
      'fpd-stretch-lcd',
    ]);

    const viewportWidthRatios = new Set<number>();
    for (const id of ATOS_HARDWARE_SPEC_IDS) {
      const spec = ATOS_HARDWARE_SPECS[id];
      const rect = computeAtosActiveViewportRect(spec);

      // Every hardware model keeps visible black bezel margins so text never touches cabinet edges
      expect(spec.bezelRatio.left).toBeGreaterThan(0.03);
      expect(spec.bezelRatio.right).toBeGreaterThan(0.03);
      expect(spec.bezelRatio.top).toBeGreaterThan(0.07);
      expect(spec.bezelRatio.bottom).toBeGreaterThan(0.07);
      expect(rect.uMin).toBeGreaterThan(0);
      expect(rect.uMax).toBeLessThan(1);
      expect(rect.vMin).toBeGreaterThan(0);
      expect(rect.vMax).toBeLessThan(1);
      expect(rect.widthRatio).toBeGreaterThan(0.7);
      expect(rect.widthRatio).toBeLessThan(0.95);
      viewportWidthRatios.add(Number(rect.widthRatio.toFixed(4)));

      // HDR emissive gain exceeds 1.0 threshold for selective HDR Bloom
      expect(spec.hdrEmissiveGain).toBeGreaterThan(1.0);
      // Red delay text naturally slightly dimmer than emerald/amber LED
      expect(spec.redLuminanceScale).toBeGreaterThan(0.6);
      expect(spec.redLuminanceScale).toBeLessThan(1.0);
      // Off-LED substrate reflectance stays small and positive
      expect(spec.offLedReflectance).toBeGreaterThan(0.01);
      expect(spec.offLedReflectance).toBeLessThan(0.1);
    }

    // All 4 hardware tiers have distinct bezel proportions (widest on 16dot-3color, narrowest on fpd-stretch-lcd)
    expect(viewportWidthRatios.size).toBe(4);
    expect(ATOS_HARDWARE_SPECS['16dot-3color'].bezelRatio.top).toBeGreaterThan(
      ATOS_HARDWARE_SPECS['16dot-fullcolor'].bezelRatio.top,
    );
    expect(ATOS_HARDWARE_SPECS['16dot-fullcolor'].bezelRatio.top).toBeGreaterThan(
      ATOS_HARDWARE_SPECS['24dot-fullcolor'].bezelRatio.top,
    );
    expect(ATOS_HARDWARE_SPECS['24dot-fullcolor'].bezelRatio.top).toBeGreaterThan(
      ATOS_HARDWARE_SPECS['fpd-stretch-lcd'].bezelRatio.top,
    );
  });

  it('passes static GLSL syntax, linear-PBR hygiene, discrete diode grid & off-LED substrate checks', () => {
    const report = validateAtosLedShaderSource(ATOS_LED_VERTEX_SHADER, ATOS_LED_FRAGMENT_SHADER);
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);

    // Verify discrete cell quantization, off-LED substrate, and bezel boundary check exist in shader
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('floor(gridPos)');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('offLedGrid');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('blackMaskGap');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('uHdrEmissiveGain');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('uRedLuminanceScale');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('quantizeThreeColorLed');

    // Instantiate ShaderMaterial for all 4 hardware specs and verify uniforms match specs
    const dummyTex = new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat);
    for (const id of ATOS_HARDWARE_SPEC_IDS) {
      const spec = ATOS_HARDWARE_SPECS[id];
      const mat = createAtosLedMaterial(id, dummyTex);
      expect(mat.toneMapped).toBe(true);
      const activeRect = (mat.uniforms.uActiveRect as THREE.IUniform<THREE.Vector4>).value;
      const matrixSize = (mat.uniforms.uMatrixSize as THREE.IUniform<THREE.Vector2>).value;
      const hdrGain = (mat.uniforms.uHdrEmissiveGain as THREE.IUniform<number>).value;
      const colorMode = (mat.uniforms.uColorMode as THREE.IUniform<number>).value;

      expect(activeRect.x).toBeCloseTo(spec.bezelRatio.left, 5);
      expect(activeRect.z).toBeCloseTo(1 - spec.bezelRatio.right, 5);
      expect(matrixSize.x).toBe(spec.matrixCols);
      expect(matrixSize.y).toBe(spec.matrixRows);
      expect(hdrGain).toBeCloseTo(spec.hdrEmissiveGain, 5);
      expect(colorMode).toBe(spec.colorMode === '3color' ? 0 : 1);
      mat.dispose();
    }
    dummyTex.dispose();
  });

  it('drives JA <-> EN bilingual rotation, <250m approaching flash, dwelling, departure rollover & delay alert with demo_schedule honesty tag', () => {
    const demoState = createDemoAtosPlatformState({
      departures: [
        {
          serviceJa: '各駅停車',
          serviceEn: 'Local',
          departureTimeText: '12:04',
          destinationJa: '渋谷・品川方面',
          destinationEn: 'For Shibuya / Shinagawa',
          carsTextJa: '11両',
          carsTextEn: '11 cars',
          delayMinutes: 4,
        },
        {
          serviceJa: '各駅停車',
          serviceEn: 'Local',
          departureTimeText: '12:08',
          destinationJa: '大崎',
          destinationEn: 'For Osaki',
          carsTextJa: '11両',
          carsTextEn: '11 cars',
        },
      ],
    });
    expect(demoState.mode).toBe('demo_schedule');

    const controller = new AtosDisplayController({
      specId: '24dot-fullcolor',
      initialState: demoState,
      bilingualIntervalSec: 5.0,
      approachThresholdM: 250,
      approachFlashHz: 1.25,
    });

    const snapJa = controller.getSnapshot();
    expect(snapJa.mode).toBe('demo_schedule');
    expect(snapJa.language).toBe('ja');
    expect(snapJa.hasDelayAlert).toBe(true);
    expect(snapJa.visibleRows[0]).toContain('遅れ4分');
    expect(controller.texture.colorSpace).toBe(THREE.SRGBColorSpace);
    const jaBytes = copyBufferSnapshot(controller.texture);
    expect(sumBufferBytes(controller.texture)).toBeGreaterThan(0);

    // Advance 5.0s -> flips to English bilingual cycle and updates pixel buffer
    const snapEn = controller.update(5.0);
    expect(snapEn.language).toBe('en');
    expect(snapEn.visibleRows[0]).toContain('Delay 4m');
    const enBytes = copyBufferSnapshot(controller.texture);
    let changedPixels = 0;
    for (let i = 0; i < jaBytes.length; i += 4) {
      if (jaBytes[i] !== enBytes[i] || jaBytes[i + 1] !== enBytes[i + 1]) {
        changedPixels += 1;
      }
    }
    expect(changedPixels).toBeGreaterThan(20);

    // Distance < 250m automatically triggers approaching flash banner
    const approachSnap = controller.setState({ approachDistanceM: 180, trainPhase: 'idle' });
    expect(approachSnap.approachingFlashActive).toBe(true);
    expect(approachSnap.headlineText).toBe('Train Approaching');
    const flashOnSum = sumBufferBytes(controller.texture);

    // Half flash period (0.4s at 1.25Hz) toggles flashPhaseOn to false -> top row dims
    const flashOffSnap = controller.update(0.45);
    expect(flashOffSnap.approachingFlashActive).toBe(true);
    expect(flashOffSnap.flashPhaseOn).toBe(false);
    const flashOffSum = sumBufferBytes(controller.texture);
    expect(flashOffSum).toBeLessThan(flashOnSum);

    // Dwelling state stops approach flash and displays boarding banner
    const dwellSnap = controller.setState({ trainPhase: 'dwelling', approachDistanceM: 0 });
    expect(dwellSnap.approachingFlashActive).toBe(false);
    expect(dwellSnap.headlineText).toBe('Now Boarding');

    // Departed state rolls over active departure index to next train
    const departSnap = controller.setState({ trainPhase: 'departed', approachDistanceM: null });
    expect(departSnap.rolloverCount).toBe(1);
    expect(departSnap.activeDepartureIndex).toBe(1);
    expect(departSnap.visibleRows[0]).toContain('12:08');

    controller.setBrightnessScale(1.3);
    expect(
      (controller.material.uniforms.uBrightnessScale as THREE.IUniform<number>).value,
    ).toBeCloseTo(1.3, 5);

    controller.dispose();
  });
});

describe('P3.5-3D-V2-W4 P0-1 · ATOS GLB binding is upright, aperture-filling and ghost-free', () => {
  interface FillTextCall {
    readonly text: string;
    readonly maxWidth: number | undefined;
  }

  function withFakeCanvas<T>(run: (calls: FillTextCall[]) => T): T {
    const calls: FillTextCall[] = [];
    const ctx = {
      fillStyle: '#000',
      font: '',
      textAlign: 'left',
      textBaseline: 'middle',
      fillRect() {},
      fillText(text: string, _x: number, _y: number, maxWidth?: number) {
        calls.push({ text, maxWidth });
      },
    };
    const previous = Reflect.get(globalThis, 'document');
    Reflect.set(globalThis, 'document', {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    });
    try {
      return run(calls);
    } finally {
      if (previous === undefined) {
        Reflect.deleteProperty(globalThis, 'document');
      } else {
        Reflect.set(globalThis, 'document', previous);
      }
    }
  }

  it('uploads the canvas with flipY=false for glTF (top-left UV origin) meshes', () => {
    withFakeCanvas(() => {
      const gltf = new AtosDisplayController({ specId: '24dot-fullcolor', uvOrigin: 'top_left' });
      const plane = new AtosDisplayController({ specId: '24dot-fullcolor' });
      expect(gltf.texture).toBeInstanceOf(THREE.CanvasTexture);
      expect(gltf.texture.flipY).toBe(false);
      expect(plane.texture.flipY).toBe(true);
      gltf.dispose();
      plane.dispose();
    });
  });

  it('maps aperture-only UVs onto the whole LED matrix instead of a second bezel inset', () => {
    const tex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const inset = createAtosLedMaterial('24dot-fullcolor', tex);
    const aperture = createAtosLedMaterial('24dot-fullcolor', tex, { apertureOnlyUv: true });
    const insetRect = inset.uniforms.uActiveRect?.value as THREE.Vector4;
    const apertureRect = aperture.uniforms.uActiveRect?.value as THREE.Vector4;
    expect(insetRect.x).toBeGreaterThan(0.05);
    expect(apertureRect.toArray()).toEqual([0, 0, 1, 1]);
    inset.dispose();
    aperture.dispose();
  });

  it('binarizes LED diodes (no half-lit ghost outline) while the FPD LCD keeps anti-aliasing', () => {
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('if (uDiodeShape < 1.5)');
    expect(ATOS_LED_FRAGMENT_SHADER).toContain('coverage >= 0.42');
    expect(
      validateAtosLedShaderSource(ATOS_LED_VERTEX_SHADER, ATOS_LED_FRAGMENT_SHADER).valid,
    ).toBe(true);
  });

  it('clamps every text column and never repeats a departure to fill a spare row', () => {
    withFakeCanvas((calls) => {
      const state = createDemoAtosPlatformState();
      const twoRows = { ...state, departures: state.departures.slice(0, 2) };
      const controller = new AtosDisplayController({
        specId: '24dot-fullcolor',
        initialState: twoRows,
        uvOrigin: 'top_left',
      });
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.every((call) => typeof call.maxWidth === 'number' && call.maxWidth > 0)).toBe(
        true,
      );
      const times = calls.filter((call) => /^\d{1,2}:\d{2}$/.test(call.text)).map((c) => c.text);
      expect(new Set(times).size).toBe(times.length);
      expect(calls.some((call) => call.text.startsWith('14番線'))).toBe(true);
      controller.dispose();
    });
  });
});
