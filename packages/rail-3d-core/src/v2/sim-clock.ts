/**
 * V2-W1-S3 · Positionable simulation clock (rate / pause / seek) for the sandbox.
 *
 * Simulation time is "scene seconds since 00:00 JST" so the same value drives train phases and
 * the platform clock hands. Immutable value objects: every control returns a new clock.
 */

export interface SimClock {
  readonly wallAnchorMs: number;
  readonly simAnchorS: number;
  /** Simulation seconds per wall second. 0 is allowed (equivalent to paused). */
  readonly rate: number;
  readonly paused: boolean;
}

export const SECONDS_PER_DAY = 86_400;
export const MAX_SIM_RATE = 600;

function assertWall(wallMs: number): void {
  if (!Number.isFinite(wallMs)) {
    throw new RangeError('Invalid wall time');
  }
}

function assertRate(rate: number): void {
  if (!(Number.isFinite(rate) && rate >= 0 && rate <= MAX_SIM_RATE)) {
    throw new RangeError(`Simulation rate must be within [0, ${MAX_SIM_RATE}]`);
  }
}

export function createSimClock(init: {
  readonly wallMs: number;
  readonly simS: number;
  readonly rate?: number;
  readonly paused?: boolean;
}): SimClock {
  assertWall(init.wallMs);
  if (!Number.isFinite(init.simS)) {
    throw new RangeError('Invalid simulation time');
  }
  const rate = init.rate ?? 1;
  assertRate(rate);
  return Object.freeze({
    wallAnchorMs: init.wallMs,
    simAnchorS: init.simS,
    rate,
    paused: init.paused ?? false,
  });
}

/** Simulation seconds at a wall instant. Wall time may not run backwards past the anchor. */
export function simTimeAt(clock: SimClock, wallMs: number): number {
  assertWall(wallMs);
  if (wallMs < clock.wallAnchorMs) {
    throw new RangeError('Wall time precedes the clock anchor');
  }
  if (clock.paused) {
    return clock.simAnchorS;
  }
  return clock.simAnchorS + ((wallMs - clock.wallAnchorMs) / 1000) * clock.rate;
}

export function setSimRate(clock: SimClock, wallMs: number, rate: number): SimClock {
  assertRate(rate);
  return Object.freeze({
    ...clock,
    wallAnchorMs: wallMs,
    simAnchorS: simTimeAt(clock, wallMs),
    rate,
  });
}

export function setSimPaused(clock: SimClock, wallMs: number, paused: boolean): SimClock {
  return Object.freeze({
    ...clock,
    wallAnchorMs: wallMs,
    simAnchorS: simTimeAt(clock, wallMs),
    paused,
  });
}

/** Drag the time scrubber: jump to an absolute simulation time. */
export function seekSimClock(clock: SimClock, wallMs: number, simS: number): SimClock {
  simTimeAt(clock, wallMs);
  if (!Number.isFinite(simS)) {
    throw new RangeError('Invalid simulation time');
  }
  return Object.freeze({ ...clock, wallAnchorMs: wallMs, simAnchorS: simS });
}

export interface ClockHandAngles {
  /** Degrees clockwise from 12 o'clock, continuous (hands sweep, no 10:10 placeholder). */
  readonly hourDeg: number;
  readonly minuteDeg: number;
  readonly secondDeg: number;
}

export function clockHandAngles(simS: number): ClockHandAngles {
  if (!Number.isFinite(simS)) {
    throw new RangeError('Invalid simulation time');
  }
  const s = ((simS % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
  return {
    hourDeg: ((s / 3600) % 12) * 30,
    minuteDeg: ((s / 60) % 60) * 6,
    secondDeg: (s % 60) * 6,
  };
}

/** `HH:MM:SS` for 00:00-based scene seconds. */
export function formatSimTime(simS: number): string {
  const s = Math.floor(((simS % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
