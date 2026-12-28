import {
  COMMEMORATIVE_WATERMARK,
  ContractViolationError,
  type PrintedTicketFace,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  createSvgBlob,
  describePrintedFace,
  inspectRenderedSvgSafety,
  PRINTED_FACE_CANVAS,
  PRINTED_FACE_FIELDS,
  PRINTED_SAMPLE_IDS,
  PRINTED_SAMPLES,
  renderPrintedTicketSvg,
  validatePrintedTicketFace,
} from '../src/index.ts';

const BLANK = { value: null, status: 'missing', sourceRef: null } as const;
const MARK =
  /<text x="(\d+)" y="([\d.]+)"[^>]*font-size="(\d+)"[^>]*textLength="(\d+)"[^>]*>SAMPLE · 記念用 · 乗車不可<\/text><\/g><\/svg>$/;

function printedLabels(svg: string): ReadonlyMap<string, string> {
  return new Map(
    [...svg.matchAll(/data-print-field="([^"]+)" aria-label="([^"]*)"/g)].map((m) => [
      m[1] ?? '',
      m[2] ?? '',
    ]),
  );
}

function edited(id: keyof typeof PRINTED_SAMPLES, changes: Record<string, unknown>): unknown {
  return { ...PRINTED_SAMPLES[id], ...changes };
}

function fact(value: unknown) {
  return { value, status: 'product-rule', sourceRef: 'test:fact' };
}

