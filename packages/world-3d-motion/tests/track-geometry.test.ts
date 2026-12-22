import { type BufferGeometry, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildSmoothTrack,
  buildTrackCorridor,
  createTrackSample,
  NARROW_GAUGE_M,
  RAIL_HEIGHT_M,
  railCentreOffsetM,
  type SmoothTrack,
  TRACK_MATERIAL_SLOTS,
  type TrackCorridor,
  TrackCorridorBuildError,
  type TrackMaterialSlot,
} from '../src/index.ts';
import { allCityCorridors, straightArcStraight } from './helpers.ts';

/** Test-only flat materials; production binds the renderer's PBR sets to these slots. */
function materials(): Record<TrackMaterialSlot, MeshStandardMaterial> {
  return Object.fromEntries(
    TRACK_MATERIAL_SLOTS.map((slot) => [slot, new MeshStandardMaterial({ name: slot })]),
  ) as Record<TrackMaterialSlot, MeshStandardMaterial>;
}

/** Track-relative (lateral u, vertical v) of every vertex, using the chainage stored in uv.y. */
function trackRelative(track: SmoothTrack, corridor: TrackCorridor, geometry: BufferGeometry) {
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const s = createTrackSample();
  const out: Array<{ u: number; v: number; chainage: number }> = [];
  for (let i = 0; i < pos.count; i += 1) {
    const chainage = uv.getY(i);
    track.sample(chainage, s);
    const x = pos.getX(i) + corridor.origin.x - s.x;
    const y = pos.getY(i) + corridor.origin.y - s.y;
    const z = pos.getZ(i) + corridor.origin.z - s.z;
    out.push({ u: x * -s.hz + z * s.hx, v: y, chainage });
  }
  return out;
}

