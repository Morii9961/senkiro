/**
 * Typed view of `assets/pbr-hdri-manifest.json`, written by `scripts/fetch-pbr-hdri.mjs`.
 * Every published file records its Poly Haven asset id, the original download URL, the md5 the
 * Poly Haven API published, and SHA-256 of both the download and the file on disk.
 */

import { z } from 'zod';
import { HDRI_IDS, PBR_MAP_KINDS, PBR_SET_IDS } from './asset-ids.ts';

const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/);
const md5Hex = z.string().regex(/^[0-9a-f]{32}$/);
const polyHavenDownload = z.string().regex(/^https:\/\/dl\.polyhaven\.org\/file\/ph-assets\/\S+$/);
const assetFile = z
  .string()
  .regex(/^(pbr\/[a-z0-9_]+\/(diff|nor|rough)\.jpg|hdri\/[a-z0-9_]+\.hdr)$/);
const positiveInt = z.number().int().positive();

const sourceSchema = z.strictObject({
  url: polyHavenDownload,
  bytes: positiveInt,
  md5: md5Hex,
  sha256: sha256Hex,
});

const meanNormalizationSchema = z.strictObject({
  targetSrgb8: z.number().int(),
  targetLinearMean: z.number().positive(),
  gain: z.number().positive(),
  linearMeanBefore: z.array(z.number()).length(3),
  luminanceMeanBefore: z.number().positive(),
  clippedFraction: z.number().min(0).max(1),
  linearMeanAfter: z.array(z.number()).length(3),
});

const pbrMapSchema = z.strictObject({
  file: assetFile,
  mime: z.literal('image/jpeg'),
  width: positiveInt,
  height: positiveInt,
  bytes: positiveInt,
  sha256: sha256Hex,
  processing: z.string().min(1),
  colorSpace: z.enum(['srgb', 'linear']),
  source: sourceSchema.extend({ polyHavenMap: z.string().min(1) }),
  meanNormalization: meanNormalizationSchema.nullable(),
});

const pbrSetSchema = z.strictObject({
  id: z.string().min(1),
  group: z.enum(['building', 'ground']),
  polyHavenId: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  pageUrl: z.string().regex(/^https:\/\/polyhaven\.com\/a\/[a-z0-9_]+$/),
  authors: z.array(z.string().min(1)).min(1),
  license: z.literal('CC0-1.0'),
  physicalSizeM: z.array(z.number().positive()).length(2).nullable(),
  notes: z.string().min(1),
  maps: z.strictObject({ diff: pbrMapSchema, nor: pbrMapSchema, rough: pbrMapSchema }),
});

const hdriSchema = z.strictObject({
  id: z.enum(HDRI_IDS),
  timeOfDay: z.enum(['day', 'dusk', 'night']),
  polyHavenId: z.string().regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  pageUrl: z.string().regex(/^https:\/\/polyhaven\.com\/a\/[a-z0-9_]+$/),
  authors: z.array(z.string().min(1)).min(1),
  license: z.literal('CC0-1.0'),
  file: assetFile,
  mime: z.literal('image/vnd.radiance'),
  width: positiveInt,
  height: positiveInt,
  bytes: positiveInt,
  sha256: sha256Hex,
  processing: z.literal('verbatim'),
  source: sourceSchema,
});

export const pbrHdriManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  generator: z.string().min(1),
  retrievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: z.strictObject({
    provider: z.literal('Poly Haven'),
    apiBase: z.literal('https://api.polyhaven.com'),
    license: z.literal('CC0-1.0'),
    licenseUrl: z.string().min(1),
  }),
  processing: z.strictObject({
    jpegCodec: z.string().min(1),
    textureSize: positiveInt,
    normalMapConvention: z.string().min(1),
    meanNormalization: z.strictObject({
      appliesTo: z.string().min(1),
      method: z.string().min(1),
      shaderUse: z.string().min(1),
      targetSrgb8: z.number().int(),
      targetLinearMean: z.number().positive(),
    }),
    hdri: z.string().min(1),
  }),
  totalBytes: positiveInt,
  pbrSets: z.array(pbrSetSchema),
  hdris: z.array(hdriSchema),
});

