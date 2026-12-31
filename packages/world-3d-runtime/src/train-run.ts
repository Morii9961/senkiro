import {
  type CabTelemetry,
  ConsistKinematics,
  DEFAULT_CONSIST_LAYOUT,
  type DoorSide,
  type SmoothTrack,
  type TrainDoorDriver,
  TrainRunController,
} from '@senkiro/world-3d-motion';
import * as THREE from 'three';
import type { StationStopPlan } from './platform-plan.ts';
import type { TrackApproach } from './station-layer.ts';

const DWELL_S = 28;
const OPEN_DELAY_S = 1.2;
const RESTART_AFTER_S = 10;

/** Nose to tail over couplers. */
export function trainLengthM(
  carCount: number,
  carLengthM: number = DEFAULT_CONSIST_LAYOUT.couplerPitchM,
): number {
  return carCount * carLengthM;
}

/**
 * Middle of each door along a car that is not modelled. Doors stand a little closer together than
 * an even division of the car, because of the couplers and the cab.
 */
export function evenDoorCentersM(doorsPerSide: number, carLengthM: number): number[] {
  const pitch = (0.96 * carLengthM) / doorsPerSide;
  return Array.from({ length: doorsPerSide }, (_, i) => (i - (doorsPerSide - 1) / 2) * pitch);
}

/** Consist index (0 leads) of a painted car number, and back; the mapping is its own inverse. */
export function consistIndexOfCar(
  carNumber: number,
  headCarNumber: number,
  carCount: number,
): number {
  return headCarNumber === 1 ? carNumber - 1 : carCount - carNumber;
}

/**
 * Demonstration service on one track: real run-curve physics between mapped stops. It is not a
 * timetable, and door opening is a demonstration on the mapped platform side, never a claim of
 * synchronised platform doors.
 */
export class TrainRun {
  readonly kinematics: ConsistKinematics;
  readonly stops: readonly StationStopPlan[];
  rate = 1;
  paused = false;
  readonly #track: SmoothTrack;
  readonly #doors: TrainDoorDriver;
  readonly #trackId: string;
  #controller: TrainRunController;
  #dwellFor: string | null = null;
  #opened = false;
  #closed = false;
  #terminatedS = 0;
  #loops = 0;
  #doorClockS = 0;

