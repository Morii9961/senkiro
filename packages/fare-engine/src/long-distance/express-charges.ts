import type { FareExplanationStep } from '@senkiro/contracts';
import { HOLIDAY_YEARS, HOLIDAYS } from '../holidays.ts';
import { SEASON_CALENDAR, SHINKANSEN_RESERVED, type ShinkansenTable } from './charge-tables.ts';
import { cite, type LongDistanceRule } from './rules.ts';
import { isDate, JR_FARE_VERSION } from './version.ts';

/**
 * Charges on top of the fare: express tickets, Green Car and GranClass, reserved seats. Adult
 * amounts from the published rules only; a case they do not cover comes back without an amount.
 */
export interface ChargeQuote {
  status: 'OK' | 'MISSING_DATA' | 'NOT_APPLICABLE';
  amountYen: number | null;
  statusReason: string;
  /** The rule behind the amount, with article and address. */
  explanation: FareExplanationStep[];
}

export interface ChargeDates {
  /** `YYYY-MM-DD`; the tables follow the day of purchase. */
  purchaseDate: string;
  /** `YYYY-MM-DD`; the season follows the day of travel. */
  travelDate: string;
}

const NOZOMI_REVISION = '2027-07-01';
/** Pages of the rules replaced in October 2026; what they said before was not read. */
const OCTOBER_2026 = '2026-10-01';

const priced = (amountYen: number, ...explanation: FareExplanationStep[]): ChargeQuote => ({
  status: 'OK',
  amountYen,
  statusReason: 'Priced from the published table.',
  explanation,
});

function unpriced(
  status: 'MISSING_DATA' | 'NOT_APPLICABLE',
  statusReason: string,
  rule: LongDistanceRule,
): ChargeQuote {
  return {
    status,
    amountYen: null,
    statusReason,
    explanation: [cite(rule, status === 'MISSING_DATA' ? 'WARNING' : 'NOT_APPLICABLE')],
  };
}

/** Why the dates have no table, or `null`. */
function dateIssue(dates: ChargeDates, from: string = JR_FARE_VERSION.purchaseFrom) {
  if (!isDate(dates.purchaseDate) || !isDate(dates.travelDate)) {
    return 'The charge needs the day of purchase and the day of travel.';
  }
  return dates.purchaseDate < from ? `No table was read for purchases before ${from}.` : null;
}

// ---------------------------------------------------------------------------
// Seasons (Article 57-3 (1))
// ---------------------------------------------------------------------------

export type ChargeSeason = 'off_peak' | 'regular' | 'peak' | 'busiest';

/**
 * `shared`: the day-by-day calendar of 別表第1号の3–5. `east`: the yearly periods for the
 * Shinkansen of JR East, JR Hokkaido and Hokuriku and for the conventional lines of JR East.
 */
export type SeasonCalendar = 'shared' | 'east';

const SEASON_YEN: Record<ChargeSeason, number> = {
  off_peak: -200,
  regular: 0,
  peak: 200,
  busiest: 400,
};

function calendarDays(text: string): Set<string> {
  const days = new Set<string>();
  for (const line of text.trim().split('\n')) {
    const [month = '', ...ranges] = line.split(' ');
    for (const range of ranges) {
      const [first = 0, last = first] = range.split('-').map(Number);
      for (let day = first; day <= last; day += 1) {
        days.add(`${month}-${String(day).padStart(2, '0')}`);
      }
    }
  }
  return days;
}

const SHARED_SEASONS = (['off_peak', 'peak', 'busiest'] as const).map(
  (season) => [season, calendarDays(SEASON_CALENDAR[season])] as const,
);

const addDays = (date: string, days: number) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

const isDayOff = (date: string) =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()) || HOLIDAYS.has(date);

/** Part of three or more days off in a row, or the day before them. */
function isLongWeekend(date: string): boolean {
  const start = isDayOff(date) ? date : addDays(date, 1);
  let first = start;
  let length = 0;
  while (isDayOff(addDays(first, -1))) {
    first = addDays(first, -1);
  }
  for (let day = first; isDayOff(day); day = addDays(day, 1)) {
    length += 1;
  }
  return length >= 3;
}

const within = (monthDay: string, periods: readonly (readonly [string, string])[]) =>
  periods.some(([from, to]) => monthDay >= from && monthDay <= to);

