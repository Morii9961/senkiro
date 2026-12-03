import {
  COMMEMORATIVE_WATERMARK,
  type JourneyTicketCandidate,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildCommemorativeTicketFromCandidate,
  type JrArticle86EndpointEvidence,
  resolveTicketDisplayEndpoints,
  VERIFIED_JR_CITY_ZONES,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:jr-west-eki'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
};

function makeCandidate(
  originStationId: `sk:station:${string}:${string}`,
  destinationStationId: `sk:station:${string}:${string}`,
  originName: string,
  destName: string,
): JourneyTicketCandidate {
  return {
    ride: {
      id: 'sk:ride:kansai:zone-test',
      externalIds: {},
      names: makeLocalizedNames({ ja: `${originName} → ${destName}` }),
      provenance: PROVENANCE,
      validFrom: '2026-12-03',
      validTo: null,
      travelDate: '2026-12-03',
      originStationId,
      destinationStationId,
      segmentIds: ['sk:segment:kansai:test-1'],
      lineId: 'sk:line:kansai:jr-west-kyoto',
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 580,
      notes: null,
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
    },
    originNames: makeLocalizedNames({ ja: originName, en: originName, zh: originName }),
    destinationNames: makeLocalizedNames({ ja: destName, en: destName, zh: destName }),
  };
}

function makeEvidence(
  centralStationOperatingKm: number | null,
  overrides: Partial<JrArticle86EndpointEvidence> = {},
): JrArticle86EndpointEvidence {
  return {
    isVerifiedJrOrdinaryJourney: true,
    centralStationOperatingKm,
    exitsAndReentersZone: false,
    evidenceSourceRef: 'JR旅客営業規則 第86条第1項・東海道本線営業キロ',
    ...overrides,
  };
}

