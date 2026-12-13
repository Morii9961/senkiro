export interface MotionKnot {
  readonly timeMs: number;
  readonly arcSM: number;
  /** Shared arrival/departure velocity at this knot. Defaults to rest. */
  readonly speedMps?: number;
}

export interface DoorWindow {
  readonly openingMs: number;
  readonly openMs: number;
  readonly closingMs: number;
  readonly closedMs: number;
}

export interface RunScript {
  readonly knots: readonly MotionKnot[];
  readonly doorWindows?: readonly DoorWindow[];
  readonly checkpoints?: Readonly<Record<string, number>>;
}

export interface RunSample {
  readonly timeMs: number;
  readonly arcSM: number;
  readonly speedMps: number;
  readonly doorPhase: 'closed' | 'opening' | 'open' | 'closing';
  readonly doorFraction: number;
}

export interface RunTimeline {
  readonly durationMs: number;
  sample(timeMs: number, doorSyncAllowed?: boolean): RunSample;
  checkpointTime(name: string): number;
}

type Knot = Required<MotionKnot>;

function upperKnotIndex(knots: readonly Knot[], timeMs: number): number {
  let left = 0;
  let right = knots.length - 1;
  while (right - left > 1) {
    const middle = Math.floor((left + right) / 2);
    if ((knots[middle] as Knot).timeMs <= timeMs) {
      left = middle;
    } else {
      right = middle;
    }
  }
  return right;
}

export function createRunTimeline(script: RunScript): RunTimeline {
  const knots = script.knots.map(({ timeMs, arcSM, speedMps = 0 }) => ({
    timeMs,
    arcSM,
    speedMps,
  }));
  if (knots.length < 2 || knots[0]?.timeMs !== 0) {
    throw new RangeError('Schedule requires two knots and begins at 0 ms');
  }
  for (const [i, knot] of knots.entries()) {
    if (
      ![knot.timeMs, knot.arcSM, knot.speedMps].every(
        (value) => Number.isFinite(value) && value >= 0,
      )
    ) {
      throw new RangeError('Non-finite or negative schedule value');
    }
    const previous = knots[i - 1];
    if (previous) {
      const timeS = (knot.timeMs - previous.timeMs) / 1000;
      const distance = knot.arcSM - previous.arcSM;
      // Ordered cubic Bézier controls ensure s(t) never reverses, including constant dwells.
      if (
        timeS <= 0 ||
        distance < 0 ||
        timeS * (previous.speedMps + knot.speedMps) > 3 * distance
      ) {
        throw new RangeError(
          'Schedule times must increase and interpolated distance must be monotone',
        );
      }
    }
  }
  const durationMs = (knots.at(-1) as Knot).timeMs;
  const windows = (script.doorWindows ?? []).map((window) => ({ ...window }));
  let previousClosedMs = 0;
  for (const window of windows) {
    const { openingMs, openMs, closingMs, closedMs } = window;
    if (
      !(
        openingMs >= previousClosedMs &&
        openingMs < openMs &&
        openMs <= closingMs &&
        closingMs < closedMs &&
        closedMs <= durationMs
      )
    ) {
      throw new RangeError('Door windows must be ordered and disjoint');
    }
    for (let i = upperKnotIndex(knots, openingMs); i < knots.length; i++) {
      const a = knots[i - 1] as Knot;
      const b = knots[i] as Knot;
      if (a.timeMs >= closedMs) {
        break;
      }
      if (a.arcSM !== b.arcSM) {
        throw new RangeError('Door windows must stay inside a zero-speed dwell');
      }
    }
    previousClosedMs = closedMs;
  }
  const checkpoints = new Map(Object.entries(script.checkpoints ?? {}));
  for (const [name, t] of checkpoints) {
    if (!name.trim() || !(t >= 0 && t <= durationMs)) {
      throw new RangeError('Invalid run checkpoint');
    }
  }

  return {
    durationMs,
    sample(inputMs, doorSyncAllowed = false) {
      if (!Number.isFinite(inputMs)) {
        throw new RangeError('Invalid script time');
      }
      const timeMs = Math.max(0, Math.min(durationMs, inputMs));
      const upper = upperKnotIndex(knots, timeMs);
      const a = knots[upper - 1] as Knot;
      const b = knots[upper] as Knot;
      const timeS = (b.timeMs - a.timeMs) / 1000;
      const u = (timeMs - a.timeMs) / (b.timeMs - a.timeMs);
      const v = 1 - u;
      const p1 = (timeS * a.speedMps) / 3;
      const p3 = b.arcSM - a.arcSM;
      const p2 = p3 - (timeS * b.speedMps) / 3;
      const arcSM = a.arcSM + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u ** 3 * p3;
      const speedMps =
        inputMs < 0 || inputMs >= durationMs
          ? 0
          : (3 * (v * v * p1 + 2 * v * u * (p2 - p1) + u * u * (p3 - p2))) / timeS;
      const window = doorSyncAllowed
        ? windows.find((w) => timeMs >= w.openingMs && timeMs < w.closedMs)
        : undefined;
      if (!window) {
        return { timeMs, arcSM, speedMps, doorPhase: 'closed', doorFraction: 0 };
      }
      if (timeMs < window.openMs) {
        return {
          timeMs,
          arcSM,
          speedMps,
          doorPhase: 'opening',
          doorFraction: (timeMs - window.openingMs) / (window.openMs - window.openingMs),
        };
      }
      if (timeMs < window.closingMs) {
        return { timeMs, arcSM, speedMps, doorPhase: 'open', doorFraction: 1 };
      }
      return {
        timeMs,
        arcSM,
        speedMps,
        doorPhase: 'closing',
        doorFraction: (window.closedMs - timeMs) / (window.closedMs - window.closingMs),
      };
    },
    checkpointTime(name) {
      const time = checkpoints.get(name);
      if (time === undefined) {
        throw new RangeError(`Unknown run checkpoint: ${name}`);
      }
      return time;
    },
  };
}