describe('P4-S12-B printed faces', () => {
  it.each(PRINTED_SAMPLE_IDS)('draws %s safely, watermarked and ready for export', async (id) => {
    const artifact = await renderPrintedTicketSvg(PRINTED_SAMPLES[id]);
    const { svg } = artifact;
    expect([artifact.width, artifact.height]).toEqual([
      PRINTED_FACE_CANVAS.width,
      PRINTED_FACE_CANVAS.height,
    ]);
    expect(inspectRenderedSvgSafety(svg)).toMatchObject({ ok: true });
    // The watermark is the last thing drawn, so nothing can cover it, and it is large and inside.
    const mark = MARK.exec(svg);
    expect(mark).not.toBeNull();
    const [x = 0, y = 0, size = 0, width = 0] = (mark ?? []).slice(1).map(Number);
    expect(size).toBeGreaterThanOrEqual(24);
    expect(x + width).toBeLessThanOrEqual(PRINTED_FACE_CANVAS.dotsWide);
    expect(y + size / 2).toBeLessThanOrEqual(PRINTED_FACE_CANVAS.dotsHigh);
    expect(svg).not.toMatch(/<image|<script|<foreignObject|NaN|undefined/);
    // Every character of the four specimens has a dot-matrix glyph.
    expect(svg).not.toContain('text-anchor="middle"');
    expect(createSvgBlob(artifact).size).toBeGreaterThan(1000);
  });

  it('prints validity and stopover from the data only', async () => {
    const labels = async (changes: Record<string, unknown>) =>
      printedLabels((await renderPrintedTicketSvg(edited('jr-long-distance', changes))).svg);

    const full = await labels({});
    expect(full.get('validity')).toBe(' 4月14日から 4月17日まで有効');
    expect(full.get('stopover')).toBe('券面表示の都区市内各駅下車前途無効');

    const oneDay = await labels({
      validFrom: fact('2027-11-03'),
      validTo: fact('2027-11-03'),
      stopover: fact('void'),
    });
    expect(oneDay.get('validity')).toBe('11月 3日当日限り有効');
    expect(oneDay.get('stopover')).toBe('下車前途無効');

    expect((await labels({ stopover: fact('allowed') })).has('stopover')).toBe(false);
    // Half a period is not printed.
    expect((await labels({ validTo: BLANK })).has('validity')).toBe(false);
  });

  it.each(PRINTED_SAMPLE_IDS)('leaves %s blank where nothing is recorded', async (id) => {
    const empty = edited(id, Object.fromEntries(PRINTED_FACE_FIELDS.map((key) => [key, BLANK])));
    const { svg } = await renderPrintedTicketSvg(empty);
    expect([...printedLabels(svg).keys()]).toEqual(['title']);
    expect(svg).not.toMatch(/有効|無効|前途/);
    expect(svg).toContain(COMMEMORATIVE_WATERMARK);
    const rows = describePrintedFace(validatePrintedTicketFace(empty));
    expect(rows.length).toBeGreaterThan(8);
    expect(rows.every((row) => row.value === null && row.status === 'missing')).toBe(true);
  });

  it('leaves the stopover line blank where no real ticket shows its wording', async () => {
    const base = PRINTED_SAMPLES['jr-long-distance'];
    const origin = base.origin.value;
    if (origin === null) {
      throw new Error('the sample has an origin');
    }
    const face: PrintedTicketFace = {
      ...base,
      origin: { ...base.origin, value: { ...origin, name: '東京山手線内', areaMark: null } },
    };
    const { svg } = await renderPrintedTicketSvg(face);
    expect(printedLabels(svg).has('stopover')).toBe(false);
    expect(describePrintedFace(face).find(({ field }) => field === 'stopover')).toMatchObject({
      status: 'missing',
      value: null,
    });
  });

  it('tells full fare apart from a discount nobody recorded', async () => {
    const face: PrintedTicketFace = {
      ...PRINTED_SAMPLES['jr-long-distance'],
      discount: { value: 'none', status: 'product-rule', sourceRef: null },
    };
    const { svg } = await renderPrintedTicketSvg(face);
    expect(printedLabels(svg).has('discount')).toBe(false);
    expect(describePrintedFace(face).find(({ field }) => field === 'discount')?.value).toBe('none');
  });

  it('refuses numbers and offices that could belong to a real ticket', () => {
    const issue = PRINTED_SAMPLES['jr-loop'].issues.value?.[0];
    for (const change of [
      { serial: '12345-01' },
      { serial: '00000' },
      { office: '新宿駅SK0' },
      { machineCode: '(2-キ)' },
      { controlCode: 'C55' },
    ]) {
      const issues = fact([{ ...issue, ...change }]);
      expect(
        () => validatePrintedTicketFace(edited('jr-loop', { issues })),
        JSON.stringify(change),
      ).toThrow(ContractViolationError);
    }
  });

  it('refuses other watermarks, codes, unknown keys, bad values and unmeasured layouts', () => {
    for (const change of [
      { nonValidWatermark: 'SAMPLE' },
      { allowsBarcode: true },
      { qrPayload: 'x' },
      { layoutId: 'odakyu-ltd-exp' },
      { kind: 'jr-ltd-exp-reserved' },
      { amountYen: fact(12.5) },
      { validFrom: fact('2027-02-30') },
      { validFrom: fact('2027-05-01') },
      { seat: fact('10') },
      { origin: fact({ name: '<b>', roman: null, areaMark: null, lineHint: null }) },
      { via: { value: null, status: 'product-rule', sourceRef: null } },
    ]) {
      expect(
        () => validatePrintedTicketFace(edited('jr-long-distance', change)),
        JSON.stringify(change),
      ).toThrow(ContractViolationError);
    }
  });

  it('keeps long routes and names on the ticket', async () => {
    const { svg } = await renderPrintedTicketSvg(
      edited('jr-loop', {
        via: fact(Array.from({ length: 12 }, () => '新幹線')),
        origin: fact({ name: '高輪ゲートウェイ', roman: null, areaMark: null, lineHint: null }),
      }),
    );
    const fields = svg.slice(svg.indexOf('data-print-field'));
    const right = [...fields.matchAll(/M(-?[\d.]+) -?[\d.]+h([\d.]+)v/g)].map(
      (m) => Number(m[1]) + Number(m[2]),
    );
    expect(Math.max(...right)).toBeLessThanOrEqual(650);
    expect(printedLabels(svg).get('via')?.split('・')).toHaveLength(12);
  });

  it('falls back to a font for a character without a glyph', async () => {
    const { svg } = await renderPrintedTicketSvg(
      edited('odakyu-express', { trainName: fact('東京한1号') }),
    );
    expect(svg).toMatch(/text-anchor="middle"[^>]*>한<\/text>/);
  });

  it('gives two faces of one layout different ids, so they can share a page', async () => {
    const [one, other] = await Promise.all(
      (['jr-long-distance', 'jr-loop'] as const).map(async (id) => {
        const { svg } = await renderPrintedTicketSvg(PRINTED_SAMPLES[id]);
        return [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      }),
    );
    expect(one?.some((id) => other?.includes(id))).toBe(false);
  });

  it.each(PRINTED_SAMPLE_IDS)('%s reads out the printed words, not internal codes', async (id) => {
    const { svg } = await renderPrintedTicketSvg(PRINTED_SAMPLES[id]);
    const spoken = /^<svg [^>]*aria-label="([^"]*)"/.exec(svg)?.[1] ?? '';
    expect(spoken).toContain(PRINTED_SAMPLES[id].destination.value?.name);
    expect(spoken).not.toMatch(/true|false|void|student|non-smoking|&amp;/);
  });

  it('marks every specimen value as invented', () => {
    for (const face of Object.values(PRINTED_SAMPLES) as PrintedTicketFace[]) {
      for (const key of PRINTED_FACE_FIELDS) {
        const field = face[key];
        expect(field.sourceRef, key).toBe(field.value === null ? null : 'sample:fictional');
      }
    }
  });
});
