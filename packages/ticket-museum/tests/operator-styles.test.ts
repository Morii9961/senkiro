import {
  COMMEMORATIVE_WATERMARK,
  ContractViolationError,
  type JourneyTicketCandidate,
  type MuseumFareProductKind,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildCommemorativeTicketFromCandidate,
  buildMuseumTicketFace,
  collapseOperatorSequence,
  describeFaceFields,
  FACE_CANVAS,
  FACE_STYLE_SPECS,
  faceCanvasOf,
  inspectRenderedSvgSafety,
  japaneseEraDate,
  matchFaceStyle,
  referenceStyleFor,
  renderTicketFaceSvg,
  styledFaceCanvas,
  TICKET_FACE_STYLE_IDS,
  type TicketFaceStyleId,
  validateMuseumTicketFace,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:test-fixture'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-12',
};

const JR_WEST = 'sk:operator:jp:jr-west';
const JR_EAST = 'sk:operator:jp:jr-east';
const JR_CENTRAL = 'sk:operator:jp:jr-central';
const HANKYU = 'sk:operator:jp:hankyu';
const HANSHIN = 'sk:operator:jp:hanshin';
const KEIO = 'sk:operator:jp:keio';
const TOKYO_METRO = 'sk:operator:jp:tokyo-metro';

function candidate(farePaidYen: number | null = 1200): JourneyTicketCandidate {
  return {
    ride: {
      id: 'sk:ride:kansai:style-test',
      externalIds: {},
      names: makeLocalizedNames({ ja: '京都 → 関西空港' }),
      provenance: PROVENANCE,
      validFrom: '2026-12-12',
      validTo: null,
      travelDate: '2026-12-12',
      originStationId: 'sk:station:kansai:style-a',
      destinationStationId: 'sk:station:kansai:style-b',
      segmentIds: ['sk:segment:kansai:style-1'],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: 'はるか 11号',
      farePaidYen,
      notes: null,
      createdAt: '2026-12-12T09:00:00Z',
      updatedAt: '2026-12-12T09:00:00Z',
    },
    originNames: makeLocalizedNames({ ja: '京都', en: 'Kyoto', zh: '京都' }),
    destinationNames: makeLocalizedNames({ ja: '関西空港', en: 'Kansai Airport', zh: '关西机场' }),
  };
}

function styled(
  kind: MuseumFareProductKind,
  styleId: TicketFaceStyleId | null,
  options: { farePaidYen?: number | null; issuer?: string; issuerRef?: string } = {},
) {
  const c = candidate(options.farePaidYen === undefined ? 1200 : options.farePaidYen);
  const face = buildMuseumTicketFace({
    kind,
    candidate: c,
    context: {
      issuerLabel: options.issuer ?? '阪急電鉄',
      issuerSourceRef: options.issuerRef ?? HANKYU,
    },
    userInput: { departureTime: '09:15', arrivalTime: '10:30', car: '4', seat: '7A' },
    soleProductForRide: true,
    styleId,
  });
  const ticket = buildCommemorativeTicketFromCandidate({
    ticketId: `sk:ticket:kansai:style-${styleId ?? 'none'}-${kind}`,
    templateId: 'jnr-seiji',
    candidate: c,
    seatClassLabel: '',
    productKind: kind,
    face,
  });
  return { ticket, face };
}

function kindsFor(styleId: TicketFaceStyleId): readonly MuseumFareProductKind[] {
  return FACE_STYLE_SPECS[styleId].isJr
    ? ['jr-fare', 'jr-ltd-exp-unreserved', 'jr-ltd-exp-reserved']
    : ['private-fare'];
}

/** Things that would let a card pass for a real, machine-checked ticket (D2). */
const FORBIDDEN_MARKUP = [
  /<image\b/i,
  /<use\b/i,
  /<foreignObject\b/i,
  /href=/i,
  /data:/i,
  /\b(qr|barcode|bar-code|magnetic|mag-stripe|aztec|pdf417|datamatrix|logo|emblem)\b/i,
];

