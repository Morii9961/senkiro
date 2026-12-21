#!/usr/bin/env node
/**
 * SENKIRO V3 real-photo asset fetcher (`P3.5-3D-V3-W0` M2).
 *
 * Downloads ten Poly Haven CC0 PBR sets (diffuse, OpenGL normal, roughness; 1k JPEG) and three
 * Poly Haven CC0 1k Radiance `.hdr` panoramas, verifies every download against the md5 and size
 * published by the Poly Haven API, re-encodes the textures at 1024×1024 (building diffuse maps
 * are mean-normalised for direct tinting), copies the HDRIs byte for byte, and writes
 * `assets/pbr-hdri-manifest.json` with asset ids, source URLs, md5 and SHA-256 of source and
 * output.
 *
 * Failure policy: any missing asset, bad md5, wrong size, wrong dimensions or bad header aborts
 * the whole run with exit code 1. Nothing is substituted, nothing is generated procedurally, and
 * the assets directory is only replaced after every asset has passed.
 *
 * Usage:
 *   node scripts/fetch-pbr-hdri.mjs                 # download, process, write assets + manifest
 *   node scripts/fetch-pbr-hdri.mjs --verify-only   # re-hash assets on disk against the manifest
 *   node scripts/fetch-pbr-hdri.mjs --keep-raw      # keep the raw download directory
 */

import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jpeg from 'jpeg-js';

const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = join(PACKAGE_DIR, 'assets');
const MANIFEST_FILE = 'pbr-hdri-manifest.json';
const API_BASE = 'https://api.polyhaven.com';
const USER_AGENT = 'pbr-hdri-fetch/1.0';
const TEXTURE_SIZE = 1024;
const JPEG_DECODE_LIMIT_MB = 256;

/** Linear value of sRGB 128/255: the mean every building diffuse map is normalised to. */
const MEAN_TARGET_SRGB8 = 128;

/**
 * Slot → Poly Haven asset. Slot ids are the contract consumed by `src/asset-ids.ts`; building
 * slots match `FACADE_PBR_SET_IDS` in `@senkiro/city-3d-core`.
 */
const PBR_PLAN = [
  {
    id: 'wall_concrete',
    group: 'building',
    polyHavenId: 'concrete_slab_wall_02',
    notes: 'Precast exterior concrete panel wall.',
  },
  {
    id: 'wall_tile',
    group: 'building',
    polyHavenId: 'rectangular_facade_tiles',
    notes: 'Rectangular exterior facade tiles.',
  },
  {
    id: 'wall_plaster',
    group: 'building',
    polyHavenId: 'plastered_wall_02',
    notes: 'Weathered exterior plaster.',
  },
  {
    id: 'wall_brick',
    group: 'building',
    polyHavenId: 'brick_wall_001',
    notes: 'Clean fired brick wall.',
  },
  {
    id: 'wall_siding',
    group: 'building',
    polyHavenId: 'box_profile_metal_sheet',
    notes: 'Box-profile sheet-metal siding.',
  },
  {
    id: 'roof_concrete',
    group: 'building',
    polyHavenId: 'concrete_floor_worn_001',
    notes: 'Worn concrete slab, used for flat concrete roofs.',
  },
  {
    id: 'asphalt_worn',
    group: 'ground',
    polyHavenId: 'asphalt_02',
    notes: 'Weathered road asphalt.',
  },
  {
    id: 'pavers_tactile',
    group: 'ground',
    polyHavenId: 'interlocking_concrete_pavers',
    notes:
      'Interlocking concrete sidewalk pavers. The Poly Haven catalog (checked 2026-12-21) has no tactile paving texture; tactile strips must come from their own geometry or decals, not from this set.',
  },
  {
    id: 'gravel_ballast',
    group: 'ground',
    polyHavenId: 'gravel_stones',
    notes: 'Coarse grey gravel used for track ballast.',
  },
  {
    id: 'metal_plate_brushed',
    group: 'ground',
    polyHavenId: 'metal_plate',
    notes:
      'The Poly Haven catalog (checked 2026-12-21) has no brushed-steel texture; this is its patterned steel floor plate.',
  },
];

