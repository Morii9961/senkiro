/**
 * V2-W1-S3 · Frequency-simulated multi-train scheduler on cleaned corridors.
 *
 * No timetable is claimed: every train follows a periodic trapezoidal run/dwell profile and trains
 * are spaced by an equal headway (`scheduleMode: 'frequency_simulation'`). Motion parameters are
 * labelled simulation assumptions, not vehicle specifications.
 */
import type { SkId } from '@senkiro/contracts';

import type { CleanedCorridor, CorridorStationLocation } from './corridor-builder.ts';

export interface MotionProfile {
  readonly cruiseSpeedMps: number;
  readonly accelMps2: number;
  readonly decelMps2: number;
  readonly dwellS: number;
  /** Dwell at the two ends of a shuttle service. Defaults to `dwellS`. */
  readonly terminalTurnaroundS?: number;
}

export interface LegRunSample {
  readonly distanceM: number;
  readonly speedMps: number;
}

function assertProfile(p: MotionProfile): void {
  for (const value of [p.cruiseSpeedMps, p.accelMps2, p.decelMps2]) {
    if (!(Number.isFinite(value) && value > 0)) {
      throw new RangeError('Motion profile speeds and rates must be positive');
    }
  }
  for (const value of [p.dwellS, p.terminalTurnaroundS ?? p.dwellS]) {
    if (!(Number.isFinite(value) && value >= 0)) {
      throw new RangeError('Dwell times must be non-negative');
    }
  }
}

/** Peak speed actually reached on a leg (triangular profile on short legs). */
export function legPeakSpeedMps(distanceM: number, p: MotionProfile): number {
  const { accelMps2: a, decelMps2: b, cruiseSpeedMps: v } = p;
  const needed = (v * v) / (2 * a) + (v * v) / (2 * b);
  return distanceM >= needed ? v : Math.sqrt((2 * distanceM * a * b) / (a + b));
}

export function legRunTimeS(distanceM: number, p: MotionProfile): number {
  if (!(Number.isFinite(distanceM) && distanceM >= 0)) {
    throw new RangeError('Leg distance must be non-negative');
  }
  if (distanceM === 0) {
    return 0;
  }
  const vp = legPeakSpeedMps(distanceM, p);
  const accelDist = (vp * vp) / (2 * p.accelMps2);
  const decelDist = (vp * vp) / (2 * p.decelMps2);
  return vp / p.accelMps2 + vp / p.decelMps2 + (distanceM - accelDist - decelDist) / vp;
}

/** Closed-form trapezoidal (or triangular) run from rest to rest. */
export function sampleLegRun(distanceM: number, p: MotionProfile, tS: number): LegRunSample {
  const total = legRunTimeS(distanceM, p);
  const t = Math.max(0, Math.min(total, tS));
  if (distanceM === 0) {
    return { distanceM: 0, speedMps: 0 };
  }
  const vp = legPeakSpeedMps(distanceM, p);
  const tAccel = vp / p.accelMps2;
  const tDecel = vp / p.decelMps2;
  const accelDist = (vp * vp) / (2 * p.accelMps2);
  const tCruise = total - tAccel - tDecel;
  if (t <= tAccel) {
    return { distanceM: 0.5 * p.accelMps2 * t * t, speedMps: p.accelMps2 * t };
  }
  if (t <= tAccel + tCruise) {
    return { distanceM: accelDist + vp * (t - tAccel), speedMps: vp };
  }
  const remaining = total - t;
  return {
    distanceM: Math.min(distanceM, distanceM - 0.5 * p.decelMps2 * remaining * remaining),
    speedMps: p.decelMps2 * remaining,
  };
}

export type ServiceDirection = 'forward' | 'reverse' | 'shuttle';

export interface FrequencyServiceSpec {
  readonly serviceId: string;
  readonly displayNameJa: string;
  readonly direction: ServiceDirection;
  /** `null` when the repo has no vehicle entity for the series (e.g. E233-0). */
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly vehicleSeriesLabel: string;
  readonly carCount: number;
  readonly consistLengthM: number;
  readonly consistLengthSource: string;
  readonly trainCount: number;
  readonly motion: MotionProfile;
  readonly phaseOffsetS?: number;
}

export interface StopInstance {
  readonly stopIndex: number;
  readonly stationId: SkId<'station'>;
  /** Distance travelled along the service path from the lap origin. */
  readonly pathUM: number;
  readonly corridorArcSM: number;
  readonly travelSign: 1 | -1;
  readonly arrivalS: number;
  readonly departureS: number;
  readonly terminal: boolean;
}

