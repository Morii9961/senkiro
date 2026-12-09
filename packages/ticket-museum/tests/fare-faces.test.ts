import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  ContractViolationError,
  type JourneyTicketCandidate,
  makeLocalizedNames,
  type Provenance,
  type SkId,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildCommemorativeTicketFromCandidate,
  buildMuseumTicketFace,
  createSvgBlob,
  describeFaceFields,
  exportTicketFaceSvg,
  FACE_CANVAS,
  FARE_PRODUCT_SPECS,
  inspectRenderedSvgSafety,
  type JrArticle86EndpointEvidence,
  listZoneStationTable,
  MUSEUM_FARE_PRODUCT_KINDS,
  type MuseumFareProductKind,
  OPERATOR_COVERAGE,
  renderTicketFaceSvg,
  renderTicketSvg,
  resolveTicketDisplayEndpoints,
  validateMuseumTicketFace,
  wrapTicketText,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:test-fixture'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-05',
};

function candidate(
  originStationId: SkId<'station'>,
  destinationStationId: SkId<'station'>,
  origin: { ja: string; en: string },
  destination: { ja: string; en: string },
  overrides: Partial<JourneyTicketCandidate['ride']> = {},
): JourneyTicketCandidate {
  return {
    ride: {
      id: 'sk:ride:kansai:face-test',
      externalIds: {},
      names: makeLocalizedNames({ ja: `${origin.ja} → ${destination.ja}` }),
      provenance: PROVENANCE,
      validFrom: '2026-12-04',
      validTo: null,
      travelDate: '2026-12-04',
      originStationId,
      destinationStationId,
      segmentIds: ['sk:segment:kansai:face-1'],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: null,
      notes: null,
      createdAt: '2026-12-04T09:00:00Z',
      updatedAt: '2026-12-04T09:00:00Z',
      ...overrides,
    },
    originNames: makeLocalizedNames({ ja: origin.ja, en: origin.en, zh: origin.ja }),
    destinationNames: makeLocalizedNames({
      ja: destination.ja,
      en: destination.en,
      zh: destination.ja,
    }),
  };
}

function evidence(
  km: number | null,
  overrides: Partial<JrArticle86EndpointEvidence> = {},
): JrArticle86EndpointEvidence {
  return {
    isVerifiedJrOrdinaryJourney: true,
    centralStationOperatingKm: km,
    exitsAndReentersZone: false,
    evidenceSourceRef: 'synthetic fixture JR-86-200.x (jr-rules.md 调用端抽验)',
    ...overrides,
  };
}

const KYOTO = { ja: '京都', en: 'Kyoto' };
const TENNOJI = { ja: '天王寺', en: 'Tennoji' };
const OSAKA = { ja: '大阪', en: 'Osaka' };
const FAR = { ja: '遠方駅', en: 'Far Station' };

const OSAKA_TO_FAR = candidate(
  'sk:station:kansai:jr-west-osaka',
  'sk:station:kansai:synthetic-far-outside',
  OSAKA,
  FAR,
);

function ticketFor(
  kind: MuseumFareProductKind,
  c: JourneyTicketCandidate,
  originEvidence: JrArticle86EndpointEvidence | null = null,
): CommemorativeTicket {
  return buildCommemorativeTicketFromCandidate({
    ticketId: `sk:ticket:kansai:face-${kind}`,
    templateId: FARE_PRODUCT_SPECS[kind].fallbackTemplateId,
    candidate: c,
    originEvidence,
    productKind: kind,
  });
}