describe('P3.5-W4-S6 operator face styles · rendering', () => {
  it('renders every style for its ticket kinds with the permanent watermark and no machine-readable or logo markup', () => {
    for (const styleId of TICKET_FACE_STYLE_IDS) {
      for (const kind of kindsFor(styleId)) {
        const { ticket, face } = styled(kind, styleId);
        const artifact = renderTicketFaceSvg(ticket, face, { locale: 'zh-CN' });
        const label = `${styleId} / ${kind}`;
        expect(artifact.svg, label).toContain(`data-face-style="${styleId}"`);
        expect(artifact.svg, label).toContain(`data-face-kind="${kind}"`);
        const safety = inspectRenderedSvgSafety(artifact.svg);
        expect(safety.ok, label).toBe(true);
        expect(safety.hasExactWatermark, label).toBe(true);
        // Watermark appears twice: the ghost diagonal and the solid band.
        expect(
          artifact.svg.split(COMMEMORATIVE_WATERMARK).length - 1,
          label,
        ).toBeGreaterThanOrEqual(2);
        for (const pattern of FORBIDDEN_MARKUP) {
          expect(pattern.test(artifact.svg), `${label} ${pattern}`).toBe(false);
        }
        const canvas = styledFaceCanvas(kind);
        expect(artifact.width, label).toBe(canvas.width);
        expect(artifact.height, label).toBe(canvas.height);
        expect(artifact.svg, label).toContain(`viewBox="0 0 ${canvas.width} ${canvas.height}"`);
        expect(artifact.svg, label).toContain('関西空港');
      }
    }
  });

  it('sizes faces from generic stock: A-type 5.75 × 3.0 cm, Mars 8.5 × 5.75 cm', () => {
    const a = styledFaceCanvas('jr-fare');
    const mars = styledFaceCanvas('jr-ltd-exp-reserved');
    expect(a.sizeBasis).toBe('edmondson');
    expect(mars.sizeBasis).toBe('mars');
    expect(a.bodyHeight / a.width).toBeCloseTo(3 / 5.75, 2);
    expect(mars.bodyHeight / mars.width).toBeCloseTo(5.75 / 8.5, 2);
    expect(a.height - a.bodyHeight).toBe(54);
    expect(faceCanvasOf({ kind: 'jr-fare', styleId: 'jr-west' })).toEqual({
      width: a.width,
      height: a.height,
    });
  });

  it('keeps a face without styleId on the P3.5-F1 renderer and canvas', () => {
    const { ticket, face } = styled('jr-fare', null, { issuer: 'JR西日本', issuerRef: JR_WEST });
    expect('styleId' in face).toBe(false);
    const artifact = renderTicketFaceSvg(ticket, face, { locale: 'ja' });
    expect(artifact.svg).not.toContain('data-face-style');
    expect(artifact.width).toBe(FACE_CANVAS.width);
    expect(artifact.height).toBe(FACE_CANVAS.height);
    expect(faceCanvasOf(face)).toEqual({ width: FACE_CANVAS.width, height: FACE_CANVAS.height });
  });

  it('prints only confirmed facts: no amount without a confirmed fare, reserved details only when typed', () => {
    const { ticket, face } = styled('private-fare', 'hankyu', { farePaidYen: null });
    const svg = renderTicketFaceSvg(ticket, face, { locale: 'zh-CN' }).svg;
    expect(face.amountYen.value).toBeNull();
    expect(svg).not.toMatch(/\d円/);
    expect(svg).not.toContain('¥');

    const paid = styled('private-fare', 'hankyu', { farePaidYen: 170 });
    expect(renderTicketFaceSvg(paid.ticket, paid.face, { locale: 'zh-CN' }).svg).toContain('170円');

    const reserved = styled('jr-ltd-exp-reserved', 'jr-east', {
      issuer: 'JR東日本',
      issuerRef: JR_EAST,
    });
    const reservedSvg = renderTicketFaceSvg(reserved.ticket, reserved.face, { locale: 'en' }).svg;
    expect(reservedSvg).toContain('（09:15発）');
    expect(reservedSvg).toContain('4号車 7番A席');
    expect(reservedSvg).toContain('はるか 11号');
    // Smoking rules are not a recorded fact of the ride, so no 禁煙 mark is printed.
    expect(reservedSvg).not.toContain('禁煙');
    // Reserved add-ons never take the ride total as their price.
    expect(reserved.face.amountYen.value).toBeNull();
  });

  it('draws the connection ticket in two tiers and labels the other side by whether the issuer is JR', () => {
    const privateFirst = styled('private-fare', 'renraku-jr-private', {
      issuer: '阪急電鉄',
      issuerRef: HANKYU,
    });
    const svgA = renderTicketFaceSvg(privateFirst.ticket, privateFirst.face, { locale: 'ja' }).svg;
    expect(svgA).toContain('連絡乗車券'.split('').join(' '));
    expect(svgA).toContain('JR線');
    expect(svgA).toContain('令和8年12月12日');

    const jrFirst = styled('jr-fare', 'renraku-jr-private', {
      issuer: 'JR西日本',
      issuerRef: JR_WEST,
    });
    const svgB = renderTicketFaceSvg(jrFirst.ticket, jrFirst.face, { locale: 'ja' }).svg;
    expect(svgB).toContain('連絡会社線');
    expect(svgB).not.toContain('>JR線<');
  });

  it('renders confirmed coverage with a neutral company label while leaving legacy C13 unchanged', () => {
    const c = candidate(170);
    const kind = 'jr-fare';
    const face = buildMuseumTicketFace({
      kind,
      candidate: c,
      styleId: 'renraku-jr-private',
      soleProductForRide: false,
    });
    const ticket = buildCommemorativeTicketFromCandidate({
      ticketId: 'sk:ticket:kansai:confirmed-coverage',
      templateId: 'showa-b-ticket',
      candidate: c,
      productKind: kind,
      face,
    });
    const legacy = renderTicketFaceSvg(ticket, face, { locale: 'ja' }).svg;
    const neutral = renderTicketFaceSvg(ticket, face, {
      locale: 'ja',
      confirmedConnection: true,
    }).svg;
    expect(legacy).toContain('>JR線<');
    expect(legacy).toContain('発売当日限り有効');
    expect(neutral).not.toContain('発売当日限り有効');
    expect(neutral).toContain('連絡会社線');
    expect(neutral).toContain(COMMEMORATIVE_WATERMARK);
    expect(neutral).not.toContain('>JR線<');
    expect(face.issuerLabel).toMatchObject({ value: null, status: 'missing', sourceRef: null });
    expect(face.amountYen).toMatchObject({ value: null, status: 'missing', sourceRef: null });
  });

  it('formats Japanese era dates as printed on C13', () => {
    expect(japaneseEraDate('1989-01-08')).toBe('平成元年1月8日');
    expect(japaneseEraDate('2019-04-30')).toBe('平成31年4月30日');
    expect(japaneseEraDate('2019-05-01')).toBe('令和元年5月1日');
    expect(japaneseEraDate('2026-12-12')).toBe('令和8年12月12日');
  });
});

