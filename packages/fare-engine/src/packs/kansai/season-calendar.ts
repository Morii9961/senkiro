// JR Central Passenger Rules Annexes 1-3, 1-4 and 1-5. Each entry is an
// inclusive range in the published off-peak, peak or super-peak date list.
type SeasonMonth = readonly [month: string, ranges: string];

const offPeak: readonly SeasonMonth[] = [
  ['2026-04', '6-9 13-16 20-23'],
  ['2026-05', '7'],
  ['2026-06', '1-4 8-11 15-18 22-25 29-30'],
  ['2026-07', '1-2 6-9 13-16'],
  ['2026-08', '24-27 31'],
  ['2026-09', '1-3 7-10 14-17 24 28-30'],
  ['2026-10', '1'],
  ['2026-11', '30'],
  ['2026-12', '1-3 7-10 14-17 21-24'],
  ['2027-01', '6-7 12-14 18-21 25-28'],
  ['2027-02', '1-4 8-9 15-18 24-25'],
  ['2027-03', '1-4'],
  ['2027-04', '12-15 19-22 26-27'],
  ['2027-05', '6 10-11 31'],
  ['2027-06', '1-3 7-10 14-17 21-24 28-30'],
  ['2027-07', '1 5-8 12-15 20-21'],
  ['2027-08', '30-31'],
  ['2027-09', '1-2 6-9 13-16 21-22 27-30'],
  ['2027-10', '4-5'],
  ['2027-11', '29-30'],
  ['2027-12', '1-2 6-9 13-16 20-23'],
  ['2028-01', '6 11-13 17-20 24-27 31'],
  ['2028-02', '1-3 7-9 14-17 21 24 28-29'],
  ['2028-03', '1-2 6-7'],
];
const peak: readonly SeasonMonth[] = [
  ['2026-07', '17-20 24-26 31'],
  ['2026-08', '1-2 5-6 9 11-14 17 21-23'],
  ['2026-10', '9-12 16-18 23-25 30-31'],
  ['2026-11', '1 6-8 13-15 20-23 27-29'],
  ['2026-12', '25-28 31'],
  ['2027-01', '4'],
  ['2027-03', '19-31'],
  ['2027-07', '16-19 23-25 30-31'],
  ['2027-08', '1 6-8 12-14 17 20-22'],
  ['2027-09', '17-20 23-26'],
  ['2027-10', '8-11 15-17 22-24 29-31'],
  ['2027-11', '5-7 12-14 19-23 26-28'],
  ['2027-12', '25-28 31'],
  ['2028-01', '2 5'],
  ['2028-03', '17-31'],
];
const superPeak: readonly SeasonMonth[] = [
  ['2026-05', '1-6'],
  ['2026-08', '7-8 15-16'],
  ['2026-09', '18-23'],
  ['2026-12', '29-30'],
  ['2027-01', '2-3'],
  ['2027-04', '28-30'],
  ['2027-05', '1-5'],
  ['2027-08', '10-11 15-16'],
  ['2027-12', '29-30'],
  ['2028-01', '3-4'],
];

const seasonByDay = new Map<string, number>();
for (const [months, adjustment] of [
  [offPeak, -200],
  [peak, 200],
  [superPeak, 400],
] as const) {
  for (const [month, ranges] of months) {
    for (const range of ranges.split(' ')) {
      const [first, last = first] = range.split('-').map(Number);
      for (let day = Number(first); day <= Number(last); day++) {
        seasonByDay.set(`${month}-${String(day).padStart(2, '0')}`, adjustment);
      }
    }
  }
}

export function seasonAdjustment(date: string, central: boolean): number | undefined {
  if (date < '2026-04-01' || date > (central ? '2028-03-31' : '2027-03-31')) {
    return undefined;
  }
  return seasonByDay.get(date) ?? 0;
}

const nozomiReservedOnly: readonly [string, string][] = [
  ['2026-04-24', '2026-05-06'],
  ['2026-08-07', '2026-08-16'],
  ['2026-09-18', '2026-09-23'],
  ['2026-10-10', '2026-10-12'],
  ['2026-11-21', '2026-11-23'],
  ['2026-12-25', '2027-01-05'],
  ['2027-01-09', '2027-01-11'],
  ['2027-03-20', '2027-03-22'],
];

export function nozomiHasUnreservedSeats(date: string): boolean | undefined {
  if (date < '2026-04-01' || date > '2027-03-31') {
    return undefined;
  }
  return !nozomiReservedOnly.some(([from, to]) => date >= from && date <= to);
}
