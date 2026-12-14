import { compileShinjukuCorridor, createShinjukuCorridorStops } from '@senkiro/rail-3d-core';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  assembleProceduralStationPlatform,
  buildFrameMatrix,
  buildProceduralRailCorridorTracks,
  CONTACT_WIRE_HEIGHT_M,
  corridorHeroAssets,
  createNarrowGaugeRailProfile,
  createPassingStationPlatformSpec,
  createSharedRailMaterialLibrary,
  createShinjukuTrack14PlatformSpec,
  createShinOkuboTrack2PlatformSpec,
  e235Assets,
  evaluateMessengerWireHeightM,
  evaluatePlatformDoorGate,
  extendTrackWithNorthBuffer,
  measureSweepSeamContinuity,
  NARROW_GAUGE_M,
  NORTH_STAGING_BUFFER_FROM_CP02_M,
  PLATFORM_EDGE_OFFSET_FROM_CENTER_M,
  PLATFORM_HEIGHT_ABOVE_RAIL_M,
  RAIL_MATERIAL_SLOTS,
  RAIL_MATERIAL_SPECS,
  sampleTrackFrame,
  sampleTrackFramesRange,
  sweepProfileAlongFrames,
  verifyGeometryFinite,
  YAMANOTE_SIGN_GREEN_HEX,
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

function countDrawCalls(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (mesh.isMesh && mesh.visible && mesh.geometry) {
      count += 1;
    }
  });
  return count;
}

