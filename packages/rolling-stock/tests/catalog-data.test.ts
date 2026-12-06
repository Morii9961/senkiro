import { Mesh, type MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildVehicleModel,
  disposeObject3DResources,
  FEATURED_VEHICLE_SERIES_IDS,
  getRollingStockById,
  getSeriesIdentification,
  getVehiclePhotos,
  IDENTIFICATION_FEATURE_KEYS,
  JR_223_225_CONTRAST,
  resolveVehicleChoices,
  SERIES_IDENTIFICATION,
  SERVICE_CANDIDATE_RULES,
  VEHICLE_PHOTOS,
} from '../src/index.ts';

function collectMeshNames(root: Mesh['parent']): Set<string> {
  const names = new Set<string>();
  root?.traverse((obj) => {
    if (obj instanceof Mesh && obj.name) {
      names.add(obj.name);
    }
  });
  return names;
}

describe('P3.5-W1-S5 S3 models, identification, photos and service-candidate boundaries', () => {
  it('builds distinct cab face mesh sets for JR West 223 and 225', () => {
    const built223 = buildVehicleModel('sk:vehicle:jp:jr-west-223', 'high');
    const built225 = buildVehicleModel('sk:vehicle:jp:jr-west-225', 'high');

    const names223 = collectMeshNames(built223.group);
    const names225 = collectMeshNames(built225.group);

    expect(names223.has('Face223_Panel')).toBe(true);
    expect(names223.has('Face223_Lamp_-1_0')).toBe(true);
    expect(names223.has('Face223_LineBlue')).toBe(true);
    expect([...names223].some((n) => n.startsWith('Face225_'))).toBe(false);

    expect(names225.has('Face225_Bulge')).toBe(true);
    expect(names225.has('Face225_MaskDip')).toBe(true);
    expect(names225.has('Face225_LampHousing_-1')).toBe(true);
    expect(names225.has('Face225_Post_-1')).toBe(true);
    expect([...names225].some((n) => n.startsWith('Face223_'))).toBe(false);

    disposeObject3DResources(built223.group);
    disposeObject3DResources(built225.group);
  });

  it('keeps 281 roof HVAC grey while keeping navy cap and skirt', () => {
    const item281 = getRollingStockById('sk:vehicle:jp:jr-west-281');
    expect(item281).not.toBeNull();
    expect(item281?.livery.roof).not.toBe(item281?.livery.accentPrimary);

    const built281 = buildVehicleModel('sk:vehicle:jp:jr-west-281', 'high');
    let hvacHex: string | null = null;
    let capHex: string | null = null;
    built281.group.traverse((obj) => {
      if (obj instanceof Mesh) {
        const mat = obj.material as MeshStandardMaterial;
        if (obj.name === 'HVAC_Streamlined') {
          hvacHex = `#${mat.color.getHexString()}`;
        } else if (obj.name === 'HarukaNavyCap') {
          capHex = `#${mat.color.getHexString()}`;
        }
      }
    });
    expect(hvacHex).toBe('#aeb6c0');
    expect(capHex).toBe('#1d3a78');
    expect(hvacHex).not.toBe(capHex);

    disposeObject3DResources(built281.group);
  });

  it('gives Kintetsu 80000 slim lamp strips and keeps LOD triangle counts strictly increasing', () => {
    const low = buildVehicleModel('sk:vehicle:jp:kintetsu-80000', 'low');
    const med = buildVehicleModel('sk:vehicle:jp:kintetsu-80000', 'medium');
    const high = buildVehicleModel('sk:vehicle:jp:kintetsu-80000', 'high');

    expect(med.triangles).toBeGreaterThan(low.triangles);
    expect(high.triangles).toBeGreaterThan(med.triangles);

    const highNames = collectMeshNames(high.group);
    expect(highNames.has('HinotoriLampStrip_L')).toBe(true);
    expect(highNames.has('HinotoriLampStrip_R')).toBe(true);
    expect(highNames.has('HinotoriTailStrip_L')).toBe(true);
    expect(highNames.has('HinotoriTailStrip_R')).toBe(true);

    disposeObject3DResources(low.group);
    disposeObject3DResources(med.group);
    disposeObject3DResources(high.group);
  });

  it('covers all six featured series with complete 6-row identification tables and 223/225 contrast', () => {
    expect(SERIES_IDENTIFICATION).toHaveLength(6);
    for (const seriesId of FEATURED_VEHICLE_SERIES_IDS) {
      const idEntry = getSeriesIdentification(seriesId);
      expect(idEntry).not.toBeNull();
      expect(idEntry?.features.map((f) => f.key)).toEqual([...IDENTIFICATION_FEATURE_KEYS]);
      expect(idEntry?.quickCue.zh).toBeTruthy();
      expect(idEntry?.quickCue.ja).toBeTruthy();
      expect(idEntry?.quickCue.en).toBeTruthy();
      for (const feature of idEntry?.features ?? []) {
        expect(feature.observed.zh).toBeTruthy();
        expect(feature.observed.ja).toBeTruthy();
        expect(feature.observed.en).toBeTruthy();
        expect(feature.basis.length).toBeGreaterThan(0);
      }
    }
    expect(JR_223_225_CONTRAST.length).toBeGreaterThanOrEqual(3);
  });

  it('includes complete Wikimedia Commons licensing, author, variant and modification metadata for all 6 photos', () => {
    expect(VEHICLE_PHOTOS).toHaveLength(6);
    for (const seriesId of FEATURED_VEHICLE_SERIES_IDS) {
      const photos = getVehiclePhotos(seriesId);
      expect(photos).toHaveLength(1);
      const photo = photos[0];
      expect(photo).toBeDefined();
      expect(photo?.platform).toBe('Wikimedia Commons');
      expect(photo?.author.length).toBeGreaterThan(0);
      expect(photo?.attribution).toContain(photo?.author ?? '');
      expect(photo?.attribution).toContain('Wikimedia Commons');
      expect(photo?.filePageUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(photo?.originalUrl).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
      expect(photo?.displayUrl).toMatch(
        /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//,
      );
      expect(photo?.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\//);
      expect(photo?.matchedVariant.zh).toBeTruthy();
      expect(photo?.matchedVariant.ja).toBeTruthy();
      expect(photo?.matchedVariant.en).toBeTruthy();
      expect(photo?.modification.zh).toBeTruthy();
      expect(photo?.modification.ja).toBeTruthy();
      expect(photo?.modification.en).toBeTruthy();
    }
  });

  it('keeps service candidates strictly separate from manual search results and reports evidence gaps', () => {
    const kankuWith281 = resolveVehicleChoices({
      serviceKey: 'jr-west:kanku-rapid',
      query: '281',
    });
    expect(kankuWith281.candidates.map((c) => c.seriesId)).toEqual([
      'sk:vehicle:jp:jr-west-223',
      'sk:vehicle:jp:jr-west-225',
    ]);
    expect(
      kankuWith281.candidates.every(
        (c) => c.inServiceCandidates && c.basis === 'service-candidate',
      ),
    ).toBe(true);
    expect(kankuWith281.searchResults).toEqual([
      {
        seriesId: 'sk:vehicle:jp:jr-west-281',
        basis: 'manual-search',
        inServiceCandidates: false,
        claimId: null,
      },
    ]);

    const kankuWith225 = resolveVehicleChoices({
      serviceKey: 'jr-west:kanku-rapid',
      query: '225',
    });
    expect(kankuWith225.searchResults).toEqual([
      {
        seriesId: 'sk:vehicle:jp:jr-west-225',
        basis: 'manual-search',
        inServiceCandidates: true,
        claimId: null,
      },
    ]);

    const haruka = resolveVehicleChoices({
      serviceId: 'sk:service:kansai:jr-west-haruka-forward',
    });
    expect(haruka.candidates.map((c) => c.seriesId)).toEqual(['sk:vehicle:jp:jr-west-281']);
    expect(haruka.externalCandidates).toHaveLength(1);
    expect(haruka.externalCandidates[0]?.seriesId).toBeNull();
    expect(haruka.externalCandidates[0]?.claimId).toBe('A-V05');
    expect(haruka.evidenceGap).not.toBeNull();

    for (const key of ['jr-west:airport-local', 'jr-west:direct-rapid'] as const) {
      const gapOnly = resolveVehicleChoices({ serviceKey: key });
      expect(gapOnly.candidates).toEqual([]);
      expect(gapOnly.evidenceGap?.zh).toContain('A-U01');
    }
    expect(SERVICE_CANDIDATE_RULES).toHaveLength(5);
  });
});
