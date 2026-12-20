/**
 * V2-W1-S3 · Platform live-state machine (README §1.5) feeding ATOS LED boards, departure timing
 * indicators, starting signals, conductor repeaters and platform clocks.
 *
 * Every snapshot is `scheduleMode: 'frequency_simulation'`: it reflects the sandbox scheduler, not
 * an official timetable or live feed. Door sync stays disabled.
 */
import type { SkId } from '@senkiro/contracts';

import type { FrequencyService, StopInstance } from './multi-train-scheduler.ts';
import { type ClockHandAngles, clockHandAngles } from './sim-clock.ts';

export interface HeroPlatformSpec {
  readonly platformId: string;
  readonly labelJa: string;
  readonly stationId: SkId<'station'>;
  readonly serviceId: string;
  /** Selects the stop instance (matters for shuttles that call twice). */
  readonly travelSign: 1 | -1;
  /** `null` when the repo holds no verified track number for this platform. */
  readonly trackNumber: string | null;
  readonly trackNumberSource: string | null;
}

export const SHINJUKU_TRACK_14_PLATFORM: HeroPlatformSpec = Object.freeze({
  platformId: 'hero:shinjuku:jy-track-14',
  labelJa: '新宿 14番線 山手線（内回り）',
  stationId: 'sk:station:kanto:jr-east-shinjuku' as SkId<'station'>,
  serviceId: 'yamanote-inner',
  travelSign: -1,
  trackNumber: '14',
  trackNumberSource:
    'docs/3d-research/shinjuku-anchor-control-points.json#stationPlatformChecks.shinjukuTrack14 (southbound Inner Loop)',
});

export const SHIBUYA_YAMANOTE_INNER_PLATFORM: HeroPlatformSpec = Object.freeze({
  platformId: 'hero:shibuya:jy-inner',
  labelJa: '渋谷 山手線 内回り（番線未核）',
  stationId: 'sk:station:kanto:jr-east-shibuya' as SkId<'station'>,
  serviceId: 'yamanote-inner',
  travelSign: -1,
  trackNumber: null,
  trackNumberSource: null,
});

export const SHIBUYA_YAMANOTE_OUTER_PLATFORM: HeroPlatformSpec = Object.freeze({
  platformId: 'hero:shibuya:jy-outer',
  labelJa: '渋谷 山手線 外回り（番線未核）',
  stationId: 'sk:station:kanto:jr-east-shibuya' as SkId<'station'>,
  serviceId: 'yamanote-outer',
  travelSign: 1,
  trackNumber: null,
  trackNumberSource: null,
});

export const HERO_PLATFORMS: readonly HeroPlatformSpec[] = Object.freeze([
  SHINJUKU_TRACK_14_PLATFORM,
  SHIBUYA_YAMANOTE_INNER_PLATFORM,
  SHIBUYA_YAMANOTE_OUTER_PLATFORM,
]);

export interface StationLiveBoardOptions {
  /** Approach warning distance; README §1.5 fixes it at 250 m. */
  readonly approachThresholdM?: number;
  /** Full on/off flash cycle. */
  readonly flashPeriodS?: number;
  /** Japanese ↔ English rotation period (README §1.5: 4–6 s). */
  readonly bilingualPeriodS?: number;
  /** Starting signal clears this long before the scheduled departure. */
  readonly signalClearLeadS?: number;
  /** Departure timing indicator lights for the final seconds of the dwell. */
  readonly departureTimingLitS?: number;
  /** Extra clearance after the tail passes the stop point before the signal returns to red. */
  readonly tailClearanceM?: number;
}

export const STATION_LIVE_BOARD_DEFAULTS = Object.freeze({
  approachThresholdM: 250,
  flashPeriodS: 1,
  bilingualPeriodS: 5,
  signalClearLeadS: 10,
  departureTimingLitS: 3,
  tailClearanceM: 20,
} satisfies Required<StationLiveBoardOptions>);

export interface BoardTrainEntry {
  readonly trainId: string;
  readonly vehicleSeriesLabel: string;
  readonly carCount: number;
  readonly etaS: number;
  /** Path distance from the consist centre to this platform's stop point. */
  readonly distanceM: number;
  readonly state: 'running' | 'dwelling_upstream';
}

export type BoardPhase = 'idle' | 'approaching' | 'stopped' | 'departing';

export interface StationLiveBoardSnapshot {
  readonly platformId: string;
  readonly labelJa: string;
  readonly stationId: SkId<'station'>;
  readonly serviceId: string;
  readonly lineId: SkId<'line'>;
  readonly trackNumber: string | null;
  readonly scheduleMode: 'frequency_simulation';
  readonly simTimeS: number;
  readonly boardPhase: BoardPhase;
  readonly languagePhase: 'ja' | 'en';
  readonly next: BoardTrainEntry | null;
  readonly following: BoardTrainEntry | null;
  readonly approach: {
    readonly thresholdM: number;
    readonly active: boolean;
    /** Current blink state of the 「まもなく到着」 warning. */
    readonly flashOn: boolean;
  };
  readonly stopped: { readonly trainId: string; readonly dwellRemainingS: number } | null;
  /** 出発時機表示器. */
  readonly departureTimingIndicator: {
    readonly state: 'off' | 'counting' | 'lit';
    readonly countdownS: number | null;
  };
  /** 出発信号機 aspect. */
  readonly departureSignal: 'red' | 'green';
  /** 車掌用信号機 / 出発反応標識 repeater mirroring the starting signal while a train is present. */
  readonly conductorRepeater: 'off' | 'stop' | 'proceed';
  readonly platformClock: ClockHandAngles;
  readonly doorSyncAllowed: false;
}

