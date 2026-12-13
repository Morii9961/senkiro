import { describe, expect, it } from 'vitest';
import {
  assertValidCommemorativeTicket,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type CommemorativeTicketDraft,
  ContractViolationError,
  isTicketFaceStyleId,
  TICKET_FACE_STYLE_IDS,
} from '../src/index.ts';
import { ticket } from './fixtures.ts';

function draft(overrides: Record<string, unknown>): CommemorativeTicketDraft {
  return ticket(overrides) as unknown as CommemorativeTicketDraft;
}

describe('assertValidCommemorativeTicket', () => {
  it('uses the exact non-valid watermark literal', () => {
    expect(COMMEMORATIVE_WATERMARK).toBe('SAMPLE · 記念用 · 乗車不可');
  });

  it('accepts a well-formed collectible ticket', () => {
    expect(() => assertValidCommemorativeTicket(ticket())).not.toThrow();
  });

  it('rejects a missing, altered or partial watermark', () => {
    for (const nonValidWatermark of [
      '',
      'SAMPLE',
      'SAMPLE · 記念用',
      'sample · 記念用 · 乗車不可',
    ]) {
      expect(
        () => assertValidCommemorativeTicket(draft({ nonValidWatermark })),
        nonValidWatermark,
      ).toThrow(ContractViolationError);
    }
  });

  it('rejects any ticket that enables barcodes', () => {
    expect(() => assertValidCommemorativeTicket(draft({ allowsBarcode: true }))).toThrow(
      /allowsBarcode must be false/,
    );
  });

  it('rejects truthy non-boolean barcode flags from untrusted JSON', () => {
    expect(() => assertValidCommemorativeTicket(draft({ allowsBarcode: 'false' }))).toThrow(
      ContractViolationError,
    );
  });

  it('rejects machine-readable payload fields (QR, barcode, magnetic stripe)', () => {
    for (const key of ['qrCode', 'barcodeData', 'magneticStripe', 'pdf417', 'nfcPayload']) {
      expect(() => assertValidCommemorativeTicket(draft({ [key]: 'x' })), key).toThrow(
        /machine-readable/,
      );
    }
  });

  it('rejects unknown templates and non-ticket IDs', () => {
    expect(() => assertValidCommemorativeTicket(draft({ templateId: 'real-jr-ticket' }))).toThrow(
      /templateId/,
    );
    expect(() => assertValidCommemorativeTicket(draft({ id: 'sk:ride:jp:x' }))).toThrow(
      /ticket SkId/,
    );
  });

  it('validates fareProductKind, face and partSet structures', () => {
    const missingField = { value: null, status: 'missing', sourceRef: null } as const;
    const validFace = {
      kind: 'jr-ltd-exp-reserved',
      issuerLabel: { value: 'JR西日本', status: 'ride-confirmed', sourceRef: 'sk:operator:jp:jrw' },
      trainName: { value: 'はるか 11号', status: 'ride-confirmed', sourceRef: 'sk:ride:jp:1' },
      departureTime: { value: '09:15', status: 'ride-confirmed', sourceRef: 'traveller-input' },
      arrivalTime: { value: '09:50', status: 'ride-confirmed', sourceRef: 'traveller-input' },
      car: { value: '4', status: 'ride-confirmed', sourceRef: 'traveller-input' },
      seat: { value: '7A', status: 'ride-confirmed', sourceRef: 'traveller-input' },
      amountYen: missingField,
    } as const;
    expect(() =>
      assertValidCommemorativeTicket(
        ticket({
          fareProductKind: 'jr-ltd-exp-reserved',
          face: validFace,
          partSet: { setId: 'set-1', part: 2, partCount: 2 },
        }),
      ),
    ).not.toThrow();

    expect(() =>
      assertValidCommemorativeTicket(draft({ fareProductKind: 'shinkansen-green' })),
    ).toThrow(/sk:ticket:jp:test-ticket.*unknown fareProductKind/);
    expect(() =>
      assertValidCommemorativeTicket(draft({ fareProductKind: null, face: validFace })),
    ).toThrow(/does not match fareProductKind/);
    expect(() =>
      assertValidCommemorativeTicket(
        draft({
          fareProductKind: 'jr-ltd-exp-reserved',
          face: { ...validFace, qrPayload: 'x' },
        }),
      ),
    ).toThrow(/machine-readable/);
    expect(() =>
      assertValidCommemorativeTicket(
        draft({
          fareProductKind: 'jr-ltd-exp-reserved',
          face: { ...validFace, amountYen: { value: 1200, status: 'missing', sourceRef: null } },
        }),
      ),
    ).toThrow(/carries a value while marked missing/);
    expect(() =>
      assertValidCommemorativeTicket(draft({ partSet: { setId: 'set-1', part: 3, partCount: 2 } })),
    ).toThrow(/partSet\.part must not exceed/);
    expect(() =>
      assertValidCommemorativeTicket(draft({ partSet: { setId: '   ', part: 1, partCount: 1 } })),
    ).toThrow(/partSet\.setId/);
  });

  it('v1.2 · accepts an optional known face styleId and keeps v1.1 faces without it', () => {
    const missingField = { value: null, status: 'missing', sourceRef: null } as const;
    const fareFace = {
      kind: 'private-fare',
      issuerLabel: {
        value: '阪急電鉄',
        status: 'ride-confirmed',
        sourceRef: 'sk:operator:jp:hankyu',
      },
      trainName: missingField,
      departureTime: missingField,
      arrivalTime: missingField,
      car: missingField,
      seat: missingField,
      amountYen: { value: 170, status: 'ride-confirmed', sourceRef: 'sk:ride:jp:1' },
    } as const;
    expect(() =>
      assertValidCommemorativeTicket(ticket({ fareProductKind: 'private-fare', face: fareFace })),
    ).not.toThrow();
    for (const styleId of TICKET_FACE_STYLE_IDS) {
      expect(isTicketFaceStyleId(styleId)).toBe(true);
      expect(
        () =>
          assertValidCommemorativeTicket(
            ticket({ fareProductKind: 'private-fare', face: { ...fareFace, styleId } }),
          ),
        styleId,
      ).not.toThrow();
    }
    for (const styleId of ['jnr-seiji', 'JR-EAST', '', null, 3]) {
      expect(isTicketFaceStyleId(styleId)).toBe(false);
      expect(
        () =>
          assertValidCommemorativeTicket(
            draft({ fareProductKind: 'private-fare', face: { ...fareFace, styleId } }),
          ),
        String(styleId),
      ).toThrow(/unknown face\.styleId/);
    }
    expect(() =>
      assertValidCommemorativeTicket(
        draft({
          fareProductKind: 'private-fare',
          face: { ...fareFace, styleId: 'hankyu', barcodeStyle: 'x' },
        }),
      ),
    ).toThrow(/machine-readable/);
  });

  it('locks the watermark and barcode flag at the type level', () => {
    const base = ticket();
    // @ts-expect-error — allowsBarcode is the literal type `false`
    const withBarcode: CommemorativeTicket = { ...base, allowsBarcode: true };
    // @ts-expect-error — the watermark must be the exact literal
    const noWatermark: CommemorativeTicket = { ...base, nonValidWatermark: 'SAMPLE' };
    expect([withBarcode, noWatermark]).toHaveLength(2);
  });
});