export interface RunClockControls {
  readonly paused: boolean;
  readonly hidden: boolean;
  /** Disable automatic movement. Manual seek remains available. */
  readonly reducedMotion: boolean;
}

export interface RunClock {
  readonly timeline: RunTimeline;
  readonly controls: RunClockControls;
  readonly wallAnchorMs: number;
  readonly scriptAnchorMs: number;
}

function clockTime(clock: RunClock, wallTimeMs: number): number {
  if (!Number.isFinite(wallTimeMs) || wallTimeMs < clock.wallAnchorMs) {
    throw new RangeError('Wall time must use the same monotone clock');
  }
  const { paused, hidden, reducedMotion } = clock.controls;
  const elapsed = paused || hidden || reducedMotion ? 0 : wallTimeMs - clock.wallAnchorMs;
  return Math.min(clock.timeline.durationMs, clock.scriptAnchorMs + elapsed);
}

export function createRunClock(
  timeline: RunTimeline,
  wallTimeMs: number,
  controls: Partial<RunClockControls> = {},
): RunClock {
  if (!Number.isFinite(wallTimeMs)) {
    throw new RangeError('Invalid wall anchor time');
  }
  return {
    timeline,
    controls: { paused: false, hidden: false, reducedMotion: false, ...controls },
    wallAnchorMs: wallTimeMs,
    scriptAnchorMs: 0,
  };
}

export function setRunClockControls(
  clock: RunClock,
  wallTimeMs: number,
  changes: Partial<RunClockControls>,
): RunClock {
  return {
    ...clock,
    wallAnchorMs: wallTimeMs,
    scriptAnchorMs: clockTime(clock, wallTimeMs),
    controls: { ...clock.controls, ...changes },
  };
}

export function seekRunClock(clock: RunClock, wallTimeMs: number, scriptTimeMs: number): RunClock {
  clockTime(clock, wallTimeMs);
  const { timeMs } = clock.timeline.sample(scriptTimeMs);
  return { ...clock, wallAnchorMs: wallTimeMs, scriptAnchorMs: timeMs };
}

export function seekRunCheckpoint(clock: RunClock, wallTimeMs: number, name: string): RunClock {
  return seekRunClock(clock, wallTimeMs, clock.timeline.checkpointTime(name));
}

export function sampleRunClock(
  clock: RunClock,
  wallTimeMs: number,
  doorSyncAllowed = false,
): RunSample {
  return clock.timeline.sample(clockTime(clock, wallTimeMs), doorSyncAllowed);
}