const MAPS = [
  { kind: 'diff', apiKey: 'Diffuse', quality: 85 },
  { kind: 'nor', apiKey: 'nor_gl', quality: 90 },
  { kind: 'rough', apiKey: 'Rough', quality: 85 },
];

const HDRI_PLAN = [
  { id: 'day_puresky', timeOfDay: 'day', polyHavenId: 'kloofendal_38d_partly_cloudy_puresky' },
  { id: 'dusk_puresky', timeOfDay: 'dusk', polyHavenId: 'qwantani_dusk_1_puresky' },
  { id: 'night_station', timeOfDay: 'night', polyHavenId: 'dresden_station_night' },
];

class AssetFetchError extends Error {
  name = 'AssetFetchError';
}

function out(line) {
  process.stdout.write(`${line}\n`);
}

function hash(algorithm, bytes) {
  return createHash(algorithm).update(bytes).digest('hex');
}

async function fetchWithRetry(url, kind) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (!response.ok) {
        throw new AssetFetchError(`HTTP ${response.status} for ${url}`);
      }
      return kind === 'json' ? await response.json() : new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw new AssetFetchError(`Giving up on ${url}: ${lastError?.message ?? lastError}`);
}

/** Downloads one file and checks it against the md5 and size the Poly Haven API publishes. */
async function download(entry, rawDir, name) {
  const bytes = await fetchWithRetry(entry.url, 'bytes');
  if (bytes.length !== entry.size) {
    throw new AssetFetchError(`${entry.url}: ${bytes.length} bytes, API says ${entry.size}.`);
  }
  const md5 = hash('md5', bytes);
  if (md5 !== entry.md5) {
    throw new AssetFetchError(`${entry.url}: md5 ${md5}, API says ${entry.md5}.`);
  }
  await writeFile(join(rawDir, name), bytes);
  return { url: entry.url, bytes: bytes.length, md5, sha256: hash('sha256', bytes), data: bytes };
}

// --- Image processing -------------------------------------------------------------------------

const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function linearToSrgb8(l) {
  const v = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
}

function decodeJpeg(bytes, label) {
  const image = jpeg.decode(bytes, {
    useTArray: true,
    formatAsRGBA: true,
    maxMemoryUsageInMB: JPEG_DECODE_LIMIT_MB,
  });
  if (image.width !== TEXTURE_SIZE || image.height !== TEXTURE_SIZE) {
    throw new AssetFetchError(
      `${label}: ${image.width}×${image.height}, expected ${TEXTURE_SIZE}×${TEXTURE_SIZE}.`,
    );
  }
  return image;
}

function linearMeans(rgba) {
  const sum = [0, 0, 0];
  const pixels = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    sum[0] += SRGB_TO_LINEAR[rgba[i]];
    sum[1] += SRGB_TO_LINEAR[rgba[i + 1]];
    sum[2] += SRGB_TO_LINEAR[rgba[i + 2]];
  }
  return sum.map((s) => s / pixels);
}

const JSON_LINE_WIDTH = 100;

/**
 * JSON in the repository's Biome style (2-space indent, objects expanded, arrays of primitives on
 * one line when they fit in 100 columns), so a fresh manifest passes `pnpm check` unchanged.
 */
function formatJson(value, indent = '', prefix = '') {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '[]';
    }
    if (value.every((v) => v === null || typeof v !== 'object')) {
      const inline = `[${value.map((v) => JSON.stringify(v)).join(', ')}]`;
      if (indent.length + prefix.length + inline.length + 1 <= JSON_LINE_WIDTH) {
        return inline;
      }
    }
    return `[\n${value.map((v) => inner + formatJson(v, inner)).join(',\n')}\n${indent}]`;
  }
  const entries = Object.entries(value);
  if (entries.length === 0) {
    return '{}';
  }
  const lines = entries.map(([key, v]) => {
    const keyPrefix = `${JSON.stringify(key)}: `;
    return inner + keyPrefix + formatJson(v, inner, keyPrefix);
  });
  return `{\n${lines.join(',\n')}\n${indent}}`;
}

function round(value, digits) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

/** Rec. 709 luminance weights on linear RGB. */
const LUMA = [0.2126, 0.7152, 0.0722];

