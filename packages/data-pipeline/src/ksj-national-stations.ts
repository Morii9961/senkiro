/**
 * National station catalogue from KSJ N02 station features (P4-S1): one station per operator
 * and N02 station group, with IDs that stay the same from build to build.
 *
 * An already published catalogue ("prior") keeps its IDs. A prior station is matched only when
 * every check passes: its N02 station codes still exist, the operator and the normalised name
 * agree, and the platform lies within {@link PRIOR_MATCH_MAX_METERS}. A failed check needs an
 * explicit reviewed entry that names exactly the checks that fail; anything else is reported as
 * unmatched and the national station gets its own ID. Nothing is matched by guesswork.
 */
import { haversineMeters, normalizeStationNameJa } from '@senkiro/domain-core';
import type { KsjNationalStationFeature, LonLatPair } from './ksj-national-reader.ts';

export const PRIOR_MATCH_MAX_METERS = 300;

/** `operator::line`, the key existing catalogues already use for a KSJ line. */
export function ksjLineKey(operatorName: string, lineName: string): string {
  return `${operatorName}::${lineName}`;
}

export interface PriorStation {
  readonly id: string;
  /** Name of the catalogue the ID was published in. */
  readonly catalog: string;
  readonly nameJa: string;
  /** Operator as N02 spells it (N02_004). */
  readonly operatorName: string;
  readonly stationCodes: readonly string[];
  readonly coordinates: LonLatPair;
}

export type PriorCheck = 'operator' | 'name' | 'distance';

/** A match a person has checked although some automatic checks fail. */
export interface ReviewedPriorMatch {
  readonly id: string;
  /** Exactly the checks that fail; the build stops when the data no longer agrees. */
  readonly failingChecks: readonly PriorCheck[];
  /** Codes this station really owns, when the prior catalogue lists codes of another one too. */
  readonly stationCodes?: readonly string[];
  readonly reason: string;
}

export interface NationalStationPlatform {
  readonly stationCode: string;
  readonly coordinates: readonly LonLatPair[];
}

export interface NationalStation {
  readonly id: string;
  /** Sorted N02 station codes, one per line at this station. */
  readonly stationCodes: readonly string[];
  /** Sorted N02 group codes; more than one only when a prior ID already joined groups. */
  readonly groupCodes: readonly string[];
  readonly nameJa: string;
  readonly operatorName: string;
  /** Sorted `operator::line` keys. */
  readonly lineKeys: readonly string[];
  /** Representative point, see {@link representativePoint}. */
  readonly coordinates: LonLatPair;
  readonly platforms: readonly NationalStationPlatform[];
}

export type PriorMatchStatus = 'matched' | 'matched-reviewed' | 'unmatched';

export interface PriorMatch {
  readonly priorId: string;
  readonly catalog: string;
  readonly status: PriorMatchStatus;
  readonly stationCodes: readonly string[];
  readonly priorNameJa: string;
  readonly sourceNameJa: string | null;
  readonly sourceOperatorName: string | null;
  /** Prior coordinates to the nearest platform vertex, in whole metres. */
  readonly distanceMeters: number | null;
  readonly failingChecks: readonly (PriorCheck | 'code-missing' | 'code-shared')[];
  readonly reason: string | null;
}

export interface NationalStationBuild {
  readonly stations: readonly NationalStation[];
  readonly priorMatches: readonly PriorMatch[];
  readonly groupCount: number;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sortedUnique = (values: Iterable<string>): string[] => [...new Set(values)].sort(compare);
const round5 = (value: number): number => Math.round(value * 1e5) / 1e5;

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) {
    map.set(key, [value]);
  } else {
    list.push(value);
  }
}

/** Point halfway along a polyline by length. */
export function polylineMidpoint(line: readonly LonLatPair[]): LonLatPair {
  const first = line[0];
  if (first === undefined) {
    throw new Error('A platform needs at least one point');
  }
  const cos = Math.cos((first[1] * Math.PI) / 180);
  const lengths = line.slice(1).map((point, i) => {
    const from = line[i] as LonLatPair;
    return Math.hypot((point[0] - from[0]) * cos, point[1] - from[1]);
  });
  let rest = lengths.reduce((sum, length) => sum + length, 0) / 2;
  for (const [i, length] of lengths.entries()) {
    const from = line[i] as LonLatPair;
    const to = line[i + 1] as LonLatPair;
    if (rest <= length && length > 0) {
      const t = rest / length;
      return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    }
    rest -= length;
  }
  return first;
}