export interface ServicePath {
  readonly lapLengthM: number;
  readonly lapDurationS: number;
  readonly stops: readonly StopInstance[];
}

export interface SimTrainState {
  readonly trainId: string;
  readonly serviceId: string;
  readonly lineId: SkId<'line'>;
  readonly corridorId: string;
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly vehicleSeriesLabel: string;
  readonly carCount: number;
  readonly consistLengthM: number;
  readonly lapPhaseS: number;
  readonly pathUM: number;
  /** Consist centre on the corridor (wrapped for loops). */
  readonly arcSM: number;
  /** Lead coupler on the corridor (wrapped for loops, clamped for open lines). */
  readonly leadArcSM: number;
  /** +1 moving towards increasing corridor arc, −1 towards decreasing. */
  readonly travelSign: 1 | -1;
  readonly speedMps: number;
  readonly phase: 'dwelling' | 'running';
  readonly currentStopStationId: SkId<'station'> | null;
  readonly dwellRemainingS: number | null;
  readonly nextStopStationId: SkId<'station'>;
  readonly distanceToNextStopM: number;
  readonly scheduleMode: 'frequency_simulation';
}

export interface FrequencyService {
  readonly spec: FrequencyServiceSpec;
  readonly corridor: CleanedCorridor;
  readonly path: ServicePath;
  readonly headwayS: number;
  /** Lap phase τ ∈ [0, lapDuration) of train `index` at `simS`. */
  phaseOf(index: number, simS: number): number;
  sampleTrain(index: number, simS: number): SimTrainState;
  sampleAll(simS: number): SimTrainState[];
}

const mod = (value: number, m: number) => ((value % m) + m) % m;

interface PathStation {
  readonly station: CorridorStationLocation;
  readonly pathUM: number;
  readonly travelSign: 1 | -1;
  readonly terminal: boolean;
}

function planPath(
  corridor: CleanedCorridor,
  direction: ServiceDirection,
): {
  lapLengthM: number;
  stations: PathStation[];
  arcAt(u: number): { arc: number; sign: 1 | -1 };
} {
  const stops = corridor.stations.filter((s) => s.serviceStops);
  if (stops.length < 2) {
    throw new RangeError('A service needs at least two stopping stations');
  }
  const first = stops[0] as CorridorStationLocation;
  const last = stops.at(-1) as CorridorStationLocation;
  if (corridor.topology === 'loop') {
    if (direction === 'shuttle') {
      throw new RangeError('Loop corridors run forward or reverse services');
    }
    const L = corridor.lengthM;
    if (direction === 'forward') {
      return {
        lapLengthM: L,
        stations: stops.map((station) => ({
          station,
          pathUM: station.arcSM - first.arcSM,
          travelSign: 1,
          terminal: false,
        })),
        arcAt: (u) => ({ arc: first.arcSM + u, sign: 1 }),
      };
    }
    return {
      lapLengthM: L,
      stations: [first, ...stops.slice(1).toReversed()].map((station, i) => ({
        station,
        pathUM: i === 0 ? 0 : first.arcSM + L - station.arcSM,
        travelSign: -1,
        terminal: false,
      })),
      arcAt: (u) => ({ arc: first.arcSM - u, sign: -1 }),
    };
  }
  if (direction !== 'shuttle') {
    throw new RangeError('Open corridors run shuttle services');
  }
  const D = last.arcSM - first.arcSM;
  const outbound: PathStation[] = stops.map((station, i) => ({
    station,
    pathUM: station.arcSM - first.arcSM,
    travelSign: i === stops.length - 1 ? -1 : 1,
    terminal: i === 0 || i === stops.length - 1,
  }));
  const inbound: PathStation[] = stops
    .slice(1, -1)
    .toReversed()
    .map((station) => ({
      station,
      pathUM: D + (last.arcSM - station.arcSM),
      travelSign: -1,
      terminal: false,
    }));
  return {
    lapLengthM: 2 * D,
    stations: [...outbound, ...inbound],
    arcAt: (u) =>
      u < D ? { arc: first.arcSM + u, sign: 1 } : { arc: last.arcSM - (u - D), sign: -1 },
  };
}