describe('JR Article 86 city-zone display resolution', () => {
  it('assigns official Article 86 clause numbers (Kyoto=4, Osaka=5, Kobe=6) and central stations', () => {
    const byZone = new Map(VERIFIED_JR_CITY_ZONES.map((z) => [z.zoneKey, z]));
    expect(byZone.get('kyoto')?.clauseNumber).toBe(4);
    expect(byZone.get('kyoto')?.centralStationId).toBe('sk:station:kansai:jr-west-kyoto');
    expect(byZone.get('osaka')?.clauseNumber).toBe(5);
    expect(byZone.get('osaka')?.centralStationId).toBe('sk:station:kansai:jr-west-osaka');
    expect(byZone.get('kobe')?.clauseNumber).toBe(6);
    expect(byZone.get('kobe')?.centralStationId).toBe('sk:station:kansai:jr-west-kobe');
  });

  it('applies Kyoto/Osaka/Kobe city zones on verifiable >200 km JR journeys without altering station IDs', () => {
    // 1. 京都市内 (第4号): 京都(中心駅) — 東京 = 513.6 km (> 200 km)
    const kyotoToTokyo = makeCandidate(
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kanto:jr-east-tokyo',
      '京都駅（JR西日本）',
      '東京',
    );
    const kyotoRes = resolveTicketDisplayEndpoints({
      candidate: kyotoToTokyo,
      originEvidence: makeEvidence(513.6, { actualRiddenKm: 513.6 }),
    });
    expect(kyotoRes.originZoneApplied).toBe(true);
    expect(kyotoRes.displayOrigin.ja).toBe('京都市内');
    expect(kyotoRes.appliedRuleRef).toContain('第86条第1項第4号');

    // 2. 大阪市内 (第5号): 新大阪 — 東京 using central station 大阪 — 東京 = 556.4 km (> 200 km)
    const shinOsakaToTokyo = makeCandidate(
      'sk:station:kansai:jr-west-shinosaka',
      'sk:station:kanto:jr-east-tokyo',
      '新大阪（JR西日本）',
      '東京',
    );
    const ticket = buildCommemorativeTicketFromCandidate({
      ticketId: 'sk:ticket:kansai:city-zone-osaka',
      templateId: 'jnr-seiji',
      candidate: shinOsakaToTokyo,
      originEvidence: makeEvidence(556.4, { actualRiddenKm: 552.6 }),
      seatClassLabel: null,
    });
    expect(ticket.displayOrigin.ja).toBe('大阪市内');
    expect(ticket.displayOrigin.en).toBe('Osaka City Zone');
    expect(ticket.displayDestination.ja).toBe('東京');
    expect(shinOsakaToTokyo.ride.originStationId).toBe('sk:station:kansai:jr-west-shinosaka');
    expect(ticket.nonValidWatermark).toBe(COMMEMORATIVE_WATERMARK);
    expect(ticket.allowsBarcode).toBe(false);

    // 3. 神戸市内 (第6号): 三ノ宮 — 東京 using central station 神戸 — 東京 = 589.5 km (> 200 km)
    const sannomiyaToTokyo = makeCandidate(
      'sk:station:kansai:jr-west-sannomiya',
      'sk:station:kanto:jr-east-tokyo',
      '三ノ宮（JR）',
      '東京',
    );
    const kobeRes = resolveTicketDisplayEndpoints({
      candidate: sannomiyaToTokyo,
      originEvidence: makeEvidence(589.5, { actualRiddenKm: 587.9 }),
    });
    expect(kobeRes.originZoneApplied).toBe(true);
    expect(kobeRes.displayOrigin.ja).toBe('神戸市内');
    expect(kobeRes.appliedRuleRef).toContain('第86条第1項第6号');
  });

  it('uses actual station names on intra-Kansai JR routes <= 200 km (Osaka–Kyoto 42.8 km, Osaka–Himeji 87.9 km)', () => {
    const osakaKyoto = makeCandidate(
      'sk:station:kansai:jr-west-osaka',
      'sk:station:kansai:jr-west-kyoto',
      '大阪',
      '京都駅（JR西日本）',
    );
    const r1 = resolveTicketDisplayEndpoints({
      candidate: osakaKyoto,
      originEvidence: makeEvidence(42.8),
      destinationEvidence: makeEvidence(42.8),
    });
    expect(r1.originZoneApplied).toBe(false);
    expect(r1.destinationZoneApplied).toBe(false);
    expect(r1.displayOrigin.ja).toBe('大阪');
    expect(r1.displayDestination.ja).toBe('京都駅（JR西日本）');

    const osakaHimeji = makeCandidate(
      'sk:station:kansai:jr-west-osaka',
      'sk:station:kansai:jr-west-himeji',
      '大阪',
      '姫路',
    );
    const r2 = resolveTicketDisplayEndpoints({
      candidate: osakaHimeji,
      originEvidence: makeEvidence(87.9),
    });
    expect(r2.originZoneApplied).toBe(false);
    expect(r2.displayOrigin.ja).toBe('大阪');
    expect(r2.displayDestination.ja).toBe('姫路');
  });

  it('enforces exact > 200 km boundary (200.0 km falls back; 200.1 km applies)', () => {
    const candidate = makeCandidate(
      'sk:station:kansai:jr-west-osaka',
      'sk:station:kansai:jr-west-bantan-takeda',
      '大阪',
      '竹田（播但線）',
    );

    const exact200 = resolveTicketDisplayEndpoints({
      candidate,
      originEvidence: makeEvidence(200),
    });
    expect(exact200.originZoneApplied).toBe(false);
    expect(exact200.displayOrigin.ja).toBe('大阪');

    const over200 = resolveTicketDisplayEndpoints({
      candidate,
      originEvidence: makeEvidence(200.1),
    });
    expect(over200.originZoneApplied).toBe(true);
    expect(over200.displayOrigin.ja).toBe('大阪市内');
  });

  it('decides strictly by centralStationOperatingKm rather than actualRiddenKm when they differ', () => {
    const candidate = makeCandidate(
      'sk:station:kansai:jr-west-shinosaka',
      'sk:station:kansai:jr-west-bantan-takeda',
      '新大阪（JR西日本）',
      '竹田（播但線）',
    );

    // Actual ridden > 200 km, but central station km <= 200 km -> MUST fall back to actual station name.
    const actualOverCentralUnder = resolveTicketDisplayEndpoints({
      candidate,
      originEvidence: makeEvidence(198.4, { actualRiddenKm: 205.0 }),
    });
    expect(actualOverCentralUnder.originZoneApplied).toBe(false);
    expect(actualOverCentralUnder.displayOrigin.ja).toBe('新大阪（JR西日本）');

    // Actual ridden <= 200 km, while verified central station km > 200 km -> applies city zone.
    const actualUnderCentralOver = resolveTicketDisplayEndpoints({
      candidate,
      originEvidence: makeEvidence(203.5, { actualRiddenKm: 196.2 }),
    });
    expect(actualUnderCentralOver.originZoneApplied).toBe(true);
    expect(actualUnderCentralOver.displayOrigin.ja).toBe('大阪市内');
  });

  it('rejects city zones on exit-and-reentry proviso, same-zone trips, non-JR trips, and unknown/non-finite inputs', () => {
    const candidate = makeCandidate(
      'sk:station:kansai:jr-west-shinosaka',
      'sk:station:kanto:jr-east-tokyo',
      '新大阪（JR西日本）',
      '東京',
    );

    // Article 86 proviso: exits and re-enters zone -> must use actual station name
    expect(
      resolveTicketDisplayEndpoints({
        candidate,
        originEvidence: makeEvidence(556.4, { exitsAndReentersZone: true }),
      }).originZoneApplied,
    ).toBe(false);

    // Proviso unverified (null) -> fail closed
    expect(
      resolveTicketDisplayEndpoints({
        candidate,
        originEvidence: makeEvidence(556.4, { exitsAndReentersZone: null }),
      }).originZoneApplied,
    ).toBe(false);

    // Non-JR trip -> fail closed
    expect(
      resolveTicketDisplayEndpoints({
        candidate,
        originEvidence: makeEvidence(556.4, { isVerifiedJrOrdinaryJourney: false }),
      }).originZoneApplied,
    ).toBe(false);

    // Missing source ref -> fail closed
    expect(
      resolveTicketDisplayEndpoints({
        candidate,
        originEvidence: makeEvidence(556.4, { evidenceSourceRef: '   ' }),
      }).originZoneApplied,
    ).toBe(false);

    // Missing, null, NaN, Infinity, -Infinity, negative km -> fail closed
    expect(resolveTicketDisplayEndpoints({ candidate }).originZoneApplied).toBe(false);
    for (const badKm of [
      null,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -10,
    ]) {
      expect(
        resolveTicketDisplayEndpoints({
          candidate,
          originEvidence: makeEvidence(badKm),
        }).originZoneApplied,
      ).toBe(false);
    }

    // Same city zone (e.g. 新大阪 -> 天王寺) -> must use actual station names
    const sameZone = makeCandidate(
      'sk:station:kansai:jr-west-shinosaka',
      'sk:station:kansai:jr-west-tennoji',
      '新大阪（JR西日本）',
      '天王寺（JR）',
    );
    const sameZoneRes = resolveTicketDisplayEndpoints({
      candidate: sameZone,
      originEvidence: makeEvidence(556.4),
      destinationEvidence: makeEvidence(556.4),
    });
    expect(sameZoneRes.originZoneApplied).toBe(false);
    expect(sameZoneRes.destinationZoneApplied).toBe(false);
    expect(sameZoneRes.displayOrigin.ja).toBe('新大阪（JR西日本）');
    expect(sameZoneRes.displayDestination.ja).toBe('天王寺（JR）');
  });
});
