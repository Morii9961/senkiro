/**
 * Map images for the official line symbols (P3.5-W4-S2 stage 2). Each file in the source
 * table is rasterised once to a fixed-size bitmap; until it is ready the map gets a
 * transparent bitmap of the same size, swapped in place with `updateImage` when the file
 * arrives. Files are drawn as published; the SVG's own size attributes are only set in
 * memory so every browser can rasterise it (some refuse an SVG with a viewBox alone).
 */
import { SYMBOL_IMAGE_PIXEL_RATIO, SYMBOL_IMAGE_SIZE } from './atlas-style.ts';
import { officialSymbolImages } from './official-symbols.ts';

export interface SymbolImageTarget {
  hasImage(id: string): boolean;
  addImage(
    id: string,
    image: { width: number; height: number; data: Uint8Array | Uint8ClampedArray },
    options: { pixelRatio: number },
  ): void;
  updateImage(
    id: string,
    image: { width: number; height: number; data: Uint8Array | Uint8ClampedArray },
  ): void;
}

type Bitmap = { width: number; height: number; data: Uint8ClampedArray };

const ready = new Map<string, Bitmap>();
const loading = new Map<string, Promise<Bitmap | null>>();

function blank(): Bitmap {
  return {
    width: SYMBOL_IMAGE_SIZE,
    height: SYMBOL_IMAGE_SIZE,
    data: new Uint8ClampedArray(SYMBOL_IMAGE_SIZE * SYMBOL_IMAGE_SIZE * 4),
  };
}

/**
 * The file's markup with its root sized to the raster square (in memory only). A file that
 * gives only `width`/`height` gets the matching `viewBox` first, so it scales instead of
 * being cropped; one that already has a `viewBox` keeps it.
 */
export function sizedSvg(markup: string): string | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror') !== null) {
    return null;
  }
  if (!root.hasAttribute('viewBox')) {
    const width = Number.parseFloat(root.getAttribute('width') ?? '');
    const height = Number.parseFloat(root.getAttribute('height') ?? '');
    if (!(width > 0 && height > 0)) {
      return null;
    }
    root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  root.setAttribute('width', String(SYMBOL_IMAGE_SIZE));
  root.setAttribute('height', String(SYMBOL_IMAGE_SIZE));
  return new XMLSerializer().serializeToString(doc);
}

async function rasterise(url: string): Promise<Bitmap | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    const sized = sizedSvg(await response.text());
    if (sized === null) {
      return null;
    }
    const blobUrl = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
    try {
      const image = new Image(SYMBOL_IMAGE_SIZE, SYMBOL_IMAGE_SIZE);
      image.src = blobUrl;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = SYMBOL_IMAGE_SIZE;
      canvas.height = SYMBOL_IMAGE_SIZE;
      const context = canvas.getContext('2d');
      if (context === null) {
        return null;
      }
      context.drawImage(image, 0, 0, SYMBOL_IMAGE_SIZE, SYMBOL_IMAGE_SIZE);
      const { data } = context.getImageData(0, 0, SYMBOL_IMAGE_SIZE, SYMBOL_IMAGE_SIZE);
      return { width: SYMBOL_IMAGE_SIZE, height: SYMBOL_IMAGE_SIZE, data };
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  } catch {
    // A symbol that cannot be drawn stays transparent; the line keeps its name label.
    return null;
  }
}

function load(id: string, url: string): Promise<Bitmap | null> {
  const pending = loading.get(id);
  if (pending !== undefined) {
    return pending;
  }
  const promise = rasterise(url).then((bitmap) => {
    if (bitmap !== null) {
      ready.set(id, bitmap);
    }
    return bitmap;
  });
  loading.set(id, promise);
  return promise;
}

/** True for image IDs this module provides (`sk-sym:…`). */
export function isOfficialSymbolImage(id: string): boolean {
  return id.startsWith('sk-sym:');
}

/**
 * Answers MapLibre's `styleimagemissing` for an official symbol: adds the bitmap at once
 * (transparent until loaded) and swaps the real one in when the file has been drawn.
 */
export function provideOfficialSymbolImage(
  map: SymbolImageTarget,
  id: string,
  isAlive: () => boolean,
): void {
  const entry = officialSymbolImages().find((image) => image.id === id);
  if (entry === undefined || map.hasImage(id)) {
    return;
  }
  map.addImage(id, ready.get(id) ?? blank(), { pixelRatio: SYMBOL_IMAGE_PIXEL_RATIO });
  if (ready.has(id)) {
    return;
  }
  void load(id, entry.url).then((bitmap) => {
    if (bitmap !== null && isAlive() && map.hasImage(id)) {
      map.updateImage(id, bitmap);
    }
  });
}
