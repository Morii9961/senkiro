import { ContractViolationError } from '@senkiro/contracts';
import type { TicketRenderOptions } from './guard.ts';
import { renderTicketFaceSvg } from './render-face.ts';
import { renderPosterSvg, renderPosterWithFaceSvg } from './render-poster.ts';
import { type RenderedSvgArtifact, renderTicketSvg } from './render-ticket.ts';
import { assertSealedArtifact } from './sealed-artifact.ts';

export interface RasterizedPngResult {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export interface PngExportOptions {
  readonly scale?: 1 | 2;
}

function validatePngExportOptions(options: unknown): { readonly scale: 1 | 2 } {
  if (options === undefined) {
    return { scale: 2 };
  }
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'PNG export options must be an object',
    ]);
  }
  const issues: string[] = [];
  for (const key of Object.keys(options)) {
    if (key !== 'scale') {
      issues.push(`forbidden PNG export option "${key}"`);
    }
  }
  const rawScale = (options as Record<string, unknown>).scale ?? 2;
  if (rawScale !== 1 && rawScale !== 2) {
    issues.push(`invalid PNG export scale ${JSON.stringify(rawScale)}; expected 1 or 2`);
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
  return { scale: rawScale as 1 | 2 };
}

/**
 * Exports a sealed SVG artifact produced in-process by `renderTicketSvg` or `renderPosterSvg`.
 * Rejects unverified, cloned, tampered, or watermark-stripped inputs.
 */
export function createSvgBlob(rendered: RenderedSvgArtifact): Blob {
  const record = assertSealedArtifact(rendered);
  return new Blob([record.svg], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Locally rasterizes a sealed SVG artifact to a high-DPI PNG using browser Canvas 2D.
 * Rejects unverified, cloned, tampered, or watermark-stripped inputs and disallowed options.
 */
export async function rasterizeSvgToPng(
  rendered: RenderedSvgArtifact,
  options?: PngExportOptions,
): Promise<RasterizedPngResult> {
  const record = assertSealedArtifact(rendered);
  const { scale } = validatePngExportOptions(options);
  const targetWidth = Math.round(record.width * scale);
  const targetHeight = Math.round(record.height * scale);

  const svgBlob = createSvgBlob(rendered);
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Failed to load SVG into browser Image for PNG export'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      throw new Error('2D canvas context unavailable for PNG export');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob === null) {
          reject(new Error('Canvas.toBlob returned null during PNG export'));
          return;
        }
        resolve(blob);
      }, 'image/png');
    });

    return {
      blob: pngBlob,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Validates raw ticket input, renders via the fixed renderer, and exports SVG Blob. */
export function exportTicketSvg(rawTicket: unknown, rawOptions: TicketRenderOptions): Blob {
  return createSvgBlob(renderTicketSvg(rawTicket, rawOptions));
}

/** Validates raw ticket input, renders via the fixed renderer, and exports PNG. */
export async function exportTicketPng(
  rawTicket: unknown,
  rawOptions: TicketRenderOptions,
  exportOptions?: PngExportOptions,
): Promise<RasterizedPngResult> {
  return rasterizeSvgToPng(renderTicketSvg(rawTicket, rawOptions), exportOptions);
}

/** Validates raw poster input, renders via the fixed renderer, and exports SVG Blob. */
export function exportPosterSvg(rawInput: unknown, rawOptions: TicketRenderOptions): Blob {
  return createSvgBlob(renderPosterSvg(rawInput, rawOptions));
}

/** Validates raw poster input, renders via the fixed renderer, and exports PNG. */
export async function exportPosterPng(
  rawInput: unknown,
  rawOptions: TicketRenderOptions,
  exportOptions?: PngExportOptions,
): Promise<RasterizedPngResult> {
  return rasterizeSvgToPng(renderPosterSvg(rawInput, rawOptions), exportOptions);
}

/** Product-specific face → sealed SVG Blob (fixed render entry only). */
export function exportTicketFaceSvg(
  rawTicket: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
): Blob {
  return createSvgBlob(renderTicketFaceSvg(rawTicket, rawFace, rawOptions));
}

/** Product-specific face → sealed high-DPI PNG (fixed render entry only). */
export async function exportTicketFacePng(
  rawTicket: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
  exportOptions?: PngExportOptions,
): Promise<RasterizedPngResult> {
  return rasterizeSvgToPng(renderTicketFaceSvg(rawTicket, rawFace, rawOptions), exportOptions);
}

/** Poster with the ticket drawn by its product face → sealed SVG Blob. */
export function exportPosterWithFaceSvg(
  rawInput: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
): Blob {
  return createSvgBlob(renderPosterWithFaceSvg(rawInput, rawFace, rawOptions));
}

/** Poster with the ticket drawn by its product face → sealed high-DPI PNG. */
export async function exportPosterWithFacePng(
  rawInput: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
  exportOptions?: PngExportOptions,
): Promise<RasterizedPngResult> {
  return rasterizeSvgToPng(renderPosterWithFaceSvg(rawInput, rawFace, rawOptions), exportOptions);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  globalThis.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