function eastSeason(date: string): ChargeSeason {
  const monthDay = date.slice(5);
  if (
    within(monthDay, [
      ['01-01', '01-06'],
      ['04-27', '05-06'],
      ['08-10', '08-19'],
      ['12-28', '12-31'],
    ])
  ) {
    return 'busiest';
  }
  if (
    within(monthDay, [
      ['03-21', '04-05'],
      ['08-01', '08-09'],
    ]) ||
    (['07', '09', '10', '11'].includes(date.slice(5, 7)) && isLongWeekend(date))
  ) {
    return 'peak';
  }
  const isQuietPeriod = within(monthDay, [
    ['01-07', '02-29'],
    ['04-21', '04-26'],
    ['05-07', '05-10'],
    ['06-01', '07-15'],
    ['09-01', '10-10'],
    ['11-01', '12-27'],
  ]);
  const isFriday = new Date(`${date}T00:00:00Z`).getUTCDay() === 5;
  // A Sunday or holiday tomorrow: only the eve of a holiday matters, Saturdays are out already.
  const isExcepted = isFriday || isDayOff(date) || HOLIDAYS.has(addDays(date, 1));
  return isQuietPeriod && !isExcepted ? 'off_peak' : 'regular';
}

/** The season of a day of travel, or `null` where no calendar was published or read. */
export function chargeSeasonOn(travelDate: string, calendar: SeasonCalendar): ChargeSeason | null {
  if (!isDate(travelDate)) {
    return null;
  }
  if (calendar === 'shared') {
    return travelDate < SEASON_CALENDAR.from || travelDate > SEASON_CALENDAR.to
      ? null
      : (SHARED_SEASONS.find(([, days]) => days.has(travelDate))?.[0] ?? 'regular');
  }
  return travelDate < HOLIDAY_YEARS.from || travelDate > HOLIDAY_YEARS.to
    ? null
    : eastSeason(travelDate);
}

/** Takes off or adds the amount of the season to a reserved seat. */
function inSeason(
  regularYen: number,
  travelDate: string,
  calendar: SeasonCalendar,
  steps: FareExplanationStep[],
  hasOffPeak = true,
): ChargeQuote {
  const season = chargeSeasonOn(travelDate, calendar);
  if (season === null) {
    return unpriced('MISSING_DATA', `No season is known for ${travelDate}.`, 'seasonCharge');
  }
  const yen = season === 'off_peak' && !hasOffPeak ? 0 : SEASON_YEN[season];
  return priced(
    regularYen + yen,
    ...steps,
    cite('seasonCharge', 'APPLIED', `${travelDate}: ${season}, ${yen} yen.`),
    ...(calendar === 'shared' ? [cite('seasonCalendar')] : []),
  );
}

// ---------------------------------------------------------------------------
// Shinkansen (Article 125 (1) (1) イ)
// ---------------------------------------------------------------------------

/**
 * `reserved`: a reserved ordinary seat. `unreserved`: 自由席, 立席 or 特定特急券. `with_green`: the
 * express part of a journey in a Green Car or GranClass, whose own charge comes on top.
 */
export type ExpressSeat = 'reserved' | 'unreserved' | 'with_green';

export interface ShinkansenChargeInput extends ChargeDates {
  /** Station names as printed in the rules (東京, 新大阪, 新青森). */
  from: string;
  to: string;
  /** `nozomi` includes Mizuho, `hayabusa` includes Komachi. */
  train: 'nozomi' | 'hayabusa' | 'other';
  seat: ExpressSeat;
  /**
   * Operating km between two stations. Asked only for the low unreserved amounts between
   * neighbouring stations, which change above 50 km.
   */
  kmBetween?: ((from: string, to: string) => number | null) | undefined;
}

interface StationTable {
  names: string[];
  yen: Map<string, number>;
}

const pairOf = (a: string, b: string) => [a, b].sort().join(' ');