describe('fare product specs (S0/S1)', () => {
  it('lists evidence for every product and allows zone names only on the JR fare ticket', () => {
    for (const kind of MUSEUM_FARE_PRODUCT_KINDS) {
      const spec = FARE_PRODUCT_SPECS[kind];
      expect(spec.evidence.length, kind).toBeGreaterThan(0);
      expect(spec.zoneNameEligible, kind).toBe(kind === 'jr-fare');
    }
    expect(FARE_PRODUCT_SPECS['jr-fare'].recordedFacts).not.toContain('trainName');
    expect(FARE_PRODUCT_SPECS['jr-ltd-exp-unreserved'].recordedFacts).not.toContain('seat');
    expect(FARE_PRODUCT_SPECS['jr-ltd-exp-reserved'].recordedFacts).toEqual(
      expect.arrayContaining(['trainName', 'car', 'seat', 'departureTime', 'arrivalTime']),
    );
    expect(OPERATOR_COVERAGE.map((row) => row.operator)).toHaveLength(8);
  });

  it('never fills fields from estimates: blanks stay missing, sole-ride paid fare only for base tickets', () => {
    const c = candidate(
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kansai:jr-west-tennoji',
      KYOTO,
      TENNOJI,
      { farePaidYen: 2_390, trainNumber: 'はるか 1号' },
    );
    const soleFare = buildMuseumTicketFace({
      kind: 'jr-fare',
      candidate: c,
      soleProductForRide: true,
    });
    expect(soleFare.amountYen).toEqual({
      value: 2_390,
      status: 'ride-confirmed',
      sourceRef: 'sk:ride:kansai:face-test',
    });
    expect(soleFare.trainName.status).toBe('missing');

    const fareWithAddOn = buildMuseumTicketFace({
      kind: 'jr-fare',
      candidate: c,
      soleProductForRide: false,
    });
    expect(fareWithAddOn.amountYen.status).toBe('missing');

    const unreserved = buildMuseumTicketFace({
      kind: 'jr-ltd-exp-unreserved',
      candidate: c,
      soleProductForRide: false,
      userInput: { car: '7', seat: '3A' },
      context: {
        quotes: { 'jr-ltd-exp-unreserved': { amountYen: 1_200, sourceRef: 'TKT-LOCAL-13B' } },
      },
    });
    expect(unreserved.car.status).toBe('missing');
    expect(unreserved.seat.status).toBe('missing');
    expect(unreserved.amountYen.status).toBe('quote-verified');

    const reserved = buildMuseumTicketFace({
      kind: 'jr-ltd-exp-reserved',
      candidate: c,
      soleProductForRide: false,
      userInput: { departureTime: '25:00', arrivalTime: '09:58', car: '11', seat: '3a' },
    });
    expect(reserved.departureTime.status).toBe('missing');
    expect(reserved.arrivalTime.value).toBe('09:58');
    expect(reserved.seat.value).toBe('3A');
    expect(reserved.trainName).toMatchObject({ value: 'はるか 1号', status: 'ride-confirmed' });
    expect(reserved.amountYen.status).toBe('missing');

    const rows = describeFaceFields(
      reserved,
      { value: '京都 → 天王寺', sourceRef: null },
      '2026-12-04',
    );
    expect(rows.map((row) => row.field)).toEqual(
      FARE_PRODUCT_SPECS['jr-ltd-exp-reserved'].recordedFacts,
    );
    expect(rows.find((row) => row.field === 'amount')?.status).toBe('missing');
  });

  it('rejects unknown keys, barcode-like keys, markup and fields the product does not record', () => {
    const c = candidate(
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kansai:jr-west-tennoji',
      KYOTO,
      TENNOJI,
    );
    const face = buildMuseumTicketFace({
      kind: 'jr-ltd-exp-unreserved',
      candidate: c,
      soleProductForRide: false,
    });
    expect(() => validateMuseumTicketFace({ ...face, qrPayload: 'x' })).toThrow(
      ContractViolationError,
    );
    expect(() =>
      validateMuseumTicketFace({
        ...face,
        car: { value: '7', status: 'ride-confirmed', sourceRef: null },
      }),
    ).toThrow(/not recorded/);
    expect(() =>
      validateMuseumTicketFace({
        ...face,
        issuerLabel: { value: '<script>', status: 'ride-confirmed', sourceRef: null },
      }),
    ).toThrow(/injection/);
    expect(() =>
      validateMuseumTicketFace({
        ...face,
        amountYen: { value: 1200, status: 'missing', sourceRef: null },
      }),
    ).toThrow(/marked missing/);
    expect(() => validateMuseumTicketFace({ ...face, kind: 'jr-green' })).toThrow(
      /unknown fare product/,
    );
  });
});

