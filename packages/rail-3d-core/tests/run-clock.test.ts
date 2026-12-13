import { describe, expect, it } from 'vitest';

import {
  createRunClock,
  createRunTimeline,
  sampleRunClock,
  seekRunCheckpoint,
  seekRunClock,
  setRunClockControls,
} from '../src/index.ts';

const timeline = createRunTimeline({
  knots: [
    { timeMs: 0, arcSM: 220 },
    { timeMs: 2000, arcSM: 220 },
    { timeMs: 18000, arcSM: 500, speedMps: 12 },
    { timeMs: 42000, arcSM: 1100 },
    { timeMs: 50000, arcSM: 1100 },
  ],
  checkpoints: { K0: 0, K1: 7000, K2: 23217, K3: 37000, K4: 44000, K5: 48000 },
  doorWindows: [{ openingMs: 42500, openMs: 44900, closingMs: 47000, closedMs: 49800 }],
});

describe('deterministic rail run clock', () => {
  it('gives the same world s at matching times at 30, 60, 120 Hz and jittered cadence', () => {
    const origin = 13701.456;
    const clock = createRunClock(timeline, origin);
    const probes = [2000, 4193.007, 7000, 23217, 37999.7, 42000, 46441.3, 50000];
    for (const hz of [30, 60, 120, 'jitter'] as const) {
      let lastT = 0;
      let lastS = 220;
      for (const probe of probes) {
        for (let i = 0; ; i++) {
          const dt = hz === 'jitter' ? ([8, 32, 19, 43, 6][i % 5] as number) : 1000 / hz;
          if (lastT + dt >= probe) {
            break;
          }
          lastT += dt;
          const { arcSM } = sampleRunClock(clock, origin + lastT);
          expect(arcSM).toBeGreaterThanOrEqual(lastS);
          lastS = arcSM;
        }
        lastT = probe;
        expect(
          Math.abs(sampleRunClock(clock, origin + probe).arcSM - timeline.sample(probe).arcSM),
        ).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it('keeps pauses, hidden-tab time, manual checkpoints and reduced motion independent of daylight', () => {
    const start = createRunClock(timeline, 100);
    const paused = setRunClockControls(start, 7100, { paused: true });
    expect(sampleRunClock(paused, 600000).arcSM).toEqual(timeline.sample(7000).arcSM);
    const hidden = setRunClockControls(paused, 600000, { hidden: true, paused: false });
    expect(sampleRunClock(hidden, 900000).arcSM).toEqual(timeline.sample(7000).arcSM);
    const resumed = setRunClockControls(hidden, 900000, { hidden: false });
    expect(sampleRunClock(resumed, 900321).arcSM).toEqual(timeline.sample(7321).arcSM);
    const reduced = setRunClockControls(resumed, 901000, { reducedMotion: true });
    const seek = seekRunCheckpoint(reduced, 950000, 'K2');
    expect(sampleRunClock(seek, 1190000)).toEqual(timeline.sample(23217));
    const playing = setRunClockControls(seek, 1190000, { reducedMotion: false });
    expect(
      Math.abs(sampleRunClock(playing, 1190137).arcSM - timeline.sample(23354).arcSM),
    ).toBeLessThanOrEqual(0.01);
    expect(sampleRunClock(seekRunClock(playing, 1200000, 44000), 1200000)).toEqual(
      timeline.sample(44000),
    );
    expect(sampleRunClock(seekRunCheckpoint(playing, 1200000, 'K0'), 1200000).arcSM).toBe(220);
  });

  it('holds exact zero-speed dwells and exposes door phases only on the verified path', () => {
    expect(timeline.sample(1000)).toMatchObject({ arcSM: 220, speedMps: 0 });
    expect(timeline.sample(43700, true)).toMatchObject({
      arcSM: 1100,
      speedMps: 0,
      doorPhase: 'opening',
      doorFraction: 0.5,
    });
    expect(timeline.sample(45000, true)).toMatchObject({
      arcSM: 1100,
      speedMps: 0,
      doorPhase: 'open',
      doorFraction: 1,
    });
    expect(timeline.sample(48400, true)).toMatchObject({
      speedMps: 0,
      doorPhase: 'closing',
      doorFraction: 0.5,
    });
    expect(timeline.sample(49800, true)).toMatchObject({ doorPhase: 'closed', doorFraction: 0 });
    expect(timeline.sample(45000)).toMatchObject({ doorPhase: 'closed', doorFraction: 0 });
  });

  it('rejects backward motion, non-monotone velocity and moving door windows', () => {
    expect(() =>
      createRunTimeline({
        knots: [
          { timeMs: 0, arcSM: 1 },
          { timeMs: 1000, arcSM: 0 },
        ],
      }),
    ).toThrow(/monotone/);
    expect(() =>
      createRunTimeline({
        knots: [
          { timeMs: 0, arcSM: 0, speedMps: 4 },
          { timeMs: 1000, arcSM: 1 },
        ],
      }),
    ).toThrow(/monotone/);
    expect(() =>
      createRunTimeline({
        knots: [
          { timeMs: 0, arcSM: 0 },
          { timeMs: 1000, arcSM: 1 },
        ],
        doorWindows: [{ openingMs: 0, openMs: 200, closingMs: 300, closedMs: 400 }],
      }),
    ).toThrow(/zero-speed dwell/);
  });
});