const STATION_TABLES = new Map(
  (Object.keys(SHINKANSEN_RESERVED) as ShinkansenTable[]).map((key) => {
    const table: StationTable = { names: [], yen: new Map() };
    for (const line of SHINKANSEN_RESERVED[key].trim().split('\n')) {
      const [name = '', ...amounts] = line.split(' ');
      for (const [index, amount] of amounts.entries()) {
        if (amount !== '0') {
          table.yen.set(pairOf(name, table.names[index] ?? ''), Number(amount));
        }
      }
      table.names.push(name);
    }
    return [key, table] as const;
  }),
);

/** Sections besides neighbouring stations with a low unreserved amount (Article 57 (1) (1) ニ). */
const SHORT_SECTIONS = new Set(
  `東京 新横浜, 三島 静岡, 静岡 浜松, 豊橋 名古屋, 福山 三原, 三原 広島, 新山口 新下関, 東京 大宮,
古川 一ノ関, 一ノ関 北上, 北上 盛岡, 熊谷 高崎, 博多 久留米, 新大村 長崎`
    .split(/,\s*/)
    .map((pair) => {
      const [a = '', b = ''] = pair.split(' ');
      return pairOf(a, b);
    }),
);

/** The exceptions among neighbouring stations: they follow the table less 530 yen. */
const SOUTH_KYUSHU = ['新八代', '新水俣', '出水', '川内', '鹿児島中央'];

function isShortSection(table: ShinkansenTable, from: string, to: string): boolean {
  // Hayabusa runs past stations, so its own table does not show which ones are neighbours.
  const names = STATION_TABLES.get(table === 'hayabusa' ? 'tohoku' : table)?.names ?? [];
  if (SHORT_SECTIONS.has(pairOf(from, to))) {
    return true;
  }
  const isException =
    [from, to].every((name) => SOUTH_KYUSHU.includes(name)) ||
    ['郡山 福島', '越前たけふ 敦賀'].some(
      (pair) => pair === `${from} ${to}` || pair === `${to} ${from}`,
    );
  return !isException && Math.abs(names.indexOf(from) - names.indexOf(to)) === 1;
}

const usesEastCalendar = (table: ShinkansenTable) =>
  ['tohoku', 'hayabusa', 'joetsu', 'hokuriku', 'hokkaido'].includes(table);

/** Amounts of a short section up to 50 km and above, by the company that runs the line. */
function shortSectionYen(table: ShinkansenTable): readonly [number, number] {
  if (table === 'hokkaido') {
    return [1330, 1520];
  }
  return usesEastCalendar(table) ? [880, 1000] : [870, 990];
}

/** One part of a journey that lies on a single line. */
function chargeOnLine(
  table: ShinkansenTable,
  { from, to, seat, travelDate, kmBetween }: ShinkansenChargeInput,
): ChargeQuote {
  const rule = 'shinkansenExpress';
  // An unreserved seat costs the same on every train of the Tokaido and Sanyo Shinkansen.
  const used =
    seat === 'unreserved' && (table === 'nozomi' || table === 'nozomi2027')
      ? 'tokaidoSanyo'
      : table;
  const yen = STATION_TABLES.get(used)?.yen.get(pairOf(from, to));
  if (yen === undefined) {
    return unpriced('MISSING_DATA', `The table has no amount for ${from}–${to}.`, rule);
  }
  if (seat !== 'unreserved') {
    const regularYen = seat === 'with_green' ? yen - 530 : yen;
    // The rules leave conventional lines of Kyushu without 閑散期. Whether the Nishi-Kyushu
    // Shinkansen counts among them is not said.
    if (used === 'nishiKyushu' && chargeSeasonOn(travelDate, 'shared') === 'off_peak') {
      return unpriced(
        'MISSING_DATA',
        'The rules do not say whether 閑散期 applies to the Nishi-Kyushu Shinkansen.',
        'seasonCharge',
      );
    }
    return inSeason(regularYen, travelDate, usesEastCalendar(used) ? 'east' : 'shared', [
      cite(rule, 'APPLIED', `${from}–${to}, ${seat}: ${regularYen} yen in the regular season.`),
    ]);
  }
  if (!isShortSection(used, from, to)) {
    return priced(yen - 530, cite(rule, 'APPLIED', `${from}–${to}: ${yen} less 530 yen.`));
  }
  if (pairOf(from, to) === pairOf('東京', '大宮')) {
    return priced(1090, cite('shinkansenShortExpress'));
  }
  const km = kmBetween?.(from, to) ?? null;
  if (km === null) {
    return unpriced(
      'MISSING_DATA',
      `The low amount for ${from}–${to} depends on whether the section is longer than 50 km.`,
      'shinkansenShortExpress',
    );
  }
  const [upTo50, over50] = shortSectionYen(used);
  return priced(km <= 50 ? upTo50 : over50, cite('shinkansenShortExpress'));
}