describe('M2 three-tier procedural stations, Astra hero assembly, sign legibility and platform-door gate', () => {
  it('builds Tier 1 passing station within <= 4 draw calls and Tier 2/3 stations with exact setback', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const stops = createShinjukuCorridorStops(arcShiftM + 50.1, arcShiftM + 1220);
    const materials = createSharedRailMaterialLibrary();

    // Tier 1 passing station
    const tier1Spec = createPassingStationPlatformSpec({
      id: 'platform:passing-sample',
      stationId: 'sk:station:kanto:sample-passing',
      stationNameJa: '通過駅',
      stationNameEn: 'Passing',
      stationCode: 'JY00',
      trackNumber: '1',
      startSM: arcShiftM + 260,
      endSM: arcShiftM + 410,
      platformSide: 'right',
    });
    const tier1 = assembleProceduralStationPlatform({ track, spec: tier1Spec, materials });
    expect(countDrawCalls(tier1.root)).toBeLessThanOrEqual(4);
    expect(tier1.heroPlacements.length).toBe(0);
    expect(tier1.deck.edgeOffsetFromRailCenterM).toBeCloseTo(PLATFORM_EDGE_OFFSET_FROM_CENTER_M, 6);
    expect(tier1.deck.platformTopHeightM).toBeCloseTo(PLATFORM_HEIGHT_ABOVE_RAIL_M, 6);

    // Tier 2 Shin-Okubo JY16 (Track 2, west/right side, rotated without negative scale)
    const shinOkuboSpec = createShinOkuboTrack2PlatformSpec(
      track.lengthM,
      stops.departure,
      arcShiftM,
    );
    const shinOkubo = assembleProceduralStationPlatform({ track, spec: shinOkuboSpec, materials });
    expect(countDrawCalls(shinOkubo.root)).toBeLessThanOrEqual(20);
    expect(shinOkubo.platformDoorCount).toBe(0);
    expect(shinOkubo.signClearance.passed).toBe(true);
    expect(shinOkubo.signClearance.minHeadroomM).toBeGreaterThan(2.3);
    expect(shinOkubo.signClearance.minPillarClearanceM).toBeGreaterThanOrEqual(1.2);

    // Tier 3 Shinjuku JY17 (Track 14, east/left side, +Z faces west track, with occlusion shell)
    const shinjukuSpec = createShinjukuTrack14PlatformSpec(track.lengthM, stops.arrival, arcShiftM);
    const shinjuku = assembleProceduralStationPlatform({ track, spec: shinjukuSpec, materials });
    expect(shinjuku.platformDoorCount).toBe(0);
    expect(shinjuku.signClearance.passed).toBe(true);
    expect(shinjuku.signClearance.checkedSignCount).toBeGreaterThanOrEqual(6);
    expect(shinjuku.signClearance.minPillarClearanceM).toBeGreaterThanOrEqual(1.2);
    expect(shinjuku.canopyLamps.length).toBeGreaterThan(0);

    // Verify all hero placement matrices have determinant +1 (no negative scale!) and track-facing +Z
    const testOrigin = new THREE.Vector3();
    const testBasisZ = new THREE.Vector3();
    for (const assembled of [shinOkubo, shinjuku]) {
      for (const p of assembled.heroPlacements) {
        expect(p.matrix.determinant()).toBeCloseTo(1, 5);
        const frame = sampleTrackFrame(track, p.arcSM);
        testBasisZ.setFromMatrixColumn(p.matrix, 2).normalize();
        const towardTrack = new THREE.Vector3(
          frame.right.x,
          frame.right.y,
          frame.right.z,
        ).multiplyScalar(assembled.spec.platformSide === 'left' ? 1 : -1);
        expect(testBasisZ.dot(towardTrack)).toBeGreaterThan(0.99);
        testOrigin.setFromMatrixPosition(p.matrix);
        expect(
          Number.isFinite(testOrigin.x) &&
            Number.isFinite(testOrigin.y) &&
            Number.isFinite(testOrigin.z),
        ).toBe(true);
      }

      assembled.root.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          expect(verifyGeometryFinite(mesh.geometry)).toBe(true);
        }
      });
    }

    tier1.dispose();
    shinOkubo.dispose();
    shinjuku.dispose();
    materials.dispose();
  });

  it('strictly blocks platform doors on Shinjuku Track 14 and unverified Shin-Okubo Track 2, while keeping future verified reserve hook', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const stops = createShinjukuCorridorStops(arcShiftM + 50.1, arcShiftM + 1220);
    const materials = createSharedRailMaterialLibrary();

    // Even if a caller forcefully requests doors with coordinates on Shinjuku Track 14, hard gate blocks
    const forcedShinjuku = {
      ...createShinjukuTrack14PlatformSpec(track.lengthM, stops.arrival, arcShiftM),
      requestPlatformDoors: true,
      verifiedDoorCentersSM: [arcShiftM + 1100, arcShiftM + 1120],
    };
    const shinjukuDecision = evaluatePlatformDoorGate(forcedShinjuku);
    expect(shinjukuDecision.allowed).toBe(false);
    expect(shinjukuDecision.reason).toBe('shinjuku_track14_no_platform_doors');
    const builtShinjuku = assembleProceduralStationPlatform({
      track,
      spec: forcedShinjuku,
      materials,
    });
    expect(builtShinjuku.platformDoorCount).toBe(0);

    // Even if forcefully requested on Shin-Okubo Track 2 (unverified door coordinates), hard gate blocks
    const forcedShinOkubo = {
      ...createShinOkuboTrack2PlatformSpec(track.lengthM, stops.departure, arcShiftM),
      requestPlatformDoors: true,
      verifiedDoorCentersSM: [arcShiftM + 40, arcShiftM + 60],
    };
    const okuboDecision = evaluatePlatformDoorGate(forcedShinOkubo);
    expect(okuboDecision.allowed).toBe(false);
    expect(okuboDecision.reason).toBe('shin_okubo_track2_unverified_door_table');

    // A future independently verified station WITH aligned door table unlocks the generic reserve slot
    const futureVerifiedSpec = {
      ...createPassingStationPlatformSpec({
        id: 'platform:future-verified',
        stationId: 'sk:station:kanto:future-verified-test',
        stationNameJa: '検証済駅',
        stationNameEn: 'Verified Test',
        stationCode: 'JY99',
        trackNumber: '1',
        startSM: arcShiftM + 300,
        endSM: arcShiftM + 420,
        platformSide: 'left',
      }),
      tier: 2 as const,
      stoppingAnchor: {
        ...stops.departure,
        stationId: 'sk:station:kanto:future-verified-test' as const,
        trackNumber: '1',
        platformDoors: 'installed' as const,
        arrivalFidelity: 'surveyed' as const,
        doorAlignmentStatus: 'aligned' as const,
        doorSyncAllowed: true,
      },
      requestPlatformDoors: true,
      verifiedDoorCentersSM: [arcShiftM + 320, arcShiftM + 340, arcShiftM + 360],
    };
    const futureDecision = evaluatePlatformDoorGate(futureVerifiedSpec);
    expect(futureDecision.allowed).toBe(true);
    const builtFuture = assembleProceduralStationPlatform({
      track,
      spec: futureVerifiedSpec,
      materials,
    });
    expect(builtFuture.platformDoorCount).toBe(3);

    builtShinjuku.dispose();
    builtFuture.dispose();
    materials.dispose();
  });

  it('produces toneMapped=false sRGB high-contrast station sign textures with Yamanote #80C241 stripe', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const stops = createShinjukuCorridorStops(arcShiftM + 50.1, arcShiftM + 1220);
    const materials = createSharedRailMaterialLibrary();

    const shinjuku = assembleProceduralStationPlatform({
      track,
      spec: createShinjukuTrack14PlatformSpec(track.lengthM, stops.arrival, arcShiftM),
      materials,
    });

    expect(shinjuku.signSurfaces).not.toBeNull();
    const surfaces = shinjuku.signSurfaces;
    if (surfaces) {
      for (const [slotName, surf] of Object.entries(surfaces.bySlot)) {
        expect(slotName).toMatch(/^mat_stn_.*_canvas$/);
        expect(surf.material.name).toBe(slotName);
        expect(surf.material.toneMapped).toBe(false);
        expect(surf.texture.colorSpace).toBe(THREE.SRGBColorSpace);
        expect(surf.descriptor.lineColorHex).toBe(YAMANOTE_SIGN_GREEN_HEX);
        expect(surf.descriptor.contrastRatio).toBeGreaterThanOrEqual(10);
      }
      expect(surfaces.station.descriptor.primaryTextJa).toContain('新宿');
      expect(surfaces.station.descriptor.badgeCode).toBe('JY17');
      expect(surfaces.track.descriptor.trackNumberLabel).toContain('14');

      // Verify Yamanote green (#80C241 = 128, 194, 65) pixels are actually rasterized in the texture
      const img = surfaces.station.texture.image as { data?: Uint8Array };
      if (img?.data) {
        let greenPixels = 0;
        for (let i = 0; i < img.data.length; i += 4) {
          if (img.data[i] === 0x80 && img.data[i + 1] === 0xc2 && img.data[i + 2] === 0x41) {
            greenPixels += 1;
          }
        }
        expect(greenPixels).toBeGreaterThan(100);
      }
    }

    shinjuku.dispose();
    materials.dispose();
  });
});
