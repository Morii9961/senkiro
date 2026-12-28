import { ContractViolationError, type PrintedTicketFace } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  createSvgBlob,
  describePrintedFace,
  inspectRenderedSvgSafety,
  PRINTED_FACE_FIELDS,
  PRINTED_SAMPLE_IDS,
  PRINTED_SAMPLES,
  printedFaceCanvas,
  renderPrintedTicketSvg,
  validatePrintedTicketFace,
} from '../src/index.ts';

const BLANK = { value: null, status: 'missing', sourceRef: null } as const;
/** The dots of `SENKIRO記念館`: left, top, right and bottom edge, or `null` when not drawn. */
function markBox(svg: string): readonly [number, number, number, number] | null {
  const path =
    /<g data-museum-mark="SENKIRO記念館" aria-label="SENKIRO記念館[^"]*"><path d="([^"]+)"/;
  const dots = [...(path.exec(svg)?.[1] ?? '').matchAll(/M(-?\d+) (-?\d+)h(\d+)/g)].map(
    ([, x, y, w]) => [Number(x), Number(y), Number(x) + Number(w)] as const,
  );
  return dots.length === 0
    ? null
    : [
        Math.min(...dots.map(([x]) => x)),
        Math.min(...dots.map(([, y]) => y)),
        Math.max(...dots.map(([, , end]) => end)),
        Math.max(...dots.map(([, y]) => y)),
      ];
}

/** Drawn, inside the ticket, and about as large as the small print around it. */
function expectMark(svg: string, label = ''): void {
  const box = markBox(svg);
  expect(box, label).not.toBeNull();
  const [left = 0, top = 0, right = 0, bottom = 0] = box ?? [];
  expect(left, label).toBeGreaterThan(20);
  const [, , wide = 0, high = 0] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '')
    .split(' ')
    .map(Number);
  expect(right, label).toBeLessThan(wide - 20);
  expect(bottom, label).toBeLessThan(high - 10);
  expect(right - left, label).toBeGreaterThan(120);
  expect(bottom - top, label).toBeGreaterThan(15);
  expect(inspectRenderedSvgSafety(svg).ok, label).toBe(true);
}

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
  it.each(PRINTED_SAMPLE_IDS)('draws %s safely, marked and ready for export', async (id) => {
    const artifact = await renderPrintedTicketSvg(PRINTED_SAMPLES[id]);
    const { svg } = artifact;
    const canvas = printedFaceCanvas(PRINTED_SAMPLES[id].layoutId);
    expect([artifact.width, artifact.height]).toEqual([canvas.width, canvas.height]);
    expect(inspectRenderedSvgSafety(svg)).toMatchObject({ ok: true });
    expectMark(svg);
    expect(svg).not.toMatch(/SAMPLE|乗車不可/);
    expect(svg).not.toMatch(/<image|<script|<foreignObject|NaN|undefined/);
    // Every character of the specimens has a dot-matrix glyph.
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
    expectMark(svg);
    const rows = describePrintedFace(validatePrintedTicketFace(empty));
    expect(rows.length).toBeGreaterThan(6);
    expect(rows.every((row) => row.value === null && row.status === 'missing')).toBe(true);
  });

  it.each(PRINTED_SAMPLE_IDS)('names the museum on %s whichever fact is missing', async (id) => {
    for (const key of PRINTED_FACE_FIELDS) {
      const { svg } = await renderPrintedTicketSvg(edited(id, { [key]: BLANK }));
      expectMark(svg, `${id} without ${key}`);
    }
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

  it.each([
    ['cash, no route marks', false, null, true],
    ['card, route marks', true, { solid: 4, dots: 8 }, false],
    ['card, no route marks', true, null, true],
    ['cash, route marks', false, { solid: 4, dots: 8 }, false],
  ] as const)('underlines the title by the route marks alone: %s', async (_, card, marks, line) => {
    const { svg } = await renderPrintedTicketSvg(
      edited('jr-long-distance', {
        cardPurchase: fact(card),
        markRow: marks === null ? BLANK : fact(marks),
      }),
    );
    const title = /data-print-field="title" aria-label="乗車券"><path d="([^"]+)"/.exec(svg)?.[1];
    // One bar four dots high, wider than any stroke of the lettering.
    const bars = [...(title ?? '').matchAll(/h(\d+)v4h-\1z/g)].filter((m) => Number(m[1]) > 60);
    expect(bars).toHaveLength(line ? 1 : 0);
    expect(printedLabels(svg).has('markRow')).toBe(!line);
    expect(printedLabels(svg).has('cardPurchase')).toBe(card);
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
      { office: '記念館' },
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
      { kind: 'jr-ltd-exp-unreserved' },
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

  it.each([
    [
      'jr-sleeper-express',
      { origin: '高輪ゲートウェイ', trainName: 'サンライズ瀬戸・サンライズ出雲' },
    ],
    ['jr-pass', { coverage: 12, remarks: 4 }],
    ['hakone-pass', { origin: '小田急多摩センター', coverage: 12 }],
    ['shinano-fare', { origin: '高輪ゲートウェイ', destination: '信濃国分寺高輪ゲート' }],
    ['tobu-vending', { origin: '高輪ゲートウェイ', destination: '東武動物公園高輪ゲート' }],
  ] as const)('keeps long data on %s inside the ticket', async (id, long) => {
    const changes = Object.entries(long).map(([key, value]) => {
      if (key === 'coverage') {
        return [key, fact(Array.from({ length: value as number }, () => '北海道旅客鉄道会社全線'))];
      }
      if (key === 'remarks') {
        return [key, fact(Array.from({ length: value as number }, () => '普通列車の'.repeat(8)))];
      }
      return [
        key,
        fact(
          key === 'trainName'
            ? value
            : { name: value, roman: 'Takanawa Gateway', areaMark: null, lineHint: null },
        ),
      ];
    });
    const { svg } = await renderPrintedTicketSvg(edited(id, Object.fromEntries(changes)));
    const { dotsWide } = printedFaceCanvas(PRINTED_SAMPLES[id].layoutId);
    const runs = [...svg.matchAll(/data-print-field="[^"]+" aria-label="[^"]*"><path d="([^"]+)"/g)]
      .flatMap((m) => [...(m[1] ?? '').matchAll(/M(-?[\d.]+) -?[\d.]+h([\d.]+)v/g)])
      .map((m) => [Number(m[1]), Number(m[1]) + Number(m[2])] as const);
    expect(Math.min(...runs.map(([x]) => x))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...runs.map(([, end]) => end))).toBeLessThanOrEqual(dotsWide - 6);
    expectMark(svg, id);
  });

  it('prints a period only when both of its facts are recorded', async () => {
    for (const [id, keys] of [
      ['jr-pass', ['validFrom', 'validTo']],
      ['hakone-pass', ['validFrom', 'validTo']],
      ['shinano-fare', ['validFrom', 'validityDays']],
      ['tobu-vending', ['validFrom', 'validTo']],
    ] as const) {
      const full = printedLabels((await renderPrintedTicketSvg(PRINTED_SAMPLES[id])).svg);
      expect(full.get('validity'), id).toMatch(/有効$/);
      for (const key of keys) {
        const { svg } = await renderPrintedTicketSvg(edited(id, { [key]: BLANK }));
        expect(printedLabels(svg).has('validity'), `${id} without ${key}`).toBe(false);
      }
    }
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
    const { destination, product } = PRINTED_SAMPLES[id];
    expect(spoken).toContain(destination.value?.name ?? product.value?.name);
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
