/** The facts a ticket face shows, for the real tickets and for the cases of S12 §3. */
import { JAPAN_STATIONS } from '@senkiro/data-japan/stations';
import { describe, expect, it } from 'vitest';
import {
  type LongDistanceLeg,
  shinkansenExpressCharge,
  type TicketFactsInput,
  ticketFactsOf,
} from '../src/long-distance/index.ts';
import { fareInput, legs, station } from './fixtures/long-distance.ts';

const names = new Map(JAPAN_STATIONS.map(({ id, nameJa }) => [id as string, nameJa]));

/** Gives each leg its own line, named in travel order. */
function named(route: readonly LongDistanceLeg[], lineNames: readonly string[]) {
  const lines = new Map<string, string>();
  const withLines = route.map((leg, index): LongDistanceLeg => {
    const name = lineNames[index] ?? '';
    const railLineId =
      `sk:line:test:${encodeURIComponent(name).replaceAll('%', '').toLowerCase()}` as const;
    lines.set(railLineId, name);
    return { ...leg, railLineId };
  });
  return { route: withLines, lineName: (id: string) => lines.get(id) ?? null };
}

function facts(
  route: readonly LongDistanceLeg[],
  lineNames: readonly string[],
  options: Parameters<typeof fareInput>[1] = {},
  extra: Partial<TicketFactsInput> = {},
) {
  const { route: withLines, lineName } = named(route, lineNames);
  return ticketFactsOf({
    fare: fareInput(withLines, options),
    stationName: (id) => names.get(id) ?? null,
    lineName,
    ...extra,
  });
}

const TO_TOYOHASHI = legs(
  ['east', 'T', '東京', '神田', 1.3],
  ['east', 'T', '神田', '岡谷', 209.1],
  ['east', 'T', '岡谷', '辰野', 9.5],
  ['central', 'L', '辰野', '豊橋', 195.7, 215.3],
);
const TOYOHASHI_LINES = ['東北本線', '中央本線', '中央本線', '飯田線'];

const LOOP = legs(
  ['east', 'T', '東京', '八王子', 47.4],
  ['east', 'T', '八王子', '橋本', 8.8],
  ['east', 'T', '橋本', '茅ケ崎', 33.3],
  ['east', 'T', '茅ケ崎', '小田原', 25.3],
  ['central', 'S', '小田原', '新横浜', 55.1],
  ['east', 'T', '新横浜', '東神奈川', 6.1],
  ['east', 'T', '東神奈川', '東京', 27],
);
const LOOP_LINES = [
  '中央本線',
  '横浜線',
  '相模線',
  '東海道本線',
  '東海道新幹線',
  '横浜線',
  '東海道本線',
];

describe('facts of real tickets', () => {
  it('東京都区内→豊橋 with the student discount', () => {
    const ticket = facts(TO_TOYOHASHI, TOYOHASHI_LINES, { discount: 'student' });
    expect(ticket.origin.value).toMatchObject({ name: '東京都区内', zoneTag: 'city-zone:tokyo' });
    expect(ticket.destination.value).toMatchObject({ name: '豊橋', zoneTag: null });
    expect(ticket.via.value?.map(({ lineName }) => lineName)).toEqual([
      '東北本線',
      '中央本線',
      '飯田線',
    ]);
    expect(ticket.validityDays.value).toBe(4);
    expect([ticket.validFrom.value, ticket.validUntil.value]).toEqual(['2026-12-25', '2026-12-28']);
    expect(ticket.stopover.value).toEqual({
      allowed: true,
      refusal: null,
      zonesWithoutStopover: ['東京都区内'],
    });
    expect(ticket.needsStudentCertificate).toBe(true);
    expect(
      ticket.amounts.map(({ kind, company, amount }) => [kind, company, amount.value]),
    ).toEqual([
      ['fare', null, 7150],
      ['fare', 'east', 110],
      ['student_discount', null, -1460],
    ]);
    expect(ticket.total.value).toBe(5800);
  });

  it('東京都区内→東京都区内 told apart by its lines and the Shinkansen', () => {
    const ticket = facts(LOOP, LOOP_LINES, { discount: 'student' });
    expect([ticket.origin.value?.name, ticket.destination.value?.name]).toEqual([
      '東京都区内',
      '東京都区内',
    ]);
    expect(ticket.via.value?.map(({ lineName }) => lineName)).toEqual(LOOP_LINES);
    expect(ticket.usesShinkansen.value).toBe(true);
    expect(ticket.suburbanArea.value).toBe('none');
    expect(ticket.validityDays.value).toBe(3);
    expect(ticket.stopover.value?.zonesWithoutStopover).toEqual(['東京都区内']);
    expect(ticket.total.value).toBe(3080);
  });

  it('熊川→拝島 is valid on one day without a stopover', () => {
    const ticket = facts(legs(['east', 'T', '熊川', '拝島', 1.1]), ['五日市線']);
    expect(ticket).toMatchObject({
      origin: { value: { name: '熊川' } },
      validityDays: { value: 1 },
      validFrom: { value: '2026-12-25' },
      validUntil: { value: '2026-12-25' },
      stopover: { value: { allowed: false, refusal: 'within_suburban_area' } },
      suburbanArea: { value: 'suburban:tokyo' },
      total: { value: 160 },
      needsStudentCertificate: false,
    });
  });
});

