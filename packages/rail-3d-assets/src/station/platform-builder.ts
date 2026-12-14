import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import * as THREE from 'three';

import { buildFrameMatrix, sampleTrackFrame, sampleTrackFramesRange } from '../rail/frames.ts';
import {
  type SweepProfileSpec,
  type SweptGeometryResult,
  sweepProfileAlongFrames,
} from '../rail/sweep.ts';
import {
  E235_BODY_HALF_WIDTH_M,
  PLATFORM_EDGE_SETBACK_M,
  PLATFORM_HEIGHT_ABOVE_RAIL_M,
  type SharedRailMaterialLibrary,
} from '../rail/types.ts';
import type { PlatformTemplateSpec } from './types.ts';

/**
 * Procedural 3-tier platform structural deck builder (M2).
 *
 * Strictly sweeps along `@senkiro/rail-3d-core` Float64 track frames so platform edges stay
 * flush with track curvature with guaranteed `edgeSetbackM` (default 0.05 m outside E235
 * half-width 1.475 m -> 1.525 m from rail centerline).
 *
 * Uses only `mat_rail_*` materials for all procedural platform surfaces.
 */

export interface BuildPlatformDeckOptions {
  readonly track: PhysicalTrack;
  readonly spec: PlatformTemplateSpec;
  readonly materials: SharedRailMaterialLibrary;
  readonly sweepStepM?: number | undefined;
  readonly origin?: LocalMetricPosition | undefined;
}

export interface BuiltPlatformDeck {
  readonly spec: PlatformTemplateSpec;
  readonly group: THREE.Group;
  readonly edgeOffsetFromRailCenterM: number;
  readonly centerOffsetFromRailCenterM: number;
  readonly platformTopHeightM: number;
  readonly sweptParts: readonly SweptGeometryResult[];
  readonly drawCallCount: number;
  readonly triangleCount: number;
}

function makeBandProfile(
  name: string,
  uMin: number,
  uMax: number,
  vBottom: number,
  vTop: number,
  vTileLengthM: number,
  uTileLengthM: number,
  capEnds = true,
): SweepProfileSpec {
  const lo = Math.min(uMin, uMax);
  const hi = Math.max(uMin, uMax);
  return {
    name,
    points: [
      { u: lo, v: vBottom },
      { u: hi, v: vBottom },
      { u: hi, v: vTop },
      { u: lo, v: vTop },
    ],
    closed: true,
    vTileLengthM,
    uTileLengthM,
    splitHardEdges: true,
    capStart: capEnds,
    capEnd: capEnds,
  };
}

function makeTopStripProfile(
  name: string,
  uMin: number,
  uMax: number,
  vSurface: number,
  vTileLengthM: number,
  uTileLengthM: number,
): SweepProfileSpec {
  const lo = Math.min(uMin, uMax);
  const hi = Math.max(uMin, uMax);
  // Thin raised strip (4 mm) avoids coplanar Z-fighting with deck slab
  return makeBandProfile(
    name,
    lo,
    hi,
    vSurface,
    vSurface + 0.006,
    vTileLengthM,
    uTileLengthM,
    true,
  );
}

/**
 * Sweeps the procedural platform body, non-slip coping, metric concrete paving,
 * yellow tactile blocks, warning strip, stair-opening curbs, and (for Tier 3)
 * underpass/canopy dark transition occlusion shell.
 */
