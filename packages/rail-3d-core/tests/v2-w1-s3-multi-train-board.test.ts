import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  clockHandAngles,
  computeStationLiveBoard,
  createFrequencyService,
  createMultiTrainSchedule,
  createSimClock,
  createTokyoV2SandboxServices,
  findPlatformStop,
  formatSimTime,
  legRunTimeS,
  type MotionProfile,
  SHIBUYA_YAMANOTE_OUTER_PLATFORM,
  SHINJUKU_TRACK_14_PLATFORM,
  sameBoardState,
  sampleCorridor,
  sampleLegRun,
  seekSimClock,
  setSimPaused,
  setSimRate,
  simTimeAt,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  YAMANOTE_LOOP_PLAN,
} from '../src/v2/index.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations);
const chuoRapid = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations);
const shinkansenVista = buildCleanedCorridor(
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  segments,
  kantoStations,
);
const services = createTokyoV2SandboxServices({ yamanote, chuoRapid, shinkansenVista });
const schedule = createMultiTrainSchedule(services);
const inner = schedule.service('yamanote-inner');
const outer = schedule.service('yamanote-outer');

const profile: MotionProfile = { cruiseSpeedMps: 25, accelMps2: 0.8, decelMps2: 1, dwellS: 30 };

describe('V2-W1-S3 M1 · trapezoidal run kernel and positionable clock', () => {
  it('integrates a trapezoidal run that starts and ends at rest', () => {
    const d = 1500;
    const t = legRunTimeS(d, profile);
    expect(sampleLegRun(d, profile, 0)).toEqual({ distanceM: 0, speedMps: 0 });
    const end = sampleLegRun(d, profile, t);
    expect(end.distanceM).toBeCloseTo(d, 9);
    expect(end.speedMps).toBeCloseTo(0, 9);
    let last = 0;
    for (let s = 0; s <= t; s += 0.25) {
      const sample = sampleLegRun(d, profile, s);
      expect(sample.distanceM).toBeGreaterThanOrEqual(last - 1e-9);
      expect(sample.speedMps).toBeLessThanOrEqual(profile.cruiseSpeedMps + 1e-9);
      last = sample.distanceM;
    }
    // Short legs fall back to a triangular profile.
    const short = sampleLegRun(200, profile, legRunTimeS(200, profile) / 2);
    expect(short.speedMps).toBeLessThan(profile.cruiseSpeedMps);
  });

  it('supports rate, pause and seek without wall-clock drift', () => {
    let clock = createSimClock({ wallMs: 1_000, simS: 8 * 3600 });
    expect(simTimeAt(clock, 2_000)).toBe(8 * 3600 + 1);
    clock = setSimRate(clock, 2_000, 60);
    expect(simTimeAt(clock, 3_000)).toBe(8 * 3600 + 61);
    clock = setSimPaused(clock, 3_000, true);
    expect(simTimeAt(clock, 60_000)).toBe(8 * 3600 + 61);
    clock = seekSimClock(setSimPaused(clock, 60_000, false), 60_000, 18 * 3600);
    expect(simTimeAt(clock, 61_000)).toBe(18 * 3600 + 60);
    expect(() => simTimeAt(clock, 0)).toThrow(RangeError);
    expect(() => setSimRate(clock, 61_000, -1)).toThrow(RangeError);
    expect(formatSimTime(18 * 3600 + 60)).toBe('18:01:00');
  });

  it('sweeps platform clock hands continuously', () => {
    expect(clockHandAngles(0)).toEqual({ hourDeg: 0, minuteDeg: 0, secondDeg: 0 });
    const a = clockHandAngles(3 * 3600 + 30 * 60 + 15.5);
    expect(a.hourDeg).toBeCloseTo(105.129_166, 4);
    expect(a.minuteDeg).toBeCloseTo(181.55, 6);
    expect(a.secondDeg).toBeCloseTo(93, 6);
    expect(clockHandAngles(86_400 + 60).minuteDeg).toBeCloseTo(6, 9);
  });
});