const mod = (value: number, m: number) => ((value % m) + m) % m;

export function findPlatformStop(
  service: FrequencyService,
  platform: HeroPlatformSpec,
): StopInstance {
  const stop = service.path.stops.find(
    (s) => s.stationId === platform.stationId && s.travelSign === platform.travelSign,
  );
  if (!stop) {
    throw new RangeError(
      `Service ${service.spec.serviceId} does not call at ${platform.platformId}`,
    );
  }
  return stop;
}

export function computeStationLiveBoard(
  service: FrequencyService,
  platform: HeroPlatformSpec,
  simS: number,
  options: StationLiveBoardOptions = {},
): StationLiveBoardSnapshot {
  if (service.spec.serviceId !== platform.serviceId) {
    throw new RangeError('Platform belongs to a different service');
  }
  const o = { ...STATION_LIVE_BOARD_DEFAULTS, ...options };
  const stop = findPlatformStop(service, platform);
  const { lapDurationS: T, lapLengthM } = service.path;

  let stopped: StationLiveBoardSnapshot['stopped'] = null;
  let departing = false;
  const approaching: BoardTrainEntry[] = [];
  for (let i = 0; i < service.spec.trainCount; i++) {
    const tau = service.phaseOf(i, simS);
    const trainId = `${service.spec.serviceId}#${i}`;
    if (tau >= stop.arrivalS && tau < stop.departureS) {
      stopped = { trainId, dwellRemainingS: stop.departureS - tau };
      continue;
    }
    const state = service.sampleTrain(i, simS);
    const sinceDeparture = mod(tau - stop.departureS, T);
    const pastM = mod(state.pathUM - stop.pathUM, lapLengthM);
    if (sinceDeparture < T / 2 && pastM < service.spec.consistLengthM / 2 + o.tailClearanceM) {
      departing = true;
    }
    approaching.push({
      trainId,
      vehicleSeriesLabel: service.spec.vehicleSeriesLabel,
      carCount: service.spec.carCount,
      etaS: mod(stop.arrivalS - tau, T),
      distanceM: mod(stop.pathUM - state.pathUM, lapLengthM),
      state: state.phase === 'dwelling' ? 'dwelling_upstream' : 'running',
    });
  }
  approaching.sort((a, b) => a.etaS - b.etaS);
  const next = approaching[0] ?? null;
  const following = approaching[1] ?? null;
  const approachActive =
    next !== null && next.state === 'running' && next.distanceM < o.approachThresholdM;

  const signalGreen =
    (stopped !== null && stopped.dwellRemainingS <= o.signalClearLeadS) ||
    (stopped === null && departing);
  const boardPhase: BoardPhase =
    stopped !== null
      ? 'stopped'
      : departing
        ? 'departing'
        : approachActive
          ? 'approaching'
          : 'idle';

  return {
    platformId: platform.platformId,
    labelJa: platform.labelJa,
    stationId: platform.stationId,
    serviceId: service.spec.serviceId,
    lineId: service.corridor.lineId,
    trackNumber: platform.trackNumber,
    scheduleMode: 'frequency_simulation',
    simTimeS: simS,
    boardPhase,
    languagePhase: mod(Math.floor(simS / o.bilingualPeriodS), 2) === 0 ? 'ja' : 'en',
    next,
    following,
    approach: {
      thresholdM: o.approachThresholdM,
      active: approachActive,
      flashOn: approachActive && mod(Math.floor(simS / (o.flashPeriodS / 2)), 2) === 0,
    },
    stopped,
    departureTimingIndicator:
      stopped === null
        ? { state: 'off', countdownS: null }
        : stopped.dwellRemainingS <= o.departureTimingLitS
          ? { state: 'lit', countdownS: 0 }
          : { state: 'counting', countdownS: Math.ceil(stopped.dwellRemainingS) },
    departureSignal: signalGreen ? 'green' : 'red',
    conductorRepeater: stopped === null && !departing ? 'off' : signalGreen ? 'proceed' : 'stop',
    platformClock: clockHandAngles(simS),
    doorSyncAllowed: false,
  };
}

/** Structural equality used by broadcasters to suppress redundant updates. */
export function sameBoardState(a: StationLiveBoardSnapshot, b: StationLiveBoardSnapshot): boolean {
  return (
    a.boardPhase === b.boardPhase &&
    a.languagePhase === b.languagePhase &&
    a.approach.active === b.approach.active &&
    a.approach.flashOn === b.approach.flashOn &&
    a.departureSignal === b.departureSignal &&
    a.conductorRepeater === b.conductorRepeater &&
    a.departureTimingIndicator.state === b.departureTimingIndicator.state &&
    a.departureTimingIndicator.countdownS === b.departureTimingIndicator.countdownS &&
    a.next?.trainId === b.next?.trainId &&
    Math.round(a.next?.etaS ?? -1) === Math.round(b.next?.etaS ?? -1) &&
    a.following?.trainId === b.following?.trainId &&
    a.stopped?.trainId === b.stopped?.trainId
  );
}