export function buildProceduralPlatformDeck(options: BuildPlatformDeckOptions): BuiltPlatformDeck {
  const { track, spec, materials, origin } = options;
  const sweepStepM = Math.max(1.0, options.sweepStepM ?? 2.5);
  const sideSign = spec.platformSide === 'right' ? 1 : -1;
  const setbackM = Math.max(0.02, spec.edgeSetbackM ?? PLATFORM_EDGE_SETBACK_M);
  const edgeAbsM = E235_BODY_HALF_WIDTH_M + setbackM;
  const heightM = spec.heightAboveRailM ?? PLATFORM_HEIGHT_ABOVE_RAIL_M;

  const innerU = sideSign * edgeAbsM;
  const outerU = sideSign * (edgeAbsM + spec.widthM);
  const centerOffsetFromRailCenterM = (innerU + outerU) * 0.5;

  const frames = sampleTrackFramesRange(track, spec.startSM, spec.endSM, {
    stepM: sweepStepM,
    includeTrackVertices: true,
  });

  const group = new THREE.Group();
  group.name = `procedural_platform_deck_${spec.id}`;
  const sweptParts: SweptGeometryResult[] = [];
  let drawCallCount = 0;
  let triangleCount = 0;

  const addPart = (
    profile: SweepProfileSpec,
    material: THREE.MeshStandardMaterial,
    meshName: string,
  ) => {
    const swept = sweepProfileAlongFrames(frames, profile, { origin });
    sweptParts.push(swept);
    const mesh = new THREE.Mesh(swept.geometry, material);
    mesh.name = meshName;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    group.add(mesh);
    drawCallCount += 1;
    triangleCount += swept.triangleCount;
  };

  // Helper converting distance measured inward from trackside edge into signed U
  const uFromEdge = (distInwardM: number) => innerU + sideSign * distInwardM;

  if (spec.tier === 1) {
    // Tier 1 (Passing station): <= 4 draw calls total (body + coping + line identity stripe)
    addPart(
      makeBandProfile(`${spec.id}_body`, innerU, outerU, -0.56, heightM - 0.08, 4.0, 4.0, true),
      materials.materials.mat_rail_platform_body,
      `${spec.id}_tier1_body`,
    );
    addPart(
      makeBandProfile(
        `${spec.id}_coping_top`,
        innerU,
        outerU,
        heightM - 0.08,
        heightM,
        2.0,
        2.0,
        true,
      ),
      materials.materials.mat_rail_platform_coping,
      `${spec.id}_tier1_top`,
    );
    addPart(
      makeTopStripProfile(
        `${spec.id}_line_stripe`,
        uFromEdge(0.18),
        uFromEdge(0.36),
        heightM,
        4.0,
        1.0,
      ),
      materials.materials.mat_rail_platform_line_stripe,
      `${spec.id}_tier1_line_stripe`,
    );
  } else {
    // Tier 2 (Standard stop) & Tier 3 (Major hub exterior fragment)
    // 1. Substructure body wall (slightly recessed beneath coping lip for realistic overhang)
    const bodyInnerU = uFromEdge(0.16);
    const bodyOuterU = spec.isIsland ? uFromEdge(spec.widthM - 0.16) : outerU;
    addPart(
      makeBandProfile(
        `${spec.id}_body`,
        bodyInnerU,
        bodyOuterU,
        -0.56,
        heightM - 0.14,
        4.0,
        4.0,
        true,
      ),
      materials.materials.mat_rail_platform_body,
      `${spec.id}_body`,
    );

    // 2. Non-slip dark coping slab along active trackside edge (0.45 m wide)
    addPart(
      makeBandProfile(
        `${spec.id}_coping_active`,
        innerU,
        uFromEdge(0.45),
        heightM - 0.14,
        heightM,
        2.0,
        1.0,
        true,
      ),
      materials.materials.mat_rail_platform_coping,
      `${spec.id}_coping_active`,
    );

    // 3. Metric concrete paving deck (2.0 m tile module)
    const pavingEndDist = spec.isIsland ? spec.widthM - 0.45 : spec.widthM;
    addPart(
      makeBandProfile(
        `${spec.id}_paving`,
        uFromEdge(0.45),
        uFromEdge(pavingEndDist),
        heightM - 0.14,
        heightM,
        2.0,
        2.0,
        true,
      ),
      materials.materials.mat_rail_platform_paving,
      `${spec.id}_paving`,
    );

    // 4. Warning line (0.12 m wide at 0.55 m from active edge)
    addPart(
      makeTopStripProfile(
        `${spec.id}_warning_active`,
        uFromEdge(0.55),
        uFromEdge(0.67),
        heightM,
        2.0,
        0.5,
      ),
      materials.materials.mat_rail_platform_warning,
      `${spec.id}_warning_active`,
    );

    // 5. Yellow tactile paving strip (0.30 m wide centered at 0.85 m from edge -> [0.70, 1.00])
    addPart(
      makeTopStripProfile(
        `${spec.id}_tactile_active`,
        uFromEdge(0.7),
        uFromEdge(1.0),
        heightM,
        0.6,
        0.3,
      ),
      materials.materials.mat_rail_platform_tactile,
      `${spec.id}_tactile_active`,
    );

    // Opposite edge treatment for island platforms (e.g., Shinjuku Track 13 side / Shin-Okubo Track 1 side)
    if (spec.isIsland && spec.widthM >= 5.0) {
      addPart(
        makeBandProfile(
          `${spec.id}_coping_opposite`,
          uFromEdge(spec.widthM - 0.45),
          outerU,
          heightM - 0.14,
          heightM,
          2.0,
          1.0,
          true,
        ),
        materials.materials.mat_rail_platform_coping,
        `${spec.id}_coping_opposite`,
      );
      addPart(
        makeTopStripProfile(
          `${spec.id}_tactile_opposite`,
          uFromEdge(spec.widthM - 1.0),
          uFromEdge(spec.widthM - 0.7),
          heightM,
          0.6,
          0.3,
        ),
        materials.materials.mat_rail_platform_tactile,
        `${spec.id}_tactile_opposite`,
      );
    }

    // 6. Stair opening curb enclosures (for Tier 2/3 platforms with underground/overpass passages)
    for (const stair of spec.stairOpenings ?? []) {
      if (stair.centerSM < spec.startSM + 2 || stair.centerSM > spec.endSM - 2) {
        continue;
      }
      const frame = sampleTrackFrame(track, stair.centerSM);
      const latOffset =
        centerOffsetFromRailCenterM + sideSign * (stair.lateralOffsetFromCenterM ?? 0);
      const stairBoxGeo = new THREE.BoxGeometry(stair.lengthM, 0.35, stair.widthM);
      stairBoxGeo.name = `${stair.id}_well_curb`;
      const stairMesh = new THREE.Mesh(
        stairBoxGeo,
        materials.materials.mat_rail_platform_occlusion,
      );
      stairMesh.name = `${stair.id}_well`;
      const m = buildFrameMatrix(frame, {
        lateralOffsetM: latOffset,
        verticalOffsetM: heightM - 0.16,
        origin,
      });
      stairMesh.applyMatrix4(m);
      group.add(stairMesh);
      drawCallCount += 1;
      triangleCount += 12;
    }

    // 7. Tier 3 underpass / canopy-entry dark transition occlusion shell
    // Masks visual void beneath the exterior platform without encroaching on frozen @senkiro/station-3d
    if (spec.tier === 3 && spec.underpassTransitionShell) {
      addPart(
        makeBandProfile(
          `${spec.id}_underpass_occlusion`,
          uFromEdge(0.35),
          uFromEdge(spec.widthM - 0.35),
          -2.4,
          -0.56,
          8.0,
          8.0,
          true,
        ),
        materials.materials.mat_rail_platform_occlusion,
        `${spec.id}_underpass_occlusion_shell`,
      );
    }
  }

  return {
    spec,
    group,
    edgeOffsetFromRailCenterM: edgeAbsM,
    centerOffsetFromRailCenterM,
    platformTopHeightM: heightM,
    sweptParts,
    drawCallCount,
    triangleCount,
  };
}
