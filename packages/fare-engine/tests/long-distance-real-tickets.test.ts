/**
 * Three paper tickets checked against their printed amount and validity, then the rules they rest
 * on: the student discount and a one-way ticket that ends where it starts.
 *
 * Operating km. 公開 = printed for that section by an authority or JR company:
 *   K  関東運輸局「鉄道・軌道・索道事業者の概況」 https://wwwtb.mlit.go.jp/kanto/content/000364615.pdf
 *   E  JR東日本「路線別ご利用状況」 https://www.jreast.co.jp/rosen_avr/pdf/rosen02.pdf
 *   L  JR東日本「ご利用の少ない線区の経営情報」 https://www.jreast.co.jp/press/2025/20251027_ho01.pdf
 *   C  JR東海 factsheets 2020 https://company.jr-central.co.jp/ir/factsheets/_pdf/factsheets2020.pdf
 * 未核実 = no public table gives the km between just these two stations. Where such parts add up to
 * a printed section, a test below checks the sum. Fares go by bands of 20 km here, and every total
 * lies more than 2 km inside its band.
 */
import { describe, expect, it } from 'vitest';
import { studentFareYen } from '../src/long-distance/base-fare.ts';
import { quoteLongDistanceFare, resolveStopover } from '../src/long-distance/index.ts';
import { fareInput, legs, station } from './fixtures/long-distance.ts';

const KM = {
  /** 未核実 as one figure; 神田–代々木 8.3 and 新宿–小淵沢 163.4 of it are K. */
  tokyoOkaya: 210.4,
  /** E 中央本線 247.8 minus K 8.3, the Midoriko way and L 辰野–塩尻 18.2; see the sum below. */
  okayaTatsuno: 9.5,
  /** 公開 C 飯田線. */
  tatsunoToyohashi: 195.7,
  /** 未核実. */
  tokyoHachioji: 47.4,
  /** 未核実; the three parts of 横浜線 add up to 公開 K, E 42.6. */
  hachiojiHashimoto: 8.8,
  hashimotoShinYokohama: 27.7,
  shinYokohamaHigashiKanagawa: 6.1,
  /** 公開 K, E 相模線. */
  hashimotoChigasaki: 33.3,
  /** 未核実; 東京–茅ケ崎–小田原–熱海 adds up to 公開 K 104.6. */
  tokyoChigasaki: 58.6,
  chigasakiOdawara: 25.3,
  odawaraAtami: 20.7,
  /** 未核実; the Shinkansen has the km of the line it runs along (K gives 104.6 to 熱海 for both). */
  odawaraShinYokohama: 55.1,
  /** 未核実. */
  higashiKanagawaTokyo: 27,
  /** 未核実: inside 五日市線 11.1 (公開 K, E). Fares are equal from 0.1 to 3.0 km. */
  kumagawaHaijima: 1.1,
} as const;

const sum = (...km: number[]) => Math.round(km.reduce((a, b) => a + b, 0) * 10) / 10;

/** 地方交通線 are converted by 1.1 (Article 14-2). */
const TO_TOYOHASHI = legs(
  ['east', 'T', '東京', '岡谷', KM.tokyoOkaya],
  ['east', 'T', '岡谷', '辰野', KM.okayaTatsuno],
  ['central', 'L', '辰野', '豊橋', KM.tatsunoToyohashi, 215.3],
);

const LOOP = legs(
  ['east', 'T', '東京', '八王子', KM.tokyoHachioji],
  ['east', 'T', '八王子', '橋本', KM.hachiojiHashimoto],
  ['east', 'T', '橋本', '茅ケ崎', KM.hashimotoChigasaki],
  ['east', 'T', '茅ケ崎', '小田原', KM.chigasakiOdawara],
  ['central', 'S', '小田原', '新横浜', KM.odawaraShinYokohama],
  ['east', 'T', '新横浜', '東神奈川', KM.shinYokohamaHigashiKanagawa],
  ['east', 'T', '東神奈川', '東京', KM.higashiKanagawaTokyo],
);

/** The same loop closed over the conventional line: no Shinkansen, so all of it is suburban. */
const SUBURBAN_LOOP = legs(
  ['east', 'T', '東京', '八王子', KM.tokyoHachioji],
  ['east', 'T', '八王子', '橋本', KM.hachiojiHashimoto],
  ['east', 'T', '橋本', '茅ケ崎', KM.hashimotoChigasaki],
  ['east', 'T', '茅ケ崎', '東京', KM.tokyoChigasaki],
);

const student = { discount: 'student' } as const;

describe('operating km of the tickets', () => {
  it('add up to the sections the public tables print', () => {
    const { hachiojiHashimoto, hashimotoShinYokohama, shinYokohamaHigashiKanagawa } = KM;
    expect(sum(hachiojiHashimoto, hashimotoShinYokohama, shinYokohamaHigashiKanagawa)).toBe(42.6);
    expect(sum(KM.tokyoChigasaki, KM.chigasakiOdawara, KM.odawaraAtami)).toBe(104.6);
    // 東京–神田 1.3 and 代々木–新宿 0.7 are other lines; 岡谷–みどり湖–塩尻 is 11.7.
    const shinjukuOkaya = sum(KM.tokyoOkaya, -1.3, -8.3, -0.7);
    expect(sum(8.3, shinjukuOkaya, 11.7, KM.okayaTatsuno, 18.2)).toBe(247.8);
  });
});

