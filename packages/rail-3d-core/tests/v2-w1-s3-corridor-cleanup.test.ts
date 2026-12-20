import { describe, expect, it } from 'vitest';

import audit from '../../../docs/3d-research/v2-hero-anchors-and-corridors.json';
import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { wgs84ToZone9 } from '../src/spatial-frame.ts';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  type CleanedCorridor,
  CorridorBuildError,
  measureTurns,
  removeFoldSpikes,
  sampleCorridor,
  TOKAIDO_SHINKANSEN_VISTA_PLAN,
  TOKYO_HUB_FLY_TO_ANCHORS,
  TOKYO_HUB_IDS,
  turnDegAt,
  YAMANOTE_LOOP_PLAN,
} from '../src/v2/index.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations);
const chuo = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations);

const slug = (id: string) => id.replace('sk:station:kanto:', '');

interface AuditFold {
  readonly leg?: string;
  readonly vertexIndex?: number;
  readonly turnDeg: number;
}

function auditedLegFolds(): { leg: string; vertexIndex: number; turnDeg: number }[] {
  const a = audit.corridorAudit;
  const lists: AuditFold[][] = [
    a.yamanoteLoop.registeredArc.foldsAtOrAbove150,
    a.yamanoteLoop.eastHalfCandidatePathViaOtherLines.foldsAtOrAbove150,
    a.chuoRapidShinjukuTokyo.chain.foldsAtOrAbove150,
  ];
  return lists
    .flat()
    .filter((f): f is { leg: string; vertexIndex: number; turnDeg: number } =>
      Boolean(f.leg && f.vertexIndex !== undefined),
    );
}

function cleanedTurns(corridor: CleanedCorridor) {
  const ring = corridor.points.map(({ x, z }) => ({ x, z }));
  const closed = corridor.topology === 'loop';
  return measureTurns(closed ? ring.slice(0, -1) : ring, closed);
}

