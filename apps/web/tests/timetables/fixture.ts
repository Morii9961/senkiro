import { createHash } from 'node:crypto';
import type { SkId } from '@senkiro/contracts';
import type { Timetable, TimetableCall } from '@senkiro/route-engine';
import { vi } from 'vitest';
import { TIMETABLE_CATALOG, type TimetableOperator } from '../../src/modules/timetables/catalog.ts';
import { resetTimetables } from '../../src/modules/timetables/load-timetable.ts';

/** ID of a station by the operator's spelling, from the catalogue of the app. */
export function stationId(operator: TimetableOperator, name: string): SkId<'station'> {
  const found = Object.entries(TIMETABLE_CATALOG[operator].stations).find(([, n]) => n === name);
  if (found === undefined) {
    throw new Error(`no station ${name}`);
  }
  return found[0] as SkId<'station'>;
}

type Kind = 'weekday' | 'saturday' | 'holiday' | 'saturday_holiday';

const calendar = (calendarId: string, dayType: Kind) => ({
  calendarId,
  dayType,
  weekdays: [false, false, false, false, false, false, false],
  startDate: null,
  endDate: null,
  addedDates: dayType === 'weekday' ? [] : ['2026-12-30'],
  removedDates: dayType === 'weekday' ? ['2026-12-30'] : [],
});

/** Synthetic trains on real stations. They only test the screens. */
export function fixtureTimetable(operator: TimetableOperator): Timetable {
  const { stations } = TIMETABLE_CATALOG[operator];
  const s = (name: string) => stationId(operator, name);
  const base = {
    operator,
    operatorId: 'sk:operator:jp:test' as const,
    stations: stations as Timetable['stations'],
    excludedDates: [] as string[],
    trips: [] as Timetable['trips'],
    boards: [] as Timetable['boards'],
  };
  const trip = (id: string, line: string, calendarId: string, stops: TimetableCall[]) => ({
    id,
    line,
    lineIds: ['sk:line:jp:test' as const],
    calendarId,
    validFrom: '2026-03-14',
    stops,
  });
  if (operator === 'kobe') {
    const at = (name: string, time: string): TimetableCall => [s(name), null, null, `${time}:00`];
    return {
      ...base,
      calendars: [calendar('kobe-weekday', 'weekday'), calendar('kobe-rest', 'saturday_holiday')],
      trips: [
        trip('k1', '海岸線', 'kobe-weekday', [at('新長田', '09:00'), at('和田岬', '09:08')]),
        trip('k2', '海岸線', 'kobe-weekday', [at('新長田', '12:00'), at('和田岬', '12:08')]),
        trip('k3', '海岸線', 'kobe-weekday', [at('新長田', '24:10'), at('和田岬', '24:18')]),
        trip('k4', '海岸線', 'kobe-rest', [at('新長田', '10:30'), at('和田岬', '10:38')]),
      ],
    };
  }
  if (operator === 'toei') {
    const at = (name: string, arr: string | null, dep: string | null): TimetableCall => [
      s(name),
      arr && `${arr}:00`,
      dep && `${dep}:00`,
    ];
    return {
      ...base,
      calendars: [
        { ...calendar('toei-0', 'weekday'), startDate: '2026-11-21', endDate: '2027-12-31' },
        {
          ...calendar('toei-1', 'saturday_holiday'),
          startDate: '2026-11-21',
          endDate: '2027-12-31',
        },
      ],
      trips: [
        trip('t1', '浅草線', 'toei-0', [
          at('浅草', null, '09:10'),
          at('日本橋', '09:20', '09:21'),
          at('新橋', '09:25', '09:25'),
          at('泉岳寺', '09:32', null),
        ]),
      ],
    };
  }
  if (operator === 'fukuoka') {
    const dep = (name: string, time: string): TimetableCall => [s(name), null, `${time}:00`];
    const calendars = (['weekday', 'saturday', 'holiday'] as const).map((kind) =>
      calendar(`fukuoka-${kind}`, kind),
    );
    return {
      ...base,
      calendars,
      excludedDates: ['2026-12-31'],
      trips: [
        trip('f1', '空港線・箱崎線', 'fukuoka-weekday', [
          dep('博多', '06:00'),
          dep('天神', '06:06'),
          [s('姪浜'), '06:20:00', null],
        ]),
        trip('f2', '空港線・箱崎線', 'fukuoka-weekday', [
          dep('博多', '24:05'),
          [s('福岡空港'), '24:11:00', null],
        ]),
        trip('f3', '空港線・箱崎線', 'fukuoka-saturday', [
          dep('博多', '07:07'),
          [s('姪浜'), '07:27:00', null],
        ]),
      ],
    };
  }
  return {
    ...base,
    calendars: [calendar('n-weekday', 'weekday'), calendar('n-rest', 'saturday_holiday')],
    excludedDates: ['2026-12-29', '2026-12-30', '2026-12-31'],
    boards: [
      {
        id: 'n1',
        line: '東山線',
        lineIds: ['sk:line:jp:test'],
        calendarId: 'n-weekday',
        validFrom: null,
        station: s('栄'),
        label: '栄駅 （名古屋・高畑方面）',
        legend: '岩…岩塚行',
        departures: [
          ['05:36:00', null],
          ['05:46:00', '岩'],
          ['24:20:00', null],
        ],
        alsoFrom: [],
      },
    ],
  };
}

const PINNED = new Map(
  Object.values(TIMETABLE_CATALOG).map(({ index }) => [index, index.files] as const),
);

/** Back to the indexes the app ships. */
export function restorePinnedIndexes(): void {
  for (const [index, files] of PINNED) {
    index.files = files;
  }
}

/** Answers pack downloads with the fixtures, pinned in place of the real index. */
export function serveTimetables(answer: (operator: TimetableOperator) => Response | null = ok) {
  resetTimetables();
  const fetched = vi.fn(async (input: string | URL | Request) => {
    const operator = /timetable-packs\/([a-z]+)\//.exec(String(input))?.[1] as TimetableOperator;
    const response = answer(operator);
    if (response === null) {
      throw new TypeError('Failed to fetch');
    }
    return response;
  });
  vi.stubGlobal('fetch', fetched);
  for (const operator of ['toei', 'kobe', 'nagoya', 'fukuoka'] as const) {
    const bytes = bytesOf(operator);
    const [file] = TIMETABLE_CATALOG[operator].index.files;
    if (file !== undefined) {
      TIMETABLE_CATALOG[operator].index.files = [
        {
          ...file,
          bytes: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        },
      ];
    }
  }
  return fetched;
}

const bytesOf = (operator: TimetableOperator) =>
  new TextEncoder().encode(JSON.stringify(fixtureTimetable(operator)));

export const ok = (operator: TimetableOperator) => new Response(bytesOf(operator));
