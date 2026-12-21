import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  type AssetReader,
  createFetchAssetReader,
  ImageHeaderError,
  inspectJpeg,
  inspectPng,
  inspectRadianceHdr,
  type MissingRealWorldAssetCode,
  MissingRealWorldAssetError,
  openStrictAssetLibrary,
  PBR_HDRI_MANIFEST_PATH,
} from '../src/index.ts';
import { createNodeFsAssetReader, nodeSha256 } from '../src/node-fs-reader.ts';

const disk = createNodeFsAssetReader();

/** Wraps the real on-disk reader, replacing one path's result. */
function readerWith(
  path: string,
  replace: (bytes: Uint8Array | null) => Uint8Array | null,
): AssetReader {
  return async (p) => {
    const bytes = await disk(p);
    return p === path ? replace(bytes) : bytes;
  };
}

async function expectCode(
  promise: Promise<unknown>,
  code: MissingRealWorldAssetCode,
  path?: string,
) {
  try {
    await promise;
    throw new Error('expected MissingRealWorldAssetError');
  } catch (error) {
    expect(error).toBeInstanceOf(MissingRealWorldAssetError);
    const e = error as MissingRealWorldAssetError;
    expect(e.code).toBe(code);
    if (path) {
      expect(e.assetPath).toBe(path);
    }
    expect(e.message).toMatch(/No procedural or placeholder substitute exists/);
  }
}

const HTML_FALLBACK = new TextEncoder().encode('<!doctype html><html><body>index</body></html>');

describe('missing or damaged real assets always throw', () => {
  it('throws MISSING when a PBR map is absent', async () => {
    const library = await openStrictAssetLibrary({
      read: readerWith('pbr/wall_brick/rough.jpg', () => null),
      sha256: nodeSha256,
    });
    await expectCode(library.loadPbrSet('wall_brick'), 'MISSING', 'pbr/wall_brick/rough.jpg');
    await expectCode(library.verifyAll(), 'MISSING', 'pbr/wall_brick/rough.jpg');
  });

  it('throws MISSING when an HDRI is absent', async () => {
    const library = await openStrictAssetLibrary({
      read: readerWith('hdri/dusk_puresky.hdr', () => null),
      sha256: nodeSha256,
    });
    await expectCode(library.loadHdri('dusk_puresky'), 'MISSING', 'hdri/dusk_puresky.hdr');
  });

  it('throws MISSING when the manifest itself is absent', async () => {
    await expectCode(
      openStrictAssetLibrary({ read: readerWith(PBR_HDRI_MANIFEST_PATH, () => null) }),
      'MISSING',
      PBR_HDRI_MANIFEST_PATH,
    );
  });

  it('throws BAD_HEADER for a dev-server HTML fallback of the right size', async () => {
    const path = 'pbr/asphalt_worn/diff.jpg';
    const real = await disk(path);
    const fake = new Uint8Array(real?.length ?? 0);
    fake.set(HTML_FALLBACK);
    const library = await openStrictAssetLibrary({
      read: readerWith(path, () => fake),
      sha256: nodeSha256,
    });
    await expectCode(library.loadPbrSet('asphalt_worn'), 'BAD_HEADER', path);
  });

  it('throws BAD_HEADER for an HDRI whose signature is wrong', async () => {
    const path = 'hdri/day_puresky.hdr';
    const library = await openStrictAssetLibrary({
      read: readerWith(path, (bytes) => {
        const copy = (bytes ?? new Uint8Array()).slice();
        copy[2] = 'X'.charCodeAt(0);
        return copy;
      }),
      sha256: nodeSha256,
    });
    await expectCode(library.loadHdri('day_puresky'), 'BAD_HEADER', path);
  });

  it('throws HASH_MISMATCH when pixel data was altered behind a valid header', async () => {
    const path = 'pbr/gravel_ballast/nor.jpg';
    const library = await openStrictAssetLibrary({
      read: readerWith(path, (bytes) => {
        const copy = (bytes ?? new Uint8Array()).slice();
        const mid = Math.floor(copy.length / 2);
        copy[mid] = ((copy[mid] as number) + 1) & 0xff;
        return copy;
      }),
      sha256: nodeSha256,
    });
    await expectCode(library.loadPbrSet('gravel_ballast'), 'HASH_MISMATCH', path);
  });

  it('throws SIZE_MISMATCH for a truncated download', async () => {
    const path = 'hdri/night_station.hdr';
    const library = await openStrictAssetLibrary({
      read: readerWith(path, (bytes) => (bytes ?? new Uint8Array()).subarray(0, 2048)),
      sha256: nodeSha256,
    });
    await expectCode(library.loadHdri('night_station'), 'SIZE_MISMATCH', path);
  });

  it('throws UNREADABLE when the reader fails', async () => {
    const library = await openStrictAssetLibrary({
      read: async (p) => {
        if (p.endsWith('metal_plate_brushed/diff.jpg')) {
          throw new Error('EACCES');
        }
        return disk(p);
      },
      sha256: nodeSha256,
    });
    await expectCode(library.loadPbrSet('metal_plate_brushed'), 'UNREADABLE');
  });

  it('throws MANIFEST_INVALID when a set is missing from the manifest', async () => {
    const reader = readerWith(PBR_HDRI_MANIFEST_PATH, (bytes) => {
      const json = JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array()));
      json.pbrSets = json.pbrSets.filter((s: { id: string }) => s.id !== 'wall_siding');
      return new TextEncoder().encode(JSON.stringify(json));
    });
    try {
      await openStrictAssetLibrary({ read: reader });
      throw new Error('expected failure');
    } catch (error) {
      expect((error as MissingRealWorldAssetError).code).toBe('MANIFEST_INVALID');
      expect((error as Error).message).toMatch(/PBR set wall_siding is missing/);
    }
  });

  it('throws MANIFEST_INVALID for a non-1024 PBR map record or a non-JSON manifest', async () => {
    const reader = readerWith(PBR_HDRI_MANIFEST_PATH, (bytes) => {
      const json = JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array()));
      json.pbrSets[0].maps.diff.width = 512;
      return new TextEncoder().encode(JSON.stringify(json));
    });
    await expectCode(openStrictAssetLibrary({ read: reader }), 'MANIFEST_INVALID');
    await expectCode(
      openStrictAssetLibrary({ read: readerWith(PBR_HDRI_MANIFEST_PATH, () => HTML_FALLBACK) }),
      'MANIFEST_INVALID',
    );
  });

  it('throws NOT_IN_MANIFEST for unknown slots instead of improvising', async () => {
    const library = await openStrictAssetLibrary({ read: disk, sha256: nodeSha256 });
    await expectCode(library.loadPbrSet('wall_marble'), 'NOT_IN_MANIFEST');
    await expectCode(library.loadHdri('noon_studio' as 'day_puresky'), 'NOT_IN_MANIFEST');
  });
});

