import type { RideSegment, SkId } from '@senkiro/contracts';
import {
  buildCleanedCorridor,
  CHUO_RAPID_CORE_PLAN,
  sampleCorridor,
  YAMANOTE_LOOP_PLAN,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { kantoSegmentsPart1 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-1.ts';
import { kantoSegmentsPart2 } from '../../data-kansai/src/kanto-preview/generated/kanto-segments-2.ts';
import { kantoStations } from '../../data-kansai/src/kanto-preview/generated/kanto-stations.ts';
import { computePresetSolarEphemeris } from '../src/lighting/solar-ephemeris.ts';
import {
  computeNightGlowGain,
  DEFAULT_NIGHT_GLOW_CURVE,
  FOOTPRINT_BLOOM_THRESHOLD,
  FootprintNightGlowLayer,
  footprintTierFor,
  tallyRideSegments,
} from '../src/sim/v2-camera-sim.ts';

const segments = [...kantoSegmentsPart1, ...kantoSegmentsPart2];
const yamanote = buildCleanedCorridor(YAMANOTE_LOOP_PLAN, segments, kantoStations);
const chuo = buildCleanedCorridor(CHUO_RAPID_CORE_PLAN, segments, kantoStations);

const seg = (slug: string) => `sk:segment:kanto:${slug}` as SkId<'segment'>;
const ride = (n: number) => `sk:ride:local:r${n}` as SkId<'ride'>;
const SHINJUKU_SHIN_OKUBO = seg('jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo');
const SHIBUYA_HARAJUKU = seg('jr-east-yamanote--jr-east-shibuya--jr-east-harajuku');
const YOYOGI_SHINJUKU = seg('jr-east-yamanote--jr-east-yoyogi--jr-east-shinjuku');
const OCHANOMIZU_YOTSUYA = seg('jr-east-chuo--jr-east-ochanomizu--jr-east-yotsuya');
const UMEDA = seg('hankyu-kobe--hankyu-osaka-umeda--hankyu-nakatsu');

/** Rows shaped exactly like journey-store `RideSegment`s. */
function rows(segmentId: SkId<'segment'>, rideCount: number, firstRide = 0): RideSegment[] {
  return Array.from({ length: rideCount }, (_, i) => ({
    rideId: ride(firstRide + i),
    segmentId,
    direction: 'forward' as const,
    operatingKm: null,
  }));
}

const ZERO = {
  geometries: 0,
  materials: 0,
  textures: 0,
  renderTargets: 0,
  timerQueries: 0,
  domListeners: 0,
  inFlightJobs: 0,
};

describe('V2-W1-S3 M3 · footprint tallies, tiers and night-glow gain', () => {
  it('counts distinct rides per segment from RideSegment-compatible rows', () => {
    const tally = tallyRideSegments([
      ...rows(SHIBUYA_HARAJUKU, 3),
      { rideId: ride(0), segmentId: SHIBUYA_HARAJUKU, direction: 'reverse' },
      { segmentId: SHINJUKU_SHIN_OKUBO },
      { segmentId: SHINJUKU_SHIN_OKUBO },
    ]);
    expect(tally.get(SHIBUYA_HARAJUKU)).toBe(3);
    expect(tally.get(SHINJUKU_SHIN_OKUBO)).toBe(2);
  });

  it('maps ride counts to four brightness tiers', () => {
    expect(footprintTierFor(0)).toBeNull();
    expect(footprintTierFor(1)?.tier).toBe(1);
    expect(footprintTierFor(4)?.tier).toBe(2);
    expect(footprintTierFor(5)?.tier).toBe(3);
    expect(footprintTierFor(42)?.tier).toBe(4);
  });

  it('brightens from noon through blue hour to night, monotonically', () => {
    const noon = computeNightGlowGain(computePresetSolarEphemeris('noon').altitudeDeg);
    const sunset = computeNightGlowGain(computePresetSolarEphemeris('sunset').altitudeDeg);
    const blue = computeNightGlowGain(computePresetSolarEphemeris('blue_hour').altitudeDeg);
    const night = computeNightGlowGain(computePresetSolarEphemeris('night').altitudeDeg);
    expect(noon).toBeCloseTo(DEFAULT_NIGHT_GLOW_CURVE.dayGain, 9);
    expect(night).toBeCloseTo(DEFAULT_NIGHT_GLOW_CURVE.nightGain, 9);
    expect(sunset).toBeGreaterThan(noon);
    expect(blue).toBeGreaterThan(sunset);
    expect(night).toBeGreaterThanOrEqual(blue);
    let previous = Number.POSITIVE_INFINITY;
    for (let alt = -30; alt <= 60; alt += 0.5) {
      const gain = computeNightGlowGain(alt);
      expect(gain).toBeLessThanOrEqual(previous + 1e-12);
      previous = gain;
    }
    expect(() => computeNightGlowGain(Number.NaN)).toThrow(RangeError);
  });
});

describe('V2-W1-S3 M3 · FootprintNightGlowLayer', () => {
  it('lights only ridden, mapped segments along the cleaned 3D corridor', () => {
    const layer = new FootprintNightGlowLayer([yamanote, chuo], { widthM: 14 });
    const result = layer.setRides([
      ...rows(SHINJUKU_SHIN_OKUBO, 3),
      ...rows(SHIBUYA_HARAJUKU, 12, 100),
      ...rows(OCHANOMIZU_YOTSUYA, 1, 200),
      ...rows(UMEDA, 2, 300),
    ]);
    expect([...result.added].sort()).toEqual(
      [SHINJUKU_SHIN_OKUBO, SHIBUYA_HARAJUKU, OCHANOMIZU_YOTSUYA].sort(),
    );
    expect(result.unmapped).toEqual([UMEDA]);
    expect(layer.root.children).toHaveLength(3);
    expect(layer.getSegmentState(SHIBUYA_HARAJUKU)?.tier.tier).toBe(4);
    expect(layer.getSegmentState(SHINJUKU_SHIN_OKUBO)?.tier.tier).toBe(2);
    expect(layer.getSegmentState(YOYOGI_SHINJUKU)).toBeNull(); // unridden stays dark
    // Shared Yoyogi–Shinjuku segment is indexed once across Yamanote + Chuo.
    expect(layer.mappedSegmentIds.filter((id) => id === YOYOGI_SHINJUKU)).toHaveLength(1);

    const mesh = layer.getSegmentMesh(SHIBUYA_HARAJUKU) as THREE.Mesh;
    const position = mesh.geometry.getAttribute('position');
    const edge = mesh.geometry.getAttribute('aEdge');
    const intensity = mesh.geometry.getAttribute('aIntensity');
    const leg = yamanote.legs.find((l) => l.segmentId === SHIBUYA_HARAJUKU);
    expect(leg).toBeDefined();
    // Ribbon hugs the cleaned centreline: each vertex pair straddles it at ±width/2.
    for (let v = 0; v < position.count; v += 2) {
      const lx = position.getX(v);
      const lz = position.getZ(v);
      const rx = position.getX(v + 1);
      const rz = position.getZ(v + 1);
      // Float32 buffers ~12 km from the frame origin keep ~1 mm resolution.
      expect(Math.hypot(lx - rx, lz - rz)).toBeCloseTo(14, 2);
      expect(edge.getX(v)).toBe(-1);
      expect(edge.getX(v + 1)).toBe(1);
      expect(position.getY(v)).toBeCloseTo(1.2, 5);
    }
    const first = sampleCorridor(yamanote, leg?.startArcSM ?? 0);
    expect(
      Math.hypot(
        (position.getX(0) + position.getX(1)) / 2 - first.x,
        (position.getZ(0) + position.getZ(1)) / 2 - first.z,
      ),
    ).toBeLessThan(0.01);
    expect(intensity.getX(0)).toBeCloseTo(1, 6);
    layer.dispose();
  });

  it('is HDR: above the bloom threshold at night, subdued below it at noon', () => {
    const layer = new FootprintNightGlowLayer([yamanote]);
    layer.setRides(rows(SHINJUKU_SHIN_OKUBO, 1));
    const material = layer.glowMaterial;
    expect(material.toneMapped).toBe(false);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.depthWrite).toBe(false);
    layer.setFromSolar(computePresetSolarEphemeris('night'));
    expect(layer.peakLuminance(SHINJUKU_SHIN_OKUBO)).toBeGreaterThan(FOOTPRINT_BLOOM_THRESHOLD);
    expect(material.uniforms.uNightGlowGain?.value).toBeCloseTo(3.2, 9);
    layer.setFromSolar(computePresetSolarEphemeris('noon'));
    expect(layer.peakLuminance(SHINJUKU_SHIN_OKUBO)).toBeLessThan(FOOTPRINT_BLOOM_THRESHOLD);
    expect(layer.peakLuminance(SHIBUYA_HARAJUKU)).toBe(0);
    layer.dispose();
  });

  it('updates dynamically: re-tiers in place and frees removed ribbons', () => {
    const layer = new FootprintNightGlowLayer([yamanote, chuo]);
    layer.setRides([...rows(SHINJUKU_SHIN_OKUBO, 1), ...rows(SHIBUYA_HARAJUKU, 1, 10)]);
    const mesh = layer.getSegmentMesh(SHINJUKU_SHIN_OKUBO) as THREE.Mesh;
    const attr = mesh.geometry.getAttribute('aIntensity') as THREE.BufferAttribute;
    const version = attr.version;
    let disposedGeometries = 0;
    layer.getSegmentMesh(SHIBUYA_HARAJUKU)?.geometry.addEventListener('dispose', () => {
      disposedGeometries += 1;
    });

    const result = layer.setTallies([{ segmentId: SHINJUKU_SHIN_OKUBO, rideCount: 6 }]);
    expect(result.updated).toEqual([SHINJUKU_SHIN_OKUBO]);
    expect(result.removed).toEqual([SHIBUYA_HARAJUKU]);
    expect(layer.getSegmentMesh(SHINJUKU_SHIN_OKUBO)).toBe(mesh); // same buffers, no realloc
    expect(attr.version).toBeGreaterThan(version);
    expect(attr.getX(0)).toBeCloseTo(0.85, 6);
    expect(disposedGeometries).toBe(1);
    expect(layer.getGpuCounts().geometries).toBe(1);
    expect(layer.root.children).toHaveLength(1);

    const same = layer.setTallies(new Map([[SHINJUKU_SHIN_OKUBO, 6]]));
    expect(same).toEqual({ added: [], removed: [], updated: [], unmapped: [] });
    expect(() => layer.setTallies([{ segmentId: SHINJUKU_SHIN_OKUBO, rideCount: -1 }])).toThrow(
      RangeError,
    );
    layer.dispose();
  });

  it('returns every GPU resource to zero across 10 create/update/dispose cycles', () => {
    const scene = new THREE.Scene();
    for (let cycle = 0; cycle < 10; cycle++) {
      const layer = new FootprintNightGlowLayer([yamanote, chuo]);
      scene.add(layer.root);
      let geometryDisposals = 0;
      let materialDisposals = 0;
      layer.glowMaterial.addEventListener('dispose', () => {
        materialDisposals += 1;
      });
      layer.setRides([...rows(SHINJUKU_SHIN_OKUBO, cycle + 1), ...rows(SHIBUYA_HARAJUKU, 2, 50)]);
      layer.setRides([...rows(OCHANOMIZU_YOTSUYA, 1), ...rows(SHIBUYA_HARAJUKU, 3, 50)]);
      for (const id of layer.litSegmentIds) {
        layer.getSegmentMesh(id)?.geometry.addEventListener('dispose', () => {
          geometryDisposals += 1;
        });
      }
      expect(layer.getGpuCounts().geometries).toBe(2);
      expect(layer.getGpuCounts().materials).toBe(1);
      layer.dispose();
      layer.dispose();
      expect(layer.getGpuCounts()).toEqual(ZERO);
      expect(geometryDisposals).toBe(2);
      expect(materialDisposals).toBe(1);
      expect(scene.children).toHaveLength(0);
      expect(layer.litSegmentIds).toHaveLength(0);
      expect(() => layer.setRides([])).toThrow(/disposed/);
    }
  });
});