const LINES: readonly ShinkansenTable[] = [
  'tokaidoSanyo',
  'joetsu',
  'hokuriku',
  'tohoku',
  'kyushu',
  'hokkaido',
  'nishiKyushu',
];

const has = (table: ShinkansenTable, name: string) =>
  STATION_TABLES.get(table)?.names.includes(name) === true;

/** Reductions where one ticket goes on over Hakata or Shin-Aomori (第125条 (イ)ｆ and ｉ). */
function throughReductions(near: string, far: string, border: '博多' | '新青森') {
  if (border === '新青森') {
    return {
      near: near === '七戸十和田' ? 990 : 0,
      far: far === '奥津軽いまべつ' ? 1230 : 530,
    };
  }
  const sanyo = STATION_TABLES.get('tokaidoSanyo')?.names ?? [];
  // The reduction starts at Shin-Osaka; from further east both full amounts are added.
  if (sanyo.indexOf(near) < sanyo.indexOf('新大阪')) {
    return null;
  }
  return {
    near: near === '小倉' ? 770 : 0,
    far: ['新鳥栖', '久留米'].includes(far) ? 1050 : 530,
  };
}

/** Express charge of the Shinkansen between two stations, for one ticket (Articles 57 and 125). */
export function shinkansenExpressCharge(input: ShinkansenChargeInput): ChargeQuote {
  const { from, to, train, seat, purchaseDate, travelDate } = input;
  const rule = 'shinkansenExpress';
  const issue = dateIssue(input);
  if (issue !== null) {
    return unpriced('MISSING_DATA', issue, rule);
  }
  if (from === to) {
    return unpriced('NOT_APPLICABLE', 'The journey ends where it starts.', rule);
  }
  const fast: ShinkansenTable | null =
    train === 'hayabusa'
      ? 'hayabusa'
      : train === 'nozomi'
        ? purchaseDate < NOZOMI_REVISION
          ? 'nozomi'
          : 'nozomi2027'
        : null;
  const fastLine = train === 'nozomi' ? 'tokaidoSanyo' : 'tohoku';
  /** The table of the train on its own line, else the general table of the line. */
  const tableFor = (a: string, b: string): ShinkansenTable | undefined =>
    fast !== null && has(fastLine, a) && has(fastLine, b)
      ? fast
      : LINES.find((table) => has(table, a) && has(table, b));

  const single = tableFor(from, to);
  if (single !== undefined) {
    return chargeOnLine(single, input);
  }
  for (const [border, nearLine, farLine] of [
    ['博多', 'tokaidoSanyo', 'kyushu'],
    ['新青森', 'tohoku', 'hokkaido'],
  ] as const) {
    const [near, far] = has(nearLine, from) ? [from, to] : [to, from];
    if (!has(nearLine, near) || !has(farLine, far)) {
      continue;
    }
    const parts = [
      chargeOnLine(tableFor(near, border) ?? nearLine, { ...input, from: near, to: border }),
      chargeOnLine(farLine, { ...input, from: border, to: far }),
    ] as const;
    const failed = parts.find(({ status }) => status !== 'OK');
    if (failed !== undefined) {
      return failed;
    }
    const steps = parts.flatMap(({ explanation }) => explanation);
    const sum = parts.reduce((total, { amountYen }) => total + (amountYen ?? 0), 0);
    const reductions = seat === 'unreserved' ? null : throughReductions(near, far, border);
    if (reductions === null) {
      return priced(sum, ...steps, cite('shinkansenAcrossLines'));
    }
    // The season and the 530 yen for a Green seat count once, on the part before the border.
    const farYen = STATION_TABLES.get(farLine)?.yen.get(pairOf(border, far)) ?? 0;
    return priced(
      (parts[0].amountYen ?? 0) - reductions.near + farYen - reductions.far,
      ...parts[0].explanation,
      cite(
        'shinkansenAcrossLines',
        'APPLIED',
        `${border}–${far}: ${farYen} less ${reductions.far} yen; ${near}–${border} less ${reductions.near} yen.`,
      ),
    );
  }
  const isKnown = [from, to].every((name) => LINES.some((table) => has(table, name)));
  return isKnown
    ? unpriced(
        'NOT_APPLICABLE',
        `${from}–${to} lies on two lines that take one express ticket each.`,
        rule,
      )
    : unpriced(
        'MISSING_DATA',
        `No Shinkansen table names ${from} and ${to} (${travelDate}).`,
        rule,
      );
}

