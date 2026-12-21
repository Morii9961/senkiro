/**
 * Station-to-station run controller and the live cab telemetry stream consumed by the cab MFDs and
 * the saloon LCDs. Line- and city-agnostic: stops are chainages on any `SmoothTrack`.
 *
 * Motion integrates on a fixed sub-step so results do not depend on the render frame rate. Braking
 * re-plans every sub-step to the exact stop mark (`a = v² / 2d`), and the train snaps onto the mark
 * with speed exactly 0, so consist dynamics fall absolutely still during the dwell.
 */

import { clamp, positiveModulo } from '../math/scalar.ts';
import type { DoorSideState, TrainDoorDriver } from './door-animation.ts';
import type { SmoothTrack } from './smooth-track.ts';

export interface RunStop {
  readonly stationId: string;
  /** Chainage of the train nose at the stop mark, metres. */
  readonly stopChainageM: number;
  readonly dwellS: number;
}

export interface RunProfileOptions {
  readonly maxSpeedMps: number;
  /** Starting acceleration (3.0 km/h/s by default). */
  readonly accelMps2: number;
  /** Planned braking rate used to choose the braking point. */
  readonly plannedBrakeMps2: number;
  /** Ceiling of the service brake (4.2 km/h/s by default); defines brake notch scaling. */
  readonly maxServiceBrakeMps2: number;
  /** Comfort jerk limit applied to traction changes. */
  readonly jerkLimitMps3: number;
  readonly powerNotches: number;
  readonly brakeNotches: number;
  /** Brake notch shown while standing at a stop (holding brake). */
  readonly holdingBrakeNotch: number;
  /** Consist mass; when `null`, brake force in kN is not reported (no invented mass). */
  readonly consistMassKg: number | null;
  readonly substepS: number;
  /** Optional chainage-dependent speed limit (m/s). */
  readonly speedLimitAt?: (chainageM: number) => number;
}

const KMH = 1 / 3.6;

export const DEFAULT_RUN_PROFILE: RunProfileOptions = {
  maxSpeedMps: 90 * KMH,
  accelMps2: 3.0 * KMH,
  plannedBrakeMps2: 2.8 * KMH,
  maxServiceBrakeMps2: 4.2 * KMH,
  jerkLimitMps3: 0.9,
  powerNotches: 4,
  brakeNotches: 7,
  holdingBrakeNotch: 2,
  consistMassKg: null,
  substepS: 1 / 240,
};

export type RunPhase = 'dwell' | 'accelerating' | 'cruising' | 'braking' | 'terminated';

export interface CabTelemetry {
  timeS: number;
  chainageM: number;
  speedMps: number;
  speedKmh: number;
  accelMps2: number;
  phase: RunPhase;
  powerNotch: number;
  brakeNotch: number;
  /** Service-brake effort as a fraction of `maxServiceBrakeMps2`. */
  brakeEffort: number;
  brakeDecelMps2: number;
  brakeForceKn: number | null;
  doorsLeft: DoorSideState;
  doorsRight: DoorSideState;
  /** False unless measured platform-door data exists for the current/next stop. */
  doorSyncAllowed: boolean;
  currentStationId: string | null;
  nextStationId: string | null;
  distanceToNextStopM: number | null;
  dwellRemainingS: number | null;
}

export class RunPlanError extends Error {
  override readonly name = 'RunPlanError';
}

export class TrainRunController {
  readonly track: SmoothTrack;
  readonly profile: RunProfileOptions;
  readonly stops: readonly RunStop[];
  private readonly doors: TrainDoorDriver | null;
  private s: number;
  private v = 0;
  private a = 0;
  private t = 0;
  private phase: RunPhase;
  private nextStop: number;
  private dwellLeft: number | null = null;
  private doorsOpened = false;
  private accumulator = 0;

