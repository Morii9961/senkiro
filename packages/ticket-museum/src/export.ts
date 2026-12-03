import { inspectRenderedSvgSafety } from './guard.ts';
import type { RenderedSvgArtifact } from './render-ticket.ts';

export interface RasterizedPngResult {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export function createSvgBlob(rendered: RenderedSvgArtifact): Blob {
  const safety = inspectRenderedSvgSafety(rendered.svg);
  if (!safety.ok) {
    throw new Error(
      `Refusing to export unsafe SVG artifact: ${safety.forbiddenMatches.join(', ') || 'missing watermark'}`,
    );
  }
  return new Blob([rendered.svg], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Locally rasterizes a validated SVG artifact to a high-DPI PNG using browser Canvas 2D.
 * Zero network requests, zero external fonts or images.
 */
export async function rasterizeSvgToPng(
  rendered: RenderedSvgArtifact,
  options: { readonly scale?: 1 | 2 } = {},
): Promise<RasterizedPngResult> {
  const safety = inspectRenderedSvgSafety(rendered.svg);
  if (!safety.ok) {
    throw new Error(
      `Refusing to rasterize unsafe SVG artifact: ${safety.forbiddenMatches.join(', ') || 'missing watermark'}`,
    );
  }
  const scale = options.scale ?? 2;
  const targetWidth = Math.round(rendered.width * scale);
  const targetHeight = Math.round(rendered.height * scale);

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