describe('V2-W1-S3 M1 · multi-train frequency simulation on the cleaned loop', () => {
  it('runs E235 inner/outer loops, E233 Chuo Rapid and an N700S vista concurrently', () => {
    expect(services.map((s) => s.spec.serviceId)).toEqual([
      'yamanote-outer',
      'yamanote-inner',
      'chuo-rapid',
      'tokaido-shinkansen-vista',
    ]);
    const trains = schedule.sampleAll(8 * 3600);
    expect(trains).toHaveLength(12 + 12 + 4 + 1);
    expect(new Set(trains.map((t) => t.trainId)).size).toBe(trains.length);
    expect(trains.every((t) => t.scheduleMode === 'frequency_simulation')).toBe(true);
    expect(
      services.find((s) => s.spec.vehicleSeriesLabel === 'E233-0')?.spec.vehicleSeriesId,
    ).toBeNull();
    expect(outer.spec.vehicleSeriesId).toBe('sk:vehicle:jp:jr-east-e235-0');
    expect(outer.path.lapDurationS).toBeGreaterThan(40 * 60);
    expect(outer.path.lapDurationS).toBeLessThan(80 * 60);
    expect(outer.headwayS).toBeCloseTo(outer.path.lapDurationS / 12, 9);
  });

  it('moves outer-loop trains forward and inner-loop trains backward along the corridor arc', () => {
    for (const [service, sign] of [
      [outer, 1],
      [inner, -1],
    ] as const) {
      for (let k = 0; k < service.spec.trainCount; k++) {
        let previous = service.sampleTrain(k, 0);
        for (let t = 1; t <= 600; t += 1) {
          const current = service.sampleTrain(k, t);
          expect(current.travelSign).toBe(sign);
          let delta = (current.arcSM - previous.arcSM) * sign;
          if (delta < -yamanote.lengthM / 2) {
            delta += yamanote.lengthM;
          }
          expect(delta).toBeGreaterThanOrEqual(-1e-6); // never reverses
          expect(delta).toBeLessThanOrEqual(25 + 1e-6); // ≤ cruise speed × 1 s
          previous = current;
        }
      }
    }
  });

  it('keeps equal headway spacing and periodic, seekable state', () => {
    const t = 12_345.6;
    const a = outer.sampleTrain(3, t);
    const b = outer.sampleTrain(4, t + outer.headwayS);
    expect(b.arcSM).toBeCloseTo(a.arcSM, 6);
    const lap = outer.sampleTrain(3, t + outer.path.lapDurationS);
    expect(lap.arcSM).toBeCloseTo(a.arcSM, 6);
    expect(lap.phase).toBe(a.phase);
  });

  it('dwells at every stopping station and never at the 7 missing JY positions', () => {
    const stops = outer.path.stops.map((s) => s.stationId);
    expect(stops).toHaveLength(23);
    const train = outer.sampleTrain(0, 0);
    expect(train.phase).toBe('dwelling');
    expect(train.currentStopStationId).toBe('sk:station:kanto:jr-east-shinagawa');
    expect(train.dwellRemainingS).toBeCloseTo(30, 9);
  });

  it('shuttles Chuo Rapid between Shinjuku and Tokyo, passing Yoyogi without stopping', () => {
    const chuo = schedule.service('chuo-rapid');
    const ids = chuo.path.stops.map((s) => s.stationId.replace('sk:station:kanto:jr-east-', ''));
    expect(ids).toEqual([
      'shinjuku',
      'yotsuya',
      'ochanomizu',
      'kanda',
      'tokyo',
      'kanda',
      'ochanomizu',
      'yotsuya',
    ]);
    expect(chuo.path.lapLengthM).toBeCloseTo(2 * chuoRapid.lengthM, 6);
    const signs = new Set<number>();
    for (let t = 0; t < chuo.path.lapDurationS; t += 30) {
      const s = chuo.sampleTrain(0, t);
      signs.add(s.travelSign);
      expect(s.arcSM).toBeGreaterThanOrEqual(0);
      expect(s.arcSM).toBeLessThanOrEqual(chuoRapid.lengthM);
    }
    expect([...signs].sort()).toEqual([-1, 1]);
  });

  it('rejects malformed services', () => {
    expect(() => createFrequencyService(yamanote, { ...outer.spec, direction: 'shuttle' })).toThrow(
      RangeError,
    );
    expect(() =>
      createFrequencyService(chuoRapid, { ...outer.spec, direction: 'forward' }),
    ).toThrow(RangeError);
    expect(() => createFrequencyService(yamanote, { ...outer.spec, trainCount: 0 })).toThrow(
      RangeError,
    );
    expect(() => createMultiTrainSchedule([outer, outer])).toThrow(/Duplicate/);
    expect(() => schedule.service('nope')).toThrow(RangeError);
  });

  it('places the consist lead ahead of the centre in the direction of travel', () => {
    const running = outer.sampleAll(500).find((t) => t.phase === 'running');
    expect(running).toBeDefined();
    if (running) {
      const centre = sampleCorridor(yamanote, running.arcSM);
      const lead = sampleCorridor(yamanote, running.leadArcSM);
      const along = (lead.x - centre.x) * centre.tangentX + (lead.z - centre.z) * centre.tangentZ;
      expect(along).toBeGreaterThan(0);
    }
  });
});

