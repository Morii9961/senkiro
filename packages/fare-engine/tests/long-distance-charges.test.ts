/** Express, Green Car, GranClass and seat charges against the published tables and examples. */
import { describe, expect, it } from 'vitest';
import { SHINKANSEN_RESERVED } from '../src/long-distance/charge-tables.ts';
import {
  type ChargeQuote,
  chargeSeasonOn,
  conventionalExpressCharge,
  greenCarCharge,
  localGreenCarCharge,
  nozomiReservedTotalYen,
  reservedSeatCharge,
  type ShinkansenChargeInput,
  shinkansenExpressCharge,
  shinkansenGreenChargeYen,
} from '../src/long-distance/index.ts';

/** 2026-10-21 is a Wednesday of the regular season in both calendars. */
const REGULAR = { purchaseDate: '2026-10-02', travelDate: '2026-10-21' };

function shinkansen(
  from: string,
  to: string,
  train: ShinkansenChargeInput['train'] = 'other',
  options: Partial<ShinkansenChargeInput> = {},
): ChargeQuote {
  return shinkansenExpressCharge({ from, to, train, seat: 'reserved', ...REGULAR, ...options });
}

const yen = ({ amountYen }: ChargeQuote) => amountYen;

describe('Shinkansen tables', () => {
  it('are complete triangles', () => {
    for (const [name, table] of Object.entries(SHINKANSEN_RESERVED)) {
      const rows = table
        .trim()
        .split('\n')
        .map((line) => line.split(' '));
      expect(
        rows.map((row) => row.length),
        name,
      ).toEqual(rows.map((_, index) => index + 1));
    }
  });

  it('agree where lines share the track between Tokyo and Takasaki', () => {
    const amounts = (['tohoku', 'joetsu', 'hokuriku'] as const).map((key) =>
      SHINKANSEN_RESERVED[key].trim().split('\n').slice(0, 3),
    );
    expect(amounts[1]).toEqual(amounts[0]);
    expect(amounts[2]).toEqual(amounts[0]);
    const takasaki = (key: 'joetsu' | 'hokuriku') =>
      SHINKANSEN_RESERVED[key].trim().split('\n').slice(3, 6);
    expect(takasaki('joetsu')).toEqual(takasaki('hokuriku'));
  });
});