/**
 * Turns a photographed facade into a neutral detail map whose linear mean equals that of
 * sRGB 128: per pixel, linear luminance × one gain, written to all three channels. The texture
 * keeps its photographed structure (joints, stains, relief shading) but carries no hue or overall
 * brightness of its own, so the renderer tints it with the building colour directly
 * (`albedo = colour × tex / targetLinearMean`) without a second texture. A per-channel gain is
 * not used: on strongly coloured photos it multiplies the weak channels' compression noise.
 */
function meanNormalize(image) {
  const target = SRGB_TO_LINEAR[MEAN_TARGET_SRGB8];
  const before = linearMeans(image.data);
  const pixels = image.data.length / 4;
  const luma = new Float64Array(pixels);
  let lumaSum = 0;
  for (let p = 0; p < pixels; p += 1) {
    const i = p * 4;
    const y =
      LUMA[0] * SRGB_TO_LINEAR[image.data[i]] +
      LUMA[1] * SRGB_TO_LINEAR[image.data[i + 1]] +
      LUMA[2] * SRGB_TO_LINEAR[image.data[i + 2]];
    luma[p] = y;
    lumaSum += y;
  }
  const lumaMean = lumaSum / pixels;
  if (!(lumaMean > 0)) {
    throw new AssetFetchError('Diffuse map has zero mean luminance; cannot normalise.');
  }
  const gain = target / lumaMean;
  const data = new Uint8Array(image.data.length);
  let clipped = 0;
  for (let p = 0; p < pixels; p += 1) {
    const l = luma[p] * gain;
    if (l > 1) {
      clipped += 1;
    }
    const v = linearToSrgb8(l);
    data[p * 4] = v;
    data[p * 4 + 1] = v;
    data[p * 4 + 2] = v;
    data[p * 4 + 3] = 255;
  }
  return {
    data,
    stats: {
      targetSrgb8: MEAN_TARGET_SRGB8,
      targetLinearMean: round(target, 7),
      gain: round(gain, 6),
      linearMeanBefore: before.map((m) => round(m, 6)),
      luminanceMeanBefore: round(lumaMean, 6),
      clippedFraction: round(clipped / pixels, 6),
    },
  };
}

function encodeJpeg(rgba, quality) {
  return new Uint8Array(
    jpeg.encode({ data: rgba, width: TEXTURE_SIZE, height: TEXTURE_SIZE }, quality).data,
  );
}

// --- Radiance HDR header ----------------------------------------------------------------------

function parseHdrHeader(bytes, label) {
  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 4096))).toString('latin1');
  if (!head.startsWith('#?RADIANCE') && !head.startsWith('#?RGBE')) {
    throw new AssetFetchError(`${label}: missing #?RADIANCE signature.`);
  }
  const lines = head.split('\n');
  const blank = lines.indexOf('', 1);
  if (blank < 0 || !lines.slice(0, blank).includes('FORMAT=32-bit_rle_rgbe')) {
    throw new AssetFetchError(`${label}: header lacks FORMAT=32-bit_rle_rgbe.`);
  }
  const match = /^-Y (\d+) \+X (\d+)$/.exec(lines[blank + 1] ?? '');
  if (!match) {
    throw new AssetFetchError(`${label}: unsupported resolution line ${lines[blank + 1]}.`);
  }
  return { width: Number(match[2]), height: Number(match[1]) };
}

// --- Main -------------------------------------------------------------------------------------

async function fetchInfo(polyHavenId) {
  const [info, files] = await Promise.all([
    fetchWithRetry(`${API_BASE}/info/${polyHavenId}`, 'json'),
    fetchWithRetry(`${API_BASE}/files/${polyHavenId}`, 'json'),
  ]);
  return { info, files };
}