  constructor(options: {
    track: SmoothTrack;
    stops: readonly RunStop[];
    /** Train nose chainage at t = 0. If it coincides with a stop, the run starts with a dwell. */
    startChainageM: number;
    profile?: Partial<RunProfileOptions>;
    doors?: TrainDoorDriver | null;
  }) {
    this.track = options.track;
    this.profile = { ...DEFAULT_RUN_PROFILE, ...(options.profile ?? {}) };
    this.doors = options.doors ?? null;
    if (options.stops.length === 0) {
      throw new RunPlanError('A run needs at least one stop.');
    }
    const sorted = [...options.stops].sort((x, y) => x.stopChainageM - y.stopChainageM);
    for (const stop of sorted) {
      if (!Number.isFinite(stop.stopChainageM) || !(stop.dwellS >= 0)) {
        throw new RunPlanError(`Stop ${stop.stationId} has an invalid chainage or dwell.`);
      }
      if (
        !this.track.closed &&
        (stop.stopChainageM < 0 || stop.stopChainageM > this.track.lengthM)
      ) {
        throw new RunPlanError(`Stop ${stop.stationId} lies outside the open track.`);
      }
    }
    this.stops = this.track.closed
      ? sorted.map((st) => ({
          ...st,
          stopChainageM: positiveModulo(st.stopChainageM, this.track.lengthM),
        }))
      : sorted;
    this.s = this.track.normaliseChainage(options.startChainageM);
    const atStop = this.stops.findIndex((st) => Math.abs(this.gap(st.stopChainageM)) < 1e-6);
    if (atStop >= 0) {
      this.nextStop = atStop;
      this.phase = 'dwell';
      this.beginDwell();
    } else {
      this.nextStop = this.firstStopAhead();
      this.phase = this.nextStop < 0 ? 'terminated' : 'accelerating';
    }
  }

  /** Signed distance from the nose to a stop along increasing chainage (wrapped on loops). */
  private gap(stopS: number): number {
    return this.track.closed ? positiveModulo(stopS - this.s, this.track.lengthM) : stopS - this.s;
  }

  /** Distance to a stop ahead; a loop's only stop seen from its own mark is one full lap away. */
  private distanceTo(stop: RunStop): number {
    const g = this.gap(stop.stopChainageM);
    return this.track.closed && g < 1e-9 ? this.track.lengthM : g;
  }

