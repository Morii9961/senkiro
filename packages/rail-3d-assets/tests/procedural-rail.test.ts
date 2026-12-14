import { compileShinjukuCorridor } from '@senkiro/rail-3d-core';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  buildFrameMatrix,
  buildProceduralRailCorridorTracks,
  CONTACT_WIRE_HEIGHT_M,
  corridorHeroAssets,
  createNarrowGaugeRailProfile,
  createSharedRailMaterialLibrary,
  e235Assets,
  evaluateMessengerWireHeightM,
  extendTrackWithNorthBuffer,
  measureSweepSeamContinuity,
  NARROW_GAUGE_M,
  NORTH_STAGING_BUFFER_FROM_CP02_M,
  RAIL_MATERIAL_SLOTS,
  RAIL_MATERIAL_SPECS,
  sampleTrackFrame,
  sampleTrackFramesRange,
  sweepProfileAlongFrames,
  verifyGeometryFinite,
} from '../src/index.ts';

function getCompiledBufferedTrack() {
  const base = compileShinjukuCorridor(evidence).track;
  // CP-02 is at arcSM ~50.1 m from CP-01; extend north so buffer ahead of CP-02 equals 240 m
  const northExtensionM = NORTH_STAGING_BUFFER_FROM_CP02_M - 50.1;
  return extendTrackWithNorthBuffer(base, northExtensionM);
}