// ---------------------------------------------------------------------------
// Charges by operating km
// ---------------------------------------------------------------------------

type Bands = readonly (readonly [upToKm: number, yen: number])[];

const bands = (limits: readonly number[], yen: readonly number[]): Bands =>
  yen.map((amount, index) => [limits[index] ?? Number.POSITIVE_INFINITY, amount]);

/** The amount for a distance; `null` beyond the last band of a table that ends. */
const bandYen = (table: Bands, operatingKm: number) =>
  operatingKm > 0 ? (table.find(([upToKm]) => operatingKm <= upToKm)?.[1] ?? null) : null;

const TO_400 = [50, 100, 150, 200, 300, 400];

const CONVENTIONAL = {
  /** 第125条 ロ(イ)ａ: everywhere the other tables do not apply. */
  general: bands([...TO_400, 600], [1290, 1730, 2390, 2730, 2950, 3170, 3490, 3830]),
  /** 第57条の3第2項第1号イ–ニ within JR East. */
  east_listed_lines: bands(TO_400, [1050, 1480, 1890, 2290, 2510, 2730, 3070]),
  /** The same lines when the train also runs outside JR East. */
  listed_lines_across: bands(TO_400, [1190, 1530, 1970, 2290, 2510, 2730, 3070]),
  /** 別表第1号の2第1項: every seat reserved, bought before boarding. */
  east_all_reserved: [...bands(TO_400, [760, 1020, 1580, 2240, 2550]), [400, 2900]] as Bands,
  /** Tsubasa and Komachi on Fukushima–Shinjo and Omagari–Akita. */
  mini_shinkansen: [...bands([50, 100], [1290, 1660]), [150, 2110]] as Bands,
  /** Within JR Kyushu. */
  kyushu: bands([25, 50, 75, 100, 150, 200, 300], [1030, 1280, 1530, 1730, 2330, 2730, 2930, 3130]),
} as const satisfies Record<string, Bands>;

export type ConventionalTariff = keyof typeof CONVENTIONAL;

export interface ConventionalChargeInput extends ChargeDates {
  /**
   * Which table of Article 125 applies. The caller knows the train and the line:
   * `east_all_reserved` is for ひたち・ときわ, あかぎ, あずさ・かいじ・富士回遊, 踊り子・湘南,
   * しおさい・わかしお・さざなみ and 成田エクスプレス without the airport.
   */
  tariff: ConventionalTariff;
  operatingKm: number;
  seat: ExpressSeat;
  /** The whole ride of the train stays within JR East, whose seasons differ. */
  isWithinJrEast: boolean;
  /** Bought from the crew on a train where every seat is reserved: 260 yen more. */
  isBoughtOnBoard?: boolean;
}

/** Limited-express charge on conventional lines (Article 125 (1) (1) ロ). */
export function conventionalExpressCharge(input: ConventionalChargeInput): ChargeQuote {
  const { tariff, operatingKm, seat, travelDate, isWithinJrEast, isBoughtOnBoard = false } = input;
  const rule = 'conventionalExpress';
  const issue = dateIssue(input);
  if (issue !== null) {
    return unpriced('MISSING_DATA', issue, rule);
  }
  const yen = bandYen(CONVENTIONAL[tariff], operatingKm);
  if (yen === null) {
    return unpriced('MISSING_DATA', `The table has no amount for ${operatingKm} km.`, rule);
  }
  const step = cite(rule, 'APPLIED', `${operatingKm} km, ${tariff}, ${seat}: ${yen} yen reserved.`);
  if (tariff === 'east_all_reserved') {
    // 未指定特急券 cost as much as a reserved seat, and there are no seasons (Article 125 (2)).
    const onBoard = isBoughtOnBoard && seat !== 'with_green' ? 260 : 0;
    return priced(seat === 'with_green' ? yen - 530 : yen + onBoard, step);
  }
  if (seat === 'unreserved') {
    return tariff === 'kyushu' && isBoughtOnBoard
      ? unpriced('MISSING_DATA', 'Kyushu asks more on board on some lines only.', rule)
      : priced(yen - 530, step);
  }
  return inSeason(
    seat === 'with_green' ? yen - 530 : yen,
    travelDate,
    isWithinJrEast ? 'east' : 'shared',
    [step],
    tariff !== 'kyushu',
  );
}

