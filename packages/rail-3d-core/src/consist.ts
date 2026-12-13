import type { PhysicalTrack, LocalMetricPosition as Point } from '@senkiro/contracts';
import { z } from 'zod';

import { sampleTrack } from './track.ts';
import { add, cross, dot, lerp, norm, scale, sub, unit } from './vector.ts';

const mm = z.number().positive();
const modelTemplate = z.object({
  couplerLengthMm: mm,
  bodyFrontXMm: mm,
  bodyRearXMm: z.number().negative(),
  doorCentersXMm: z.tuple([z.number(), z.number(), z.number(), z.number()]),
});

const e235Evidence = z.object({
  dispatchId: z.literal('P3.5-3D-W0-S3'),
  vehicleId: z.literal('sk:vehicle:jp:jr-east-e235-0'),
  commonDimensions: z.object({
    couplerLengthMm: z.object({ value: mm }),
    bogieCenterDistanceMm: z.object({ value: mm }),
    bodyWidthMm: z.object({ value: mm }),
    floorHeightMm: z.object({ value: mm }),
    doorClearWidthMm: z.object({ value: mm }),
  }),
  carTemplates: z.record(z.string(), modelTemplate),
  yamanote11CarConsist: z.object({
    totalCouplerLengthMm: mm,
    carsFrontToRearInnerLoop: z
      .array(
        z.object({
          orderIndex: z.number().int(),
          carNumber: z.number().int(),
          designationJa: z.string().min(1),
          templateId: z.string(),
          yawOffsetRad: z.union([z.literal(0), z.literal(Math.PI)]),
          centerOffsetFromLeadCouplerMm: z.number().negative(),
        }),
      )
      .length(11),
  }),
});

export interface CarDimensions {
  readonly carNumber: number;
  readonly designation: string;
  readonly centerOffsetM: number;
  readonly modelReversed: boolean;
  readonly bodyFrontXM: number;
  readonly bodyRearXM: number;
  readonly doorCentersXM: readonly number[];
}

export interface E235Consist {
  readonly bogieDistanceM: number;
  readonly couplerPitchM: number;
  readonly totalLengthM: number;
  readonly halfWidthM: number;
  readonly floorHeightM: number;
  readonly doorWidthM: number;
  readonly cars: readonly CarDimensions[];
}

export function readE235Dimensions(evidence: unknown): E235Consist {
  const {
    commonDimensions: d,
    carTemplates,
    yamanote11CarConsist: consist,
  } = e235Evidence.parse(evidence);
  const pitchMm = d.couplerLengthMm.value;
  if (
    consist.totalCouplerLengthMm !== pitchMm * consist.carsFrontToRearInnerLoop.length ||
    d.bogieCenterDistanceMm.value >= pitchMm
  ) {
    throw new RangeError('Inconsistent E235 consist length or bogie pitch');
  }
  return {
    bogieDistanceM: d.bogieCenterDistanceMm.value / 1000,
    couplerPitchM: pitchMm / 1000,
    totalLengthM: consist.totalCouplerLengthMm / 1000,
    halfWidthM: d.bodyWidthMm.value / 2000,
    floorHeightM: d.floorHeightMm.value / 1000,
    doorWidthM: d.doorClearWidthMm.value / 1000,
    cars: consist.carsFrontToRearInnerLoop.map((car, index) => {
      const template = carTemplates[car.templateId];
      if (
        !template ||
        template.couplerLengthMm !== pitchMm ||
        car.orderIndex !== index ||
        car.carNumber !== 11 - index ||
        car.centerOffsetFromLeadCouplerMm !== -(index + 0.5) * pitchMm ||
        (car.yawOffsetRad === Math.PI) !== (car.carNumber === 1)
      ) {
        throw new RangeError('Inconsistent E235 template, order or orientation');
      }
      return {
        carNumber: car.carNumber,
        designation: car.designationJa,
        centerOffsetM: car.centerOffsetFromLeadCouplerMm / 1000,
        modelReversed: car.yawOffsetRad === Math.PI,
        bodyFrontXM: template.bodyFrontXMm / 1000,
        bodyRearXM: template.bodyRearXMm / 1000,
        doorCentersXM: template.doorCentersXMm.map((offset) => offset / 1000),
      };
    }),
  };
}

export interface CarPose {
  readonly carNumber: number;
  readonly center: Point;
  readonly forward: Point;
  readonly up: Point;
  readonly right: Point;
  readonly frontBogie: Point;
  readonly rearBogie: Point;
  /** Vehicle frame axes are aligned to travel; rotate the tail asset separately. */
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly rollRad: number;
  readonly modelYawOffsetRad: 0 | typeof Math.PI;
  /** Planar offsets from the rail centreline, measured to the body centre at each station. */
  readonly sweep: {
    readonly frontM: number;
    readonly rearM: number;
    readonly middleM: number;
    readonly endOutsweepM: number;
    readonly midInthrowM: number;
    readonly halfWidthM: number;
    readonly leftReachM: number;
    readonly rightReachM: number;
  };
  readonly doors: readonly {
    readonly doorNumber: number;
    readonly side: 'left' | 'right';
    readonly center: Point;
  }[];
}

export interface E235Pose {
  readonly physicalTrackId: string;
  readonly leadCouplerSM: number;
  readonly leadBodyEndSM: number;
  readonly tailRemainingM: number;
  readonly cars: readonly CarPose[];
  readonly couplings: readonly {
    readonly frontCarNumber: number;
    readonly rearCarNumber: number;
    readonly couplerGapM: number;
    /** Signed tangent-direction clearance between adjacent body ends. */
    readonly bodyGapM: number;
  }[];
}