/**
 * The platform midpoint nearest the mean of all platform midpoints, so the point always lies on
 * a platform of the station. Ties go to the earlier platform.
 */
export function representativePoint(platforms: readonly NationalStationPlatform[]): LonLatPair {
  const midpoints = platforms.map((platform) => polylineMidpoint(platform.coordinates));
  const mean: LonLatPair = [
    midpoints.reduce((sum, point) => sum + point[0], 0) / midpoints.length,
    midpoints.reduce((sum, point) => sum + point[1], 0) / midpoints.length,
  ];
  const cos = Math.cos((mean[1] * Math.PI) / 180);
  let best = midpoints[0] as LonLatPair;
  let bestDistance = Infinity;
  for (const point of midpoints) {
    const distance = Math.hypot((point[0] - mean[0]) * cos, point[1] - mean[1]);
    if (distance < bestDistance - 1e-12) {
      best = point;
      bestDistance = distance;
    }
  }
  return [round5(best[0]), round5(best[1])];
}

const comparePlatforms = (a: NationalStationPlatform, b: NationalStationPlatform): number =>
  compare(a.stationCode, b.stationCode) ||
  compare(JSON.stringify(a.coordinates), JSON.stringify(b.coordinates));

function toStation(
  id: string,
  features: readonly KsjNationalStationFeature[],
  operatorName: string,
): NationalStation {
  const platforms = features
    .map(({ stationCode, coordinates }) => ({ stationCode, coordinates }))
    .sort(comparePlatforms);
  return {
    id,
    stationCodes: sortedUnique(features.map((f) => f.stationCode)),
    groupCodes: sortedUnique(features.map((f) => f.groupCode)),
    nameJa: (features[0] as KsjNationalStationFeature).stationName,
    operatorName,
    lineKeys: sortedUnique(features.map((f) => ksjLineKey(f.operatorName, f.lineName))),
    coordinates: representativePoint(platforms),
    platforms,
  };
}

/** ID of a national station no prior catalogue knows: its lowest N02 station code. */
export function nationalStationId(stationCodes: readonly string[]): string {
  const lowest = sortedUnique(stationCodes)[0];
  if (lowest === undefined || !/^\d{6}$/.test(lowest)) {
    throw new Error(`Not an N02 station code: ${String(lowest)}`);
  }
  return `sk:station:jp:ksj-${lowest}`;
}

