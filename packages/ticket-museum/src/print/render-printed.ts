import type { PrintedTicketFace, PrintedTicketLayoutId } from '@senkiro/contracts';
import type { RenderedSvgArtifact } from '../render-ticket.ts';
import { sealRenderedArtifact } from '../sealed-artifact.ts';
import { decodeGlyphSet } from './glyphs.ts';
import { drawHakoneFace } from './hakone.ts';
import { drawMarsFace, type MarsGlyphs } from './jr-mars.ts';
import { drawJrPassFace } from './jr-pass.ts';
import { drawOdakyuFace } from './odakyu.ts';
import { describePrintedFace, validatePrintedTicketFace } from './printed-face.ts';
import { drawShinanoFace } from './shinano.ts';
import type { SquareGlyphs } from './square.ts';
import { drawTobuFace } from './tobu.ts';

/** 85 × 57.5 mm in printer dots, exported at two pixels per dot. */
export const PRINTED_FACE_CANVAS = {
  dotsWide: 680,
  dotsHigh: 460,
  width: 1360,
  height: 920,
} as const;

/** Tickets of vending machines are 57.5 × 30 mm. */
const SMALL_CANVAS = { dotsWide: 460, dotsHigh: 240, width: 920, height: 480 } as const;

export function printedFaceCanvas(layoutId: PrintedTicketLayoutId) {
  return layoutId === 'tobu-vending' ? SMALL_CANVAS : PRINTED_FACE_CANVAS;
}

type Draw = (
  face: PrintedTicketFace,
  uid: string,
) => { readonly defs: string; readonly ground: string; readonly fields: string };

async function marsGlyphs(): Promise<MarsGlyphs> {
  const { MARS_GLYPHS: data } = await import('./mars-glyphs.generated.ts');
  return {
    station: decodeGlyphSet(data.station),
    text: decodeGlyphSet(data.text),
    wide: decodeGlyphSet(data.wide),
    figure: decodeGlyphSet(data.figure),
    large: decodeGlyphSet(data.large),
    half: decodeGlyphSet(data.half),
    mark: decodeGlyphSet(data.mark),
    yen: decodeGlyphSet(data.yen),
  };
}

async function squareGlyphs(): Promise<SquareGlyphs> {
  const { SQUARE_GLYPHS: data } = await import('./square-glyphs.generated.ts');
  return {
    station: decodeGlyphSet(data.station),
    medium: decodeGlyphSet(data.medium),
    company: decodeGlyphSet(data.company),
    latin: decodeGlyphSet(data.latin),
    small: decodeGlyphSet(data.small),
    digit: decodeGlyphSet(data.digit),
    tall: decodeGlyphSet(data.tall),
    serial: decodeGlyphSet(data.serial),
  };
}

const onMars =
  (draw: (face: PrintedTicketFace, glyphs: MarsGlyphs, uid: string) => ReturnType<Draw>) =>
  async (): Promise<Draw> => {
    const glyphs = await marsGlyphs();
    return (face, uid) => draw(face, glyphs, uid);
  };
const onSquare =
  (draw: (face: PrintedTicketFace, glyphs: SquareGlyphs, uid: string) => ReturnType<Draw>) =>
  async (): Promise<Draw> => {
    const glyphs = await squareGlyphs();
    return (face, uid) => draw(face, glyphs, uid);
  };

const LAYOUTS: Readonly<Record<PrintedTicketLayoutId, () => Promise<Draw>>> = {
  'jr-mars-85': onMars(drawMarsFace),
  'jr-mars-pass': onMars(drawJrPassFace),
  'odakyu-ltd-exp': onSquare(drawOdakyuFace),
  'odakyu-free-pass': onSquare(drawHakoneFace),
  'shinano-fare': onSquare(drawShinanoFace),
  'tobu-vending': onSquare(drawTobuFace),
};

const loading = new Map<PrintedTicketLayoutId, Promise<Draw>>();

function drawerOf(layoutId: PrintedTicketLayoutId): Promise<Draw> {
  let draw = loading.get(layoutId);
  if (draw === undefined) {
    draw = LAYOUTS[layoutId]();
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
  const facts = describePrintedFace(face)
    .flatMap((row) => (row.value === null ? [] : [row.value]))
    .join(' ');
  // Two faces of one layout may share a page, and an SVG id is global there.
  const uid = `${face.kind}-${[...facts].reduce((hash, c) => (hash * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7).toString(36)}`;
  const { defs, ground, fields } = draw(face, uid);
  // Read out what is printed, not the codes behind it; the labels are escaped already.
  const spoken = [
    ...fields.matchAll(/ data-(?:print-field|museum-mark)="[^"]*" aria-label="([^"]*)"/g),
  ]
    .map(([, label]) => label?.trim())
    .join(' ');
  const { dotsWide: w, dotsHigh: h, width, height } = printedFaceCanvas(face.layoutId);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${width}" height="${height}" role="img" aria-label="${spoken}" data-print-layout="${face.layoutId}" data-face-kind="${face.kind}"><defs><clipPath id="sk-edge-${uid}"><rect width="${w}" height="${h}" rx="5"/></clipPath>${defs}</defs><g clip-path="url(#sk-edge-${uid})">${ground}${fields}</g></svg>`;
  return sealRenderedArtifact('ticket', { svg, width, height });
}