describe('Shinkansen express charges', () => {
  it('read the table of the train', () => {
    expect(yen(shinkansen('東京', '新大阪'))).toBe(5490);
    expect(yen(shinkansen('新大阪', '東京', 'nozomi'))).toBe(5810);
    expect(yen(shinkansen('東京', '新青森'))).toBe(6810);
    expect(yen(shinkansen('東京', '新青森', 'hayabusa'))).toBe(7330);
    expect(yen(shinkansen('大宮', '新潟'))).toBe(4830);
    expect(yen(shinkansen('東京', '金沢'))).toBe(6900);
  });

  it('官例: rise by the announced difference on Nozomi bought from 2027-07-01', () => {
    const pairs = [
      ['東京', '名古屋'],
      ['東京', '新大阪'],
      ['東京', '岡山'],
      ['東京', '広島'],
      ['新大阪', '広島'],
      ['新大阪', '博多'],
    ] as const;
    // 2027-07-23 falls in 繁忙期, so both amounts are taken on one regular day.
    const travelDate = '2027-07-22';
    for (const [from, to] of pairs) {
      const [before = 0, after = 0] = ['2027-06-30', '2027-07-01'].map(
        (purchaseDate) =>
          (nozomiReservedTotalYen(from, to, purchaseDate) ?? 0) -
          (yen(shinkansen(from, to, 'nozomi', { purchaseDate, travelDate })) ?? 0),
      );
      // What is left is the fare, which does not change.
      expect(after).toBe(before);
      expect(before % 10).toBe(0);
    }
    expect(
      yen(shinkansen('東京', '新大阪', 'other', { purchaseDate: '2027-07-01', travelDate })),
    ).toBe(5490);
    expect(
      shinkansen('西明石', '岡山', 'nozomi', { purchaseDate: '2027-07-01', travelDate }).status,
    ).toBe('MISSING_DATA');
  });

  it('官例: make the printed Green Car totals together with fare and Green charge', () => {
    const total = (
      to: string,
      fare: number,
      km: number,
      purchaseDate: string,
      travelDate: string,
    ) =>
      fare +
      (yen(shinkansen('東京', to, 'nozomi', { seat: 'with_green', purchaseDate, travelDate })) ??
        0) +
      (shinkansenGreenChargeYen(km, travelDate) ?? 0);
    expect(total('名古屋', 6380, 366, '2027-06-01', '2027-06-25')).toBe(14960);
    expect(total('新大阪', 8910, 552.6, '2027-06-01', '2027-06-25')).toBe(19590);
    expect(total('名古屋', 6380, 366, '2027-12-15', '2027-12-17')).toBe(18050);
    expect(total('新大阪', 8910, 552.6, '2027-12-15', '2027-12-17')).toBe(23290);
  });

  it('cost 530 yen less without a reserved seat, on Nozomi as on every train', () => {
    const seat = 'unreserved' as const;
    expect(yen(shinkansen('東京', '新大阪', 'other', { seat }))).toBe(4960);
    expect(yen(shinkansen('東京', '新大阪', 'nozomi', { seat }))).toBe(4960);
    expect(yen(shinkansen('東京', '仙台', 'hayabusa', { seat }))).toBe(4830);
    // Seasons do not change an unreserved seat.
    expect(yen(shinkansen('東京', '新大阪', 'other', { seat, travelDate: '2026-12-29' }))).toBe(
      4960,
    );
  });

  it('have a low amount between neighbours and in the listed sections', () => {
    const seat = 'unreserved' as const;
    const kmBetween = () => 28.8;
    expect(yen(shinkansen('東京', '大宮', 'other', { seat }))).toBe(1090);
    expect(yen(shinkansen('東京', '新横浜', 'nozomi', { seat, kmBetween }))).toBe(870);
    expect(yen(shinkansen('仙台', '古川', 'other', { seat, kmBetween }))).toBe(880);
    expect(yen(shinkansen('米原', '京都', 'other', { seat, kmBetween: () => 67.7 }))).toBe(990);
    expect(yen(shinkansen('新青森', '奥津軽いまべつ', 'hayabusa', { seat, kmBetween }))).toBe(1330);
    expect(shinkansen('米原', '京都', 'other', { seat }).status).toBe('MISSING_DATA');
    // Not neighbours, although no Hayabusa stops between them.
    expect(yen(shinkansen('大宮', '仙台', 'hayabusa', { seat }))).toBe(4620);
    // The exceptions follow the table.
    expect(yen(shinkansen('郡山', '福島', 'other', { seat }))).toBe(1870);
  });

  it('add up over Hakata and over Shin-Aomori with the reductions of the article', () => {
    expect(yen(shinkansen('東京', '新函館北斗', 'hayabusa'))).toBe(7330 + 4530 - 530);
    expect(yen(shinkansen('奥津軽いまべつ', '盛岡', 'hayabusa'))).toBe(3170 + 2560 - 1230);
    expect(yen(shinkansen('七戸十和田', '木古内', 'hayabusa'))).toBe(2400 - 990 + 3380 - 530);
    expect(yen(shinkansen('新大阪', '鹿児島中央', 'nozomi'))).toBe(6230 + 5680 - 530);
    expect(yen(shinkansen('新大阪', '鹿児島中央'))).toBe(5490 + 5680 - 530);
    expect(yen(shinkansen('岡山', '久留米'))).toBe(5150 + 1920 - 1050);
    expect(yen(shinkansen('小倉', '熊本'))).toBe(2290 - 770 + 3420 - 530);
    // From east of Shin-Osaka both full amounts.
    expect(yen(shinkansen('東京', '熊本', 'nozomi'))).toBe(9730 + 3420);
    expect(yen(shinkansen('東京', '新函館北斗', 'hayabusa', { seat: 'unreserved' }))).toBe(
      7330 + 4530 - 1060,
    );
  });

  it('do not join lines that need two tickets, and do not guess', () => {
    expect(shinkansen('仙台', '新潟')).toMatchObject({ status: 'NOT_APPLICABLE', amountYen: null });
    expect(shinkansen('東京', '横浜')).toMatchObject({ status: 'MISSING_DATA', amountYen: null });
    expect(shinkansen('東京', '新大阪', 'other', { purchaseDate: '2026-03-13' })).toMatchObject({
      status: 'MISSING_DATA',
      amountYen: null,
    });
    expect(shinkansen('武雄温泉', '長崎', 'other', { travelDate: '2026-12-02' }).status).toBe(
      'MISSING_DATA',
    );
    expect(yen(shinkansen('武雄温泉', '長崎'))).toBe(2290);
  });

  it('name the articles', () => {
    const { explanation } = shinkansen('東京', '新大阪', 'nozomi', { travelDate: '2026-12-29' });
    expect(explanation.map(({ articleRef }) => articleRef)).toEqual([
      '旅客営業規則 第125条第1項第1号イ・別表第2号',
      '旅客営業規則 第57条の3第1項',
      '旅客営業規則 別表第1号の3–第1号の5',
    ]);
    expect(explanation.every(({ officialUrl }) => officialUrl?.startsWith('https://'))).toBe(true);
  });
});