export function buildNationalStations(
  features: readonly KsjNationalStationFeature[],
  prior: readonly PriorStation[] = [],
  reviewed: readonly ReviewedPriorMatch[] = [],
): NationalStationBuild {
  const byCode = new Map<string, KsjNationalStationFeature[]>();
  const byUnit = new Map<string, KsjNationalStationFeature[]>();
  const unitOf = (f: KsjNationalStationFeature): string => `${f.groupCode}|${f.operatorName}`;
  for (const feature of features) {
    pushTo(byCode, feature.stationCode, feature);
    pushTo(byUnit, unitOf(feature), feature);
  }
  for (const [code, list] of byCode) {
    if (new Set(list.map((f) => `${unitOf(f)}|${f.stationName}`)).size !== 1) {
      throw new Error(`N02 station code ${code} is used by more than one station`);
    }
  }

  const reviewedById = new Map(reviewed.map((item) => [item.id, item]));
  const orderedPrior = [...prior].sort((a, b) => compare(a.id, b.id));
  const effectiveCodes = (station: PriorStation): readonly string[] =>
    sortedUnique(reviewedById.get(station.id)?.stationCodes ?? station.stationCodes);
  const claims = new Map<string, string[]>();
  for (const station of orderedPrior) {
    for (const code of effectiveCodes(station)) {
      pushTo(claims, code, station.id);
    }
  }

  const matches: PriorMatch[] = [];
  const accepted: PriorStation[] = [];
  for (const station of orderedPrior) {
    const review = reviewedById.get(station.id);
    const codes = effectiveCodes(station);
    if (codes.some((code) => !station.stationCodes.includes(code))) {
      throw new Error(`${station.id}: a reviewed code is not in the prior catalogue`);
    }
    const found = codes.flatMap((code) => byCode.get(code) ?? []);
    const missing = codes.length === 0 || codes.some((code) => !byCode.has(code));
    const shared = codes.some((code) => (claims.get(code)?.length ?? 0) > 1);
    const distance =
      found.length === 0
        ? null
        : Math.min(
            ...found.flatMap((f) =>
              f.coordinates.map(([lon, lat]) =>
                haversineMeters([lon, lat], [...station.coordinates]),
              ),
            ),
          );
    const name = normalizeStationNameJa(station.nameJa);
    const failing: PriorCheck[] = [];
    if (found.some((f) => f.operatorName !== station.operatorName)) {
      failing.push('operator');
    }
    if (found.some((f) => normalizeStationNameJa(f.stationName) !== name)) {
      failing.push('name');
    }
    if (distance === null || distance > PRIOR_MATCH_MAX_METERS) {
      failing.push('distance');
    }
    const agreed =
      review !== undefined &&
      [...review.failingChecks].sort().join() === [...failing].sort().join();
    if (review !== undefined && !agreed) {
      throw new Error(
        `${station.id}: reviewed for [${review.failingChecks}] but the data fails [${failing}]`,
      );
    }
    const ok = !missing && !shared && (failing.length === 0 || agreed);
    if (ok) {
      accepted.push(station);
    }
    matches.push({
      priorId: station.id,
      catalog: station.catalog,
      status: ok ? (review === undefined ? 'matched' : 'matched-reviewed') : 'unmatched',
      stationCodes: codes,
      priorNameJa: station.nameJa,
      sourceNameJa: found[0]?.stationName ?? null,
      sourceOperatorName: found[0]?.operatorName ?? null,
      distanceMeters: distance === null ? null : Math.round(distance),
      failingChecks: [
        ...(missing ? (['code-missing'] as const) : []),
        ...(shared ? (['code-shared'] as const) : []),
        ...failing,
      ],
      reason: review?.reason ?? null,
    });
  }
  const orphan = reviewed.find((item) => !prior.some((station) => station.id === item.id));
  if (orphan !== undefined) {
    throw new Error(`Reviewed match without a prior station: ${orphan.id}`);
  }

  // Each accepted prior station takes the whole operator × group units its codes sit in. A unit
  // two prior stations share is divided by code instead.
  const unitClaims = new Map<string, string[]>();
  for (const station of accepted) {
    const units = effectiveCodes(station).flatMap((code) => (byCode.get(code) ?? []).map(unitOf));
    for (const unit of new Set(units)) {
      pushTo(unitClaims, unit, station.id);
    }
  }
  const featuresById = new Map<string, KsjNationalStationFeature[]>();
  const claimedCodes = new Map<string, string>();
  for (const station of accepted) {
    for (const code of effectiveCodes(station)) {
      claimedCodes.set(code, station.id);
    }
  }
  for (const [unit, list] of byUnit) {
    const owners = unitClaims.get(unit) ?? [];
    const rest: KsjNationalStationFeature[] = [];
    for (const feature of list) {
      const owner = owners.length === 1 ? owners[0] : claimedCodes.get(feature.stationCode);
      if (owner === undefined) {
        rest.push(feature);
      } else {
        pushTo(featuresById, owner, feature);
      }
    }
    if (rest.length > 0) {
      featuresById.set(nationalStationId(rest.map((f) => f.stationCode)), rest);
    }
  }

  const stations = [...featuresById]
    .map(([id, list]) => {
      const operators = sortedUnique(list.map((f) => f.operatorName));
      if (operators.length !== 1) {
        throw new Error(`${id} would join operators ${operators}`);
      }
      return toStation(id, list, operators[0] as string);
    })
    .sort((a, b) => compare(a.stationCodes[0] as string, b.stationCodes[0] as string));
  return {
    stations,
    priorMatches: matches,
    groupCount: new Set(features.map((f) => f.groupCode)).size,
  };
}
