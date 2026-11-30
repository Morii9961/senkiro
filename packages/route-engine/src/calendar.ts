import { type HeadwayBand, type SourceRecord, serviceTimeToMinutes } from '@senkiro/contracts';

export const japaneseHolidaySource: SourceRecord = {
  id: 'sk:source:jp:cao-syukujitsu',
  title: '国民の祝日について（令和8年・令和9年）',
  publisher: '内閣府',
  url: 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html',
  retrievedAt: '2026-11-30',
  sourceDate: null,
  license: '公共データ利用規約（第1.0版） / CC BY 4.0 compatible',
  licenseUrl: 'https://www.digital.go.jp/resources/open_data/public_data_license_v1.0',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText:
    '内閣府「国民の祝日について」(https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html) をもとにSENKIROが作成。',
  notes:
    'The 2026–2027 holiday and statutory substitute/bridge dates were extracted as YYYY-MM-DD. Site terms: https://www.cao.go.jp/notice/rule.html',
};

const holidays = new Set([
  '2026-01-01',
  '2026-01-12',
  '2026-02-11',
  '2026-02-23',
  '2026-03-20',
  '2026-04-29',
  '2026-05-03',
  '2026-05-04',
  '2026-05-05',
  '2026-05-06',
  '2026-07-20',
  '2026-08-11',
  '2026-09-21',
  '2026-09-22',
  '2026-09-23',
  '2026-10-12',
  '2026-11-03',
  '2026-11-23',
  '2027-01-01',
  '2027-01-11',
  '2027-02-11',
  '2027-02-23',
  '2027-03-21',
  '2027-03-22',
  '2027-04-29',
  '2027-05-03',
  '2027-05-04',
  '2027-05-05',
  '2027-07-19',
  '2027-08-11',
  '2027-09-20',
  '2027-09-23',
  '2027-10-11',
  '2027-11-03',
  '2027-11-23',
]);

export type RouteDayType = 'weekday' | 'saturday' | 'holiday';

export function serviceDate(date: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    ? parsed
    : null;
}

/** Sundays use the holiday schedule. Statutory holidays are sourced for 2026–2027. */
export function dayTypeOf(date: string): RouteDayType {
  const day = serviceDate(date)?.getUTCDay();
  if (day === undefined) {
    throw new RangeError(`Invalid service date: ${date}`);
  }
  if (day === 0 || holidays.has(date)) {
    return 'holiday';
  }
  return day === 6 ? 'saturday' : 'weekday';
}

export function headwayAt(
  bands: readonly HeadwayBand[],
  dayType: RouteDayType,
  minute: number,
): { min: number; max: number } | null {
  const matching = bands.filter((band) => {
    const from = serviceTimeToMinutes(band.fromTime);
    const to = serviceTimeToMinutes(band.toTime);
    return from !== null && to !== null && minute >= from && minute < to;
  });
  const band =
    matching.find((candidate) => candidate.dayType === dayType) ??
    (dayType === 'weekday'
      ? undefined
      : matching.find((candidate) => candidate.dayType === 'saturday_holiday')) ??
    matching.find((candidate) => candidate.dayType === 'daily');
  return band === undefined ? null : { min: band.headwayMinutesMin, max: band.headwayMinutesMax };
}
