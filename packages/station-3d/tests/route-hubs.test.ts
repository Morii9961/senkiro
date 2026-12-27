/** One routing rule for all hubs, checked on the published datasets. */
import type { SkId, StationHubDataset, StationRouteMode } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  hakataHubDataset,
  ikebukuroHubDataset,
  kyotoHubDataset,
  nambaHubDataset,
  shibuyaHubDataset,
  shinagawaHubDataset,
  shinjukuHubDataset,
  tokyoHubDataset,
  umedaHubDataset,
  yokohamaHubDataset,
} from '../../data-stations/src/index.ts';
import { buildIndoorGraph } from '../src/graph/build.ts';
import { routesFrom } from '../src/route/search.ts';

function route(data: StationHubDataset, from: string, to: string, mode: StationRouteMode) {
  const hub = data.places[0]?.id.split(':')[2];
  const id = (slug: string): SkId<'place'> => `sk:place:${hub}:${slug}`;
  const graph = buildIndoorGraph(data);
  const found = routesFrom(graph, id(from), mode).to(id(to));
  if (!found) {
    throw new Error(`${from} → ${to} not found`);
  }
  const zones = new Set(found.steps.map(({ toPlaceId }) => graph.nodes.get(toPlaceId)?.zone));
  return { ...found, zones };
}

describe('paid areas two companies share', () => {
  it.each([
    ['shinjuku', shinjukuHubDataset, 'paid:keio', ['keio', 'toei']],
    ['yokohama', yokohamaHubDataset, 'paid:tokyu', ['tokyu', 'yokohama-minatomirai']],
    ['namba', nambaHubDataset, 'paid:kintetsu', ['kintetsu', 'hanshin']],
    ['shibuya', shibuyaHubDataset, 'paid:tokyu', ['tokyu', 'tokyo-metro']],
  ] as const)('%s: %s belongs to both', (_hub, data, zone, companies) => {
    const operators = buildIndoorGraph(data).paidAreaOperators.get(zone);
    expect(operators?.map((id) => id.split(':').at(-1)).toSorted()).toEqual(companies.toSorted());
  });

  it('counts the Shinkansen gates at Hakata as JR Kyushu’s too', () => {
    const areas = buildIndoorGraph(hakataHubDataset).paidAreaOperators;
    expect(areas.get('paid:jr-west')).toHaveLength(2);
    expect(areas.get('paid:jr-west')).toEqual(
      expect.arrayContaining([...(areas.get('paid:jr-kyushu') ?? [])]),
    );
  });

  it('changes from the Keio New Line to the Oedo Line without calling either a third company', () => {
    const found = route(
      shinjukuHubDataset,
      'keio-new-line-shinjuku-4-5',
      'toei-oedo-shinjuku-6-7',
      'standard',
    );
    expect(found.gatePasses).toBe(1);
    expect(found).not.toHaveProperty('viaPaidAreas');
  });
});

describe('the first three hubs follow the same rule', () => {
  it('goes from Keio to Odakyu over the West Underground Plaza, not through JR East', () => {
    const found = route(shinjukuHubDataset, 'keio-shinjuku-3', 'odakyu-shinjuku-4-5', 'standard');
    expect(found.zones).not.toContain('paid:jr-east');
    expect(found.gatePasses).toBe(2);
  });

  it('takes the confirmed way from Kyoto platform 10 to the subway', () => {
    const found = route(kyotoHubDataset, 'jr-west-platform-10', 'subway-platform', 'step_free');
    expect(found).toMatchObject({ gatePasses: 2, levelChanges: 4, unconfirmedStepFreeCount: 0 });
  });

  it('rides two lifts between the Hanshin platforms in Umeda, but none more for fewer unknowns', () => {
    expect(route(umedaHubDataset, 'hs-1-2', 'hs-3-4', 'step_free')).toMatchObject({
      levelChanges: 2,
      unconfirmedStepFreeCount: 0,
    });
    // No confirmed way joins these JR platforms: the fewest floors decide.
    const jr = route(umedaHubDataset, 'jr-3-4', 'jr-5-6', 'step_free');
    expect(jr.levelChanges).toBe(2);
    expect(jr.unconfirmedStepFreeCount).toBeGreaterThan(0);
  });
});

describe('half-level steps, ramps and moving walkways', () => {
  it.each([
    ['tokyo', tokyoHubDataset],
    ['shibuya', shibuyaHubDataset],
    ['ikebukuro', ikebukuroHubDataset],
    ['shinagawa', shinagawaHubDataset],
  ] as const)('%s: a passage known to have steps says how it climbs', (_hub, data) => {
    const silent = data.links.filter(
      ({ kind, hasSteps, ways }) => kind === 'passage' && hasSteps === true && !ways?.length,
    );
    expect(silent.map(({ id }) => id)).toEqual([]);
  });

  it('counts a slope without a published gradient as unconfirmed, never as step-free', () => {
    const slopes = shibuyaHubDataset.links.filter(({ id }) => id.includes(':tokyu-slope-'));
    const vertical = slopes.filter(({ ways }) => ways);
    expect(vertical).toHaveLength(3);
    for (const { stepFree, hasSteps } of vertical) {
      expect([stepFree, hasSteps]).toEqual([null, false]);
    }
    const graph = buildIndoorGraph({
      ...shibuyaHubDataset,
      links: shibuyaHubDataset.links.filter(({ kind }) => kind !== 'elevator'),
    });
    const id = (slug: string): SkId<'place'> => `sk:place:shibuya:${slug}`;
    const down = routesFrom(graph, id('tokyu-b2f-west'), 'step_free').to(
      id('tokyu-slope-west-lower'),
    );
    expect(down).toMatchObject({ levelChanges: 1, unconfirmedStepFreeCount: 1 });
  });
});