async function buildPbrSet(plan, rawDir, stageDir) {
  const { info, files } = await fetchInfo(plan.polyHavenId);
  const maps = {};
  for (const map of MAPS) {
    const entry = files?.[map.apiKey]?.['1k']?.jpg;
    if (!entry) {
      throw new AssetFetchError(`${plan.polyHavenId}: no 1k jpg for ${map.apiKey}.`);
    }
    const source = await download(entry, rawDir, `${plan.polyHavenId}_${map.kind}_1k.jpg`);
    const image = decodeJpeg(source.data, `${plan.polyHavenId} ${map.kind}`);
    let rgba = image.data;
    let meanNormalization = null;
    if (map.kind === 'diff' && plan.group === 'building') {
      const normalized = meanNormalize(image);
      rgba = normalized.data;
      meanNormalization = normalized.stats;
    }
    const reencoded = encodeJpeg(rgba, map.quality);
    // Maps without pixel changes keep the original JPEG when it is already the smaller file.
    const verbatim = meanNormalization === null && source.data.length <= reencoded.length;
    const encoded = verbatim ? source.data : reencoded;
    const check = decodeJpeg(encoded, `${plan.id} ${map.kind} (output)`);
    if (meanNormalization) {
      meanNormalization.linearMeanAfter = linearMeans(check.data).map((m) => round(m, 6));
    }
    const file = `pbr/${plan.id}/${map.kind}.jpg`;
    await mkdir(join(stageDir, 'pbr', plan.id), { recursive: true });
    await writeFile(join(stageDir, file), encoded);
    maps[map.kind] = {
      file,
      mime: 'image/jpeg',
      width: TEXTURE_SIZE,
      height: TEXTURE_SIZE,
      bytes: encoded.length,
      sha256: hash('sha256', encoded),
      processing: verbatim
        ? 'verbatim'
        : meanNormalization
          ? `mean-normalized, re-encoded q${map.quality}`
          : `re-encoded q${map.quality}`,
      colorSpace: map.kind === 'diff' ? 'srgb' : 'linear',
      source: {
        polyHavenMap: map.apiKey,
        url: source.url,
        bytes: source.bytes,
        md5: source.md5,
        sha256: source.sha256,
      },
      meanNormalization,
    };
    out(`  ${file}  ${encoded.length} B  (source ${source.bytes} B, ${maps[map.kind].processing})`);
  }
  return {
    id: plan.id,
    group: plan.group,
    polyHavenId: plan.polyHavenId,
    name: info.name,
    pageUrl: `https://polyhaven.com/a/${plan.polyHavenId}`,
    authors: Object.keys(info.authors ?? {}).sort(),
    license: 'CC0-1.0',
    physicalSizeM: Array.isArray(info.dimensions)
      ? info.dimensions.map((mm) => round(mm / 1000, 3))
      : null,
    notes: plan.notes,
    maps,
  };
}

async function buildHdri(plan, rawDir, stageDir) {
  const { info, files } = await fetchInfo(plan.polyHavenId);
  const entry = files?.hdri?.['1k']?.hdr;
  if (!entry) {
    throw new AssetFetchError(`${plan.polyHavenId}: no 1k .hdr.`);
  }
  const source = await download(entry, rawDir, `${plan.polyHavenId}_1k.hdr`);
  const { width, height } = parseHdrHeader(source.data, plan.polyHavenId);
  if (width !== 2 * height || width !== 1024) {
    throw new AssetFetchError(`${plan.polyHavenId}: ${width}×${height}, expected 1024×512.`);
  }
  const file = `hdri/${plan.id}.hdr`;
  await mkdir(join(stageDir, 'hdri'), { recursive: true });
  await writeFile(join(stageDir, file), source.data);
  out(`  ${file}  ${source.bytes} B  (verbatim)`);
  return {
    id: plan.id,
    timeOfDay: plan.timeOfDay,
    polyHavenId: plan.polyHavenId,
    name: info.name,
    pageUrl: `https://polyhaven.com/a/${plan.polyHavenId}`,
    authors: Object.keys(info.authors ?? {}).sort(),
    license: 'CC0-1.0',
    file,
    mime: 'image/vnd.radiance',
    width,
    height,
    bytes: source.bytes,
    sha256: source.sha256,
    processing: 'verbatim',
    source: { url: source.url, bytes: source.bytes, md5: source.md5, sha256: source.sha256 },
  };
}