describe('P3.5-W4-S6 operator face styles · guards', () => {
  it('accepts every known styleId and refuses unknown ones in the face guard and the renderer', () => {
    const { ticket, face } = styled('private-fare', 'hankyu');
    expect(validateMuseumTicketFace(face).styleId).toBe('hankyu');
    for (const bad of ['jr-logo', 'JR-EAST', '', 7]) {
      const tampered = { ...face, styleId: bad };
      expect(() => validateMuseumTicketFace(tampered), String(bad)).toThrow(ContractViolationError);
      expect(
        () => renderTicketFaceSvg({ ...ticket, face: tampered }, tampered, { locale: 'ja' }),
        String(bad),
      ).toThrow(ContractViolationError);
    }
  });

  it('refuses render options that try to change the style, watermark or add codes', () => {
    const { ticket, face } = styled('private-fare', 'toei');
    for (const key of ['styleId', 'watermarkOpacity', 'qrPayload', 'logoUrl']) {
      expect(
        () => renderTicketFaceSvg(ticket, face, { locale: 'ja', [key]: 'x' } as never),
        key,
      ).toThrow(ContractViolationError);
    }
  });

  it('lists the printed validity lines and title in the field table of a styled face', () => {
    const { face } = styled('private-fare', 'nankai');
    const rows = describeFaceFields(
      face,
      { value: '京都 → 関西空港', sourceRef: null },
      '2026-12-12',
    );
    const fields = rows.map((row) => row.field);
    expect(fields).toContain('productTitle');
    const conditions = rows.find((row) => row.field === 'conditions');
    expect(conditions?.value).toBe('発売当日限り有効 · 下車前途無効');
    expect(conditions?.sourceRef).toBe('C09');
    expect(conditions?.status).toBe('product-rule');

    const legacy = styled('private-fare', null);
    expect(
      describeFaceFields(legacy.face, { value: 'x', sourceRef: null }, '2026-12-12').map(
        (row) => row.field,
      ),
    ).toEqual(['issuer', 'route', 'travelDate', 'amount']);
  });

  it('records evidence for every modelled style and flags styles whose colour has no evidence', () => {
    for (const styleId of TICKET_FACE_STYLE_IDS) {
      const spec = FACE_STYLE_SPECS[styleId];
      if (styleId === 'generic-original') {
        expect(spec.evidence).toEqual([]);
        expect(spec.colourEvidence).toBe('none');
      } else {
        expect(spec.evidence.length, styleId).toBeGreaterThan(0);
      }
    }
    for (const styleId of ['hanshin', 'keihan', 'osaka-metro'] as const) {
      expect(FACE_STYLE_SPECS[styleId].colourEvidence).toBe('none');
    }
  });
});