  constructor(options: {
    readonly trackId: string;
    readonly track: SmoothTrack;
    readonly stops: readonly StationStopPlan[];
    readonly doors: TrainDoorDriver;
    readonly carCount: number;
    readonly carPitchM?: number;
    /** Bogie pivots, metres from the middle of a car; of the standard car when absent. */
    readonly bogieX?: number;
  }) {
    this.#trackId = options.trackId;
    this.#track = options.track;
    this.#doors = options.doors;
    this.stops = options.stops;
    this.kinematics = new ConsistKinematics(options.track, {
      carCount: options.carCount,
      ...(options.carPitchM ? { couplerPitchM: options.carPitchM } : {}),
      ...(options.bogieX ? { bogieCentreDistanceM: 2 * options.bogieX } : {}),
    });
    this.#controller = this.#start(0);
    this.kinematics.update(this.#controller.motion, 0);
  }

  #start(fromStop: number): TrainRunController {
    const stops = this.stops.slice(this.#track.closed ? 0 : fromStop).map((s) => ({
      stationId: s.anchorId,
      stopChainageM: s.headChainageM,
      dwellS: DWELL_S,
    }));
    return new TrainRunController({
      track: this.#track,
      stops,
      startChainageM: this.stops[fromStop]?.headChainageM ?? 0,
    });
  }

  get loops(): number {
    return this.#loops;
  }

  /** Seconds on the door clock; doors follow the run rate like everything else on the train. */
  get doorClockS(): number {
    return this.#doorClockS;
  }

  /** Puts the train at a station, standing. */
  jumpTo(anchorId: string): boolean {
    const i = this.stops.findIndex((s) => s.anchorId === anchorId);
    if (i < 0) {
      return false;
    }
    this.#controller = this.#start(i);
    this.#resetDwell();
    // A jump skips the departure, including closing the doors at the previous station.
    this.#doors.command('L', 'close', this.#doorClockS);
    this.#doors.command('R', 'close', this.#doorClockS);
    this.#doorClockS += this.#doors.closeDurationS;
    this.kinematics.resetDynamics();
    this.kinematics.update(this.#controller.motion, 0);
    return true;
  }

  #resetDwell(): void {
    this.#dwellFor = null;
    this.#opened = false;
    this.#closed = false;
    this.#terminatedS = 0;
    this.#doors.closeAll(this.#doorClockS);
  }

  update(dt: number): void {
    const step = this.paused ? 0 : dt * this.rate;
    if (step > 0) {
      this.#doorClockS += step;
      this.#controller.step(step);
    }
    this.kinematics.update(this.#controller.motion, step);
    const t = this.#controller.telemetry();
    if (t.phase === 'dwell' && t.currentStationId) {
      this.#runDoors(t.currentStationId, t.dwellRemainingS ?? 0);
    } else if (t.phase === 'terminated') {
      this.#terminatedS += step;
      if (this.#terminatedS > RESTART_AFTER_S) {
        this.#loops += 1;
        this.#controller = this.#start(0);
        this.#resetDwell();
        this.kinematics.resetDynamics();
      }
    } else if (this.#dwellFor) {
      this.#resetDwell();
    }
  }

  #runDoors(anchorId: string, remainingS: number): void {
    if (this.#dwellFor !== anchorId) {
      this.#dwellFor = anchorId;
      this.#opened = false;
      this.#closed = false;
    }
    const side: DoorSide | null = this.stops.find((s) => s.anchorId === anchorId)?.doorSide ?? null;
    if (!side) {
      return;
    }
    if (!this.#opened && remainingS < DWELL_S - OPEN_DELAY_S && remainingS > 8) {
      this.#opened = true;
      this.#doors.command(side, 'open', this.#doorClockS);
    }
    if (this.#opened && !this.#closed && remainingS < this.#doors.closeDurationS + 3) {
      this.#closed = true;
      this.#doors.closeAll(this.#doorClockS);
    }
  }

  telemetry(): CabTelemetry {
    const t = this.#controller.telemetry();
    return {
      ...t,
      doorsLeft: this.#doors.state('L', this.#doorClockS),
      doorsRight: this.#doors.state('R', this.#doorClockS),
      doorSyncAllowed: false,
    };
  }

  get currentStop(): StationStopPlan | null {
    const { phase, currentStationId } = this.#controller.telemetry();
    return phase === 'dwell'
      ? (this.stops.find((s) => s.anchorId === currentStationId) ?? null)
      : null;
  }

  get platformSide(): DoorSide | null {
    return this.currentStop?.doorSide ?? null;
  }

  /** Level car frames (X ahead, Z right) this many metres in front of the head of the train. */
  framesAhead(metres: readonly number[]): THREE.Matrix4[] {
    const from = this.#controller.motion.headChainageM;
    return metres
      .filter((d) => this.#track.closed || from + d < this.#track.lengthM)
      .map((d) => {
        const p = this.#track.sample(from + d);
        return new THREE.Matrix4()
          .makeBasis(
            new THREE.Vector3(p.hx, 0, p.hz),
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(-p.lx, 0, -p.lz),
          )
          .setPosition(p.x, p.y, p.z);
      });
  }

  approach(): TrackApproach {
    const t = this.#controller.telemetry();
    const phase =
      t.phase === 'dwell' || t.phase === 'terminated'
        ? 'dwelling'
        : (t.distanceToNextStopM ?? 1e9) < 700
          ? 'approaching'
          : 'departed';
    return {
      trackId: this.#trackId,
      anchorId:
        phase === 'dwelling'
          ? (t.currentStationId ?? this.stops.at(-1)?.anchorId ?? null)
          : t.nextStationId,
      phase: phase === 'departed' ? 'idle' : phase,
      distanceM: phase === 'dwelling' ? 0 : t.distanceToNextStopM,
      dwellRemainingS: t.dwellRemainingS,
    };
  }
}