const HUNDREDS_TO_700 = [100, 200, 300, 400, 500, 600, 700];

const GREEN = {
  /** 第130条第1号イ(ロ): within JR East, and between Joetsu-Myoko and Tsuruga. */
  east: {
    green: bands(HUNDREDS_TO_700, [1300, 2800, 4190, 4190, 5400, 5400, 5600, 6600]),
    gran_class_a: bands(HUNDREDS_TO_700, [8300, 9800, 11190, 11190, 12400, 12400, 12600, 13600]),
    gran_class_b: bands(HUNDREDS_TO_700, [4450, 5950, 7340, 7340, 8550, 8550, 8750, 9750]),
  },
  /** (イ): everywhere else, except the Tokaido and Sanyo Shinkansen from 2027-12-15. */
  general: { green: bands([100, 200, 400, 600, 800], [1300, 2800, 4190, 5400, 6600, 7790]) },
  /** (ニ): within JR Kyushu. */
  kyushu: { green: bands([100, 200], [1300, 2800, 4190]) },
  /** (ヘ): the Shinkansen within JR Hokkaido. */
  hokkaido: {
    green: bands([100, 200, 400, 600, 800], [1300, 2800, 4190, 5400, 6600, 7790]),
    gran_class_a: [
      [100, 8300],
      [200, 9800],
    ] as Bands,
    gran_class_b: [
      [100, 4450],
      [200, 5950],
    ] as Bands,
  },
  /** (ハ): each part of a ride through Joetsu-Myoko, and the JR East part through Shin-Aomori. */
  east_through_part: {
    green: [
      [100, 1300],
      [200, 2800],
      [300, 4190],
    ] as Bands,
    gran_class_a: bands(HUNDREDS_TO_700, [6800, 8300, 9690, 9690, 10900, 10900, 11100, 12100]),
    gran_class_b: bands(HUNDREDS_TO_700, [3400, 4900, 6290, 6290, 7500, 7500, 7700, 8700]),
  },
  /** (ト): the Hokkaido part through Shin-Aomori. */
  hokkaido_through_part: {
    gran_class_a: [
      [100, 6800],
      [200, 8300],
    ] as Bands,
    gran_class_b: [
      [100, 3400],
      [200, 4900],
    ] as Bands,
  },
} as const;

/** `gran_class_a` has food and drinks served, `gran_class_b` has not. */
export type PremiumSeat = 'green' | 'gran_class_a' | 'gran_class_b';

export interface GreenCarChargeInput extends ChargeDates {
  seat: PremiumSeat;
  /**
   * `east`: within JR East or between Joetsu-Myoko and Tsuruga. `hokuriku_through`: over
   * Joetsu-Myoko, km up to it and beyond it. `hokkaido_through`: over Shin-Aomori, likewise.
   * `general`: other express trains, but not the Tokaido and Sanyo Shinkansen
   * (`shinkansenGreenChargeYen`).
   */
  section: 'east' | 'general' | 'kyushu' | 'hokkaido' | 'hokuriku_through' | 'hokkaido_through';
  /** One distance; two for the sections `…_through`, the JR East part first. */
  operatingKm: readonly number[];
}