describe('swept track corridor', () => {
  const track = buildSmoothTrack(straightArcStraight(300, 1.0, 500, 500, 5, 12));
  const corridor = buildTrackCorridor(track, { materials: materials() });

  it('lays 1,067 mm gauge I-section rails with the head on the rail-top line', () => {
    expect(railCentreOffsetM()).toBeCloseTo(0.566, 12);
    const rel = trackRelative(track, corridor, corridor.rails.geometry);
    const head = rel.filter((p) => p.v > -0.03);
    const innerFace = Math.min(...head.map((p) => Math.abs(p.u)));
    // Float32 vertex/UV storage over a 1.3 km corridor: sub-0.1 mm.
    expect(Math.abs(2 * innerFace - NARROW_GAUGE_M)).toBeLessThan(1e-4);
    expect(Math.max(...rel.map((p) => p.v))).toBeCloseTo(0, 4);
    expect(Math.min(...rel.map((p) => p.v))).toBeCloseTo(-RAIL_HEIGHT_M, 4);
    // Both rails, symmetric about the centreline.
    expect(rel.some((p) => p.u > 0.5)).toBe(true);
    expect(rel.some((p) => p.u < -0.5)).toBe(true);
  });

  it('keeps every layer to one draw call (merged meshes and InstancedMesh)', () => {
    expect(corridor.group.children.map((c) => c.name).sort()).toEqual([
      'catenary-beams',
      'catenary-droppers',
      'catenary-poles',
      'catenary-wires',
      'track-ballast',
      'track-fasteners',
      'track-rails',
      'track-sleepers',
    ]);
    expect(corridor.stats.drawCalls).toBe(8);
    expect(corridor.stats.sleeperCount).toBe(Math.floor(track.lengthM / 0.625));
    expect(corridor.fasteners.count).toBe(4 * corridor.stats.sleeperCount);
    const short = buildTrackCorridor(track, { materials: materials(), toM: 300 });
    expect(short.stats.drawCalls).toBe(corridor.stats.drawCalls);
    expect(corridor.stats.instances).toBeGreaterThan(5 * corridor.stats.sleeperCount);
  });

  it('sweeps the ballast bed without creases and with metre UVs', () => {
    const g = corridor.ballast.geometry;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))).toBe(true);
    }
    const rel = trackRelative(track, corridor, g);
    // The flat top carries straight-up normals along the whole length (level track, no cant).
    for (let i = 0; i < rel.length; i += 1) {
      const p = rel[i] as (typeof rel)[number];
      if (Math.abs(p.u) < 1.5 && Math.abs(p.v + 0.2) < 1e-4) {
        expect(nor.getY(i)).toBeCloseTo(1, 9);
      }
    }
    // Sloped 3D sides reach down to the formation.
    expect(Math.min(...rel.map((p) => p.v))).toBeCloseTo(-0.583, 4);
    expect(Math.max(...rel.map((p) => Math.abs(p.u)))).toBeGreaterThan(2.2);
    // UV v is chainage in metres.
    expect(g.getAttribute('uv').getY(pos.count - 1)).toBeCloseTo(track.lengthM, 3);
  });

  it('hangs a 5.18 m contact wire with stagger, parabolic messenger and droppers', () => {
    const cat = corridor.catenary;
    expect(cat).not.toBeNull();
    if (!cat) {
      return;
    }
    const s = createTrackSample();
    cat.masts.forEach((mast, i) => {
      track.sample(mast.chainageM, s);
      expect(mast.contactSupport.y - s.y).toBeCloseTo(5.18, 9);
      expect(mast.messengerSupport.y - mast.contactSupport.y).toBeCloseTo(0.96, 9);
      expect(Math.abs(mast.staggerM)).toBe(0.2);
      if (i > 0) {
        expect(Math.sign(mast.staggerM)).toBe(-Math.sign(cat.masts[i - 1]?.staggerM ?? 0));
      }
    });
    for (let i = 1; i < cat.masts.length - 1; i += 1) {
      const span = (cat.masts[i]?.chainageM ?? 0) - (cat.masts[i - 1]?.chainageM ?? 0);
      expect(span).toBeLessThanOrEqual(50 + 1e-9);
      expect(span).toBeGreaterThanOrEqual(20 - 1e-9);
    }
    // On the R = 300 m arc spans shorten so chords stay within 0.25 m of the track.
    const arcSpans = cat.masts
      .slice(1)
      .map((m, i) => ({ s: m.chainageM, span: m.chainageM - (cat.masts[i]?.chainageM ?? 0) }))
      .filter((x) => x.s > 560 && x.s < 760);
    expect(arcSpans.length).toBeGreaterThan(2);
    for (const x of arcSpans) {
      expect(x.span).toBeLessThanOrEqual(Math.sqrt(8 * 300 * 0.25) * 1.05);
    }
    expect(cat.droppers.count).toBeGreaterThan(cat.masts.length * 3);
    expect(cat.poles.count).toBe(cat.masts.length * 2);
    expect(cat.beams.count).toBe(cat.masts.length);
  });

  it('builds sourced viaduct spans with parapets and terrain-founded piers', () => {
    const spans = [{ kind: 'viaduct' as const, fromM: 100, toM: 400, sourceId: 'osm:way/fixture' }];
    expect(() => buildTrackCorridor(track, { materials: materials(), structures: spans })).toThrow(
      /MISSING_GROUND/,
    );
    expect(() =>
      buildTrackCorridor(track, {
        materials: materials(),
        structures: [{ ...spans[0], sourceId: ' ' } as (typeof spans)[number]],
        piers: false,
      }),
    ).toThrow(TrackCorridorBuildError);
    const viaduct = buildTrackCorridor(track, {
      materials: materials(),
      structures: spans,
      ground: { heightAt: () => 12 - 9 },
    });
    expect(viaduct.viaduct?.piers?.count).toBe(Math.ceil((400 - 100 - 12) / 24));
    expect(viaduct.stats.drawCalls).toBe(11);
    const rel = trackRelative(track, viaduct, viaduct.viaduct?.parapets.geometry as BufferGeometry);
    expect(Math.max(...rel.map((p) => p.v))).toBeCloseTo(-0.6 + 1.5, 4);
  });

  it('never substitutes a placeholder material', () => {
    const noBallast: Partial<Record<TrackMaterialSlot, MeshStandardMaterial>> = materials();
    delete noBallast.ballast;
    expect(() => buildTrackCorridor(track, { materials: noBallast })).toThrow(/gravel_ballast/);
    const noWire: Partial<Record<TrackMaterialSlot, MeshStandardMaterial>> = materials();
    delete noWire.catenary_wire;
    delete noWire.catenary_steel;
    expect(() => buildTrackCorridor(track, { materials: noWire })).toThrow(/MISSING_MATERIAL/);
    const bare = buildTrackCorridor(track, { materials: noWire, catenary: false });
    expect(bare.catenary).toBeNull();
    expect(bare.stats.drawCalls).toBe(4);
  });

  it('builds corridors for every built-in city through the same code', () => {
    for (const { track: cityTrack } of allCityCorridors()) {
      const c = buildTrackCorridor(cityTrack, { materials: materials() });
      expect(c.stats.drawCalls).toBe(8);
      const box = c.rails.geometry.boundingBox;
      expect(box && Number.isFinite(box.min.x + box.max.z)).toBe(true);
      expect(c.group.position.equals(new Vector3().copy(c.origin))).toBe(true);
      c.dispose();
    }
  });
});