export type PbrHdriManifest = z.infer<typeof pbrHdriManifestSchema>;
export type PbrSetEntry = PbrHdriManifest['pbrSets'][number];
export type PbrMapEntry = PbrSetEntry['maps']['diff'];
export type HdriEntry = PbrHdriManifest['hdris'][number];

/** Validates shape and completeness; returns the list of problems (empty when valid). */
export function manifestProblems(input: unknown): {
  manifest: PbrHdriManifest | null;
  problems: string[];
} {
  const parsed = pbrHdriManifestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      manifest: null,
      problems: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    };
  }
  const manifest = parsed.data;
  const problems: string[] = [];
  const setIds = manifest.pbrSets.map((s) => s.id);
  for (const id of PBR_SET_IDS) {
    if (!setIds.includes(id)) {
      problems.push(`PBR set ${id} is missing from the manifest`);
    }
  }
  for (const id of setIds) {
    if (!PBR_SET_IDS.includes(id)) {
      problems.push(`PBR set ${id} is not a known slot`);
    }
  }
  if (new Set(setIds).size !== setIds.length) {
    problems.push('PBR set ids are not unique');
  }
  for (const set of manifest.pbrSets) {
    for (const kind of PBR_MAP_KINDS) {
      const map = set.maps[kind];
      if (map.file !== `pbr/${set.id}/${kind}.jpg`) {
        problems.push(`PBR set ${set.id} ${kind} points at ${map.file}`);
      }
      if (!map.source.url.includes(`/${set.polyHavenId}/`)) {
        problems.push(
          `PBR set ${set.id} ${kind} source is not Poly Haven asset ${set.polyHavenId}`,
        );
      }
      if (
        map.processing === 'verbatim' &&
        (map.sha256 !== map.source.sha256 || map.bytes !== map.source.bytes)
      ) {
        problems.push(`PBR set ${set.id} ${kind} claims verbatim but differs from its download`);
      }
      const normalized = map.meanNormalization !== null;
      if (normalized !== (kind === 'diff' && set.group === 'building')) {
        problems.push(`PBR set ${set.id} ${kind} has unexpected mean-normalisation state`);
      }
    }
  }
  const hdriIds = manifest.hdris.map((h) => h.id);
  for (const id of HDRI_IDS) {
    if (!hdriIds.includes(id)) {
      problems.push(`HDRI ${id} is missing from the manifest`);
    }
  }
  if (new Set(hdriIds).size !== hdriIds.length) {
    problems.push('HDRI ids are not unique');
  }
  for (const hdri of manifest.hdris) {
    if (hdri.file !== `hdri/${hdri.id}.hdr`) {
      problems.push(`HDRI ${hdri.id} points at ${hdri.file}`);
    }
    if (!hdri.source.url.includes(`/${hdri.polyHavenId}_`)) {
      problems.push(`HDRI ${hdri.id} source is not Poly Haven asset ${hdri.polyHavenId}`);
    }
    if (hdri.sha256 !== hdri.source.sha256 || hdri.bytes !== hdri.source.bytes) {
      problems.push(`HDRI ${hdri.id} must be the verbatim Poly Haven download`);
    }
  }
  const total =
    manifest.pbrSets.reduce(
      (sum, set) => sum + PBR_MAP_KINDS.reduce((s, k) => s + set.maps[k].bytes, 0),
      0,
    ) + manifest.hdris.reduce((sum, h) => sum + h.bytes, 0);
  if (total !== manifest.totalBytes) {
    problems.push(`totalBytes ${manifest.totalBytes} does not equal the file sizes (${total})`);
  }
  return { manifest: problems.length === 0 ? manifest : null, problems };
}