describe('zone names by product kind (S2)', () => {
  it('JR fare ticket: 200.0 km falls back, 200.1 km prints 大阪市内 while keeping real station IDs', () => {
    const at200 = resolveTicketDisplayEndpoints({
      candidate: OSAKA_TO_FAR,
      originEvidence: evidence(200.0),
      productKind: 'jr-fare',
    });
    expect(at200.originStatus).toBe('insufficient-evidence');
    expect(at200.displayOrigin.ja).toBe('大阪');

    const at2001 = resolveTicketDisplayEndpoints({
      candidate: OSAKA_TO_FAR,
      originEvidence: evidence(200.1),
      productKind: 'jr-fare',
    });
    expect(at2001.originStatus).toBe('applied');
    expect(at2001.displayOrigin.ja).toBe('大阪市内');
    expect(at2001.originStationId).toBe('sk:station:kansai:jr-west-osaka');
    expect(at2001.destinationStatus).toBe('not-in-zone');
  });

  it('express and private tickets always echo the real stations, even with full evidence', () => {
    for (const kind of ['jr-ltd-exp-unreserved', 'jr-ltd-exp-reserved', 'private-fare'] as const) {
      const res = resolveTicketDisplayEndpoints({
        candidate: OSAKA_TO_FAR,
        originEvidence: evidence(556.4),
        productKind: kind,
      });
      expect(res.originStatus, kind).toBe('not-fare-ticket');
      expect(res.displayOrigin.ja, kind).toBe('大阪');
      expect(res.appliedRuleRef, kind).toBeNull();
    }
  });

  it('same zone, non-JR member, missing/non-finite km and re-entry all fall back (JR-86-SAME/NONJR/MISSING/REENTRY)', () => {
    const same = resolveTicketDisplayEndpoints({
      candidate: candidate(
        'sk:station:kansai:jr-west-osaka',
        'sk:station:kansai:jr-west-tennoji',
        OSAKA,
        TENNOJI,
      ),
      originEvidence: evidence(556.4),
      destinationEvidence: evidence(556.4),
      productKind: 'jr-fare',
    });
    expect([same.originStatus, same.destinationStatus]).toEqual(['same-zone', 'same-zone']);
    expect(same.displayDestination.ja).toBe('天王寺');

    const nonJr = resolveTicketDisplayEndpoints({
      candidate: candidate(
        'sk:station:kansai:osaka-metro-tennoji',
        'sk:station:kansai:synthetic-far-outside',
        TENNOJI,
        FAR,
      ),
      originEvidence: evidence(556.4),
      productKind: 'jr-fare',
    });
    expect(nonJr.originStatus).toBe('not-in-zone');

    for (const bad of [
      null,
      evidence(null),
      evidence(Number.NaN),
      evidence(Number.POSITIVE_INFINITY),
      evidence(556.4, { exitsAndReentersZone: true }),
      evidence(556.4, { exitsAndReentersZone: null }),
      evidence(556.4, { evidenceSourceRef: '  ' }),
    ]) {
      const res = resolveTicketDisplayEndpoints({
        candidate: OSAKA_TO_FAR,
        originEvidence: bad,
        productKind: 'jr-fare',
      });
      expect(res.originStatus).toBe('insufficient-evidence');
      expect(res.displayOrigin.ja).toBe('大阪');
    }
  });

  it('exposes the zone ↔ station ID table for W2', () => {
    const table = listZoneStationTable();
    expect(table.map((row) => row.zoneNameJa)).toEqual(['京都市内', '大阪市内', '神戸市内']);
    expect(table.find((row) => row.zoneKey === 'osaka')?.memberStationIds).toContain(
      'sk:station:kansai:jr-west-tennoji',
    );
  });
});