describe('V2-W1-S3 M1 · fold-spike cleanup on the audited Yamanote / Chuo polylines', () => {
  it('removes a synthetic out-and-back spur deterministically and keeps open endpoints', () => {
    const line = [
      { x: 0, z: 0 },
      { x: 100, z: 0 },
      { x: 160, z: 0 },
      { x: 100.000001, z: 0 },
      { x: 100, z: 100 },
    ];
    const result = removeFoldSpikes(line);
    expect(result.removed.map((r) => r.vertex)).toContainEqual({ x: 160, z: 0 });
    expect(result.points[0]).toEqual({ x: 0, z: 0 });
    expect(result.points.at(-1)).toEqual({ x: 100, z: 100 });
    expect(result.maxTurnAfter?.turnDeg ?? 0).toBeLessThan(150);
    expect(removeFoldSpikes(line)).toEqual(result);
    expect(turnDegAt({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 0 })).toBeCloseTo(180, 9);
    expect(turnDegAt({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 })).toBe(0);
  });

  it('detects exactly the ten audited 163°–180° spikes on seven legs', () => {
    const before = [...yamanote.cleanup.internalSpikesBefore, ...chuo.cleanup.internalSpikesBefore];
    const unique = new Map(before.map((s) => [`${s.segmentId}#${s.storedVertexIndex}`, s]));
    expect(unique.size).toBe(10);
    expect(new Set([...unique.values()].map((s) => s.segmentId)).size).toBe(7);
    for (const spike of unique.values()) {
      expect(spike.turnDeg).toBeGreaterThanOrEqual(163);
      expect(spike.turnDeg).toBeLessThanOrEqual(180);
    }
    // Cross-check every audited (leg, traversal vertex) against our detection.
    const audited = auditedLegFolds();
    expect(audited).toHaveLength(12); // 10 unique + 2 traversal-order duplicates on the Chuo chain
    for (const fold of audited) {
      const [from, to] = fold.leg.split('→') as [string, string];
      const hit = before.find(
        (s) =>
          slug(s.fromStationId) === from &&
          slug(s.toStationId) === to &&
          s.traversalVertexIndex === fold.vertexIndex,
      );
      expect(hit, fold.leg).toBeDefined();
      expect(hit?.turnDeg).toBeCloseTo(fold.turnDeg, 0);
    }
    // The Shinjuku 169° spike sits ~198 m north of the station marker.
    const shinjuku = before.find((s) => slug(s.toStationId) === 'jr-east-shinjuku');
    expect(shinjuku?.turnDeg).toBeCloseTo(169, 0);
  });

  it('leaves no ≥150° fold anywhere: every spike is removed or neutralised', () => {
    for (const corridor of [yamanote, chuo]) {
      expect(corridor.cleanup.maxTurnDegBefore).toBeGreaterThanOrEqual(179);
      expect(corridor.cleanup.maxTurnDegAfter).toBeLessThan(60);
      expect(Math.max(...cleanedTurns(corridor).map((t) => t.turnDeg))).toBeLessThan(60);
      for (const r of corridor.cleanup.spikeResolutions) {
        if (r.resolution === 'neutralised_by_neighbour_removal') {
          expect(r.turnDegAfter ?? 0).toBeLessThan(150);
        }
      }
      expect(corridor.cleanup.spikeResolutions).toHaveLength(
        corridor.cleanup.internalSpikesBefore.length,
      );
    }
    // Only deletions: every cleaned vertex comes from source geometry.
    expect(yamanote.cleanup.removed.length).toBeGreaterThan(0);
    expect(yamanote.cleanup.removed.every((r) => r.turnDegAtRemoval >= 150)).toBe(true);
  });

  it('locates stations by perpendicular projection in strict chain order', () => {
    expect(yamanote.stations).toHaveLength(23);
    for (let i = 1; i < yamanote.stations.length; i++) {
      expect(yamanote.stations[i]?.arcSM).toBeGreaterThan(yamanote.stations[i - 1]?.arcSM ?? 0);
    }
    const last = yamanote.stations.at(-1)?.arcSM ?? 0;
    expect(last).toBeLessThan((yamanote.stations[0]?.arcSM ?? 0) + yamanote.lengthM);
    for (const station of [...yamanote.stations, ...chuo.stations]) {
      expect(station.markerGapM).toBeLessThan(150);
    }
    // Plausibility only (no operating-km claim): a ~34 km ring and a ~10 km Chuo core.
    expect(yamanote.lengthM).toBeGreaterThan(32_000);
    expect(yamanote.lengthM).toBeLessThan(36_000);
    expect(chuo.lengthM).toBeGreaterThan(9_500);
    expect(chuo.lengthM).toBeLessThan(11_000);
    // Leg arcs tile the loop exactly.
    const total = yamanote.legs.reduce((sum, leg) => sum + (leg.endArcSM - leg.startArcSM), 0);
    expect(total).toBeCloseTo(yamanote.lengthM, 6);
  });

  it('keeps the honesty metadata: 7 missing stations, 3 chords, null rail top, no door sync', () => {
    const h = yamanote.honesty;
    expect(h.missingStationsCount).toBe(7);
    expect(h.missingStations.map((s) => s.nameJa)).toEqual(
      audit.corridorAudit.yamanoteLoop.repoCoverage.stationsMissing.map((s) => s.nameJa),
    );
    expect(h.straightChordLegCount).toBe(3);
    expect(
      YAMANOTE_LOOP_PLAN.legs
        .filter((l) => l.geometryQuality === 'two_vertex_straight_chord')
        .map((l) => `${slug(l.fromStationId)}→${slug(l.toStationId)}`),
    ).toEqual([
      'jr-east-nippori→jr-east-ueno',
      'jr-east-ueno→jr-east-akihabara',
      'jr-east-tokyo→jr-east-shimbashi',
    ]);
    for (const leg of yamanote.legs.filter(
      (l) => l.geometryQuality === 'two_vertex_straight_chord',
    )) {
      const segment = segments.find((s) => s.id === leg.segmentId);
      expect(segment?.geometry).toHaveLength(2);
    }
    expect(h.stationCodeMismatches).toEqual(
      audit.corridorAudit.yamanoteLoop.repoCoverage.stationCodeMismatches,
    );
    for (const c of [yamanote, chuo]) {
      expect(c.honesty.railTopElevationM).toBeNull();
      expect(c.honesty.elevationKind).toBe('schematic_derived');
      expect(c.honesty.doorSyncAllowed).toBe(false);
    }
    // 16 registered west legs + 7 borrowed east legs.
    expect(YAMANOTE_LOOP_PLAN.legs.filter((l) => l.borrowedFromLineId === null)).toHaveLength(16);
    expect(YAMANOTE_LOOP_PLAN.legs).toHaveLength(23);
    // Chuo Rapid does not stop at Yoyogi (geometry waypoint only).
    expect(chuo.stations.find((s) => slug(s.stationId) === 'jr-east-yoyogi')?.serviceStops).toBe(
      false,
    );
  });

  it('re-derives traversal and matches the audit for every leg', () => {
    const auditLegs = [
      ...audit.corridorAudit.yamanoteLoop.registeredArc.legs,
      ...audit.corridorAudit.yamanoteLoop.eastHalfCandidatePathViaOtherLines.legs,
      ...audit.corridorAudit.chuoRapidShinjukuTokyo.chain.legs,
    ];
    for (const leg of [...yamanote.legs, ...chuo.legs]) {
      const match = auditLegs.find(
        (a) =>
          a.segmentId === leg.segmentId &&
          a.from === slug(leg.fromStationId) &&
          a.to === slug(leg.toStationId),
      );
      expect(match?.traversal, leg.segmentId).toBe(leg.traversal);
    }
  });

  it('samples the loop with wrap-around and double precision continuity', () => {
    const start = sampleCorridor(yamanote, 0);
    const wrapped = sampleCorridor(yamanote, yamanote.lengthM);
    expect(Math.hypot(start.x - wrapped.x, start.z - wrapped.z)).toBeLessThan(1e-6);
    const far = sampleCorridor(yamanote, 3 * yamanote.lengthM + 1234.5);
    const near = sampleCorridor(yamanote, 1234.5);
    expect(far.x).toBeCloseTo(near.x, 6);
    expect(far.z).toBeCloseTo(near.z, 6);
    expect(yamanote.arcSM).toBeInstanceOf(Float64Array);
    // Successive 1 m samples never jump more than ~1 m (no spike remains to teleport across).
    let previous = sampleCorridor(yamanote, 0);
    for (let s = 1; s <= yamanote.lengthM; s += 1) {
      const current = sampleCorridor(yamanote, s);
      expect(Math.hypot(current.x - previous.x, current.z - previous.z)).toBeLessThanOrEqual(
        1.000001,
      );
      previous = current;
    }
    // Open line clamps.
    expect(sampleCorridor(chuo, -50).arcSM).toBe(0);
    expect(sampleCorridor(chuo, chuo.lengthM + 50).arcSM).toBe(chuo.lengthM);
  });

  it('applies a schematic elevation sampler without claiming surveyed rail top', () => {
    const lifted = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations, {
      sampleSchematicElevationM: () => 12.5,
    });
    expect(lifted.points.every((p) => p.y === 12.5)).toBe(true);
    expect(lifted.honesty.railTopElevationM).toBeNull();
    expect(() =>
      buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations, {
        sampleSchematicElevationM: () => Number.NaN,
      }),
    ).toThrow(RangeError);
  });

  it('fails loudly on missing segments, stations or a broken chain', () => {
    expect(() =>
      buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments.slice(0, 10), kantoStations),
    ).toThrow(CorridorBuildError);
    expect(() => buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, [])).toThrow(
      /STATION_NOT_FOUND/,
    );
    const brokenPlan = {
      ...CHUO_RAPID_CORE_PLAN,
      legs: CHUO_RAPID_CORE_PLAN.legs.slice(1, 2).concat(CHUO_RAPID_CORE_PLAN.legs.slice(3)),
    };
    expect(() => buildCleanedCorridor(brokenPlan, segments, kantoStations)).toThrow(
      /LEG_DISCONNECTED/,
    );
  });

  it('builds the N700S vista corridor and reports its own (unaudited) spike honestly', () => {
    const vista = buildCleanedCorridor(TOKAIDO_SHINKANSEN_VISTA_PLAN, segments, kantoStations);
    expect(vista.cleanup.maxTurnDegAfter).toBeLessThan(150);
    expect(vista.honesty.coverageClaim).toMatch(/not covered by the fold audit/);
    expect(vista.lengthM).toBeGreaterThan(5_000);
  });

  it('copies the eight hub fly-to anchors verbatim from the audit JSON', () => {
    expect([...TOKYO_HUB_IDS].sort()).toEqual(audit.hubFlyToAnchors.hubs.map((h) => h.hub).sort());
    for (const h of audit.hubFlyToAnchors.hubs) {
      const anchor = TOKYO_HUB_FLY_TO_ANCHORS[h.hub as (typeof TOKYO_HUB_IDS)[number]];
      expect(anchor.stationId).toBe(h.stationId);
      expect(anchor.nameJa).toBe(h.nameJa);
      expect([anchor.lon, anchor.lat]).toEqual([h.lon, h.lat]);
      expect(anchor.epsg6677).toEqual(h.epsg6677);
      expect(anchor.railTopElevationM).toBeNull();
      const zone = wgs84ToZone9({ lon: h.lon, lat: h.lat });
      expect(zone.eastM).toBeCloseTo(h.epsg6677.eastM, 2);
      expect(zone.northM).toBeCloseTo(h.epsg6677.northM, 2);
    }
  });
});