async function fetchAll(keepRaw) {
  const rawDir = await mkdtemp(join(tmpdir(), 'pbr-hdri-raw-'));
  const stageDir = await mkdtemp(join(tmpdir(), 'pbr-hdri-stage-'));
  try {
    const pbrSets = [];
    for (const plan of PBR_PLAN) {
      out(`PBR ${plan.id} ← ${plan.polyHavenId}`);
      pbrSets.push(await buildPbrSet(plan, rawDir, stageDir));
    }
    const hdris = [];
    for (const plan of HDRI_PLAN) {
      out(`HDRI ${plan.id} ← ${plan.polyHavenId}`);
      hdris.push(await buildHdri(plan, rawDir, stageDir));
    }
    const jpegPkg = JSON.parse(
      await readFile(join(PACKAGE_DIR, 'node_modules', 'jpeg-js', 'package.json'), 'utf8'),
    );
    const manifest = {
      schemaVersion: 1,
      generator: 'packages/world-3d-assets/scripts/fetch-pbr-hdri.mjs',
      retrievedAt: new Date().toISOString().slice(0, 10),
      source: {
        provider: 'Poly Haven',
        apiBase: API_BASE,
        license: 'CC0-1.0',
        licenseUrl: 'https://polyhaven.com/license',
      },
      processing: {
        jpegCodec: `jpeg-js@${jpegPkg.version}`,
        textureSize: TEXTURE_SIZE,
        normalMapConvention: 'OpenGL (+Y up, Poly Haven nor_gl)',
        meanNormalization: {
          appliesTo: 'diffuse maps of building sets',
          method:
            'neutral detail map: Rec. 709 linear luminance scaled so its mean equals the linear value of sRGB 128, written to R, G and B, clipped at 1',
          shaderUse: 'albedo = buildingColorLinear * texLinear / targetLinearMean',
          targetSrgb8: MEAN_TARGET_SRGB8,
          targetLinearMean: round(SRGB_TO_LINEAR[MEAN_TARGET_SRGB8], 7),
        },
        hdri: 'copied verbatim (Radiance RLE)',
      },
      totalBytes:
        pbrSets.reduce((s, p) => s + Object.values(p.maps).reduce((t, m) => t + m.bytes, 0), 0) +
        hdris.reduce((s, h) => s + h.bytes, 0),
      pbrSets,
      hdris,
    };
    await writeFile(join(stageDir, MANIFEST_FILE), `${formatJson(manifest)}\n`);
    // Every asset passed: replace the published asset tree in one go.
    await rm(join(ASSETS_DIR, 'pbr'), { recursive: true, force: true });
    await rm(join(ASSETS_DIR, 'hdri'), { recursive: true, force: true });
    await mkdir(ASSETS_DIR, { recursive: true });
    await cp(stageDir, ASSETS_DIR, { recursive: true });
    out(`Wrote ${pbrSets.length} PBR sets, ${hdris.length} HDRIs, ${manifest.totalBytes} bytes.`);
  } finally {
    await rm(stageDir, { recursive: true, force: true });
    if (keepRaw) {
      out(`Raw downloads kept in ${rawDir}`);
    } else {
      await rm(rawDir, { recursive: true, force: true });
    }
  }
}

async function verifyOnly() {
  const manifest = JSON.parse(await readFile(join(ASSETS_DIR, MANIFEST_FILE), 'utf8'));
  const entries = [
    ...manifest.pbrSets.flatMap((set) => Object.values(set.maps)),
    ...manifest.hdris,
  ];
  for (const entry of entries) {
    const bytes = new Uint8Array(await readFile(join(ASSETS_DIR, entry.file)));
    const sha256 = hash('sha256', bytes);
    if (bytes.length !== entry.bytes || sha256 !== entry.sha256) {
      throw new AssetFetchError(`${entry.file}: on-disk bytes do not match the manifest.`);
    }
    if (entry.mime === 'image/jpeg') {
      decodeJpeg(bytes, entry.file);
    } else {
      parseHdrHeader(bytes, entry.file);
    }
    out(`  ok ${entry.file}`);
  }
  out(`Verified ${entries.length} files.`);
}

const args = new Set(process.argv.slice(2));
try {
  if (args.has('--verify-only')) {
    await verifyOnly();
  } else {
    await fetchAll(args.has('--keep-raw'));
  }
} catch (error) {
  process.stderr.write(`fetch-pbr-hdri: ${error instanceof Error ? error.message : error}\n`);
  process.exitCode = 1;
}