describe('fetch reader', () => {
  const files = new Map<string, Uint8Array>();
  const fakeFetch = (async (url: string | URL | Request) => {
    const path = String(url).replace('https://cdn.invalid/assets/', '');
    if (path === 'pbr/wall_tile/nor.jpg') {
      return new Response(HTML_FALLBACK, { status: 200 });
    }
    if (path === 'pbr/wall_tile/rough.jpg') {
      return new Response('server error', { status: 500 });
    }
    const bytes = files.get(path) ?? (await disk(path));
    if (!bytes) {
      return new Response('not found', { status: 404 });
    }
    files.set(path, bytes);
    return new Response(bytes, { status: 200 });
  }) as typeof fetch;

  it('maps 404 to MISSING, HTML fallbacks to BAD_HEADER and other errors to UNREADABLE', async () => {
    const read = createFetchAssetReader('https://cdn.invalid/assets', fakeFetch);
    const library = await openStrictAssetLibrary({ read });
    await expect(library.loadPbrSet('wall_concrete')).resolves.toMatchObject({
      id: 'wall_concrete',
    });
    await expectCode(library.loadPbrSet('wall_tile'), 'BAD_HEADER', 'pbr/wall_tile/nor.jpg');
    const missing = createFetchAssetReader(
      'https://cdn.invalid/assets/',
      async () => new Response('nope', { status: 404 }),
    );
    await expectCode(openStrictAssetLibrary({ read: missing }), 'MISSING', PBR_HDRI_MANIFEST_PATH);
    const failing = createFetchAssetReader('https://cdn.invalid/assets/', async (url) =>
      String(url).endsWith('.json') ? fakeFetch(url) : new Response('boom', { status: 503 }),
    );
    const lib2 = await openStrictAssetLibrary({ read: failing });
    await expectCode(lib2.loadHdri('day_puresky'), 'UNREADABLE', 'hdri/day_puresky.hdr');
  });
});

describe('header inspectors', () => {
  it('reject truncated JPEGs, non-PNGs and malformed HDR resolution lines', () => {
    const jpg = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'pbr', 'wall_tile', 'diff.jpg'),
    );
    expect(() => inspectJpeg(new Uint8Array(jpg.subarray(0, jpg.length - 10)))).toThrow(/EOI/);
    expect(() => inspectJpeg(HTML_FALLBACK)).toThrow(ImageHeaderError);
    expect(() => inspectPng(new Uint8Array(jpg))).toThrow(/PNG/);
    const hdr = new TextEncoder().encode(
      '#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n+X 1024 -Y 512\n\u0002\u0002\u0004\u0000',
    );
    expect(() => inspectRadianceHdr(hdr)).toThrow(/resolution line/);
    const xyze = new TextEncoder().encode('#?RADIANCE\nFORMAT=32-bit_rle_xyze\n\n-Y 1 +X 1\nabcd');
    expect(() => inspectRadianceHdr(xyze)).toThrow(/32-bit_rle_rgbe/);
  });

  it('accept a minimal valid PNG header', () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 4,
      0, 0, 0, 4, 0, 8, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42,
      0x60, 0x82,
    ]);
    expect(inspectPng(png)).toEqual({ format: 'png', width: 1024, height: 1024 });
  });
});

describe('no procedural substitutes in the package source', () => {
  it('src/ contains no noise, gradient or generated-texture code paths', () => {
    const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
    const forbidden =
      /Math\.random|new\s+(Data|Canvas|Data3D|DataArray)Texture|createNoise|simplex|perlin|createLinearGradient|createRadialGradient|OffscreenCanvas/;
    const offenders = readdirSync(srcDir)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => forbidden.test(readFileSync(join(srcDir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
