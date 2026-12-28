import {
  COMMEMORATIVE_WATERMARK,
  type PrintedTicketFace,
  type PrintedTicketLayoutId,
} from '@senkiro/contracts';
import type { RenderedSvgArtifact } from '../render-ticket.ts';
import { sealRenderedArtifact } from '../sealed-artifact.ts';
import { decodeGlyphSet } from './glyphs.ts';
import { drawMarsFace, MARS_WATERMARK, type MarsGlyphs } from './jr-mars.ts';
import { drawOdakyuFace, ODAKYU_WATERMARK, type SquareGlyphs } from './odakyu.ts';
import { describePrintedFace, validatePrintedTicketFace } from './printed-face.ts';

/** 85 × 57.5 mm in printer dots, exported at two pixels per dot. */
export const PRINTED_FACE_CANVAS = {
  dotsWide: 680,
  dotsHigh: 460,
  width: 1360,
  height: 920,
} as const;

const LAYOUTS = {
  'jr-mars-85': {
    watermark: MARS_WATERMARK,
    async load() {
      const { MARS_GLYPHS: data } = await import('./mars-glyphs.generated.ts');
      const glyphs: MarsGlyphs = {
        station: decodeGlyphSet(data.station),
        text: decodeGlyphSet(data.text),
        wide: decodeGlyphSet(data.wide),
        figure: decodeGlyphSet(data.figure),
        large: decodeGlyphSet(data.large),
        half: decodeGlyphSet(data.half),
        mark: decodeGlyphSet(data.mark),
        yen: decodeGlyphSet(data.yen),
      };
      return (face: PrintedTicketFace, uid: string) => drawMarsFace(face, glyphs, uid);
    },
  },
  'odakyu-ltd-exp': {
    watermark: ODAKYU_WATERMARK,
    async load() {
      const { SQUARE_GLYPHS: data } = await import('./square-glyphs.generated.ts');
      const glyphs: SquareGlyphs = {
        station: decodeGlyphSet(data.station),
        medium: decodeGlyphSet(data.medium),
        company: decodeGlyphSet(data.company),
        latin: decodeGlyphSet(data.latin),
        small: decodeGlyphSet(data.small),
        digit: decodeGlyphSet(data.digit),
        tall: decodeGlyphSet(data.tall),
        serial: decodeGlyphSet(data.serial),
      };
      return (face: PrintedTicketFace, uid: string) => drawOdakyuFace(face, glyphs, uid);
    },
  },
} as const satisfies Record<PrintedTicketLayoutId, unknown>;

type Draw = (
  face: PrintedTicketFace,
  uid: string,
) => { readonly defs: string; readonly ground: string; readonly fields: string };

const loading = new Map<PrintedTicketLayoutId, Promise<Draw>>();

function drawerOf(layoutId: PrintedTicketLayoutId): Promise<Draw> {
  let draw = loading.get(layoutId);
  if (draw === undefined) {
    draw = LAYOUTS[layoutId].load();
    draw.catch(() => loading.delete(layoutId));
    loading.set(layoutId, draw);
  }
  return draw;
}

/**
 * Validates and draws one real-format face, then seals it for export. The lettering is
 * loaded on first use, which is why this renderer is asynchronous.
 */
export async function renderPrintedTicketSvg(rawFace: unknown): Promise<RenderedSvgArtifact> {
  const face = validatePrintedTicketFace(rawFace);
  const draw = await drawerOf(face.layoutId);
  const mark = LAYOUTS[face.layoutId].watermark;
  const facts = describePrintedFace(face)
    .flatMap((row) => (row.value === null ? [] : [row.value]))
    .join(' ');
  // Two faces of one layout may share a page, and an SVG id is global there.
  const uid = `${face.kind}-${[...facts].reduce((hash, c) => (hash * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7).toString(36)}`;
  const { defs, ground, fields } = draw(face, uid);
  // Read out what is printed, not the codes behind it; the labels are escaped already.
  const spoken = [...fields.matchAll(/ data-print-field="[^"]*" aria-label="([^"]*)"/g)]
    .map(([, label]) => label?.trim())
    .join(' ');
  const { dotsWide: w, dotsHigh: h, width, height } = PRINTED_FACE_CANVAS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${width}" height="${height}" role="img" aria-label="${COMMEMORATIVE_WATERMARK} — ${spoken}" data-print-layout="${face.layoutId}" data-face-kind="${face.kind}"><defs><clipPath id="sk-edge-${uid}"><rect width="${w}" height="${h}" rx="5"/></clipPath>${defs}</defs><g clip-path="url(#sk-edge-${uid})">${ground}${fields}<text x="${mark.x}" y="${mark.y}" fill="${mark.ink}" font-family="'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'BIZ UDGothic', 'Noto Sans SC', sans-serif" font-size="${mark.size}" font-weight="700" textLength="${mark.width}" lengthAdjust="spacingAndGlyphs" dominant-baseline="central">${COMMEMORATIVE_WATERMARK}</text></g></svg>`;
  return sealRenderedArtifact('ticket', { svg, width, height });
}
