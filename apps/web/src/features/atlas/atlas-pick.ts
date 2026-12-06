/**
 * Map features → typed URL picks (kept out of the MapLibre chunk so it is unit-testable).
 *
 * P3.5-W1-S1 (feedback 2 and 6, figures 2 and 7–9): a click no longer takes the single
 * top-most feature. Every station, complex and line under the pointer is collected, then:
 *
 * - below {@link MEMBER_ZOOM} the members of one confirmed complex fold into that complex,
 *   so the overview opens one aggregated entry (members are a click away in the entry);
 * - from {@link MEMBER_ZOOM} on, or when stations of different complexes overlap, the user
 *   chooses between the real candidates (A01 and HS 41 at the same coordinate stay two);
 * - lines that only cross in plan return a line choice, never a station or a transfer.
 *
 * Distance only decides what is under the pointer. Membership comes from
 * `Station.stationComplexId`, which the data took from verified complex specs.
 */
import { type AppHub, isSkId, type SkId } from '@senkiro/contracts';

export type AtlasPick =
  | { kind: 'station'; id: SkId<'station'> }
  | { kind: 'complex'; id: SkId<'complex'>; hub: AppHub | null }
  | { kind: 'line'; id: SkId<'line'> };

const HUB_KEYS: readonly string[] = ['umeda', 'kyoto', 'shinjuku'];

/** From this zoom on, complex members are drawn, labelled and picked one by one. */
export const MEMBER_ZOOM = 15;

/** Turns one rendered feature into a typed pick; malformed tile IDs are ignored. */
export function pickFromFeature(
  layerId: string,
  properties: Record<string, unknown>,
): AtlasPick | null {
  const id = properties.id;
  if (layerId === 'sk-hub-badge' || layerId.startsWith('sk-complex')) {
    const hub = properties.hub_key;
    return isSkId(id, 'complex')
      ? {
          kind: 'complex',
          id,
          hub: typeof hub === 'string' && HUB_KEYS.includes(hub) ? (hub as AppHub) : null,
        }
      : null;
  }
  if (layerId === 'sk-through') {
    const boundary = properties.boundary_station_id;
    return isSkId(boundary, 'station') ? { kind: 'station', id: boundary } : null;
  }
  if (layerId.startsWith('sk-station')) {
    return isSkId(id, 'station') ? { kind: 'station', id } : null;
  }
  const line = properties.primary_line_id;
  return isSkId(line, 'line') ? { kind: 'line', id: line } : null;
}

/** One rendered feature under the pointer. */
export interface AtlasHit {
  layerId: string;
  properties: Record<string, unknown>;
}

export interface AtlasPickContext {
  zoom: number;
  /** The confirmed complex of a station, or `null` for a standalone station. */
  complexOf: (stationId: SkId<'station'>) => SkId<'complex'> | null;
}

export type AtlasResolution =
  | { kind: 'none' }
  | { kind: 'pick'; pick: AtlasPick }
  | {
      kind: 'choose';
      /** `overlap`: stations/complexes on one spot; `crossing`: lines only, no station. */
      reason: 'overlap' | 'crossing';
      candidates: AtlasPick[];
    };

function lineIdsOf(properties: Record<string, unknown>): SkId<'line'>[] {
  const out: SkId<'line'>[] = [];
  const primary = properties.primary_line_id;
  if (isSkId(primary, 'line')) {
    out.push(primary);
  }
  const json = properties.line_ids_json;
  if (typeof json === 'string') {
    try {
      for (const id of JSON.parse(json) as unknown[]) {
        if (isSkId(id, 'line') && !out.includes(id)) {
          out.push(id);
        }
      }
    } catch {
      // A malformed list only loses the shared-track lines, never the primary.
    }
  }
  return out;
}

/**
 * Resolves everything under the pointer into one pick or an honest choice list.
 * Candidate order: complexes, then stations, then lines, each in first-hit order.
 */
export function resolveHits(hits: readonly AtlasHit[], ctx: AtlasPickContext): AtlasResolution {
  const complexes: Extract<AtlasPick, { kind: 'complex' }>[] = [];
  const stations: SkId<'station'>[] = [];
  const lines: SkId<'line'>[] = [];
  for (const hit of hits) {
    const pick = pickFromFeature(hit.layerId, hit.properties);
    if (pick === null) {
      continue;
    }
    if (pick.kind === 'complex') {
      if (!complexes.some((c) => c.id === pick.id)) {
        complexes.push(pick);
      }
    } else if (pick.kind === 'station') {
      if (!stations.includes(pick.id)) {
        stations.push(pick.id);
      }
    } else {
      for (const id of lineIdsOf(hit.properties)) {
        if (!lines.includes(id)) {
          lines.push(id);
        }
      }
    }
  }

  if (complexes.length === 0 && stations.length === 0) {
    if (lines.length === 0) {
      return { kind: 'none' };
    }
    const [only] = lines;
    if (lines.length === 1 && only !== undefined) {
      return { kind: 'pick', pick: { kind: 'line', id: only } };
    }
    return {
      kind: 'choose',
      reason: 'crossing',
      candidates: lines.map((id) => ({ kind: 'line', id })),
    };
  }

  // Complexes reached through a member station count as hit too (with no hub key unless
  // the badge itself was hit).
  const allComplexes = [...complexes];
  for (const stationId of stations) {
    const complexId = ctx.complexOf(stationId);
    if (complexId !== null && !allComplexes.some((c) => c.id === complexId)) {
      allComplexes.push({ kind: 'complex', id: complexId, hub: null });
    }
  }
  const standalone = stations.filter((id) => ctx.complexOf(id) === null);

  if (ctx.zoom < MEMBER_ZOOM) {
    // An isolated, spatially separated member dot clicked far from its complex badge/ring
    // (with no complex hit and no overlapping station) still selects that station directly.
    const [onlyStation] = stations;
    if (complexes.length === 0 && stations.length === 1 && onlyStation !== undefined) {
      return { kind: 'pick', pick: { kind: 'station', id: onlyStation } };
    }
    const folded: AtlasPick[] = [
      ...allComplexes,
      ...standalone.map((id): AtlasPick => ({ kind: 'station', id })),
    ];
    const [single] = folded;
    if (folded.length === 1 && single !== undefined) {
      return { kind: 'pick', pick: single };
    }
    return { kind: 'choose', reason: 'overlap', candidates: folded };
  }

  // Member zoom: stations are picked one by one.
  const [onlyStation] = stations;
  if (stations.length === 1 && onlyStation !== undefined) {
    const own = ctx.complexOf(onlyStation);
    if (complexes.every((c) => c.id === own)) {
      return { kind: 'pick', pick: { kind: 'station', id: onlyStation } };
    }
  }
  const [onlyComplex] = allComplexes;
  if (stations.length === 0 && allComplexes.length === 1 && onlyComplex !== undefined) {
    return { kind: 'pick', pick: onlyComplex };
  }
  return {
    kind: 'choose',
    reason: 'overlap',
    candidates: [...allComplexes, ...stations.map((id): AtlasPick => ({ kind: 'station', id }))],
  };
}
