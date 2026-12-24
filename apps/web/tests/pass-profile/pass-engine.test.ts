import type { PassTripRequest, SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { describe, expect, it } from 'vitest';
import { entryOfRide } from '../../src/features/passes/AddRecords.tsx';
import { reasonText, requirementsText } from '../../src/features/passes/pass-reasons.ts';
import {
  familyCopy,
  issuerName,
  PASS_RULE_COPY,
} from '../../src/features/passes/pass-rule-copy.ts';
import { needsTrain, tripRequest } from '../../src/features/passes/trip-store.ts';
import { passEngine } from './engine.ts';
import { osakaToKyoto, station, trip } from './pass-trips.ts';

const LITE = 'sk:pass:jp:kansai-railway-pass-lite-2';
const JRP = 'sk:pass:jp:japan-rail-pass-ordinary-7';
const WIDE = 'sk:pass:jp:kansai-wide-area-pass-5';
const SUBWAY = 'sk:pass:jp:tokyo-subway-ticket-24h';

const lineOf = (ids: readonly SkId<'segment'>[]) =>
  new Set(
    ids.flatMap(
      (id) => kansaiTrackGraph.segments.find((item) => item.id === id)?.railLineIds ?? [],
    ),
  );

describe('pass catalogue', () => {
  it('has a name, an issuer and every term in Chinese and Japanese', async () => {
    const passes = await passEngine.catalogue();
    expect(passes).toHaveLength(17);
    for (const pass of passes) {
      for (const lang of ['zh-CN', 'ja', 'en'] as const) {
        expect(familyCopy(pass.familyId, lang)?.name).toBeTruthy();
        expect(issuerName(pass.issuerOperatorId, lang)).not.toMatch(/^sk:/);
      }
      const rules = [
        ...pass.clauses.map(({ ruleId }) => ruleId),
        ...(pass.requirements ?? []).flat().map(({ citation }) => citation.ruleId),
      ];
      expect(rules.filter((ruleId) => PASS_RULE_COPY[ruleId] === undefined)).toEqual([]);
      expect(pass.sources.length).toBeGreaterThan(0);
    }
  });

  it('keeps the engine’s sentence where there is no translation', () => {
    expect(reasonText('Something new.', 'ja')).toEqual({
      text: expect.any(String),
      original: 'Something new.',
    });
    expect(reasonText('The pass is not valid on 新快速.', 'zh-CN').text).toBe(
      '通票不能乘坐「新快速」。',
    );
    expect(requirementsText([], 'en')).toBe('');
  });
});

describe('pass coverage of the map', () => {
  it('puts every section in exactly one class', async () => {
    for (const passId of [LITE, JRP, WIDE, SUBWAY] as const) {
      const coverage = await passEngine.coverage('kansai', passId);
      const all = Object.values(coverage).flat();
      expect(all).toHaveLength(kansaiTrackGraph.segments.length);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('separates trains that need a ticket of their own from plain coverage', async () => {
    const jrp = await passEngine.coverage('kansai', JRP);
    expect([...lineOf(jrp.supplement)].sort()).toEqual([
      'sk:line:kansai:jr-central-tokaido-shinkansen',
      'sk:line:kansai:jr-west-sanyo-shinkansen',
    ]);
    const subway = await passEngine.coverage('kansai', SUBWAY);
    expect(subway.covered).toEqual([]);
    expect((await passEngine.coverage('kanto', SUBWAY)).covered.length).toBeGreaterThan(200);
  });

  it('leaves sections unverified that the published map does not settle', async () => {
    const wide = await passEngine.coverage('kansai', WIDE);
    expect(wide.unverified.length).toBeGreaterThan(0);
    // The line is covered elsewhere: it must not be painted as a whole.
    const covered = lineOf(wide.covered);
    expect([...lineOf(wide.unverified)].some((id) => covered.has(id))).toBe(true);
  });
});

describe('break-even comparison', () => {
  const compare = async (request: PassTripRequest) =>
    (await passEngine.compare(request)).comparison;

  it('never turns an unknown price into zero or a verdict', async () => {
    const entries = [await osakaToKyoto('2026-12-24')];
    const adult = await compare(trip(entries, [JRP]));
    expect(adult.options[0]?.cost.totalAmountYen).toBeNull();
    expect(adult.options[0]?.savingYen).toBeNull();
    const child = await compare({
      ...trip(entries, [LITE]),
      traveller: { category: 'child', statements: {} },
    });
    expect(child.singleTickets.totalAmountYen).toBeNull();
    expect(child.options[0]?.cost.items[0]?.amountYen).toBeNull();
    expect(child.options[0]?.savingYen).toBeNull();
  });

  it('prices the Japan Rail Pass once the channel is known', async () => {
    const entries = [await osakaToKyoto('2026-12-24')];
    const [online, agent] = await Promise.all(
      (['official_online', 'overseas_agent'] as const).map((channel) =>
        compare({ ...trip(entries, [JRP]), purchase: { date: '2026-12-23', channel } }),
      ),
    );
    expect(online?.options[0]?.cost.totalAmountYen).toBe(50_000);
    expect(agent?.options[0]?.cost.totalAmountYen).toBe(53_000);
  });

  it('names the ends of each section', async () => {
    const { sectionEnds } = await passEngine.compare(
      trip([await osakaToKyoto('2026-12-24')], [WIDE]),
    );
    expect(sectionEnds[WIDE]).toEqual([
      { from: station('jr-west-osaka'), to: station('jr-west-kyoto') },
    ]);
  });
});

describe('rides from the log', () => {
  it('asks for the train when several kinds fit, and compares nothing until then', async () => {
    const [ride] = (await osakaToKyoto('2026-12-24')).rides;
    if (ride === undefined) {
      throw new Error('no ride');
    }
    const [trains = []] = await passEngine.rideServices([ride], '2026-12-24');
    const categories = trains.map(({ serviceCategory }) => serviceCategory);
    expect(categories).toContain('新快速');
    expect(new Set(categories).size).toBe(categories.length);
    const record = {
      id: 'sk:ride:local:one',
      travelDate: '2026-12-24',
      originStationId: ride.boardStationId,
      destinationStationId: ride.alightStationId,
      segmentIds: ride.segmentIds,
      lineId: null,
    } as unknown as Parameters<typeof entryOfRide>[0];
    const entry = entryOfRide(record, trains, kansaiTrackGraph);
    if (entry === null) {
      throw new Error('no entry');
    }
    const saved = { ...entry, id: 'e' };
    expect(needsTrain(saved)).toBe(true);
    const conditions = {
      purchaseDate: null,
      channel: null,
      category: 'adult',
      statements: {},
    } as const;
    expect(tripRequest({ entries: [saved], conditions }, [WIDE], '2026-12-23')).toBeNull();
    expect(entryOfRide(record, [], kansaiTrackGraph)).toBeNull();
  });
});

describe('routes for a preference', () => {
  const query = async () =>
    (await import('./pass-trips.ts')).routeQuery('jr-west-osaka', 'jr-west-kyoto', '2026-12-24');

  it('says what is paid on top of the pass', async () => {
    const covered = await passEngine.plan(await query(), { kind: 'pass', passId: WIDE });
    expect(covered.verdicts[0]).toMatchObject({ status: 'covered', extraYen: 0 });
    const outside = await passEngine.plan(await query(), { kind: 'pass', passId: LITE });
    expect(outside.verdicts[0]).toMatchObject({ status: 'extra', extraYen: 580 });
    expect(outside.verdicts.map(({ itineraryId }) => itineraryId)).toEqual(
      outside.result.itineraries.map(({ id }) => id),
    );
  });

  it('does not offer a pass on a day it cannot be used', async () => {
    const plan = await passEngine.plan(
      { ...(await query()), time: { kind: 'any_time', date: '2026-11-02' } },
      { kind: 'pass', passId: 'sk:pass:jp:seishun-18-ticket-5' },
    );
    expect(plan.verdicts[0]?.status).toBe('outside');
  });
});
