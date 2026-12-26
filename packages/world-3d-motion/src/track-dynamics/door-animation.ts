/**
 * Door-leaf driver for the fleet models (`door_{L|R}{1..4}_{a|b}`): 16 leaves per car, or 12 where
 * a car has three doors a side.
 *
 * A leaf's X is always evaluated in closed form: `x = x0 + strokeX * t*t*(3-2*t)`, where `t` is the
 * linear progress of the current side's open/close timeline at the query time. Nothing is ever
 * accumulated frame by frame, so leaves cannot creep, and a reversal mid-stroke continues from the
 * exact current progress.
 *
 * Honesty gate: `doorSyncAllowed` is `false` unless measured platform-door data (with a source id)
 * is supplied for the stop. Without it the driver refuses automatic opening at stops; a manual
 * command still animates (e.g. for a model viewer) but telemetry keeps reporting the flag as false.
 */

import { clamp, smoothstep01 } from '../math/scalar.ts';

export type DoorSide = 'L' | 'R';
export type DoorLeafSuffix = 'a' | 'b';
export type DoorLeafName = `door_${DoorSide}${1 | 2 | 3 | 4}_${DoorLeafSuffix}`;
export type DoorSideState = 'closed' | 'opening' | 'open' | 'closing';

export const DOOR_SIDES: readonly DoorSide[] = ['L', 'R'];
export const DOOR_POSITIONS = [1, 2, 3, 4] as const;

/** All 16 leaf node names in a stable order (L1a, L1b, …, R4b). */
export const DOOR_LEAF_NAMES: readonly DoorLeafName[] = DOOR_SIDES.flatMap((side) =>
  DOOR_POSITIONS.flatMap((pos) =>
    (['a', 'b'] as const).map((leaf) => `door_${side}${pos}_${leaf}` as DoorLeafName),
  ),
);

/** Leaves of a car with that many doors a side, in the same order. */
export const doorLeafNames = (doorsPerSide: number): readonly DoorLeafName[] =>
  DOOR_LEAF_NAMES.filter((name) => Number(name.charAt(6)) <= doorsPerSide);

/** Nominal half of a 1,300 mm bi-parting door opening; override with values read from the model. */
export const DEFAULT_LEAF_STROKE_M = 0.65;
export const DEFAULT_DOOR_OPEN_DURATION_S = 2.4;
export const DEFAULT_DOOR_CLOSE_DURATION_S = 3.0;

export interface DoorLeafRest {
  readonly name: DoorLeafName;
  /** Closed X of the leaf node in car-local metres. */
  readonly x0: number;
  /** Signed travel along car X when fully open. */
  readonly strokeX: number;
}

export class DoorRigError extends Error {
  override readonly name = 'DoorRigError';
}

/**
 * Builds the leaf rests from closed node X positions (as read from a GLB). Within each pair the
 * leaf with the smaller X opens towards −X, the other towards +X.
 */
export function doorLeafRestsFromNodes(
  closedX: Readonly<Record<string, number>>,
  leafStrokeM: number = DEFAULT_LEAF_STROKE_M,
  doorsPerSide: number = DOOR_POSITIONS.length,
): DoorLeafRest[] {
  const rests: DoorLeafRest[] = [];
  for (const side of DOOR_SIDES) {
    for (const pos of DOOR_POSITIONS.slice(0, doorsPerSide)) {
      const nameA = `door_${side}${pos}_a` as DoorLeafName;
      const nameB = `door_${side}${pos}_b` as DoorLeafName;
      const xa = closedX[nameA];
      const xb = closedX[nameB];
      if (xa === undefined || xb === undefined || !Number.isFinite(xa) || !Number.isFinite(xb)) {
        throw new DoorRigError(`Door pair ${side}${pos} is missing from the model (need a and b).`);
      }
      const aOpensNegative = xa <= xb;
      rests.push({ name: nameA, x0: xa, strokeX: aOpensNegative ? -leafStrokeM : leafStrokeM });
      rests.push({ name: nameB, x0: xb, strokeX: aOpensNegative ? leafStrokeM : -leafStrokeM });
    }
  }
  return rests;
}

/** Measured platform-door data for one stop. Only this unlocks automatic, platform-synced doors. */
export interface MeasuredPlatformDoorData {
  readonly stationId: string;
  /** Which car side faces the platform at this stop. */
  readonly side: DoorSide;
  /** Citation of the measurement (survey, operator drawing, …). Must be non-empty. */
  readonly sourceId: string;
}

interface SideTimeline {
  /** Linear progress at `t0`. */
  p0: number;
  /** +1 opening, −1 closing, 0 idle. */
  dir: number;
  t0: number;
}

export interface TrainDoorDriverOptions {
  /** One table of 16 leaves (12 with three doors a side) per car, in consist order. */
  readonly cars: readonly (readonly DoorLeafRest[])[];
  readonly openDurationS?: number;
  readonly closeDurationS?: number;
  readonly platformDoors?: readonly MeasuredPlatformDoorData[];
}