/** Green Car or GranClass charge of express trains, without the express charge (Article 130). */
export function greenCarCharge(input: GreenCarChargeInput): ChargeQuote {
  const { seat, section, operatingKm } = input;
  const rule = 'greenCar';
  const isHokkaido = section === 'hokkaido' || section === 'hokkaido_through';
  const issue = dateIssue(input, isHokkaido ? OCTOBER_2026 : undefined);
  if (issue !== null) {
    return unpriced('MISSING_DATA', issue, rule);
  }
  const parts: readonly Partial<Record<PremiumSeat, Bands>>[] =
    section === 'hokuriku_through'
      ? [GREEN.east_through_part, GREEN.east_through_part]
      : section === 'hokkaido_through'
        ? seat === 'green'
          ? [GREEN.east, GREEN.general]
          : [GREEN.east_through_part, GREEN.hokkaido_through_part]
        : [GREEN[section]];
  if (parts.some((table) => table[seat] === undefined)) {
    return unpriced('NOT_APPLICABLE', `No ${seat} is sold in the section ${section}.`, rule);
  }
  if (parts.length !== operatingKm.length) {
    return unpriced('MISSING_DATA', `${section} needs ${parts.length} distance(s).`, rule);
  }
  let total = 0;
  for (const [index, table] of parts.entries()) {
    const yen = bandYen(table[seat] ?? [], operatingKm[index] ?? 0);
    if (yen === null) {
      return unpriced(
        'MISSING_DATA',
        `The table has no amount for ${operatingKm[index]} km.`,
        rule,
      );
    }
    total += yen;
  }
  return priced(
    total,
    cite(rule, 'APPLIED', `${seat}, ${section}: ${operatingKm.join(' + ')} km.`),
  );
}

const LOCAL_GREEN = {
  /** Unreserved Green Cars around Tokyo (第130条第2号ハ), paper ticket. */
  tokyo: bands([50, 100], [1010, 1260, 1810]),
  /** Within JR Central, JR West or JR Shikoku. */
  central_west_shikoku: bands([50, 100, 150], [780, 1000, 1700, 1990]),
  kyushu: bands([50], [780, 1000]),
  general: bands([50, 100, 150], [1010, 1260, 1810, 1990]),
} as const satisfies Record<string, Bands>;

/** Green Car on a local train (Article 130 (2)). The lower amounts for Suica are not recorded. */
export function localGreenCarCharge(
  input: ChargeDates & { section: keyof typeof LOCAL_GREEN; operatingKm: number },
): ChargeQuote {
  const { section, operatingKm } = input;
  const issue = dateIssue(input, OCTOBER_2026);
  const yen = bandYen(LOCAL_GREEN[section], operatingKm);
  return issue !== null || yen === null
    ? unpriced(
        'MISSING_DATA',
        issue ?? `The table has no amount for ${operatingKm} km.`,
        'localGreenCar',
      )
    : priced(yen, cite('localGreenCar', 'APPLIED', `${section}: ${operatingKm} km.`));
}

/** Local trains with an amount of their own for a reserved seat (Article 139-2). */
const SEAT_TICKETS = {
  general: 530,
  hokkaido: 1000,
  /** SL冬の湿原号. */
  hokkaido_steam: 1680,
  /** HIGH RAIL 1375, 海里, B.B.BASE, リゾートしらかみ, 越乃Shu*Kura and the others listed. */
  east_named_trains: 840,
  /** Aシート of JR West. */
  west_a_seat: 840,
  /** SLやまぐち号, DLやまぐち号. */
  west_yamaguchi: 1680,
  marine_liner: 840,
  /** Trains of passenger coaches within JR Kyushu. */
  kyushu_coaches: 1680,
} as const;

/** Reserved seat on a local train. Only the general amount falls in 閑散期, to 330 yen. */
export function reservedSeatCharge(
  input: ChargeDates & { kind: keyof typeof SEAT_TICKETS; isWithinJrEast: boolean },
): ChargeQuote {
  const { kind, travelDate, isWithinJrEast } = input;
  const issue = dateIssue(input);
  if (issue !== null) {
    return unpriced('MISSING_DATA', issue, 'reservedSeat');
  }
  if (kind !== 'general') {
    return priced(SEAT_TICKETS[kind], cite('reservedSeat'));
  }
  const season = chargeSeasonOn(travelDate, isWithinJrEast ? 'east' : 'shared');
  return season === null
    ? unpriced('MISSING_DATA', `No season is known for ${travelDate}.`, 'seasonCharge')
    : priced(
        season === 'off_peak' ? 330 : 530,
        cite('reservedSeat', 'APPLIED', `${travelDate}: ${season}.`),
      );
}
