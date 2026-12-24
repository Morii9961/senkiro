import type { CabTelemetry } from '@senkiro/world-3d-motion';
import type { AlignmentService, SignText } from './rail-alignment.ts';
import type { DisplayStation } from './train-displays.ts';

/** Shown wherever a text has not been checked. */
export const UNKNOWN = '—';
const DASH: SignText = { ja: UNKNOWN, en: UNKNOWN };

export type BoardPhase = 'idle' | 'approaching' | 'dwelling' | 'departed';

export interface BoardRow {
  readonly time: string;
  readonly line: SignText;
  readonly direction: SignText;
  /** Cars and doors take turns in the last field. */
  readonly cars: SignText;
  readonly doors: SignText;
}

export interface BoardContent {
  readonly trackNumber: string;
  readonly lineCode: string;
  readonly line: SignText;
  readonly header: SignText;
  readonly lineColorHex: string;
  readonly phase: BoardPhase;
  readonly rows: readonly [BoardRow, BoardRow];
}

const clockText = (minutes: number): string => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const DEPARTURE_GAP_MIN = 4;

/** Departures are the world's own demonstration service, not a timetable. */
export function boardContent(
  service: AlignmentService,
  anchorId: string,
  trackRef: string | null,
  hour: number,
  phase: BoardPhase,
): BoardContent {
  const { signage } = service;
  const texts = signage?.stations[anchorId];
  const first = Math.ceil(hour * 60 + 1);
  const row = (minutes: number): BoardRow => ({
    time: clockText(minutes),
    line: { ja: service.lineNameJa, en: service.lineNameEn },
    direction: texts?.board ?? DASH,
    cars: { ja: `${service.carCount}両`, en: `${service.carCount} cars` },
    doors: signage
      ? { ja: `${signage.doorsPerSide}ドア`, en: `${signage.doorsPerSide} doors` }
      : DASH,
  });
  return {
    trackNumber: trackRef ?? UNKNOWN,
    lineCode: signage?.lineCode ?? UNKNOWN,
    line: {
      ja: signage ? `${service.lineNameJa}（${signage.lineVariantJa}）` : service.lineNameJa,
      en: service.lineNameEn,
    },
    header: texts?.header ?? DASH,
    lineColorHex: service.lineColorHex,
    phase,
    rows: [row(first), row(first + DEPARTURE_GAP_MIN)],
  };
}

/** Speed at which the rear sign changes over to the flower of the month. */
export const FLOWER_SPEED_KMH = 25;

export interface TrainSignState {
  readonly direction: SignText;
  readonly next: SignText;
  readonly flowers: boolean;
}

/** What a train's signs say: the direction of the section it is in and the station it goes to. */
export function trainSignState(
  service: AlignmentService,
  telemetry: Pick<CabTelemetry, 'currentStationId' | 'nextStationId' | 'speedKmh'>,
  stations: readonly DisplayStation[],
): TrainSignState {
  const { currentStationId: here, nextStationId, speedKmh } = telemetry;
  const ahead = stations.findIndex((s) => s.anchorId === nextStationId);
  const last = here ?? stations[ahead < 0 ? stations.length - 1 : Math.max(0, ahead - 1)]?.anchorId;
  const texts = last ? service.signage?.stations[last] : undefined;
  return {
    direction: texts?.train ?? DASH,
    next: here || ahead < 0 ? (texts?.next ?? DASH) : (stations[ahead] as DisplayStation),
    flowers: here === null && speedKmh >= FLOWER_SPEED_KMH,
  };
}
