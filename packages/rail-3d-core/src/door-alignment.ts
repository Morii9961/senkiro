import type {
  OpeningSide,
  LocalMetricPosition as Point,
  SkId,
  StoppingAnchor,
} from '@senkiro/contracts';

import type { E235Pose } from './consist.ts';
import { dot, isFinitePoint, norm, projectXZ, sub } from './vector.ts';

type DoorSide = Exclude<OpeningSide, 'unknown'>;

export interface SurveyedPlatform {
  readonly stationId: SkId<'station'>;
  readonly trackNumber: string;
  readonly physicalTrackId: string;
  readonly openingSide: DoorSide;
  /** Edge vertices span the entire usable platform and remain in survey order. */
  readonly edge: readonly Point[];
  readonly edgeSourceId: SkId<'source'>;
  readonly stop: {
    readonly arcSM: number;
    readonly reference: StoppingAnchor['stopRefType'];
    readonly sourceId: SkId<'source'>;
  };
  readonly doorTable?: {
    readonly sourceId: SkId<'source'>;
    readonly openings: readonly {
      readonly carNumber: number;
      readonly doorNumber: number;
      readonly center: Point;
      readonly widthM: number;
    }[];
    readonly minimumUsableOpeningM: number;
  };
}

type Failure =
  | 'SCHEMATIC_STOP'
  | 'UNKNOWN_SIDE'
  | 'PLATFORM_DOORS_UNAVAILABLE'
  | 'MISSING_INDEPENDENT_DOOR_TABLE'
  | 'WRONG_PLATFORM_OR_REFERENCE'
  | 'WRONG_SIDE'
  | 'STOP_OFFSET'
  | 'INVALID_EDGE_OR_DOOR_TABLE'
  | 'DOOR_OUTSIDE_PLATFORM'
  | 'DOOR_CENTER_OFFSET'
  | 'INSUFFICIENT_OPENING';

export interface DoorAlignmentResult {
  readonly doorSyncAllowed: boolean;
  readonly doorAlignmentStatus: StoppingAnchor['doorAlignmentStatus'];
  readonly reason: Failure | null;
  readonly stopOffsetM: number | null;
  readonly doors: readonly {
    readonly carNumber: number;
    readonly doorNumber: number;
    readonly projectedCenter: Point;
    readonly doorCenterDifferenceM: number;
    readonly longitudinalDifferenceM: number;
    readonly overlappingWidthM: number;
  }[];
}