describe('M1 procedural rail sweep geometry, 1,067 mm gauge, 5.18 m catenary and seam continuity', () => {
  it('enforces mat_rail_* prefix and low-saturation physical albedo guardrails on all rail slots', () => {
    for (const slot of Object.values(RAIL_MATERIAL_SLOTS)) {
      expect(slot.startsWith('mat_rail_')).toBe(true);
    }
    for (const spec of Object.values(RAIL_MATERIAL_SPECS)) {
      if (spec.slot === RAIL_MATERIAL_SLOTS.batchedPaint) {
        // Batched paint uses white base multiplied by baked low-saturation vertex colors
        continue;
      }
      // Strictly forbid pure white #FFFFFF albedos
      expect(spec.colorHex).not.toBe(0xffffff);
    }
  });

  it('models exact 1,067 mm narrow gauge between inner rail heads with railhead at y = 0', () => {
    const leftProfile = createNarrowGaugeRailProfile('left');
    const rightProfile = createNarrowGaugeRailProfile('right');

    const leftTopInnerU = Math.max(
      ...leftProfile.points.filter((p) => Math.abs(p.v) < 1e-9).map((p) => p.u),
    );
    const rightTopInnerU = Math.min(
      ...rightProfile.points.filter((p) => Math.abs(p.v) < 1e-9).map((p) => p.u),
    );

    expect(rightTopInnerU - leftTopInnerU).toBeCloseTo(NARROW_GAUGE_M, 6);
    expect(rightTopInnerU - leftTopInnerU).toBeCloseTo(1.067, 6);
    expect(Math.max(...leftProfile.points.map((p) => p.v))).toBe(0);
    expect(Math.max(...rightProfile.points.map((p) => p.v))).toBe(0);
    expect(leftProfile.closed).toBe(true);
    expect(rightProfile.closed).toBe(true);
  });

  it('matches E235-000 R1 raised pantograph height (5.18 m) with continuous sagging messenger wire', () => {
    expect(CONTACT_WIRE_HEIGHT_M).toBe(5.18);
    expect(CONTACT_WIRE_HEIGHT_M).toBe(e235Assets.midLod0.boundingBoxM.max[1]);

    // Messenger wire sits above contact wire and sags smoothly between 45 m portals
    const atPortal = evaluateMessengerWireHeightM(0);
    const atMidSpan = evaluateMessengerWireHeightM(22.5);
    const atNextPortal = evaluateMessengerWireHeightM(45);
    expect(atPortal).toBeCloseTo(atNextPortal, 9);
    expect(atMidSpan).toBeLessThan(atPortal);
    expect(atMidSpan).toBeGreaterThan(CONTACT_WIRE_HEIGHT_M + 0.5);
  });

  it('sweeps continuous 256 m chunks with zero end-ring seam gap, monotonic metric UV, and finite vertices', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const materials = createSharedRailMaterialLibrary();

    const built = buildProceduralRailCorridorTracks({
      track,
      materials,
      chunkLengthM: 256,
      sweepStepM: 2.0,
      northBufferShiftM: arcShiftM,
      arrivalStopSM: arcShiftM + 1220,
    });

    expect(built.chunks.length).toBeGreaterThanOrEqual(5);
    expect(built.contactWireHeightM).toBe(5.18);
    expect(built.gaugeM).toBe(1.067);

    // Check seam continuity between every consecutive pair of chunks
    let maxSeamPosErr = 0;
    let maxSeamUvErr = 0;
    for (let i = 0; i < built.chunks.length - 1; i += 1) {
      const a = built.chunks[i];
      const b = built.chunks[i + 1];
      if (!a || !b) {
        continue;
      }
      for (const key of [
        'leftRail',
        'rightRail',
        'ballast',
        'contactWire',
        'messengerWire',
      ] as const) {
        const seam = measureSweepSeamContinuity(a.sweptGeometries[key], b.sweptGeometries[key]);
        expect(seam.ringPointCountMatches).toBe(true);
        expect(seam.maxPositionErrorM).toBeLessThan(1e-6);
        expect(seam.maxUvVError).toBeLessThan(1e-9);
        maxSeamPosErr = Math.max(maxSeamPosErr, seam.maxPositionErrorM);
        maxSeamUvErr = Math.max(maxSeamUvErr, seam.maxUvVError);
      }
    }
    expect(maxSeamPosErr).toBeLessThan(1e-6);
    expect(maxSeamUvErr).toBeLessThan(1e-9);

    // Verify monotonic UV-V along each swept rail and finite values on every mesh in the corridor
    for (const chunk of built.chunks) {
      const uv = chunk.sweptGeometries.leftRail.geometry.getAttribute('uv');
      const rvc = chunk.sweptGeometries.leftRail.ringVertexCount;
      let prevV = -Infinity;
      for (let r = 0; r < chunk.sweptGeometries.leftRail.ringCount; r += 1) {
        const v = uv.getY(r * rvc);
        expect(v).toBeGreaterThan(prevV);
        prevV = v;
      }

      chunk.group.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          expect(verifyGeometryFinite(mesh.geometry)).toBe(true);
        }
      });
    }

    // Verify W1-S4 corridor hero rail placements (O-Guard, Okubo, piers, portals, signal, stopMarker)
    const keys = new Set(built.heroPlacements.map((p) => p.assetKey));
    expect(keys.has('oguard')).toBe(true);
    expect(keys.has('okubo')).toBe(true);
    expect(keys.has('pier')).toBe(true);
    expect(keys.has('portal')).toBe(true);
    expect(keys.has('signal')).toBe(true);
    expect(keys.has('stopMarker')).toBe(true);

    const stopMarker = built.heroPlacements.find((p) => p.assetKey === 'stopMarker');
    expect(stopMarker?.surveyed).toBe(corridorHeroAssets.stopMarker.surveyed);
    expect(stopMarker?.surveyed).toBe(false);

    // Every hero placement matrix must be strictly right-handed rigid (det === +1, no negative scale)
    for (const placement of built.heroPlacements) {
      expect(placement.matrix.determinant()).toBeCloseTo(1, 5);
    }

    // Check contact wire height relative to railhead along sampled corridor frame
    const midChunk = built.chunks[2];
    expect(midChunk).toBeDefined();
    if (midChunk) {
      const midFrame = sampleTrackFrame(track, midChunk.startSM);
      const wireStartRing = midChunk.sweptGeometries.contactWire.startRingWorld;
      const avgY = wireStartRing.reduce((sum, p) => sum + p.y, 0) / wireStartRing.length;
      expect(avgY - midFrame.position.y).toBeCloseTo(5.18, 2);
    }

    materials.dispose();
  });

  it('produces pure right-handed rigid frame matrices for both forward and flipped headings', () => {
    const track = compileShinjukuCorridor(evidence).track;
    const frame = sampleTrackFrame(track, 500);
    const matForward = buildFrameMatrix(frame, { flipHeading: false });
    const matFlipped = buildFrameMatrix(frame, { flipHeading: true });

    expect(matForward.determinant()).toBeCloseTo(1, 6);
    expect(matFlipped.determinant()).toBeCloseTo(1, 6);

    // Closed profile cap verification
    const frames = sampleTrackFramesRange(track, 100, 140, { stepM: 5 });
    const capped = sweepProfileAlongFrames(frames, {
      ...createNarrowGaugeRailProfile('right'),
      capStart: true,
      capEnd: true,
    });
    expect(verifyGeometryFinite(capped.geometry)).toBe(true);
    expect(capped.triangleCount).toBeGreaterThan(0);
    capped.geometry.dispose();
  });
});