function findBogies(track: PhysicalTrack, centerSM: number, chordM: number) {
  const pair = (offset: number) => ({
    frontBogie: sampleTrack(track, centerSM + offset).position,
    rearBogie: sampleTrack(track, centerSM - offset).position,
  });
  let lo = chordM / 2;
  let hi = Math.min(track.lengthM - centerSM, centerSM);
  const length = (offset: number) => {
    const { frontBogie, rearBogie } = pair(offset);
    return norm(sub(frontBogie, rearBogie));
  };
  if (hi < lo) {
    throw new RangeError('Insufficient track for bogie support');
  }
  const straightToleranceM = 1e-9;
  if (chordM - length(lo) <= straightToleranceM) {
    return pair(lo);
  }
  // Use the first locally bracketed chord on either side of the nominal bogie positions.
  hi = Math.min(hi, lo + chordM);
  if (length(hi) < chordM) {
    throw new RangeError('Cannot fit the rigid bogie chord on the local track');
  }
  let bracket = Math.min(hi, lo + 0.25);
  while (length(bracket) < chordM) {
    lo = bracket;
    bracket = Math.min(hi, bracket + 0.25);
  }
  hi = bracket;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (length(mid) >= chordM) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return pair(hi);
}

export function solveE235Pose(
  track: PhysicalTrack,
  consist: E235Consist,
  leadCouplerSM: number,
): E235Pose {
  const tailRemainingM = leadCouplerSM - consist.totalLengthM;
  if (!(tailRemainingM >= 0 && leadCouplerSM <= track.lengthM)) {
    throw new RangeError('Compiled track must cover the complete consist');
  }
  const halfPitch = consist.couplerPitchM / 2;
  const frames = consist.cars.map((car) => {
    const centerSM = leadCouplerSM + car.centerOffsetM;
    const { frontBogie, rearBogie } = findBogies(track, centerSM, consist.bogieDistanceM);
    const center = lerp(frontBogie, rearBogie, 0.5);
    const forward = unit(sub(frontBogie, rearBogie));
    const flatRight = unit(cross(forward, { x: 0, y: 1, z: 0 }));
    const unbankedUp = cross(flatRight, forward);
    const centralRail = sampleTrack(track, centerSM);
    const cant = centralRail.cantRad;
    const right = add(scale(flatRight, Math.cos(cant)), scale(unbankedUp, Math.sin(cant)));
    const up = cross(right, forward);
    const along = (x: number) => add(center, scale(forward, x));
    const bodyFrontXM = car.modelReversed ? -car.bodyRearXM : car.bodyFrontXM;
    const bodyRearXM = car.modelReversed ? -car.bodyFrontXM : car.bodyRearXM;
    const offset = (x: number) =>
      dot(sub(along(x), sampleTrack(track, centerSM + x).position), flatRight);
    const frontM = offset(bodyFrontXM);
    const rearM = offset(bodyRearXM);
    const middleM = dot(sub(center, centralRail.position), flatRight);
    const doors = car.doorCentersXM.flatMap((x, index) =>
      (['left', 'right'] as const).map((side) => ({
        doorNumber: index + 1,
        side,
        center: add(
          add(along(car.modelReversed ? -x : x), scale(up, consist.floorHeightM)),
          scale(right, side === 'right' ? consist.halfWidthM : -consist.halfWidthM),
        ),
      })),
    );
    const pose: CarPose = {
      carNumber: car.carNumber,
      center,
      forward,
      right,
      up,
      frontBogie,
      rearBogie,
      yawRad: Math.atan2(-forward.z, forward.x),
      pitchRad: Math.atan2(forward.y, Math.hypot(forward.x, forward.z)),
      rollRad: cant === 0 ? 0 : -cant,
      modelYawOffsetRad: car.modelReversed ? Math.PI : 0,
      sweep: {
        frontM,
        rearM,
        middleM,
        halfWidthM: consist.halfWidthM * Math.cos(cant),
        endOutsweepM: Math.max(Math.abs(frontM), Math.abs(rearM)),
        midInthrowM: Math.abs(middleM),
        leftReachM: consist.halfWidthM * Math.cos(cant) - Math.min(0, frontM, rearM, middleM),
        rightReachM: consist.halfWidthM * Math.cos(cant) + Math.max(0, frontM, rearM, middleM),
      },
      doors,
    };
    return {
      pose,
      leadBodyEndSM: centerSM + bodyFrontXM,
      frontBody: along(bodyFrontXM),
      rearBody: along(bodyRearXM),
      frontCoupler: along(halfPitch),
      rearCoupler: along(-halfPitch),
    };
  });
  const lead = frames[0];
  if (!lead) {
    throw new RangeError('Empty consist');
  }
  return {
    physicalTrackId: track.physicalTrackId,
    leadCouplerSM,
    leadBodyEndSM: lead.leadBodyEndSM,
    tailRemainingM,
    cars: frames.map(({ pose }) => pose),
    couplings: frames.slice(1).map((rear, index) => {
      const front = frames[index] as (typeof frames)[number];
      return {
        frontCarNumber: front.pose.carNumber,
        rearCarNumber: rear.pose.carNumber,
        couplerGapM: norm(sub(front.rearCoupler, rear.frontCoupler)),
        bodyGapM: dot(
          sub(front.rearBody, rear.frontBody),
          unit(add(front.pose.forward, rear.pose.forward)),
        ),
      };
    }),
  };
}