describe('product faces (S3/S4)', () => {
  const kyotoTennoji = candidate(
    'sk:station:kansai:jr-west-kyoto',
    'sk:station:kansai:jr-west-tennoji',
    KYOTO,
    TENNOJI,
    { trainNumber: 'はるか 5号' },
  );

  it('renders every product as a sealed, watermarked, barcode-free SVG of fixed size', () => {
    for (const kind of MUSEUM_FARE_PRODUCT_KINDS) {
      const face = buildMuseumTicketFace({
        kind,
        candidate: kyotoTennoji,
        soleProductForRide: false,
      });
      for (const locale of ['zh-CN', 'ja', 'en'] as const) {
        const art = renderTicketFaceSvg(ticketFor(kind, kyotoTennoji), face, { locale });
        expect(art.width).toBe(FACE_CANVAS.width);
        expect(art.height).toBe(FACE_CANVAS.height);
        const safety = inspectRenderedSvgSafety(art.svg);
        expect(safety, `${kind}/${locale}`).toMatchObject({ ok: true, hasExactWatermark: true });
        expect(art.svg).toContain(`data-face-kind="${kind}"`);
        // No amount was verified, so no yen figure may appear.
        expect(art.svg, `${kind}/${locale}`).not.toMatch(/¥\d|\d円/);
      }
    }
  });

  it('prints the reserved spec row in the evidence order and localises it', () => {
    const face = buildMuseumTicketFace({
      kind: 'jr-ltd-exp-reserved',
      candidate: kyotoTennoji,
      soleProductForRide: false,
      userInput: { departureTime: '08:51', arrivalTime: '09:22', car: '11', seat: '3A' },
      context: {
        issuerLabel: 'JR西日本',
        issuerSourceRef: 'fixture',
        quotes: { 'jr-ltd-exp-reserved': { amountYen: 1_730, sourceRef: 'route-quote-fixture' } },
      },
    });
    const ticket = ticketFor('jr-ltd-exp-reserved', kyotoTennoji);
    const ja = renderTicketFaceSvg(ticket, face, { locale: 'ja' }).svg;
    expect(ja).toContain('12月4日 （08:51発） （09:22着）');
    expect(ja).toContain('11号車 3番A席');
    expect(ja).toContain('はるか 5号');
    expect(ja).toContain('¥1,730');
    expect(ja).toContain('JR西日本');
    const en = renderTicketFaceSvg(ticket, face, { locale: 'en' }).svg;
    expect(en).toContain('CAR 11 SEAT 3-A');
    expect(en).toContain('DEC. 4 (08:51 DEP) (09:22 ARR)');
  });

  it('express face never prints a zone name even when the fare ticket of the same ride does', () => {
    const fare = ticketFor('jr-fare', OSAKA_TO_FAR, evidence(200.1));
    const express = ticketFor('jr-ltd-exp-unreserved', OSAKA_TO_FAR, evidence(200.1));
    expect(fare.displayOrigin.ja).toBe('大阪市内');
    expect(express.displayOrigin.ja).toBe('大阪');
    const fareFace = buildMuseumTicketFace({
      kind: 'jr-fare',
      candidate: OSAKA_TO_FAR,
      soleProductForRide: false,
    });
    expect(renderTicketFaceSvg(fare, fareFace, { locale: 'ja' }).svg).toContain('大阪市内');
  });

  it('keeps long station names whole, marks detached snapshots, and still renders v1 templates', () => {
    const long = candidate(
      'sk:station:kansai:hanshin-ksj-006975',
      'sk:station:kansai:hanshin-ksj-006988',
      { ja: '鳴尾・武庫川女子大前', en: 'Naruo-Mukogawajoshidai-Mae' },
      { ja: '尼崎センタープール前', en: 'Amagasaki-Centerpool-Mae' },
    );
    const face = buildMuseumTicketFace({
      kind: 'private-fare',
      candidate: long,
      soleProductForRide: true,
    });
    const detached = { ...ticketFor('private-fare', long), rideId: null };
    const svg = renderTicketFaceSvg(detached, face, { locale: 'en' }).svg;
    expect(svg).not.toContain('…');
    expect(svg).toContain('Detached snapshot');

    const jaLong = wrapTicketText('尼崎センタープール前', 300, 2, [40, 34, 28, 23, 19, 16]);
    expect(jaLong.lines.join('')).toBe('尼崎センタープール前');
    expect(jaLong.lines[1]).not.toMatch(/^ー/);

    const zhLong = wrapTicketText('尼崎汽艇比赛场前', 300, 2, [40, 34, 28, 23, 19, 16]);
    expect(zhLong.lines.join('')).toBe('尼崎汽艇比赛场前');
    expect(zhLong.lines.at(-1)?.length ?? 0).toBeGreaterThan(1);
    for (const templateId of ['jnr-seiji', 'showa-b-ticket', 'kansai-maroon'] as const) {
      const legacy = renderTicketSvg({ ...detached, templateId }, { locale: 'ja' });
      expect(inspectRenderedSvgSafety(legacy.svg).ok).toBe(true);
    }
  });

  it('exports only sealed face output and rejects clones or forbidden options', async () => {
    const face = buildMuseumTicketFace({
      kind: 'jr-fare',
      candidate: kyotoTennoji,
      soleProductForRide: true,
    });
    const ticket = ticketFor('jr-fare', kyotoTennoji);
    const blob = exportTicketFaceSvg(ticket, face, { locale: 'zh-CN' });
    expect(await blob.text()).toContain(COMMEMORATIVE_WATERMARK);
    const art = renderTicketFaceSvg(ticket, face, { locale: 'zh-CN' });
    expect(() => createSvgBlob({ ...art })).toThrow(ContractViolationError);
    expect(() =>
      renderTicketFaceSvg(ticket, face, { locale: 'zh-CN', hideWatermark: true } as never),
    ).toThrow(ContractViolationError);
  });

  it('persists fareProductKind, face and partSet on CommemorativeTicket when provided and defaults to null', () => {
    const face = buildMuseumTicketFace({
      kind: 'jr-fare',
      candidate: kyotoTennoji,
      soleProductForRide: false,
    });
    const partSet = { setId: 'set-1', part: 1, partCount: 2 } as const;
    const withFace = buildCommemorativeTicketFromCandidate({
      ticketId: 'sk:ticket:kansai:with-face',
      templateId: 'jnr-seiji',
      candidate: kyotoTennoji,
      productKind: 'jr-fare',
      face,
      partSet,
    });
    expect(withFace.fareProductKind).toBe('jr-fare');
    expect(withFace.face).toEqual(face);
    expect(withFace.partSet).toEqual(partSet);

    const legacy = buildCommemorativeTicketFromCandidate({
      ticketId: 'sk:ticket:kansai:legacy-nulls',
      templateId: 'kansai-maroon',
      candidate: kyotoTennoji,
    });
    expect(legacy.fareProductKind).toBeNull();
    expect(legacy.face).toBeNull();
    expect(legacy.partSet).toBeNull();
  });
});