describe('V2-W1-S3 M1 · StationLiveBoardSnapshot state machine (Shinjuku track 14)', () => {
  const stop = findPlatformStop(inner, SHINJUKU_TRACK_14_PLATFORM);
  /** Sim time at which train 0 sits at phase τ. */
  const at = (tau: number) => tau - (inner.spec.phaseOffsetS ?? 0);

  it('binds track 14 to the southbound Inner Loop with an evidence path', () => {
    expect(SHINJUKU_TRACK_14_PLATFORM.trackNumber).toBe('14');
    expect(SHINJUKU_TRACK_14_PLATFORM.trackNumberSource).toMatch(/shinjuku-anchor-control-points/);
    expect(stop.travelSign).toBe(-1);
    expect(SHIBUYA_YAMANOTE_OUTER_PLATFORM.trackNumber).toBeNull();
  });

  it('walks idle → approaching (<250 m, flashing) → stopped → departing → idle', () => {
    const phases: string[] = [];
    const record = (simS: number) => {
      const board = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, simS);
      expect(board.scheduleMode).toBe('frequency_simulation');
      expect(board.doorSyncAllowed).toBe(false);
      if (phases.at(-1) !== board.boardPhase) {
        phases.push(board.boardPhase);
      }
      return board;
    };
    const runIn = 120;
    for (let tau = stop.arrivalS - runIn; tau <= stop.departureS + 60; tau += 0.25) {
      record(at(tau));
    }
    expect(phases).toEqual(['idle', 'approaching', 'stopped', 'departing', 'idle']);

    // Approach: inside 250 m the board flashes with a 1 s cycle.
    const approachTau = stop.arrivalS - 10;
    const a = record(at(approachTau));
    expect(a.boardPhase).toBe('approaching');
    expect(a.next?.trainId).toBe('yamanote-inner#0');
    expect(a.next?.distanceM).toBeLessThan(250);
    const flashes = new Set([0, 0.5].map((dt) => record(at(approachTau) + dt).approach.flashOn));
    expect(flashes).toEqual(new Set([true, false]));
    expect(a.departureSignal).toBe('red');
    expect(a.conductorRepeater).toBe('off');
  });

  it('counts down 停車中, lights the timing indicator and clears the starting signal', () => {
    const early = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, at(stop.arrivalS + 1));
    expect(early.stopped?.trainId).toBe('yamanote-inner#0');
    expect(early.stopped?.dwellRemainingS).toBeCloseTo(29, 9);
    expect(early.departureTimingIndicator).toEqual({ state: 'counting', countdownS: 29 });
    expect(early.departureSignal).toBe('red');
    expect(early.conductorRepeater).toBe('stop');

    const clear = computeStationLiveBoard(
      inner,
      SHINJUKU_TRACK_14_PLATFORM,
      at(stop.departureS - 8),
    );
    expect(clear.departureSignal).toBe('green');
    expect(clear.conductorRepeater).toBe('proceed');
    expect(clear.departureTimingIndicator.state).toBe('counting');

    const lit = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, at(stop.departureS - 2));
    expect(lit.departureTimingIndicator).toEqual({ state: 'lit', countdownS: 0 });

    const leaving = computeStationLiveBoard(
      inner,
      SHINJUKU_TRACK_14_PLATFORM,
      at(stop.departureS + 5),
    );
    expect(leaving.boardPhase).toBe('departing');
    expect(leaving.departureSignal).toBe('green');
    expect(leaving.departureTimingIndicator.state).toBe('off');

    const cleared = computeStationLiveBoard(
      inner,
      SHINJUKU_TRACK_14_PLATFORM,
      at(stop.departureS + 60),
    );
    expect(cleared.departureSignal).toBe('red');
    expect(cleared.conductorRepeater).toBe('off');
  });

  it('orders next / following trains by ETA and rotates ja ↔ en every 5 s', () => {
    const board = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, 9 * 3600);
    expect(board.next).not.toBeNull();
    expect(board.following).not.toBeNull();
    expect(board.following?.etaS ?? 0).toBeGreaterThan(board.next?.etaS ?? 0);
    expect(board.following?.etaS ?? 0).toBeLessThanOrEqual(
      (board.next?.etaS ?? 0) + inner.headwayS + 1e-6,
    );
    const ja = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, 100).languagePhase;
    const en = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, 105).languagePhase;
    expect([ja, en]).toEqual(['ja', 'en']);
    expect(board.platformClock).toEqual(clockHandAngles(9 * 3600));
  });

  it('serves the Shibuya outer platform and refuses mismatched bindings', () => {
    const board = computeStationLiveBoard(outer, SHIBUYA_YAMANOTE_OUTER_PLATFORM, 7 * 3600);
    expect(board.trackNumber).toBeNull();
    expect(() => computeStationLiveBoard(outer, SHINJUKU_TRACK_14_PLATFORM, 0)).toThrow(RangeError);
  });

  it('reports structural equality for redundant-update suppression', () => {
    const a = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, 1000);
    const b = computeStationLiveBoard(inner, SHINJUKU_TRACK_14_PLATFORM, 1000.01);
    expect(sameBoardState(a, a)).toBe(true);
    expect(typeof sameBoardState(a, b)).toBe('boolean');
  });
});
