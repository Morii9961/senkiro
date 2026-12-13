import type { ExtractedFeature } from './tiles3d/types.ts';

/**
 * Authorized primary corridor municipality codes per W0-S1 Q4:
 * - `13104` Shinjuku-ku (main corridor)
 * - `13113` Shibuya-ku (south boundary intersection)
 * - `13114` Nakano-ku (west buffer intersection)
 *
 * Note: `13116` Toshima-ku lies north of the +/-900 m buffer (`lat >= 35.7124`) and is excluded by default.
 */
export const CORRIDOR_WARD_CODES = ['13104', '13113', '13114'] as const;
export type CorridorWardCode = (typeof CORRIDOR_WARD_CODES)[number];

const DEFAULT_WARD_PRIORITY: Readonly<Record<string, number>> = {
  '13104': 0,
  '13113': 1,
  '13114': 2,
};

export interface WardFeatureCandidate {
  readonly wardCode: string;
  readonly sourceId: string;
  readonly tileUri: string;
  readonly lod: number;
  readonly feature: ExtractedFeature;
}

export interface DeduplicatedFeatureRecord {
  readonly canonicalKey: string;
  readonly gmlId: string | null;
  readonly winnerWardCode: string;
  readonly winnerSourceId: string;
  readonly winnerTileUri: string;
  readonly winnerLod: number;
  readonly seenInWards: readonly string[];
  readonly duplicateCount: number;
  readonly feature: ExtractedFeature;
}

export interface CrossWardDuplicateRecord {
  readonly gmlId: string;
  readonly winnerWardCode: string;
  readonly droppedWardCode: string;
  readonly winnerTileUri: string;
  readonly droppedTileUri: string;
  readonly reason: string;
}

export interface DedupStats {
  readonly totalInputFeatures: number;
  readonly uniqueFeatures: number;
  readonly duplicateCount: number;
  readonly crossWardDuplicateCount: number;
  readonly excludedWardFeatures: number;
  readonly excludedWards: readonly string[];
  readonly missingGmlIdCount: number;
}

export interface DedupOptions {
  /** Allowed ward codes (defaults to `['13104', '13113', '13114']` per Q4). */
  readonly allowedWards?: readonly string[];
}

export interface DedupResult {
  readonly features: readonly DeduplicatedFeatureRecord[];
  readonly crossWardDuplicates: readonly CrossWardDuplicateRecord[];
  readonly stats: DedupStats;
}

function wardRank(wardCode: string): number {
  return DEFAULT_WARD_PRIORITY[wardCode] ?? 999;
}

/**
 * Deterministic comparator: returns `< 0` when `a` is preferred over `b`.
 * Tie-break order: higher LOD > more triangles > primary ward priority (`13104 > 13113 > 13114`)
 * > lexicographical tile URI > featureId.
 */
function compareCandidatePreference(
  a: WardFeatureCandidate,
  b: WardFeatureCandidate,
): { readonly winner: 'a' | 'b'; readonly reason: string } {
  if (a.lod !== b.lod) {
    return a.lod > b.lod
      ? { winner: 'a', reason: `higher-lod (${a.lod} > ${b.lod})` }
      : { winner: 'b', reason: `higher-lod (${b.lod} > ${a.lod})` };
  }
  const triA = a.feature.textureStats.totalTriangles;
  const triB = b.feature.textureStats.totalTriangles;
  if (triA !== triB) {
    return triA > triB
      ? { winner: 'a', reason: `higher-triangle-count (${triA} > ${triB})` }
      : { winner: 'b', reason: `higher-triangle-count (${triB} > ${triA})` };
  }
  const rankA = wardRank(a.wardCode);
  const rankB = wardRank(b.wardCode);
  if (rankA !== rankB) {
    return rankA < rankB
      ? { winner: 'a', reason: `ward-priority (${a.wardCode} > ${b.wardCode})` }
      : { winner: 'b', reason: `ward-priority (${b.wardCode} > ${a.wardCode})` };
  }
  if (a.tileUri !== b.tileUri) {
    return a.tileUri < b.tileUri
      ? { winner: 'a', reason: 'lexicographical-uri' }
      : { winner: 'b', reason: 'lexicographical-uri' };
  }
  return a.feature.featureId <= b.feature.featureId
    ? { winner: 'a', reason: 'feature-id' }
    : { winner: 'b', reason: 'feature-id' };
}