export function createFrequencyService(
  corridor: CleanedCorridor,
  spec: FrequencyServiceSpec,
): FrequencyService {
  assertProfile(spec.motion);
  if (!(Number.isInteger(spec.trainCount) && spec.trainCount >= 1)) {
    throw new RangeError('trainCount must be a positive integer');
  }
  if (!(spec.consistLengthM > 0 && Number.isInteger(spec.carCount) && spec.carCount >= 1)) {
    throw new RangeError('Invalid consist');
  }
  const planned = planPath(corridor, spec.direction);
  const terminalDwell = spec.motion.terminalTurnaroundS ?? spec.motion.dwellS;
  const stops: StopInstance[] = [];
  let t = 0;
  for (const [i, ps] of planned.stations.entries()) {
    const dwell = ps.terminal ? terminalDwell : spec.motion.dwellS;
    const next = planned.stations[i + 1];
    const runLength = (next ? next.pathUM : planned.lapLengthM) - ps.pathUM;
    if (!(runLength > 0)) {
      throw new RangeError('Stopping stations must be strictly ordered along the path');
    }
    stops.push({
      stopIndex: i,
      stationId: ps.station.stationId,
      pathUM: ps.pathUM,
      corridorArcSM: ps.station.arcSM,
      travelSign: ps.travelSign,
      arrivalS: t,
      departureS: t + dwell,
      terminal: ps.terminal,
    });
    t += dwell + legRunTimeS(runLength, spec.motion);
  }
  const lapDurationS = t;
  const path: ServicePath = Object.freeze({
    lapLengthM: planned.lapLengthM,
    lapDurationS,
    stops: Object.freeze(stops),
  });
  const headwayS = lapDurationS / spec.trainCount;
  const half = spec.consistLengthM / 2;
  const wrapArc = (arc: number) =>
    corridor.topology === 'loop'
      ? mod(arc, corridor.lengthM)
      : Math.max(0, Math.min(corridor.lengthM, arc));

  const phaseOf = (index: number, simS: number) => {
    if (!(Number.isInteger(index) && index >= 0 && index < spec.trainCount)) {
      throw new RangeError('Train index out of range');
    }
    if (!Number.isFinite(simS)) {
      throw new RangeError('Invalid simulation time');
    }
    return mod(simS + (spec.phaseOffsetS ?? 0) - index * headwayS, lapDurationS);
  };

  const sampleTrain = (index: number, simS: number): SimTrainState => {
    const tau = phaseOf(index, simS);
    let k = stops.length - 1;
    for (let i = 1; i < stops.length; i++) {
      if ((stops[i] as StopInstance).arrivalS > tau) {
        k = i - 1;
        break;
      }
    }
    const stop = stops[k] as StopInstance;
    const nextStop = (stops[k + 1] ?? stops[0]) as StopInstance;
    const runLength = (stops[k + 1] ? nextStop.pathUM : planned.lapLengthM) - stop.pathUM;
    const dwelling = tau < stop.departureS;
    const run = dwelling
      ? { distanceM: 0, speedMps: 0 }
      : sampleLegRun(runLength, spec.motion, tau - stop.departureS);
    const pathUM = stop.pathUM + run.distanceM;
    // A shuttle reverses while standing at the far terminal: use the stop's departing sign.
    const { arc, sign } = dwelling
      ? { arc: stop.corridorArcSM, sign: stop.travelSign }
      : planned.arcAt(pathUM);
    return {
      trainId: `${spec.serviceId}#${index}`,
      serviceId: spec.serviceId,
      lineId: corridor.lineId,
      corridorId: corridor.corridorId,
      vehicleSeriesId: spec.vehicleSeriesId,
      vehicleSeriesLabel: spec.vehicleSeriesLabel,
      carCount: spec.carCount,
      consistLengthM: spec.consistLengthM,
      lapPhaseS: tau,
      pathUM,
      arcSM: wrapArc(arc),
      leadArcSM: wrapArc(arc + sign * half),
      travelSign: sign,
      speedMps: run.speedMps,
      phase: dwelling ? 'dwelling' : 'running',
      currentStopStationId: dwelling ? stop.stationId : null,
      dwellRemainingS: dwelling ? stop.departureS - tau : null,
      nextStopStationId: dwelling ? stop.stationId : nextStop.stationId,
      distanceToNextStopM: dwelling ? 0 : runLength - run.distanceM,
      scheduleMode: 'frequency_simulation',
    };
  };

  return Object.freeze({
    spec,
    corridor,
    path,
    headwayS,
    phaseOf,
    sampleTrain,
    sampleAll: (simS: number) =>
      Array.from({ length: spec.trainCount }, (_, i) => sampleTrain(i, simS)),
  });
}