describe('facts of the ticket face: S12 §3', () => {
  it('names the Yamanote zone from 101 to 200 km', () => {
    const route = legs(['east', 'S', '東京', '高崎', 105], ['east', 'S', '高崎', '越後湯沢', 94.2]);
    const ticket = facts(route, ['上越新幹線', '上越新幹線']);
    expect(ticket.origin.value?.name).toBe('東京山手線内');
    expect(ticket.via.value).toEqual([
      {
        lineName: '上越新幹線',
        isShinkansen: true,
        fromStationId: station('東京', 'east'),
        toStationId: station('越後湯沢', 'east'),
      },
    ]);
  });

  it('keeps one day far inside a suburban area', () => {
    const route = legs(['east', 'T', '東京', '塩尻', 222.1], ['east', 'T', '塩尻', '松本', 13.3]);
    expect(facts(route, ['中央本線', '篠ノ井線'])).toMatchObject({
      origin: { value: { name: '東京都区内' } },
      suburbanArea: { value: 'suburban:tokyo' },
      validityDays: { value: 1 },
      stopover: { value: { allowed: false } },
    });
  });

  it('adds the charges sold with the fare', () => {
    const route = legs(['central', 'S', '名古屋', '静岡', 185.8]);
    const express = (seat: 'reserved' | 'unreserved', from = '名古屋') =>
      ({
        kind: 'express',
        quote: shinkansenExpressCharge({
          from,
          to: '静岡',
          train: 'other',
          seat,
          purchaseDate: '2026-12-22',
          travelDate: '2026-12-25',
        }),
      }) as const;
    const ticket = facts(route, ['東海道新幹線'], {}, { charges: [express('reserved')] });
    const [fare, charge] = ticket.amounts;
    expect(charge).toMatchObject({ kind: 'express', amount: { value: 3260 } });
    expect(ticket.total.value).toBe((fare?.amount.value ?? 0) + 3260);

    const open = facts(route, ['東海道新幹線'], {}, { charges: [express('reserved', '金山')] });
    expect(open.amounts[0]?.amount.value).toBe(fare?.amount.value);
    expect(open.amounts[1]?.amount.value).toBeNull();
    expect(open.total).toMatchObject({ value: null, reason: expect.stringContaining('金山') });
  });

  it('gives the reason for everything it leaves open', () => {
    const missing = legs(['central', 'T', '岐阜', '静岡', 100.1]).map((leg) => ({
      ...leg,
      operatingKm: null,
    }));
    const ticket = facts(missing, ['東海道本線']);
    const { needsStudentCertificate, amounts, ...rest } = ticket;
    expect(needsStudentCertificate).toBe(false);
    for (const fact of [...Object.values(rest), ...amounts.map(({ amount }) => amount)]) {
      expect(fact.value).toBeNull();
      expect(fact.reason).toBeTruthy();
    }
    const known = legs(['central', 'T', '岐阜', '静岡', 216.1]);
    const nameless = facts(known, [], {}, { stationName: () => null, lineName: () => null });
    expect(nameless.origin.value).toBeNull();
    expect(nameless.via.reason).toContain('No name is known');
    expect(nameless.validityDays.value).toBe(3);
    // The first day cannot lie before the purchase.
    const early = facts(known, ['東海道本線'], {}, { validFrom: '2026-12-21' });
    expect([early.validFrom.value, early.validUntil.value]).toEqual([null, null]);
  });

  it('keeps the discount open below 100 km', () => {
    const route = legs(['central', 'T', '岐阜', '静岡', 90]);
    const ticket = facts(route, ['東海道本線'], { discount: 'student' });
    expect(ticket.total).toMatchObject({ value: null, reason: expect.stringContaining('100') });
  });

  it('cites an article for every value it gives', () => {
    const ticket = facts(TO_TOYOHASHI, TOYOHASHI_LINES, { discount: 'student' });
    const { needsStudentCertificate: _, amounts, ...rest } = ticket;
    for (const fact of [...Object.values(rest), ...amounts.map(({ amount }) => amount)]) {
      expect(fact.rules.length).toBeGreaterThan(0);
      expect(fact.rules.every(({ officialUrl }) => officialUrl?.startsWith('https://'))).toBe(true);
    }
  });
});
