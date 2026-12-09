import {
  COMMEMORATIVE_TEMPLATE_IDS,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTemplateId,
  type CommemorativeTicket,
  ContractViolationError,
  LOCALES,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  inspectRenderedSvgSafety,
  renderPosterSvg,
  renderTicketSvg,
  TICKET_TEMPLATE_SPECS,
  wrapTicketText,
} from '../src/index.ts';

const VERIFIED_PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:jr-west-eki'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
};

function makeTicket(
  templateId: CommemorativeTemplateId,
  overrides: Record<string, unknown> = {},
): CommemorativeTicket {
  return {
    id: `sk:ticket:kansai:test-${templateId}`,
    externalIds: {},
    names: makeLocalizedNames({
      ja: '京都駅（東海道新幹線） → 新大阪（東海道新幹線）',
      en: 'Kyoto Station (Tokaido Shinkansen) → Shin-Osaka (Tokaido Shinkansen)',
      zh: '京都站（东海道新干线） → 新大阪（东海道新干线）',
    }),
    provenance: VERIFIED_PROVENANCE,
    validFrom: '2026-12-03',
    validTo: null,
    rideId: 'sk:ride:kansai:real-001',
    templateId,
    displayOrigin: makeLocalizedNames({
      ja: '天神橋筋六丁目（阪急）',
      en: 'Tenjimbashisuji 6-chome (Hankyu)',
      zh: '天神桥筋六丁目（阪急）',
    }),
    displayDestination: makeLocalizedNames({
      ja: '鳴尾・武庫川女子大前',
      en: 'Naruo-Mukogawajoshidai-Mae',
      zh: '尼崎汽艇比赛场前',
    }),
    travelDate: '2026-12-03',
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
    ...overrides,
  } as CommemorativeTicket;
}

