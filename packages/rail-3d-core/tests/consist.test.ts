import type { StoppingAnchor } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import dimensions from '../../../docs/3d-research/e235-dimensions.json';
import {
  compilePhysicalTrack,
  readE235Dimensions,
  type SurveyedPlatform,
  solveE235Pose,
  type TrackVertex,
  verifyStopDoorAlignment,
} from '../src/index.ts';

const consist = readE235Dimensions(dimensions);
const vertex = (x: number, z = 0, y = 0): TrackVertex => ({
  x,
  z,
  elevation: {
    kind: 'schematic',
    railTopElevationM: null,
    basedOn: 'ground_dem',
    schematicElevationM: y,
  },
});
const trackFor = (vertices: TrackVertex[]) =>
  compilePhysicalTrack({
    physicalTrackId: 'fixture',
    direction: 'forward',
    operatingKm: null,
    frameId: 'fixture',
    sections: [{ vertices }],
  }).track;
const straight = trackFor([vertex(0), vertex(450)]);
const pose = solveE235Pose(straight, consist, 250);

describe('rigid E235 consist', () => {
  it('uses the W0 bogie pitch, 11→1 order and cab/Car 10 end doors', () => {
    expect(consist.bogieDistanceM).toBe(13.8);
    expect(consist.totalLengthM).toBe(220);
    expect(consist.couplerPitchM).toBe(20);
    expect(pose.cars.map(({ carNumber }) => carNumber)).toEqual([
      11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
    ]);
    const first = pose.cars[0];
    expect(consist.cars[0]?.designation).toBe('クハE235-0');
    expect(consist.cars[10]?.designation).toBe('クハE234-0');
    expect(first?.frontBogie.x).toBeCloseTo(246.9, 9);
    expect(first?.rearBogie.x).toBeCloseTo(233.1, 9);
    expect(first?.doors[0]?.center.x).toBeCloseTo(246.72, 9);
    expect(pose.cars[1]?.doors[0]?.center.x).toBeCloseTo(226.72, 9);
    expect(pose.cars[2]?.doors[0]?.center.x).toBeCloseTo(207.41, 9);
    expect(pose.cars[10]?.modelYawOffsetRad).toBe(Math.PI);
    expect(pose.cars[10]?.doors[0]?.center).toMatchObject({ x: 33.28, z: -1.475 });
    expect(pose.couplings).toHaveLength(10);
    expect(pose.couplings[0]?.bodyGapM).toBeCloseTo(0.5, 9);
    expect(pose.couplings[0]?.couplerGapM).toBeCloseTo(0, 9);
    expect(pose.tailRemainingM).toBe(30);
    expect(() => solveE235Pose(straight, consist, 219.99)).toThrow(/complete consist/);
  });

  it('fits the actual rigid chord on a sloped curve with out-sweep and verified cant only', () => {
    const radius = 250;
    const curve = Array.from({ length: 501 }, (_, i) =>
      vertex(radius * Math.sin(i / radius), radius * (1 - Math.cos(i / radius)), i * 0.02),
    );
    const first = solveE235Pose(trackFor(curve), consist, 300).cars[0];
    if (!first) {
      throw new Error('missing pose');
    }
    const { frontBogie: a, rearBogie: b } = first;
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeCloseTo(13.8, 7);
    expect(first.pitchRad).toBeCloseTo(Math.atan(0.02), 4);
    expect(first.yawRad).toBeLessThan(-1);
    expect(first.rollRad).toBe(0);
    expect(first.sweep.midInthrowM).toBeCloseTo(0.095, 2);
    expect(first.sweep.endOutsweepM).toBeGreaterThan(0.09);
    const cant = { radians: 0.04, sourceId: 'sk:source:test:cant' } as const;
    const canted = solveE235Pose(trackFor(curve.map((v) => ({ ...v, cant }))), consist, 300)
      .cars[0];
    expect(canted?.rollRad).toBe(-0.04);
    expect(canted?.right.y).toBeCloseTo(Math.sin(0.04), 4);
  });
});

