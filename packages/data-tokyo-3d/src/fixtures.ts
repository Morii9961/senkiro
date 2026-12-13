import type { Provenance } from '@senkiro/contracts';
import type { CompileTrackInput } from '@senkiro/rail-3d-core';
import type { TaggedSpatialBundle } from './types.ts';

/**
 * Offline zero-network synthetic stress fixtures for Prototype P (`W2`) and regression tests.
 *
 * Explicitly tagged `assetTag: 'synthetic-stress-fixture'` and `dataNature: 'synthetic'` so
 * `requiresSyntheticDisclosure(provenance)` is always `true` and fixtures can never be
 * confused with compiled Tokyo corridor geographic data.
 */

export const SYNTHETIC_FIXTURE_PROVENANCE: Provenance = Object.freeze({
  sourceIds: ['sk:source:senkiro:procedural-pbr-3d'],
  dataNature: 'synthetic',
  lastVerifiedAt: '2026-12-13',
  note: 'Zero-network synthetic stress fixtures for slope draping, underpass cutouts, curbs/water NA, 180-deg topology rejection, and cross-chunk seams.',
});

export interface SlopeDrapeStressFixture {
  readonly id: 'fixture:slope-drape';
  readonly description: string;
  readonly terrainBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly cellSizeM: number;
  };
  readonly gradeX: number;
  readonly gradeZ: number;
  readonly baseElevationTpM: number;
  readonly roadRing: readonly { readonly x: number; readonly z: number }[];
  readonly sidewalkRing: readonly { readonly x: number; readonly z: number }[];
  readonly curbRing: readonly { readonly x: number; readonly z: number }[];
  readonly slopedBuildingFootprint: readonly { readonly x: number; readonly z: number }[];
  readonly slopedBuildingRoofM: number;
}

export interface UnderpassCutoutStressFixture {
  readonly id: 'fixture:underpass-ogard';
  readonly description: string;
  readonly bridgeDeckElevationM: number;
  readonly underpassFloorElevationM: number;
  readonly postedClearanceM: number;
  readonly cutoutRing: readonly { readonly x: number; readonly z: number }[];
  readonly underpassRoadRing: readonly { readonly x: number; readonly z: number }[];
}

export interface CurbAndWaterStressFixture {
  readonly id: 'fixture:curb-and-water-na';
  readonly description: string;
  readonly width: number;
  readonly height: number;
  readonly waterChannelRows: readonly number[];
  readonly expectedDem5aLandElevationM: number;
  readonly expectedDem10bFallbackElevationM: number;
}

export interface AbnormalTopologyStressFixture {
  readonly id: 'fixture:abnormal-topology-180';
  readonly description: string;
  readonly expectedRejectionCode: 'TOPOLOGY_HAIRPIN_REVERSAL';
  readonly reversal169Input: CompileTrackInput;
  readonly reversal180Input: CompileTrackInput;
}

export interface CrossChunkSeamStressFixture {
  readonly id: 'fixture:cross-chunk-seam-256m';
  readonly description: string;
  readonly tileSizeM: 256;
  readonly maxAllowedSeamErrorM: 0.02;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly cellSizeM: number;
  };
  readonly gradeX: number;
  readonly gradeZ: number;
  readonly baseElevationTpM: number;
}

export interface SyntheticStressFixtureCatalog {
  readonly slopeDrape: SlopeDrapeStressFixture;
  readonly underpassOguard: UnderpassCutoutStressFixture;
  readonly curbAndWater: CurbAndWaterStressFixture;
  readonly abnormalTopology180: AbnormalTopologyStressFixture;
  readonly crossChunkSeam: CrossChunkSeamStressFixture;
}

const SCHEMATIC_36M = {
  kind: 'schematic' as const,
  railTopElevationM: null,
  schematicElevationM: 36.0,
  basedOn: 'ground_dem' as const,
};