export function verifyStopDoorAlignment(
  anchor: StoppingAnchor,
  pose: E235Pose,
  trainDoorWidthM: number,
  survey?: SurveyedPlatform,
): DoorAlignmentResult {
  function fail(
    reason: Failure,
    stopOffsetM: number | null = null,
    doors: DoorAlignmentResult['doors'] = [],
  ): DoorAlignmentResult {
    return {
      doorSyncAllowed: false,
      doorAlignmentStatus: stopOffsetM === null ? 'unverified' : 'misaligned',
      reason,
      stopOffsetM,
      doors,
    };
  }
  if (anchor.openingSide === 'unknown') {
    return fail('UNKNOWN_SIDE');
  }
  if (anchor.platformDoors !== 'installed') {
    return fail('PLATFORM_DOORS_UNAVAILABLE');
  }
  if (anchor.arrivalFidelity !== 'surveyed') {
    return fail('SCHEMATIC_STOP');
  }
  const table = survey?.doorTable;
  if (!survey || !table || table.openings.length === 0) {
    return fail('MISSING_INDEPENDENT_DOOR_TABLE');
  }
  if (
    survey.stationId !== anchor.stationId ||
    survey.trackNumber !== anchor.trackNumber ||
    survey.physicalTrackId !== anchor.physicalTrackId ||
    pose.physicalTrackId !== anchor.physicalTrackId ||
    survey.stop.reference !== anchor.stopRefType
  ) {
    return fail('WRONG_PLATFORM_OR_REFERENCE');
  }
  if (survey.openingSide !== anchor.openingSide) {
    return fail('WRONG_SIDE');
  }
  const stopSM = anchor.stopRefType === 'lead_coupler' ? pose.leadCouplerSM : pose.leadBodyEndSM;
  const stopOffsetM = Math.max(
    Math.abs(stopSM - survey.stop.arcSM),
    Math.abs(stopSM - anchor.arcSM),
  );
  if (!Number.isFinite(stopOffsetM) || stopOffsetM > 0.3 + 1e-9) {
    return fail('STOP_OFFSET', stopOffsetM);
  }
  if (
    survey.edge.length < 2 ||
    !survey.edge.every(isFinitePoint) ||
    !(Number.isFinite(trainDoorWidthM) && trainDoorWidthM > 0) ||
    !(Number.isFinite(table.minimumUsableOpeningM) && table.minimumUsableOpeningM > 0)
  ) {
    return fail('INVALID_EDGE_OR_DOOR_TABLE');
  }
  const key = (car: number, door: number) => `${car}/${door}`;
  const openings = new Map(
    table.openings.map((door) => [key(door.carNumber, door.doorNumber), door]),
  );
  const expected = pose.cars.flatMap((car) =>
    car.doors.filter(({ side }) => side === anchor.openingSide).map((door) => ({ car, door })),
  );
  if (
    expected.length === 0 ||
    new Set(expected.map(({ car, door }) => key(car.carNumber, door.doorNumber))).size !==
      expected.length ||
    openings.size !== expected.length ||
    openings.size !== table.openings.length
  ) {
    return fail('INVALID_EDGE_OR_DOOR_TABLE');
  }
  const doors: DoorAlignmentResult['doors'][number][] = [];
  for (const { car, door } of expected) {
    const measured = openings.get(key(car.carNumber, door.doorNumber));
    if (
      !measured ||
      !isFinitePoint(measured.center) ||
      !(measured.widthM > 0 && Number.isFinite(measured.widthM))
    ) {
      return fail('INVALID_EDGE_OR_DOOR_TABLE');
    }
    const projected = projectXZ(door.center, survey.edge);
    const measuredProjection = projectXZ(measured.center, survey.edge);
    if (!projected || !measuredProjection || projected.atEnd || measuredProjection.atEnd) {
      return fail('DOOR_OUTSIDE_PLATFORM', stopOffsetM, doors);
    }
    const side = dot(sub(projected.position, car.center), car.right);
    if ((anchor.openingSide === 'left' ? -side : side) <= 0) {
      return fail('WRONG_SIDE', stopOffsetM, doors);
    }
    const doorCenterDifferenceM = norm(sub(projected.position, measured.center));
    const longitudinalDifferenceM = Math.abs(projected.arcSM - measuredProjection.arcSM);
    const projectedHalf = trainDoorWidthM / 2;
    const measuredHalf = measured.widthM / 2;
    const overlappingWidthM = Math.max(
      0,
      Math.min(projected.arcSM + projectedHalf, measuredProjection.arcSM + measuredHalf) -
        Math.max(projected.arcSM - projectedHalf, measuredProjection.arcSM - measuredHalf),
    );
    doors.push({
      carNumber: car.carNumber,
      doorNumber: door.doorNumber,
      projectedCenter: projected.position,
      doorCenterDifferenceM,
      longitudinalDifferenceM,
      overlappingWidthM,
    });
  }
  if (
    doors.some(
      ({ doorCenterDifferenceM, longitudinalDifferenceM }) =>
        doorCenterDifferenceM > 0.15 + 1e-9 || longitudinalDifferenceM > 0.3 + 1e-9,
    )
  ) {
    return fail('DOOR_CENTER_OFFSET', stopOffsetM, doors);
  }
  if (
    doors.some(({ overlappingWidthM }) => overlappingWidthM + 1e-9 < table.minimumUsableOpeningM)
  ) {
    return fail('INSUFFICIENT_OPENING', stopOffsetM, doors);
  }
  return {
    doorSyncAllowed: true,
    doorAlignmentStatus: 'aligned',
    reason: null,
    stopOffsetM,
    doors,
  };
}