describe('seasons', () => {
  it('follow the printed calendar on the Tokaido Shinkansen and its neighbours', () => {
    const on = (travelDate: string) => yen(shinkansen('東京', '新大阪', 'nozomi', { travelDate }));
    expect(['2026-12-02', '2026-12-18', '2026-12-25', '2026-12-29'].map(on)).toEqual([
      5610, 5810, 6010, 6210,
    ]);
    expect(chargeSeasonOn('2026-03-31', 'shared')).toBeNull();
    expect(chargeSeasonOn('2028-04-01', 'shared')).toBeNull();
  });

  it.each([
    ['2026-12-02', 'off_peak', 'a Wednesday'],
    ['2026-12-04', 'regular', 'a Friday'],
    ['2026-11-02', 'regular', 'the day before 文化の日'],
    ['2026-11-20', 'peak', 'the day before three days off'],
    ['2026-11-23', 'peak', 'the last of three days off'],
    ['2026-11-07', 'regular', 'an ordinary weekend'],
    ['2026-09-24', 'off_peak', 'after five days off'],
    ['2026-04-02', 'peak', 'spring'],
    ['2026-08-13', 'busiest', 'お盆'],
    ['2026-12-28', 'busiest', 'year end'],
    ['2026-10-21', 'regular', 'outside every period'],
  ] as const)('of JR East: %s is %s, %s', (date, season, _why) => {
    expect(chargeSeasonOn(date, 'east')).toBe(season);
  });

  it('of JR East end with the holidays that were read', () => {
    expect(chargeSeasonOn('2028-01-05', 'east')).toBeNull();
  });
});