/**
 * Deduplicates PLATEAU features across the three corridor wards (`13104 + 13113 + 13114`)
 * by canonical `gml:id` with deterministic tie-breaking and output ordering (per W0-S1 Q4).
 */
export function deduplicateCorridorFeatures(
  candidates: readonly WardFeatureCandidate[],
  options: DedupOptions = {},
): DedupResult {
  const allowedSet = new Set<string>(options.allowedWards ?? CORRIDOR_WARD_CODES);
  const excludedWardsSet = new Set<string>();
  let excludedWardFeatures = 0;
  let missingGmlIdCount = 0;
  let duplicateCount = 0;

  interface Bucket {
    readonly canonicalKey: string;
    readonly gmlId: string | null;
    winner: WardFeatureCandidate;
    readonly wards: Set<string>;
    duplicates: number;
  }

  const buckets = new Map<string, Bucket>();
  const crossWardDuplicates: CrossWardDuplicateRecord[] = [];

  for (const candidate of candidates) {
    if (!allowedSet.has(candidate.wardCode)) {
      excludedWardFeatures += 1;
      excludedWardsSet.add(candidate.wardCode);
      continue;
    }

    const gmlId = candidate.feature.gmlId?.trim() || null;
    let canonicalKey: string;
    if (gmlId !== null) {
      canonicalKey = `gml:${gmlId}`;
    } else {
      missingGmlIdCount += 1;
      canonicalKey = `anon:${candidate.wardCode}:${candidate.tileUri}:${candidate.feature.featureId}`;
    }

    const existing = buckets.get(canonicalKey);
    if (existing === undefined) {
      buckets.set(canonicalKey, {
        canonicalKey,
        gmlId,
        winner: candidate,
        wards: new Set<string>([candidate.wardCode]),
        duplicates: 0,
      });
      continue;
    }

    duplicateCount += 1;
    existing.duplicates += 1;
    existing.wards.add(candidate.wardCode);

    const comparison = compareCandidatePreference(existing.winner, candidate);
    const prevWinner = existing.winner;
    if (comparison.winner === 'b') {
      existing.winner = candidate;
    }

    if (gmlId !== null && prevWinner.wardCode !== candidate.wardCode) {
      const dropped = comparison.winner === 'a' ? candidate : prevWinner;
      crossWardDuplicates.push({
        gmlId,
        winnerWardCode: existing.winner.wardCode,
        droppedWardCode: dropped.wardCode,
        winnerTileUri: existing.winner.tileUri,
        droppedTileUri: dropped.tileUri,
        reason: comparison.reason,
      });
    }
  }

  const sortedKeys = [...buckets.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const features: DeduplicatedFeatureRecord[] = [];

  for (const key of sortedKeys) {
    const bucket = buckets.get(key);
    if (bucket === undefined) {
      continue;
    }
    features.push({
      canonicalKey: bucket.canonicalKey,
      gmlId: bucket.gmlId,
      winnerWardCode: bucket.winner.wardCode,
      winnerSourceId: bucket.winner.sourceId,
      winnerTileUri: bucket.winner.tileUri,
      winnerLod: bucket.winner.lod,
      seenInWards: [...bucket.wards].sort(),
      duplicateCount: bucket.duplicates,
      feature: bucket.winner.feature,
    });
  }

  crossWardDuplicates.sort((a, b) =>
    a.gmlId < b.gmlId ? -1 : a.gmlId > b.gmlId ? 1 : a.droppedWardCode < b.droppedWardCode ? -1 : 1,
  );

  return {
    features,
    crossWardDuplicates,
    stats: {
      totalInputFeatures: candidates.length,
      uniqueFeatures: features.length,
      duplicateCount,
      crossWardDuplicateCount: crossWardDuplicates.length,
      excludedWardFeatures,
      excludedWards: [...excludedWardsSet].sort(),
      missingGmlIdCount,
    },
  };
}
