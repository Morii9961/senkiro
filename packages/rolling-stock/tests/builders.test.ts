import { describe, expect, it } from 'vitest';
import {
  buildVehicleModel,
  disposeObject3DResources,
  FEATURED_VEHICLE_SERIES_IDS,
  ROLLING_STOCK_CATALOG,
} from '../src/index.ts';

describe('S1 parametric 3-tier LOD vehicle builders', () => {
  it('builds all 6 featured series with strictly increasing triangles from low -> medium -> high', () => {
    for (const seriesId of FEATURED_VEHICLE_SERIES_IDS) {
      const low = buildVehicleModel(seriesId, 'low');
      const med = buildVehicleModel(seriesId, 'medium');
      const high = buildVehicleModel(seriesId, 'high');

      expect(low.triangles).toBeGreaterThan(20);
      expect(med.triangles).toBeGreaterThan(low.triangles);
      expect(high.triangles).toBeGreaterThan(med.triangles);
      expect(high.boundingBox.isEmpty()).toBe(false);

      disposeObject3DResources(low.group);
      disposeObject3DResources(med.group);
      disposeObject3DResources(high.group);
    }
  });

  it('builds all 18 deduplicated catalog series (including 12 archived Lab A/B models)', () => {
    for (const item of ROLLING_STOCK_CATALOG) {
      const low = buildVehicleModel(item.id, 'low');
      const high = buildVehicleModel(item.id, 'high');
      expect(high.triangles).toBeGreaterThan(low.triangles);
      expect(high.meshCount).toBeGreaterThan(low.meshCount);
      disposeObject3DResources(low.group);
      disposeObject3DResources(high.group);
    }
  });

  it('reflects real third-rail vs pantograph distinction', () => {
    const ginza = buildVehicleModel('sk:vehicle:jp:tokyo-metro-1000', 'high');
    const midosuji = buildVehicleModel('sk:vehicle:jp:osaka-metro-30000', 'high');
    const haruka = buildVehicleModel('sk:vehicle:jp:jr-west-281', 'high');

    const hasPanto = (root: typeof ginza.group) => {
      let found = false;
      root.traverse((obj) => {
        if (obj.name.startsWith('Pantograph')) {
          found = true;
        }
      });
      return found;
    };

    expect(hasPanto(ginza.group)).toBe(false);
    expect(hasPanto(midosuji.group)).toBe(false);
    expect(hasPanto(haruka.group)).toBe(true);

    disposeObject3DResources(ginza.group);
    disposeObject3DResources(midosuji.group);
    disposeObject3DResources(haruka.group);
  });
});