describe('limited express on conventional lines', () => {
  const charge = (options: Partial<Parameters<typeof conventionalExpressCharge>[0]>) =>
    yen(
      conventionalExpressCharge({
        tariff: 'general',
        operatingKm: 100,
        seat: 'reserved',
        isWithinJrEast: false,
        ...REGULAR,
        ...options,
      }),
    );

  it('goes by distance and by table', () => {
    expect([50, 50.1, 100, 300.1, 601].map((operatingKm) => charge({ operatingKm }))).toEqual([
      1290, 1730, 1730, 3170, 3830,
    ]);
    expect(charge({ tariff: 'east_listed_lines', isWithinJrEast: true })).toBe(1480);
    expect(charge({ tariff: 'kyushu', operatingKm: 25 })).toBe(1030);
    expect(charge({ seat: 'unreserved' })).toBe(1200);
    expect(charge({ seat: 'with_green' })).toBe(1200);
    expect(charge({ tariff: 'mini_shinkansen', operatingKm: 151 })).toBeNull();
  });

  it('has one amount all year where every seat is reserved, and more on board', () => {
    const azusa = {
      tariff: 'east_all_reserved',
      isWithinJrEast: true,
      operatingKm: 225.1,
    } as const;
    expect(charge(azusa)).toBe(2550);
    expect(charge({ ...azusa, travelDate: '2026-12-29' })).toBe(2550);
    expect(charge({ ...azusa, seat: 'unreserved' })).toBe(2550);
    expect(charge({ ...azusa, isBoughtOnBoard: true })).toBe(2810);
    expect(charge({ ...azusa, operatingKm: 401 })).toBeNull();
  });

  it('uses the season of its own lines', () => {
    // 2026-12-28 is 繁忙期 in the shared calendar and 最繁忙期 in the one of JR East.
    expect(charge({ travelDate: '2026-12-28' })).toBe(1930);
    expect(charge({ travelDate: '2026-12-28', isWithinJrEast: true })).toBe(2130);
    // Kyushu has no 閑散期 on conventional lines.
    expect(charge({ tariff: 'kyushu', travelDate: '2026-12-02' })).toBe(1730);
  });
});

describe('Green Car, GranClass and reserved seats', () => {
  const green = (options: Partial<Parameters<typeof greenCarCharge>[0]>) =>
    greenCarCharge({
      seat: 'green',
      section: 'east',
      operatingKm: [325.4],
      ...REGULAR,
      ...options,
    });

  it('tells GranClass with and without service apart', () => {
    expect(yen(green({}))).toBe(4190);
    expect(yen(green({ seat: 'gran_class_a', operatingKm: [713.7] }))).toBe(13600);
    expect(yen(green({ seat: 'gran_class_b', operatingKm: [713.7] }))).toBe(9750);
    expect(green({ seat: 'gran_class_a', section: 'general' }).status).toBe('NOT_APPLICABLE');
  });

  it('adds both parts over Joetsu-Myoko and Shin-Aomori', () => {
    const hokuriku = { section: 'hokuriku_through', operatingKm: [281.9, 168.6] } as const;
    expect(yen(green(hokuriku))).toBe(4190 + 2800);
    expect(yen(green({ ...hokuriku, seat: 'gran_class_a' }))).toBe(9690 + 8300);
    const hokkaido = { section: 'hokkaido_through', operatingKm: [713.7, 148.8] } as const;
    expect(yen(green(hokkaido))).toBe(6600 + 2800);
    expect(yen(green({ ...hokkaido, seat: 'gran_class_a' }))).toBe(12100 + 8300);
    expect(green({ ...hokuriku, operatingKm: [450] }).status).toBe('MISSING_DATA');
  });

  it('has no Hokkaido or local amount for tickets bought before its page was replaced', () => {
    const purchaseDate = '2026-09-30';
    expect(green({ section: 'hokkaido', operatingKm: [148.8], purchaseDate }).status).toBe(
      'MISSING_DATA',
    );
    const local = { section: 'tokyo', operatingKm: 50, ...REGULAR } as const;
    expect(yen(localGreenCarCharge(local))).toBe(1010);
    expect(yen(localGreenCarCharge({ ...local, operatingKm: 104.6 }))).toBe(1810);
    expect(localGreenCarCharge({ ...local, purchaseDate }).status).toBe('MISSING_DATA');
  });

  it('charges 530 yen for a seat, 330 in 閑散期', () => {
    const seat = { kind: 'general', isWithinJrEast: true, ...REGULAR } as const;
    expect(yen(reservedSeatCharge(seat))).toBe(530);
    expect(yen(reservedSeatCharge({ ...seat, travelDate: '2026-12-02' }))).toBe(330);
    expect(yen(reservedSeatCharge({ ...seat, kind: 'marine_liner' }))).toBe(840);
    expect(yen(reservedSeatCharge({ ...seat, kind: 'hokkaido', travelDate: '2026-12-02' }))).toBe(
      1000,
    );
  });
});
