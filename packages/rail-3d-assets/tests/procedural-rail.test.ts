import { compileShinjukuCorridor, createShinjukuCorridorStops } from '@senkiro/rail-3d-core';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import {
  assembleProceduralStationPlatform,
  batchRailGeometry,
  buildFrameMatrix,
  buildProceduralRailCorridorAssembly,
  buildProceduralRailCorridorTracks,
  CONTACT_WIRE_HEIGHT_M,
  corridorHeroAssets,
  createNarrowGaugeRailProfile,
  createPassingStationPlatformSpec,
  createProceduralRailWorldAdapter,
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
  verifyStationSignClearance,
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
    expect(shinOkubo.signClearance.minAdjacentSignGapM).toBeGreaterThanOrEqual(0.5);

    // Tier 3 Shinjuku JY17 (Track 14, east/left side, +Z faces west track, with occlusion shell)
    const shinjukuSpec = createShinjukuTrack14PlatformSpec(track.lengthM, stops.arrival, arcShiftM);
    const shinjuku = assembleProceduralStationPlatform({ track, spec: shinjukuSpec, materials });
    expect(shinjuku.platformDoorCount).toBe(0);
    expect(shinjuku.signClearance.passed).toBe(true);
    expect(shinjuku.signClearance.checkedSignCount).toBeGreaterThanOrEqual(6);
    expect(shinjuku.signClearance.minPillarClearanceM).toBeGreaterThanOrEqual(1.2);
    expect(shinjuku.signClearance.minAdjacentSignGapM).toBeGreaterThanOrEqual(0.5);
    expect(shinjuku.canopyLamps.length).toBeGreaterThan(0);

    // Verify W1-S4 R1 dedicated station variants & column fittings:
    // - Shin-Okubo JY16 uses stationSignJy16, trackSignJy16, columnJy16 (never Shinjuku variants)
    // - Shinjuku JY17 uses stationSign, trackSign, column (never JY16 variants)
    const okuboKeys = new Set(shinOkubo.heroPlacements.map((p) => p.assetKey));
    expect(okuboKeys.has('stationSignJy16')).toBe(true);
    expect(okuboKeys.has('trackSignJy16')).toBe(true);
    expect(okuboKeys.has('columnJy16')).toBe(true);
    expect(okuboKeys.has('stationSign')).toBe(false);
    expect(okuboKeys.has('trackSign')).toBe(false);
    expect(okuboKeys.has('column')).toBe(false);

    const shinjukuKeys = new Set(shinjuku.heroPlacements.map((p) => p.assetKey));
    expect(shinjukuKeys.has('stationSign')).toBe(true);
    expect(shinjukuKeys.has('trackSign')).toBe(true);
    expect(shinjukuKeys.has('column')).toBe(true);
    expect(shinjukuKeys.has('stationSignJy16')).toBe(false);
    expect(shinjukuKeys.has('trackSignJy16')).toBe(false);
    expect(shinjukuKeys.has('columnJy16')).toBe(false);

    // Every mounted column/columnJy16 shares exact platform-level Y=0 origin with a canopy column
    const colPos = new THREE.Vector3();
    const canPos = new THREE.Vector3();
    for (const assembled of [shinOkubo, shinjuku]) {
      const canopies = assembled.heroPlacements.filter((p) => p.assetKey === 'canopy');
      const columns = assembled.heroPlacements.filter(
        (p) => p.assetKey === 'column' || p.assetKey === 'columnJy16',
      );
      expect(columns.length).toBeGreaterThanOrEqual(10);
      for (const col of columns) {
        colPos.setFromMatrixPosition(col.matrix);
        const matched = canopies.some((can) => {
          canPos.setFromMatrixPosition(can.matrix);
          return colPos.distanceTo(canPos) < 1e-5;
        });
        expect(matched).toBe(true);
      }
    }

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

  it('detects overlap between asymmetric clocked ATOS trackSignJy16 (-1.7375..+1.105 m) and neighboring signs', () => {
    const asset = corridorHeroAssets.trackSignJy16;
    expect(asset.boundingBoxM.min[0]).toBeCloseTo(-1.7375, 4);
    expect(asset.boundingBoxM.max[0]).toBeCloseTo(1.105, 4);

    const makeBox = (offsetX: number) =>
      new THREE.Box3(
        new THREE.Vector3(
          asset.boundingBoxM.min[0] + offsetX,
          3.42 + asset.boundingBoxM.min[1],
          2.3 + asset.boundingBoxM.min[2],
        ),
        new THREE.Vector3(
          asset.boundingBoxM.max[0] + offsetX,
          3.42 + asset.boundingBoxM.max[1],
          2.3 + asset.boundingBoxM.max[2],
        ),
      );

    // Placed only 2.0 m apart along X -> asymmetric clock (-1.7375) overlaps neighbor (+1.105)
    const overlapping = verifyStationSignClearance(
      [
        {
          assetKey: 'trackSignJy16',
          assetId: asset.id,
          glbPath: asset.glbPath,
          arcSM: 100,
          matrix: new THREE.Matrix4().makeTranslation(0, 3.42, 2.3),
          worldBounds: makeBox(0),
          label: 'atos_a',
        },
        {
          assetKey: 'trackSignJy16',
          assetId: asset.id,
          glbPath: asset.glbPath,
          arcSM: 102,
          matrix: new THREE.Matrix4().makeTranslation(2.0, 3.42, 2.3),
          worldBounds: makeBox(2.0),
          label: 'atos_b',
        },
      ],
      1.1,
      [],
    );
    expect(overlapping.passed).toBe(false);
    expect(overlapping.issues.some((i) => i.reason === 'sign_overlap')).toBe(true);
  });
});