export interface MultiTrainSchedule {
  readonly services: readonly FrequencyService[];
  service(serviceId: string): FrequencyService;
  sampleAll(simS: number): SimTrainState[];
}

export function createMultiTrainSchedule(
  services: readonly FrequencyService[],
): MultiTrainSchedule {
  const byId = new Map<string, FrequencyService>();
  for (const service of services) {
    if (byId.has(service.spec.serviceId)) {
      throw new RangeError(`Duplicate service id ${service.spec.serviceId}`);
    }
    byId.set(service.spec.serviceId, service);
  }
  return Object.freeze({
    services: Object.freeze([...services]),
    service(serviceId: string) {
      const found = byId.get(serviceId);
      if (!found) {
        throw new RangeError(`Unknown service ${serviceId}`);
      }
      return found;
    },
    sampleAll: (simS: number) => services.flatMap((s) => s.sampleAll(simS)),
  });
}

/** Simulation assumptions (not vehicle specifications) for the default sandbox services. */
export const SANDBOX_MOTION_ASSUMPTIONS = Object.freeze({
  commuter: Object.freeze({
    cruiseSpeedMps: 25,
    accelMps2: 0.8,
    decelMps2: 1.0,
    dwellS: 30,
    terminalTurnaroundS: 120,
  }),
  shinkansenVista: Object.freeze({
    cruiseSpeedMps: 30,
    accelMps2: 0.7,
    decelMps2: 0.7,
    dwellS: 60,
    terminalTurnaroundS: 240,
  }),
} satisfies Record<string, MotionProfile>);

export interface TokyoV2SandboxCorridors {
  readonly yamanote: CleanedCorridor;
  readonly chuoRapid: CleanedCorridor;
  readonly shinkansenVista?: CleanedCorridor;
}

/**
 * Default sandbox fleet. Train counts are visual density choices, not real headways. E235-0
 * length comes from the repo's E235 evidence (11 × 20 m); E233-0 and N700S lengths are schematic.
 */
export function createTokyoV2SandboxServices(
  corridors: TokyoV2SandboxCorridors,
): FrequencyService[] {
  const e235 = {
    vehicleSeriesId: 'sk:vehicle:jp:jr-east-e235-0' as SkId<'vehicle'>,
    vehicleSeriesLabel: 'E235-0',
    carCount: 11,
    consistLengthM: 220,
    consistLengthSource: 'docs/3d-research/e235-dimensions.json (11 cars × 20 m coupler pitch)',
    motion: SANDBOX_MOTION_ASSUMPTIONS.commuter,
  } as const;
  const services = [
    createFrequencyService(corridors.yamanote, {
      ...e235,
      serviceId: 'yamanote-outer',
      displayNameJa: '山手線 外回り',
      direction: 'forward',
      trainCount: 12,
    }),
    createFrequencyService(corridors.yamanote, {
      ...e235,
      serviceId: 'yamanote-inner',
      displayNameJa: '山手線 内回り',
      direction: 'reverse',
      trainCount: 12,
      phaseOffsetS: 75,
    }),
    createFrequencyService(corridors.chuoRapid, {
      serviceId: 'chuo-rapid',
      displayNameJa: '中央線快速 新宿↔東京',
      direction: 'shuttle',
      vehicleSeriesId: null,
      vehicleSeriesLabel: 'E233-0',
      carCount: 10,
      consistLengthM: 200,
      consistLengthSource: 'schematic: 10 cars × 20 m (no E233-0 entity in repo)',
      trainCount: 4,
      motion: SANDBOX_MOTION_ASSUMPTIONS.commuter,
    }),
  ];
  if (corridors.shinkansenVista) {
    services.push(
      createFrequencyService(corridors.shinkansenVista, {
        serviceId: 'tokaido-shinkansen-vista',
        displayNameJa: '東海道新幹線 远景示意',
        direction: 'shuttle',
        vehicleSeriesId: 'sk:vehicle:jp:shinkansen-n700s' as SkId<'vehicle'>,
        vehicleSeriesLabel: 'N700S',
        carCount: 16,
        consistLengthM: 400,
        consistLengthSource: 'schematic: 16 cars × 25 m',
        trainCount: 1,
        motion: SANDBOX_MOTION_ASSUMPTIONS.shinkansenVista,
      }),
    );
  }
  return services;
}