describe('real tickets', () => {
  it('東京都区内→豊橋 by 中央東・川岸・飯田線: 5,800 yen with the student discount, 4 days', () => {
    expect(quoteLongDistanceFare(fareInput(TO_TOYOHASHI))).toMatchObject({
      status: 'OK',
      totalAmountYen: 7260,
      validityDays: 4,
      stopoverAllowed: true,
    });
    const quote = quoteLongDistanceFare(fareInput(TO_TOYOHASHI, student));
    expect(quote).toMatchObject({ status: 'OK', totalAmountYen: 5800, validityDays: 4 });
    expect(quote.explanation.map(({ articleRef }) => articleRef).join(' ')).toContain('第92条');
  });

  it('東京都区内→東京都区内 round 横浜線・相模線・小田原: 3,080 yen with the discount, 3 days', () => {
    expect(quoteLongDistanceFare(fareInput(LOOP))).toMatchObject({
      status: 'OK',
      totalAmountYen: 3850,
      validityDays: 3,
    });
    expect(quoteLongDistanceFare(fareInput(LOOP, student))).toMatchObject({
      status: 'OK',
      totalAmountYen: 3080,
      validityDays: 3,
      stopoverAllowed: true,
    });
  });

  it('counts the loop from Tokyo when it starts elsewhere in the zone', () => {
    const { route } = fareInput(LOOP);
    const tokyoKanda = legs(['east', 'T', '東京', '神田', 1.3]);
    const fromKanda = [
      ...legs(['east', 'T', '神田', '八王子', 46.1]),
      ...route.slice(1),
      ...tokyoKanda,
    ];
    const quote = quoteLongDistanceFare(
      fareInput(fromKanda, {
        ...student,
        distances: { calculationRoute: () => [...route, ...tokyoKanda] },
      }),
    );
    expect(quote).toMatchObject({ status: 'OK', totalAmountYen: 3080, validityDays: 3 });
  });

  it('熊川→拝島: 160 yen for the JR part', () => {
    const route = legs(['east', 'T', '熊川', '拝島', KM.kumagawaHaijima]);
    expect(quoteLongDistanceFare(fareInput(route))).toMatchObject({
      status: 'OK',
      totalAmountYen: 160,
      validityDays: 1,
      stopoverAllowed: false,
    });
  });
});

describe('one-way tickets that end where they start', () => {
  it('stops inside the loop, but not in the zone printed on the ticket', () => {
    const result = resolveStopover({
      ...fareInput(LOOP),
      stopoverStationIds: [station('小田原', 'east'), station('東京', 'east')],
    });
    expect(result).toMatchObject({ status: 'OK', validityDays: 3, stopoverAllowed: true });
    expect(result.stations.map(({ allowed }) => allowed)).toEqual([true, false]);
  });

  it('is valid for one day without a stopover inside the Tokyo suburban area', () => {
    expect(quoteLongDistanceFare(fareInput(SUBURBAN_LOOP))).toMatchObject({
      status: 'OK',
      validityDays: 1,
      stopoverAllowed: false,
    });
  });

  it('refuses a trip that turns back or goes nowhere', () => {
    const there = ['east', 'T', '東京', '八王子', KM.tokyoHachioji] as const;
    const back = ['east', 'T', '八王子', '東京', KM.tokyoHachioji] as const;
    const spur = legs(
      ['east', 'T', '東京', '八王子', KM.tokyoHachioji],
      ['east', 'T', '八王子', '橋本', KM.hachiojiHashimoto],
      ['east', 'T', '橋本', '八王子', KM.hachiojiHashimoto],
      ['east', 'T', '八王子', '東京', KM.tokyoHachioji],
    );
    for (const route of [legs(there, back), spur]) {
      expect(quoteLongDistanceFare(fareInput(route))).toMatchObject({
        status: 'NOT_APPLICABLE',
        totalAmountYen: null,
      });
    }
  });

  it('refuses a loop reached and left over the same line', () => {
    const lollipop = legs(
      ['east', 'T', '八王子', '橋本', KM.hachiojiHashimoto],
      ['east', 'T', '橋本', '茅ケ崎', KM.hashimotoChigasaki],
      ['east', 'T', '茅ケ崎', '東神奈川', 31.6],
      ['east', 'T', '東神奈川', '橋本', 33.8],
      ['east', 'T', '橋本', '八王子', KM.hachiojiHashimoto],
    );
    expect(quoteLongDistanceFare(fareInput(lollipop))).toMatchObject({
      status: 'NOT_APPLICABLE',
      totalAmountYen: null,
    });
  });
});

describe('student discount: Articles 28, 74-2, 76 and 92', () => {
  it('takes 20% off and drops less than 10 yen', () => {
    expect([1980, 3850, 7260, 10550].map(studentFareYen)).toEqual([1580, 3080, 5800, 8440]);
  });

  it('needs more than 100 km', () => {
    const quoteFor = (km: number) =>
      quoteLongDistanceFare(fareInput(legs(['central', 'T', '岐阜', '静岡', km]), student));
    expect(quoteFor(100)).toMatchObject({ status: 'NOT_APPLICABLE', totalAmountYen: null });
    expect(quoteFor(100.1).status).toBe('OK');
  });

  it('counts the km of all JR companies together', () => {
    const route = legs(['east', 'T', '大磯', '熱海', 36.8], ['central', 'T', '熱海', '静岡', 75.6]);
    const [full, reduced] = [{}, student].map((options) =>
      quoteLongDistanceFare(fareInput(route, options)),
    );
    expect(full?.status).toBe('OK');
    expect(reduced?.totalAmountYen).toBe(studentFareYen(full?.totalAmountYen ?? 0));
  });

  it('decides by the operating km, not by the converted km', () => {
    const route = legs(['central', 'L', '辰野', '豊橋', 99, 108.9]);
    expect(quoteLongDistanceFare(fareInput(route, student)).status).toBe('NOT_APPLICABLE');
  });
});