  private firstStopAhead(): number {
    let best = -1;
    let bestGap = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.stops.length; i += 1) {
      const g = this.gap((this.stops[i] as RunStop).stopChainageM);
      if (g > 1e-6 && g < bestGap) {
        best = i;
        bestGap = g;
      }
    }
    return best;
  }

  private beginDwell(): void {
    const stop = this.stops[this.nextStop] as RunStop;
    this.dwellLeft = stop.dwellS;
    this.doorsOpened = this.doors?.autoOpenAtStop(stop.stationId, this.t) ?? false;
  }

  get chainageM(): number {
    return this.s;
  }

  get speedMps(): number {
    return this.v;
  }

  get accelMps2(): number {
    return this.a;
  }

  get timeS(): number {
    return this.t;
  }

  get currentPhase(): RunPhase {
    return this.phase;
  }

  /** Motion input for `ConsistKinematics.update`. */
  get motion(): { headChainageM: number; speedMps: number; accelMps2: number } {
    return { headChainageM: this.s, speedMps: this.v, accelMps2: this.a };
  }

  /** Advances by a frame `dt` using fixed sub-steps (leftover time carries to the next frame). */
  step(dt: number): void {
    if (!(dt > 0)) {
      return;
    }
    this.accumulator += dt;
    const h = this.profile.substepS;
    while (this.accumulator >= h) {
      this.accumulator -= h;
      this.substep(h);
    }
  }

  private substep(h: number): void {
    const p = this.profile;
    this.t += h;
    if (this.phase === 'terminated') {
      this.v = 0;
      this.a = 0;
      return;
    }
    if (this.phase === 'dwell') {
      this.v = 0;
      this.a = 0;
      this.dwellLeft = Math.max(0, (this.dwellLeft ?? 0) - h);
      const doors = this.doors;
      if (doors && this.doorsOpened) {
        if (this.dwellLeft <= doors.closeDurationS) {
          doors.closeAll(this.t);
        }
        const closed =
          doors.state('L', this.t) === 'closed' && doors.state('R', this.t) === 'closed';
        if (this.dwellLeft > 0 || !closed) {
          return;
        }
      } else if (this.dwellLeft > 0) {
        return;
      }
      this.dwellLeft = null;
      this.doorsOpened = false;
      if (!this.track.closed && this.nextStop === this.stops.length - 1) {
        this.phase = 'terminated';
        return;
      }
      this.nextStop = (this.nextStop + 1) % this.stops.length;
      this.phase = 'accelerating';
      return;
    }
    const stop = this.stops[this.nextStop] as RunStop;
    const d = this.gap(stop.stopChainageM);
    const limit = Math.min(p.maxSpeedMps, p.speedLimitAt ? p.speedLimitAt(this.s) : p.maxSpeedMps);
    const need = d > 0 ? (this.v * this.v) / (2 * d) : Number.POSITIVE_INFINITY;
    let target: number;
    if (this.phase === 'braking' || need >= p.plannedBrakeMps2) {
      this.phase = 'braking';
      target = -Math.min(need, p.maxServiceBrakeMps2);
      this.a = target;
    } else {
      // Speed still gained while traction tapers to zero under the jerk limit: a² / 2j.
      const taper = this.a > 0 ? (this.a * this.a) / (2 * p.jerkLimitMps3) : 0;
      if (this.v + taper < limit - 0.01) {
        this.phase = 'accelerating';
        target = p.accelMps2;
      } else {
        this.phase = 'cruising';
        target = this.v > limit ? -p.plannedBrakeMps2 * 0.5 : 0;
      }
      const maxDa = p.jerkLimitMps3 * h;
      this.a = clamp(target, this.a - maxDa, this.a + maxDa);
    }
    let vNext = Math.max(0, this.v + this.a * h);
    if (this.phase !== 'braking' && vNext > limit && this.v <= limit) {
      vNext = limit;
      this.a = 0;
    }
    const advance = vNext * h;
    if (this.phase === 'braking' && (advance >= d || (d < 0.002 && vNext < 0.05))) {
      // Land exactly on the stop mark, exactly at rest.
      this.s = stop.stopChainageM;
      this.v = 0;
      this.a = 0;
      this.phase = 'dwell';
      this.beginDwell();
      return;
    }
    this.v = vNext;
    this.s = this.track.normaliseChainage(this.s + advance);
  }

  telemetry(): CabTelemetry {
    const p = this.profile;
    const moving = this.phase !== 'dwell' && this.phase !== 'terminated';
    const braking = this.a < 0;
    const brakeDecel = braking ? -this.a : 0;
    const stop = this.nextStop >= 0 ? (this.stops[this.nextStop] as RunStop) : null;
    const atStation = this.phase === 'dwell' ? (stop?.stationId ?? null) : null;
    const upcoming =
      this.phase === 'dwell'
        ? (this.stops[(this.nextStop + 1) % this.stops.length] as RunStop)
        : stop;
    const nextAvailable =
      upcoming !== null &&
      !(this.phase === 'terminated') &&
      !(this.phase === 'dwell' && !this.track.closed && this.nextStop === this.stops.length - 1);
    const doors = this.doors;
    const powerNotch =
      moving && this.a > 1e-9
        ? clamp(Math.ceil((this.a / p.accelMps2) * p.powerNotches - 1e-9), 1, p.powerNotches)
        : 0;
    const brakeNotch = braking
      ? clamp(
          Math.ceil((brakeDecel / p.maxServiceBrakeMps2) * p.brakeNotches - 1e-9),
          1,
          p.brakeNotches,
        )
      : moving
        ? 0
        : p.holdingBrakeNotch;
    return {
      timeS: this.t,
      chainageM: this.s,
      speedMps: this.v,
      speedKmh: this.v * 3.6,
      accelMps2: this.a,
      phase: this.phase,
      powerNotch,
      brakeNotch,
      brakeEffort: clamp(brakeDecel / p.maxServiceBrakeMps2, 0, 1),
      brakeDecelMps2: brakeDecel,
      brakeForceKn: p.consistMassKg === null ? null : (p.consistMassKg * brakeDecel) / 1000,
      doorsLeft: doors ? doors.state('L', this.t) : 'closed',
      doorsRight: doors ? doors.state('R', this.t) : 'closed',
      doorSyncAllowed: doors ? doors.doorSyncAllowed(atStation ?? stop?.stationId ?? null) : false,
      currentStationId: atStation,
      nextStationId: nextAvailable && upcoming ? upcoming.stationId : null,
      distanceToNextStopM: nextAvailable && upcoming ? this.distanceTo(upcoming) : null,
      dwellRemainingS: this.dwellLeft,
    };
  }
}