describe('D3D-1 independent alignment', () => {
  const anchor: StoppingAnchor = {
    stationId: 'sk:station:test:station',
    trackNumber: '2',
    physicalTrackId: 'fixture',
    complexId: null,
    levelId: null,
    placeId: null,
    arcSM: 250,
    stopRefType: 'lead_coupler',
    openingSide: 'left',
    platformDoors: 'installed',
    arrivalFidelity: 'surveyed',
    doorAlignmentStatus: 'unverified',
    doorSyncAllowed: false,
  };
  // Synthetic survey fixture enumerates platform coordinates independently from the pose output.
  const doorXs = [
    [246.72, 242.47, 237.53, 232.59],
    [226.72, 222.47, 217.53, 212.59],
    [207.41, 202.47, 197.53, 192.59],
    [187.41, 182.47, 177.53, 172.59],
    [167.41, 162.47, 157.53, 152.59],
    [147.41, 142.47, 137.53, 132.59],
    [127.41, 122.47, 117.53, 112.59],
    [107.41, 102.47, 97.53, 92.59],
    [87.41, 82.47, 77.53, 72.59],
    [67.41, 62.47, 57.53, 52.59],
    [33.28, 37.53, 42.47, 47.41],
  ];
  const doorTable = {
    sourceId: 'sk:source:test:platform-doors',
    minimumUsableOpeningM: 1,
    openings: doorXs.flatMap((xs, i) =>
      xs.map((x, j) => ({
        carNumber: 11 - i,
        doorNumber: j + 1,
        center: { x, y: 1.1, z: -1.55 },
        widthM: 1.4,
      })),
    ),
  } as const;
  const survey: SurveyedPlatform = {
    stationId: anchor.stationId,
    trackNumber: '2',
    physicalTrackId: 'fixture',
    openingSide: 'left',
    edge: [
      { x: 20, y: 1.1, z: -1.55 },
      { x: 260, y: 1.1, z: -1.55 },
    ],
    edgeSourceId: 'sk:source:test:platform-edge',
    stop: { arcSM: 250, reference: 'lead_coupler', sourceId: 'sk:source:test:stop-survey' },
    doorTable,
  };
  const check = (stop: StoppingAnchor, platform: SurveyedPlatform | undefined) =>
    verifyStopDoorAlignment(stop, pose, consist.doorWidthM, platform);

  it('enables a complete independent survey and projects all 44 doors to the platform', () => {
    const result = check(anchor, survey);
    expect(result).toMatchObject({
      doorSyncAllowed: true,
      doorAlignmentStatus: 'aligned',
      stopOffsetM: 0,
    });
    expect(result.doors).toHaveLength(44);
    expect(result.doors[0]?.projectedCenter.z).toBe(-1.55);
  });

  it('requires available platform doors, compatible side and independent evidence', () => {
    expect(check(anchor, undefined)).toMatchObject({
      doorSyncAllowed: false,
      reason: 'MISSING_INDEPENDENT_DOOR_TABLE',
    });
    expect(check(anchor, { ...survey, openingSide: 'right' })).toMatchObject({
      doorSyncAllowed: false,
      reason: 'WRONG_SIDE',
    });
    expect(check({ ...anchor, openingSide: 'unknown' }, survey)).toMatchObject({
      doorSyncAllowed: false,
      reason: 'UNKNOWN_SIDE',
    });
    expect(check({ ...anchor, platformDoors: 'none' }, survey)).toMatchObject({
      doorSyncAllowed: false,
      reason: 'PLATFORM_DOORS_UNAVAILABLE',
    });
    expect(check({ ...anchor, arrivalFidelity: 'schematic' }, survey)).toMatchObject({
      doorSyncAllowed: false,
      reason: 'SCHEMATIC_STOP',
    });
  });

  it('rejects positive stop or door discrepancies above their separate thresholds', () => {
    expect(
      check(anchor, { ...survey, stop: { ...survey.stop, arcSM: 250.3 } }).doorSyncAllowed,
    ).toBe(true);
    expect(check(anchor, { ...survey, stop: { ...survey.stop, arcSM: 250.31 } })).toMatchObject({
      doorSyncAllowed: false,
      reason: 'STOP_OFFSET',
    });
    const shifted = (offset: number) => ({
      ...survey,
      doorTable: {
        ...doorTable,
        openings: doorTable.openings.map((door, i) => ({
          ...door,
          center: { ...door.center, x: door.center.x + (i === 0 ? offset : 0) },
        })),
      },
    });
    expect(check(anchor, shifted(0.15)).doorSyncAllowed).toBe(true);
    expect(check(anchor, shifted(0.16))).toMatchObject({
      doorSyncAllowed: false,
      reason: 'DOOR_CENTER_OFFSET',
    });
  });
});
