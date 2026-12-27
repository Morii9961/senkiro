/** One routing rule for all hubs, checked on the published datasets. */
import type {
  FareZone,
  SkId,
  StationHubDataset,
  StationLink,
  StationPlace,
  StationRouteMode,
} from '@senkiro/contracts';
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
import { shinjukuStreets } from '../../data-stations/src/shinjuku-streets.ts';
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

/**
 * The hub with one more way between two places: a chain of step-free lifts up and down, in and out of
 * `zones`. It is longer than anything real, so only the rule on foreign areas can choose it.
 */
function withDetour(
  data: StationHubDataset,
  from: string,
  to: string,
  zones: readonly FareZone[],
): StationHubDataset {
  const hub = data.places[0]?.id.split(':')[2];
  const find = (slug: string) => {
    const found = data.places.find(({ id }) => id === `sk:place:${hub}:${slug}`);
    if (!found) {
      throw new Error(slug);
    }
    return found;
  };
  const start = find(from);
  const end = find(to);
  const ordinal = (place: StationPlace) =>
    data.levels.find(({ id }) => id === place.levelId)?.ordinal ?? Number.NaN;
  const other = data.levels.find(({ ordinal: value }) => value !== ordinal(start));
  const sample = data.links[0];
  if (!other || !sample) {
    throw new Error('A hub needs two floors and a link');
  }
  const chain: StationPlace[] = [start];
  for (const [index, fareZone] of zones.entries()) {
    // Two stops per zone, one on each floor: a lift between them, a gate or a walk to the next.
    const levels = index % 2 === 0 ? [start.levelId, other.id] : [other.id, start.levelId];
    for (const [stop, levelId] of levels.entries()) {
      chain.push({
        ...end,
        id: `sk:place:${hub}:test-detour-${index}-${stop}`,
        kind: 'concourse',
        levelId,
        fareZone,
      });
    }
  }
  chain.push(end);
  const links = chain.slice(1).map((place, index): StationLink => {
    const before = chain[index] ?? start;
    const { gateKind: _gate, ways: _ways, declaredSpan: _span, ...rest } = sample;
    const gate = before.fareZone !== place.fareZone;
    return {
      ...rest,
      id: `sk:link:${hub}:test-detour-${index}`,
      kind: gate ? 'gate' : ordinal(before) === ordinal(place) ? 'passage' : 'elevator',
      ...(gate ? { gateKind: 'ticket' as const } : {}),
      fromPlaceId: before.id,
      toPlaceId: place.id,
      direction: 'both',
      connection: 'verified',
      stepFree: true,
      hasSteps: false,
    };
  });
  return {
    ...data,
    places: [...data.places, ...chain.slice(1, -1)],
    links: [...data.links, ...links],
  };
}

describe('another company’s paid area comes last', () => {
  it.each(['standard', 'step_free'] as const)(
    'Shinjuku, JR South to East Exit, %s: only while the model has no streets',
    (mode) => {
      const ends = ['jr-south-exit', 'jr-east-exit'] as const;
      const streets = new Set(shinjukuStreets.links.map(({ id }) => id));
      const indoors = {
        ...shinjukuHubDataset,
        links: shinjukuHubDataset.links.filter(({ id }) => !streets.has(id)),
      };
      const borrowed = route(indoors, ...ends, mode);
      expect(borrowed.viaPaidAreas?.map(({ reason }) => reason)).toEqual(['only_way_in_model']);
      expect(borrowed.viaPaidAreas?.[0]).not.toHaveProperty('drawnWay');
      const round = route(shinjukuHubDataset, ...ends, mode);
      expect(round).not.toHaveProperty('viaPaidAreas');
      expect(round.gatePasses).toBe(0);
      // No source describes the pavement, so the way says so even with a lift on it.
      expect(round.unconfirmedStepFreeCount).toBeGreaterThan(0);
    },
  );

  it.each([
    ['east-exit-central', 'paid:seibu'],
    ['east-exit-south', 'paid:seibu'],
    ['west-exit-south', 'paid:tobu'],
  ] as const)(
    'Ikebukuro, JR to %s without steps: a drawn way, yet still the last choice',
    (exit, zone) => {
      const from = 'jr-east-platform-1-2';
      const borrowed = route(ikebukuroHubDataset, from, exit, 'step_free');
      expect(borrowed.viaPaidAreas).toMatchObject([
        {
          fareZone: zone,
          reason: 'drawn_on_operator_plan',
          drawnWay: { sourceIds: [expect.any(String)] },
        },
      ]);
      // In and out of JR East's own area: more gates, more floors and more steps, but no third company.
      const jr = 'paid:jr-east';
      const detour = withDetour(ikebukuroHubDataset, from, exit, [
        'unpaid',
        jr,
        'unpaid',
        jr,
        'unpaid',
        jr,
        'unpaid',
      ]);
      const round = route(detour, from, exit, 'step_free');
      expect(round).not.toHaveProperty('viaPaidAreas');
      expect(round.gatePasses).toBeGreaterThan(borrowed.gatePasses);
      expect(round.levelChanges).toBeGreaterThan(borrowed.levelChanges);
      expect(round.steps.length).toBeGreaterThan(borrowed.steps.length);
    },
  );
});

describe('streets around Shinjuku', () => {
  const slugs = (from: string, to: string, mode: StationRouteMode) =>
    route(shinjukuHubDataset, from, to, mode).steps.map(({ linkId }) => linkId.split(':').at(-1));

  it('climbs from the new-line concourse to the South Exit by stairs, or by lift and pavement', () => {
    const ends = ['keio-new-line-b1f-concourse', 'odakyu-south-exit'] as const;
    const walk = route(shinjukuHubDataset, ...ends, 'standard');
    expect(walk.gatePasses).toBe(0);
    const lift = slugs(...ends, 'step_free');
    expect(lift).toContain('koshu-kaido-slope');
    expect(lift.some((slug) => slug?.endsWith('-elevator'))).toBe(true);
    expect(
      route(shinjukuHubDataset, ...ends, 'step_free').unconfirmedStepFreeCount,
    ).toBeGreaterThan(0);
  });

  it('reaches Exit A1 of the Oedo Line by its lift', () => {
    const ends = ['jr-b1f-west-unpaid', 'toei-oedo-exit-a1'] as const;
    expect(slugs(...ends, 'step_free')).toContain('oedo-exit-a1-elevator');
    expect(route(shinjukuHubDataset, ...ends, 'step_free')).not.toHaveProperty('viaPaidAreas');
  });

  it('counts a slope that may have steps as a climb: no loop outside instead of the platform stairs', () => {
    expect(slugs('jr-b1f-east-west-free-passage', 'jr-2f-new-south-concourse', 'standard')).toEqual(
      expect.not.arrayContaining(['koshu-kaido-slope']),
    );
    const known = {
      ...shinjukuHubDataset,
      links: shinjukuHubDataset.links.map((link) =>
        link.id.endsWith(':koshu-kaido-slope') ? { ...link, hasSteps: false } : link,
      ),
    };
    const ends = ['jr-b1f-east-west-free-passage', 'jr-2f-new-south-concourse'] as const;
    expect(route(known, ...ends, 'standard').steps.map(({ linkId }) => linkId)).toContain(
      'sk:link:shinjuku:koshu-kaido-slope',
    );
  });
});