export class TrainDoorDriver {
  readonly openDurationS: number;
  readonly closeDurationS: number;
  private readonly cars: readonly (readonly DoorLeafRest[])[];
  private readonly sides: Record<DoorSide, SideTimeline> = {
    L: { p0: 0, dir: 0, t0: 0 },
    R: { p0: 0, dir: 0, t0: 0 },
  };
  private readonly measured = new Map<string, MeasuredPlatformDoorData>();

  constructor(options: TrainDoorDriverOptions) {
    this.openDurationS = options.openDurationS ?? DEFAULT_DOOR_OPEN_DURATION_S;
    this.closeDurationS = options.closeDurationS ?? DEFAULT_DOOR_CLOSE_DURATION_S;
    if (!(this.openDurationS > 0 && this.closeDurationS > 0)) {
      throw new RangeError('Door durations must be positive.');
    }
    for (const [i, leaves] of options.cars.entries()) {
      const names = new Set(leaves.map((l) => l.name));
      const expected = doorLeafNames(leaves.length === 12 ? 3 : 4);
      for (const name of expected) {
        if (!names.has(name)) {
          throw new DoorRigError(`Car ${i} has no leaf ${name}.`);
        }
      }
      if (leaves.length !== expected.length) {
        throw new DoorRigError(`Car ${i} must have exactly ${expected.length} door leaves.`);
      }
    }
    this.cars = options.cars;
    for (const m of options.platformDoors ?? []) {
      if (m.sourceId.trim().length === 0) {
        throw new DoorRigError(`Platform door data for ${m.stationId} has no source id.`);
      }
      this.measured.set(m.stationId, m);
    }
  }

  get carCount(): number {
    return this.cars.length;
  }

  /** True only when measured platform-door data exists for `stationId`. */
  doorSyncAllowed(stationId: string | null): boolean {
    return stationId !== null && this.measured.has(stationId);
  }

  /** Linear (un-eased) progress of a side at `nowS`, in [0, 1]. */
  progress(side: DoorSide, nowS: number): number {
    const tl = this.sides[side];
    if (tl.dir === 0) {
      return tl.p0;
    }
    const duration = tl.dir > 0 ? this.openDurationS : this.closeDurationS;
    return clamp(tl.p0 + (tl.dir * (nowS - tl.t0)) / duration, 0, 1);
  }

  state(side: DoorSide, nowS: number): DoorSideState {
    const tl = this.sides[side];
    const p = this.progress(side, nowS);
    if (tl.dir > 0) {
      return p >= 1 ? 'open' : 'opening';
    }
    if (tl.dir < 0) {
      return p <= 0 ? 'closed' : 'closing';
    }
    return p >= 1 ? 'open' : 'closed';
  }

  /** Starts opening or closing a side from its exact current progress. */
  command(side: DoorSide, action: 'open' | 'close', nowS: number): void {
    const p = this.progress(side, nowS);
    this.sides[side] = { p0: p, dir: action === 'open' ? 1 : -1, t0: nowS };
  }

  /**
   * Opens the platform-side doors for a stop if, and only if, measured door data exists. Returns
   * whether the doors were commanded.
   */
  autoOpenAtStop(stationId: string, nowS: number): boolean {
    const data = this.measured.get(stationId);
    if (!data) {
      return false;
    }
    this.command(data.side, 'open', nowS);
    return true;
  }

  closeAll(nowS: number): void {
    for (const side of DOOR_SIDES) {
      if (this.progress(side, nowS) > 0) {
        this.command(side, 'close', nowS);
      }
    }
  }

  /** `x0 + strokeX * t*t*(3-2*t)` for one leaf of one car. */
  leafX(carIndex: number, name: DoorLeafName, nowS: number): number {
    const leaves = this.cars[carIndex];
    const rest = leaves?.find((l) => l.name === name);
    if (!rest) {
      throw new DoorRigError(`Unknown leaf ${name} on car ${carIndex}.`);
    }
    const side = name.charAt(5) as DoorSide;
    return rest.x0 + rest.strokeX * smoothstep01(this.progress(side, nowS));
  }

  /** Writes every leaf X of one car into `out` (keyed by node name). */
  sampleCar(
    carIndex: number,
    nowS: number,
    out: Partial<Record<DoorLeafName, number>> = {},
  ): Partial<Record<DoorLeafName, number>> {
    const leaves = this.cars[carIndex];
    if (!leaves) {
      throw new DoorRigError(`Unknown car ${carIndex}.`);
    }
    const eased: Record<DoorSide, number> = {
      L: smoothstep01(this.progress('L', nowS)),
      R: smoothstep01(this.progress('R', nowS)),
    };
    for (const rest of leaves) {
      const side = rest.name.charAt(5) as DoorSide;
      out[rest.name] = rest.x0 + rest.strokeX * eased[side];
    }
    return out;
  }
}