describe('P3.5-W4-S6 operator face styles · automatic match', () => {
  it('maps each referenced operator to its own style', () => {
    const expected: Record<string, TicketFaceStyleId> = {
      [JR_EAST]: 'jr-east',
      [JR_CENTRAL]: 'jr-central',
      [JR_WEST]: 'jr-west',
      [HANKYU]: 'hankyu',
      [HANSHIN]: 'hanshin',
      'sk:operator:jp:keihan': 'keihan',
      'sk:operator:jp:kintetsu': 'kintetsu',
      'sk:operator:jp:nankai': 'nankai',
      'sk:operator:jp:osaka-metro': 'osaka-metro',
      'sk:operator:jp:kyoto-subway': 'kyoto-subway',
      [TOKYO_METRO]: 'tokyo-metro',
      'sk:operator:jp:toei': 'toei',
    };
    for (const [operatorId, styleId] of Object.entries(expected)) {
      expect(referenceStyleFor(operatorId)).toBe(styleId);
      const kind = FACE_STYLE_SPECS[styleId].isJr ? 'jr-fare' : 'private-fare';
      expect(matchFaceStyle({ operatorIds: [operatorId], kind })).toEqual({
        styleId,
        reason: 'single-operator',
        operatorIds: [operatorId],
      });
    }
  });

  it('uses the generic style for operators without a reference face', () => {
    for (const id of [KEIO, 'sk:operator:jp:odakyu', 'sk:operator:jp:jr-kyushu']) {
      const kind = id.includes(':jr-') ? 'jr-fare' : 'private-fare';
      expect(matchFaceStyle({ operatorIds: [id], kind }).styleId, id).toBe('generic-original');
      expect(matchFaceStyle({ operatorIds: [id], kind }).reason, id).toBe('no-reference-face');
    }
    expect(matchFaceStyle({ operatorIds: [], kind: 'jr-fare' })).toMatchObject({
      styleId: 'generic-original',
      reason: 'no-operator',
    });
  });

  it('JR + one private railway → connection ticket for fare tickets, either direction', () => {
    expect(matchFaceStyle({ operatorIds: [HANKYU, JR_WEST], kind: 'private-fare' })).toMatchObject({
      styleId: 'renraku-jr-private',
      reason: 'jr-private-connection',
    });
    expect(matchFaceStyle({ operatorIds: [JR_WEST, HANKYU], kind: 'jr-fare' })).toMatchObject({
      styleId: 'renraku-jr-private',
      reason: 'jr-private-connection',
    });
  });

  it('JR limited-express tickets keep the first JR company style even on mixed rides', () => {
    expect(
      matchFaceStyle({ operatorIds: [HANKYU, JR_CENTRAL, JR_WEST], kind: 'jr-ltd-exp-reserved' }),
    ).toMatchObject({ styleId: 'jr-central', reason: 'jr-multi-company-first' });
    expect(matchFaceStyle({ operatorIds: [HANKYU], kind: 'jr-ltd-exp-unreserved' })).toMatchObject({
      styleId: 'generic-original',
      reason: 'kind-operator-mismatch',
    });
  });

  it('several JR companies → first company; several private railways → generic', () => {
    expect(matchFaceStyle({ operatorIds: [JR_EAST, JR_CENTRAL], kind: 'jr-fare' })).toMatchObject({
      styleId: 'jr-east',
      reason: 'jr-multi-company-first',
    });
    expect(matchFaceStyle({ operatorIds: [HANKYU, HANSHIN], kind: 'private-fare' })).toMatchObject({
      styleId: 'generic-original',
      reason: 'multi-private-no-reference',
    });
    expect(
      matchFaceStyle({ operatorIds: [JR_WEST, HANKYU, HANSHIN], kind: 'jr-fare' }),
    ).toMatchObject({ styleId: 'generic-original', reason: 'multi-private-no-reference' });
  });

  it('never guesses across a ticket kind and operator mismatch', () => {
    expect(matchFaceStyle({ operatorIds: [HANKYU], kind: 'jr-fare' })).toMatchObject({
      styleId: 'generic-original',
      reason: 'kind-operator-mismatch',
    });
    expect(matchFaceStyle({ operatorIds: [JR_WEST], kind: 'private-fare' })).toMatchObject({
      styleId: 'generic-original',
      reason: 'kind-operator-mismatch',
    });
  });

  it('merges consecutive repeats but keeps a return to an earlier operator', () => {
    expect(collapseOperatorSequence([HANKYU, HANKYU, JR_WEST, JR_WEST, HANKYU])).toEqual([
      HANKYU,
      JR_WEST,
      HANKYU,
    ]);
    expect(matchFaceStyle({ operatorIds: [HANKYU, HANKYU, HANKYU], kind: 'private-fare' })).toEqual(
      { styleId: 'hankyu', reason: 'single-operator', operatorIds: [HANKYU] },
    );
  });
});