export const SYNTHETIC_STRESS_FIXTURES: TaggedSpatialBundle<SyntheticStressFixtureCatalog> =
  Object.freeze<TaggedSpatialBundle<SyntheticStressFixtureCatalog>>({
    assetTag: 'synthetic-stress-fixture',
    provenance: SYNTHETIC_FIXTURE_PROVENANCE,
    data: {
      slopeDrape: {
        id: 'fixture:slope-drape',
        description:
          '25‰ Musashino-terrace slope with co-triangulated road, sidewalk, curb, and sloped building skirt.',
        terrainBounds: { minX: 0, maxX: 128, minZ: 0, maxZ: 128, cellSizeM: 32 },
        gradeX: 0.025,
        gradeZ: 0.015,
        baseElevationTpM: 32.0,
        roadRing: [
          { x: 12, z: 40 },
          { x: 116, z: 40 },
          { x: 116, z: 58 },
          { x: 12, z: 58 },
        ],
        sidewalkRing: [
          { x: 12, z: 34 },
          { x: 116, z: 34 },
          { x: 116, z: 40 },
          { x: 12, z: 40 },
        ],
        curbRing: [
          { x: 12, z: 39.4 },
          { x: 116, z: 39.4 },
          { x: 116, z: 40.1 },
          { x: 12, z: 40.1 },
        ],
        slopedBuildingFootprint: [
          { x: 24, z: 72 },
          { x: 54, z: 72 },
          { x: 54, z: 98 },
          { x: 24, z: 98 },
        ],
        slopedBuildingRoofM: 56.0,
      },
      underpassOguard: {
        id: 'fixture:underpass-ogard',
        description:
          'O-Guard steel rail overpass (37.7 m TP) over depressed Ome-Kaido roadway (31.5 m TP) with terrain cutout shell.',
        bridgeDeckElevationM: 37.7,
        underpassFloorElevationM: 31.5,
        postedClearanceM: 3.8,
        cutoutRing: [
          { x: -16, z: -10 },
          { x: 16, z: -10 },
          { x: 16, z: 10 },
          { x: -16, z: 10 },
        ],
        underpassRoadRing: [
          { x: -64, z: -12 },
          { x: 64, z: -12 },
          { x: 64, z: 12 },
          { x: -64, z: 12 },
        ],
      },
      curbAndWater: {
        id: 'fixture:curb-and-water-na',
        description:
          'GSI dem5a_png synthetic Kanda-River 0x800000 NA channel resolved via parent dem_png (DEM10B) with independent waterSurfaceMask (never 0 m).',
        width: 8,
        height: 8,
        waterChannelRows: [3, 4],
        expectedDem5aLandElevationM: 31.2,
        expectedDem10bFallbackElevationM: 22.4,
      },
      abnormalTopology180: {
        id: 'fixture:abnormal-topology-180',
        description:
          'Negative topology stress fixtures reproducing KSJ N02-24 169-deg overshoot and 180-deg exact hairpin reversals.',
        expectedRejectionCode: 'TOPOLOGY_HAIRPIN_REVERSAL',
        reversal169Input: {
          physicalTrackId: 'fixture-abnormal-169',
          frameId: 'tokyo-corridor-ix-tp-2024',
          direction: 'southbound',
          operatingKm: 0.7,
          sections: [
            {
              vertices: [
                { x: 0, z: 0, elevation: SCHEMATIC_36M },
                { x: 0, z: 268, elevation: SCHEMATIC_36M },
                { x: 37.8, z: 74, elevation: SCHEMATIC_36M },
              ],
            },
          ],
        },
        reversal180Input: {
          physicalTrackId: 'fixture-abnormal-180',
          frameId: 'tokyo-corridor-ix-tp-2024',
          direction: 'northbound',
          operatingKm: 1.4,
          sections: [
            {
              vertices: [
                { x: 0, z: 0, elevation: SCHEMATIC_36M },
                { x: 0, z: -120, elevation: SCHEMATIC_36M },
                { x: 0, z: -67.2, elevation: SCHEMATIC_36M },
              ],
            },
          ],
        },
      },
      crossChunkSeam: {
        id: 'fixture:cross-chunk-seam-256m',
        description:
          '2x2 256 m sloped corridor grid straddling x=0 and z=0 chunk seams to verify cross-chunk continuity <= 0.02 m.',
        tileSizeM: 256,
        maxAllowedSeamErrorM: 0.02,
        bounds: { minX: -256, maxX: 256, minZ: -256, maxZ: 256, cellSizeM: 64 },
        gradeX: 0.014,
        gradeZ: -0.011,
        baseElevationTpM: 35.5,
      },
    },
  });
