import { isDate } from './version.ts';

/** One published amount with the dates it applies to. */
export interface DatedAmount {
  amountYen: number;
  /** Which date selects the version: the day of purchase or the day of travel. */
  appliesBy: 'purchase' | 'travel';
  from: string | null;
  /** Last day, inclusive. */
  to: string | null;
}

const NOZOMI_REVISION = '2027-07-01';
const GREEN_REVISION = '2027-12-15';

function before(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/** `[ends, yen until 2027-06-30, yen from 2027-07-01]`: fare plus reserved seat, regular season. */
const NOZOMI_TOTALS = [
  ['東京', '名古屋', 11300, 11880],
  ['東京', '新大阪', 14720, 15420],
  ['東京', '岡山', 17770, 18530],
  ['東京', '広島', 19760, 20620],
  ['新大阪', '広島', 10950, 11210],
  ['新大阪', '博多', 16020, 16300],
] as const;

/** `[up to km, yen for travel until 2027-12-14, yen from 2027-12-15]`. */
const GREEN_CHARGES = [
  [100, 1300, 2100],
  [200, 2800, 4500],
  [400, 4190, 6700],
  [600, 5400, 8400],
  [800, 6600, 10400],
  [Infinity, 7790, 12300],
] as const;

function versions(
  appliesBy: DatedAmount['appliesBy'],
  revision: string,
  [current, revised]: readonly [number, number],
): DatedAmount[] {
  return [
    { amountYen: current, appliesBy, from: null, to: before(revision) },
    { amountYen: revised, appliesBy, from: revision, to: null },
  ];
}

export type NozomiStation = (typeof NOZOMI_TOTALS)[number][0 | 1];

/**
 * Fare plus reserved-seat express charge on Nozomi or Mizuho in the regular season, for the pairs
 * printed in the announcement of 2026-10-16. Other trains are not affected by the revision and
 * have no amount here.
 */
export function nozomiReservedTotalYen(
  from: NozomiStation,
  to: NozomiStation,
  purchaseDate: string,
): number | null {
  const row = NOZOMI_TOTALS.find(([a, b]) => (a === from && b === to) || (a === to && b === from));
  return row === undefined
    ? null
    : amountOn(versions('purchase', NOZOMI_REVISION, [row[2], row[3]]), {
        purchaseDate,
        travelDate: null,
      });
}

/** Green Car charge on the Tokaido and Sanyo Shinkansen, chosen by the day of travel. */
export function shinkansenGreenChargeYen(operatingKm: number, travelDate: string): number | null {
  const row = operatingKm > 0 ? GREEN_CHARGES.find(([limit]) => operatingKm <= limit) : undefined;
  return row === undefined
    ? null
    : amountOn(versions('travel', GREEN_REVISION, [row[1], row[2]]), {
        purchaseDate: null,
        travelDate,
      });
}

/** The amount in force, or `null` when the date that decides is not given or not a date. */
export function amountOn(
  amounts: readonly DatedAmount[],
  dates: { purchaseDate: string | null; travelDate: string | null },
): number | null {
  const match = amounts.find(({ appliesBy, from, to }) => {
    const date = appliesBy === 'purchase' ? dates.purchaseDate : dates.travelDate;
    return (
      date !== null &&
      isDate(date) &&
      (from === null || date >= from) &&
      (to === null || date <= to)
    );
  });
  return match?.amountYen ?? null;
}
