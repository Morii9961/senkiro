import { describe, expect, it } from 'vitest';

import evidence from '../../../docs/3d-research/shinjuku-anchor-control-points.json';
import { shinjukuHubDataset } from '../../data-stations/src/shinjuku.ts';
import {
  compileShinjukuCorridor,
  createShinjukuAnchorMap,
  createShinjukuCorridorStops,
} from '../src/index.ts';

const bridge = createShinjukuAnchorMap(evidence, shinjukuHubDataset);
const { arrival } = createShinjukuCorridorStops(240, 1100);
const { track } = compileShinjukuCorridor(evidence);

describe('Shinjuku world and schematic anchor bridge', () => {
  it('keeps the two sides of the island distinct and only connects the corridor to 14', () => {
    const fourteen = bridge.platformTarget('14');
    const thirteen = bridge.platformTarget('13');
    if (!fourteen || !thirteen) {
      throw new Error('station graph no longer defines both platform tracks');
    }
    expect(fourteen).toMatchObject({ placeId: arrival.placeId, trackNumber: '14', side: 'z+' });
    expect(thirteen).toMatchObject({ placeId: arrival.placeId, trackNumber: '13', side: 'z-' });
    const world = bridge.platformWorld(fourteen, track, arrival);
    if (!world) {
      throw new Error('verified semantic endpoint is missing');
    }
    expect(bridge.platformFromWorld(world, track, arrival, 0.02)).toEqual(fourteen);
    expect(bridge.platformWorld(thirteen, track, arrival)).toBeNull();
    expect(
      bridge.platformFromWorld(world, track, { ...arrival, trackNumber: '13' }, 0.02),
    ).toBeNull();
    expect(bridge.platformFromWorld({ ...world, x: world.x + 1 }, track, arrival, 0.02)).toBeNull();
  });

  it('validates street anchors and keeps W0 residuals diagnostic only', () => {
    const east = {
      hub: 'shinjuku',
      levelId: 'sk:level:shinjuku:jr-east-shinjuku-1f',
      placeId: 'sk:place:shinjuku:jr-east-exit',
    } as const;
    const southeast = { ...east, placeId: 'sk:place:shinjuku:jr-southeast-street' } as const;
    expect(bridge.worldFromExit(east)?.stepFree).toBe(false);
    expect(bridge.worldFromExit(east, true)).toBeNull();
    const exit = bridge.worldFromExit(southeast, true);
    if (!exit) {
      throw new Error('southeast exit control does not match the station graph');
    }
    expect(bridge.exitFromWorld(exit.world, 0.01, true)?.target).toEqual(southeast);
    expect(exit.requires2fRouteVia).toBe('sk:link:shinjuku:jr-elevator-m');
    expect(exit.worldHeightKind).toBe('ground_dem');
    expect(bridge.exitFromWorld({ ...exit.world, y: 0 }, 0.01)).toBeNull();
    const cp1 = bridge.residuals.find(({ id }) => id === 'CP1_EastExit');
    expect(cp1?.schematicResidualUnits).toBe(0);
    const check = bridge.residuals.find(({ id }) => id === 'CHK1_SoutheastExit');
    expect(check?.affineResidualUnits).toBeCloseTo(1.52, 1);
    const stress = bridge.residuals.find(({ id }) => id === 'STRESS_SeibuShinjuku');
    expect(stress?.affineResidualUnits).toBeGreaterThan(60);
    const movedEvidence = structuredClone(evidence);
    const candidate = movedEvidence.indoorLinksAndStreetExits.verifiedStreetExitCandidates[0];
    if (candidate) {
      candidate.worldLonLat = [139.701, 35.6913];
    }
    expect(
      createShinjukuAnchorMap(movedEvidence, shinjukuHubDataset).worldFromExit(east),
    ).toBeNull();
  });

  it('allows only verified elevator L on the north concourse route and blocks mall auto-links', () => {
    const stepFree = bridge.northConcourseLinks.filter(({ stepFree }) => stepFree);
    expect(stepFree).toEqual([
      {
        id: 'sk:link:shinjuku:jr-elevator-l',
        kind: 'elevator',
        stepFree: true,
        boarding: { carNumber: 4, doorNumber: 2 },
      },
    ]);
    expect(
      bridge.northConcourseLinks
        .filter(({ kind }) => kind !== 'elevator')
        .every(({ stepFree }) => !stepFree),
    ).toBe(true);
    expect(bridge.isExcludedPlace('sk:place:shinjuku:west-exit-underground-plaza')).toBe(true);
    expect(bridge.isExcludedPlace('sk:place:shinjuku:subnade-underground-mall')).toBe(true);
    const changedLinks = shinjukuHubDataset.links.map((link) =>
      link.kind === 'elevator' ? { ...link, stepFree: null } : link,
    );
    expect(
      createShinjukuAnchorMap(evidence, {
        ...shinjukuHubDataset,
        links: changedLinks,
      }).northConcourseLinks.every(({ stepFree }) => !stepFree),
    ).toBe(true);
  });
});