describe('M3 material-bucketed batching, instancing preservation, and W2-S3 adapter integration', () => {
  it('preserves InstancedMesh and multi-material meshes while baking compatible opaque paints into vertex colors', () => {
    const group = new THREE.Group();
    group.name = 'batch_unit_fixture';

    const paintA = new THREE.MeshStandardMaterial({
      name: 'mat_rail_test_paint_a',
      color: 0x544f4b,
      roughness: 0.85,
      metalness: 0.02,
    });
    const paintB = new THREE.MeshStandardMaterial({
      name: 'mat_rail_test_paint_b',
      color: 0x7d8084,
      roughness: 0.86,
      metalness: 0.03,
    });
    const unToneMapped = new THREE.MeshBasicMaterial({
      name: 'mat_stn_station_canvas',
      color: 0x80c241,
      toneMapped: false,
    });

    const boxA = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), paintA);
    boxA.position.set(10, 2, -5);
    const boxB = new THREE.Mesh(new THREE.BoxGeometry(3, 1.5, 2), paintB);
    boxB.position.set(-8, 1, 12);
    group.add(boxA, boxB);

    // Multi-material mesh must be preserved verbatim
    const multiMatMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [
      paintA,
      paintB,
      unToneMapped,
      paintA,
      paintB,
      unToneMapped,
    ]);
    multiMatMesh.name = 'multi_material_fixture';
    multiMatMesh.position.set(0, 5, 0);
    group.add(multiMatMesh);

    // Two InstancedMeshes sharing the same geometry+material should combine into 1 InstancedMesh
    const instGeo = new THREE.BoxGeometry(0.4, 0.2, 2.0);
    const inst1 = new THREE.InstancedMesh(instGeo, paintA, 3);
    const inst2 = new THREE.InstancedMesh(instGeo, paintA, 4);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 3; i += 1) {
      m.makeTranslation(i * 2, 0, 0);
      inst1.setMatrixAt(i, m);
    }
    for (let i = 0; i < 4; i += 1) {
      m.makeTranslation(i * 2, 0, 6);
      inst2.setMatrixAt(i, m);
    }
    inst1.instanceMatrix.needsUpdate = true;
    inst2.instanceMatrix.needsUpdate = true;
    group.add(inst1, inst2);

    const batched = batchRailGeometry(group, {
      enableOpaquePaintVertexColorBatching: true,
      mergeIdenticalInstancedMeshes: true,
    });

    // 5 meshes before -> 3 after (1 vertex-color paint mesh + 1 combined InstancedMesh + 1 multi-material mesh)
    expect(batched.stats.beforeDrawCalls).toBe(5);
    expect(batched.stats.afterDrawCalls).toBe(3);
    expect(batched.stats.vertexColorBatchedBuckets).toBe(1);
    expect(batched.stats.instancedMeshCount).toBe(1);
    expect(batched.stats.preservedMeshCount).toBe(1);
    expect(batched.stats.afterTriangles).toBe(batched.stats.beforeTriangles);
    expect(batched.stats.boundsMaxErrorM).toBeLessThan(1e-4);

    // Verify combined InstancedMesh holds all 7 instances and vertex-color mesh carries color attribute
    let foundCombinedInstances = 0;
    let foundVertexColorMesh = false;
    batched.root.traverse((obj) => {
      const inst = obj as Partial<THREE.InstancedMesh>;
      if (inst.isInstancedMesh) {
        foundCombinedInstances = inst.count ?? 0;
      }
      const mesh = obj as Partial<THREE.Mesh>;
      if (mesh.isMesh && mesh.geometry) {
        expect(verifyGeometryFinite(mesh.geometry)).toBe(true);
        if (mesh.geometry.getAttribute('color')) {
          foundVertexColorMesh = true;
        }
      }
    });
    expect(foundCombinedInstances).toBe(7);
    expect(foundVertexColorMesh).toBe(true);

    batched.dispose();
    boxA.geometry.dispose();
    boxB.geometry.dispose();
    multiMatMesh.geometry.dispose();
    instGeo.dispose();
    paintA.dispose();
    paintB.dispose();
    unToneMapped.dispose();
  });

  it('assembles and batches the full Shin-Okubo -> Shinjuku Track 14 corridor with strong draw-call reduction and intact bounds', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const stops = createShinjukuCorridorStops(arcShiftM + 50.1, arcShiftM + 1220);

    const assembly = buildProceduralRailCorridorAssembly({
      track,
      departureStop: stops.departure,
      arrivalStop: stops.arrival,
      chunkLengthM: 256,
      sweepStepM: 2.0,
      northBufferShiftM: arcShiftM,
    });

    const m = assembly.metrics;
    expect(m.maxSeamPositionErrorM).toBeLessThan(1e-6);
    expect(m.maxSeamUvVError).toBeLessThan(1e-9);
    expect(m.bridgeSpanPlacements).toBeGreaterThanOrEqual(3);
    expect(m.bridgePierPlacements).toBeGreaterThanOrEqual(6);
    expect(m.catenaryPortalPlacements).toBeGreaterThanOrEqual(20);
    expect(m.shinOkuboPlatformDoorCount).toBe(0);
    expect(m.shinjukuPlatformDoorCount).toBe(0);
    expect(m.shinOkuboSignClearance.passed).toBe(true);
    expect(m.shinjukuSignClearance.passed).toBe(true);

    // Draw call reduction & budget checks
    expect(m.totalAfterDrawCalls).toBeLessThan(m.totalBeforeDrawCalls);
    expect(m.totalDrawCallReductionRatio).toBeGreaterThanOrEqual(0.55);
    expect(m.totalAfterDrawCalls).toBeLessThanOrEqual(45);
    expect(m.totalCpuBackingBytes).toBeGreaterThan(0);

    // Every batch preserves bounding boxes and finite vertices
    for (const b of assembly.batches) {
      expect(b.stats.boundsMaxErrorM).toBeLessThan(1e-3);
      expect(b.stats.afterTriangles).toBe(b.stats.beforeTriangles);
      b.root.traverse((obj) => {
        const mesh = obj as Partial<THREE.Mesh>;
        if (mesh.isMesh && mesh.geometry) {
          expect(verifyGeometryFinite(mesh.geometry)).toBe(true);
        }
      });
    }

    // Dynamic lighting hook updates canopy emissive intensity
    assembly.updateCanopyLighting(1.75);
    expect(assembly.shinjukuTrack14.canopyEmissiveMaterial?.emissiveIntensity).toBe(1.75);

    assembly.dispose();
  });

  it('implements the W2-S3 ProceduralRailAdapter lifecycle cleanly without scene-package dependency', () => {
    const { track, arcShiftM } = getCompiledBufferedTrack();
    const stops = createShinjukuCorridorStops(arcShiftM + 50.1, arcShiftM + 1220);

    const adapter = createProceduralRailWorldAdapter({ northBufferShiftM: arcShiftM });
    expect(adapter.sourceKind).toBe('procedural_real');
    expect(adapter.contactWireHeightM).toBe(5.18);
    expect(adapter.gaugeM).toBe(1.067);

    let trackedGeos = 0;
    let trackedMats = 0;
    adapter.build({
      track,
      departureStop: stops.departure,
      arrivalStop: stops.arrival,
      registry: {
        trackGeometry: (geo) => {
          trackedGeos += 1;
          return geo;
        },
        trackMaterial: (mat) => {
          trackedMats += 1;
          return mat;
        },
      },
    });

    const stats = adapter.getStats();
    expect(stats.sourceKind).toBe('procedural_real');
    expect(stats.drawCalls).toBeGreaterThan(0);
    expect(stats.drawCalls).toBeLessThanOrEqual(45);
    expect(stats.triangles).toBeGreaterThan(10000);
    expect(stats.cpuBackingBytes).toBeGreaterThan(0);
    expect(trackedGeos).toBe(stats.drawCalls);
    expect(trackedMats).toBeGreaterThanOrEqual(stats.drawCalls);

    adapter.updateLighting({ canopyEmissiveIntensity: 1.45 });
    expect(adapter.getAssembly()?.shinjukuTrack14.canopyEmissiveMaterial?.emissiveIntensity).toBe(
      1.45,
    );
    expect(adapter.getStreetLamps().length).toBeGreaterThan(5);

    adapter.dispose();
    expect(adapter.getStats().drawCalls).toBe(0);
  });
});