describe('three commemorative templates & strict security guards', () => {
  it.each(COMMEMORATIVE_TEMPLATE_IDS)(
    'template %s renders permanent watermark, no ellipsis, and zero forbidden tags across all 3 locales',
    (templateId) => {
      const spec = TICKET_TEMPLATE_SPECS[templateId];
      for (const locale of LOCALES) {
        const rendered = renderTicketSvg(makeTicket(templateId), { locale, theme: 'light' });
        expect(rendered.width).toBe(spec.width);
        expect(rendered.height).toBe(spec.height);
        expect(rendered.watermark).toBe(COMMEMORATIVE_WATERMARK);
        expect(rendered.allowsBarcode).toBe(false);

        const safety = inspectRenderedSvgSafety(rendered.svg);
        expect(safety.ok).toBe(true);
        expect(safety.hasExactWatermark).toBe(true);
        expect(safety.forbiddenMatches).toEqual([]);
        expect(rendered.svg).not.toContain('…');
        expect(rendered.svg).not.toContain('...');
      }
    },
  );

  it('supports detached snapshots (rideId: null) and empty seatClassLabel across all templates', () => {
    for (const templateId of COMMEMORATIVE_TEMPLATE_IDS) {
      const detached = makeTicket(templateId, { rideId: null, seatClassLabel: null });
      const zh = renderTicketSvg(detached, { locale: 'zh-CN' });
      const ja = renderTicketSvg(detached, { locale: 'ja' });
      const en = renderTicketSvg(detached, { locale: 'en' });
      expect(zh.svg).toContain('已脱离原乘车记录');
      expect(zh.svg).toContain('未指定');
      expect(ja.svg).toContain('元記録から独立保存');
      expect(ja.svg).toContain('指定なし');
      expect(en.svg).toContain('Detached snapshot');
      expect(en.svg).toContain('Not specified');
    }
  });

  it.each(COMMEMORATIVE_TEMPLATE_IDS)(
    'template %s rejects forged watermark, allowsBarcode bypass, and unknown render options',
    (templateId) => {
      for (const badWatermark of [
        '',
        'SAMPLE',
        'SAMPLE · 記念用',
        'sample · 記念用 · 乗車不可',
        'SAMPLE · 記念用 · 乗車可能',
      ]) {
        expect(() =>
          renderTicketSvg(makeTicket(templateId, { nonValidWatermark: badWatermark }), {
            locale: 'ja',
          }),
        ).toThrow(ContractViolationError);
      }

      for (const badFlag of [true, 'false', 1, null]) {
        expect(() =>
          renderTicketSvg(makeTicket(templateId, { allowsBarcode: badFlag }), {
            locale: 'ja',
          }),
        ).toThrow(ContractViolationError);
      }

      for (const bypassOpt of [
        { locale: 'ja', hideWatermark: true },
        { locale: 'ja', watermarkOpacity: 0 },
        { locale: 'ja', cropWatermark: true },
        { locale: 'ja', barcode: 'qr' },
        { locale: 'ja', imagePayload: 'data:image/png;base64,AAA' },
      ]) {
        expect(() =>
          renderTicketSvg(makeTicket(templateId), bypassOpt as unknown as { locale: 'ja' }),
        ).toThrow(ContractViolationError);
      }
    },
  );

  it.each(COMMEMORATIVE_TEMPLATE_IDS)(
    'template %s rejects QR, Aztec, Code128, PDF417, and magnetic-stripe payloads',
    (templateId) => {
      const forbiddenFields = [
        'qr',
        'qrCode',
        'aztec',
        'aztecCode',
        'code128',
        'code_128',
        'pdf417',
        'pdf_417',
        'barcode',
        'barcodeData',
        'magneticStripe',
        'mag_stripe',
        'nfcPayload',
        'symbology',
      ];
      for (const field of forbiddenFields) {
        expect(
          () =>
            renderTicketSvg(makeTicket(templateId, { [field]: 'SENKIRO-FORBIDDEN' }), {
              locale: 'en',
            }),
          `${templateId}:${field}`,
        ).toThrow(ContractViolationError);
      }
    },
  );

  it.each(COMMEMORATIVE_TEMPLATE_IDS)(
    'template %s rejects XML/SVG/HTML/URI injection inside text fields',
    (templateId) => {
      const injections = [
        '<script>alert(1)</script>',
        '<image xlink:href="https://example.com/a.png"/>',
        'Kyoto <foreignObject>',
        'data:image/svg+xml,<svg></svg>',
        'https://evil.example/code128.png',
      ];
      for (const payload of injections) {
        expect(() =>
          renderTicketSvg(
            makeTicket(templateId, {
              displayOrigin: makeLocalizedNames({ ja: payload, en: payload, zh: payload }),
            }),
            { locale: 'en' },
          ),
        ).toThrow(ContractViolationError);
        expect(() =>
          renderTicketSvg(makeTicket(templateId, { seatClassLabel: payload }), {
            locale: 'en',
          }),
        ).toThrow(ContractViolationError);
      }
    },
  );

  it('rejects unknown templateId and invalid calendar dates', () => {
    expect(() =>
      renderTicketSvg(makeTicket('jnr-seiji', { templateId: 'official-jr-green' }), {
        locale: 'ja',
      }),
    ).toThrow(ContractViolationError);
    expect(() =>
      renderTicketSvg(makeTicket('showa-b-ticket', { travelDate: '2026-02-30' }), {
        locale: 'ja',
      }),
    ).toThrow(ContractViolationError);
  });

  it('wrapTicketText fits 34-char EN and CJK long station names cleanly in <= 3 lines without ellipsis', () => {
    const samples = [
      'Kyoto Station (Tokaido Shinkansen)',
      'Tenjimbashisuji 6-chome (Hankyu)',
      'Naruo-Mukogawajoshidai-Mae',
      '鳴尾・武庫川女子大前',
      '天神橋筋六丁目（阪急）',
      '尼崎汽艇比赛场前',
    ];
    for (const sample of samples) {
      const wrapped = wrapTicketText(sample, 310, 3);
      expect(wrapped.lines.length).toBeLessThanOrEqual(3);
      expect(wrapped.lines.join('')).not.toContain('…');
      expect(wrapped.fontSize).toBeGreaterThanOrEqual(13.5);
    }
  });

  it('poster renderer enforces same watermark/barcode guard against forged inputs', () => {
    expect(() =>
      renderPosterSvg(
        {
          ticket: makeTicket('jnr-seiji', { pdf417: 'bad' }),
          snapshot: { timeline: [] },
        },
        { locale: 'ja' },
      ),
    ).toThrow(ContractViolationError);
  });
});
