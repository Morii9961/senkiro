/**
 * Pass calculations that run in `workers/route.worker.ts`: the catalogue, the break-even
 * comparison, the coverage of a whole network and routes for a preference. Nothing here
 * decides what a pass covers; every verdict comes from `@senkiro/fare-engine/passes`.
 */
import type {
  AppRegion,
  ItineraryFareRide,
  PassComparison,
  PassCoverageRule,
  PassCoverageStatus,
  PassOption,
  PassProductDetail,
  PassTripRequest,
  RouteItinerary,
  RoutePlanResult,
  RouteQuery,
  ServicePattern,
  SkId,
  SourceRecord,
  TrackGraph,
  TrackSegment,
} from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { calculateItineraryFare, type ItineraryFareContext } from '@senkiro/fare-engine';
import {
  createKansaiItineraryFareContext,
  kansaiFareProductsForDate,
} from '@senkiro/fare-engine/packs/kansai';
import {
  comparePassTrip,
  PASS_DEFINITIONS,
  PASS_SOURCES,
  type PassDefinition,
  type PassTripContext,
  quoteSectionsWith,
  ticketsFromItineraryFare,
} from '@senkiro/fare-engine/passes';
import {
  buildRouteNetwork,
  hubTransferProfiles,
  type LuggageEffort,
  luggageEffort,
  planRoute,
  type RouteNetwork,
} from '@senkiro/route-engine';

export type PassId = SkId<'pass'>;
export type SegmentId = SkId<'segment'>;
type StationId = SkId<'station'>;

export const PASS_CLAUSE_ROLES = ['area', 'trains', 'charges', 'validity', 'purchase'] as const;
export type PassClauseRole = (typeof PASS_CLAUSE_ROLES)[number] | 'through' | 'open';

/** One published term, with the engine's English sentence. */
export interface PassSheetClause {
  role: PassClauseRole;
  ruleId: string;
  articleRef: string;
  officialUrl: string;
  summary: string;
}

/** A product as the pages show it, without the long coverage tables. */
export interface PassSheet
  extends Omit<PassProductDetail, 'coveredSegmentIds' | 'coveredLineIds' | 'coverageRules'> {
  clauses: PassSheetClause[];
  /** Train categories that need another ticket together with the pass. */
  extraTrains: {
    categories: string[];
    supplement: Extract<PassCoverageRule, { kind: 'train_supplement' }>['supplement'];
    officialUrl: string;
  }[];
  sources: SourceRecord[];
}

export interface PassComparisonView {
  comparison: PassComparison;
  /** End stations of each section, in the order of `PassOption.sections`. */
  sectionEnds: Record<PassId, ({ from: StationId; to: StationId } | null)[]>;
}

/** How the map draws a section of track. */
export type PassMapClass =
  | 'covered'
  /** Covered, but some trains on it need another ticket. */
  | 'supplement'
  /** Another railway's section: only for a ride through between the listed stations. */
  | 'conditional'
  | 'separate'
  | 'unverified';

export type PassMapCoverage = Record<PassMapClass, SegmentId[]>;

/** A train that a saved ride may have been, from the published services. */
export interface RideService {
  servicePatternId: SkId<'service'>;
  serviceCategory: string;
  throughServiceId: SkId<'through'> | null;
  /** The charge ticket that the train cannot be ridden without, if any. */
  surcharges: ItineraryFareRide['surcharges'];
}

export type RidePath = Pick<ItineraryFareRide, 'boardStationId' | 'alightStationId' | 'segmentIds'>;

/** What one itinerary costs a traveller who already holds the pass. */
type SectionEnds = ({ from: StationId; to: StationId } | null)[];

export interface PassRouteVerdict {
  itineraryId: string;
  /**
   * `outside` when the pass cannot be used on the date at all; `extra` when something is paid on
   * top, also when nothing is covered.
   */
  status: 'covered' | 'extra' | 'unverified' | 'outside';
  /** Paid on top of the pass; `null` when it is not known. */
  extraYen: number | null;
  sections: PassOption['sections'];
  /** Where each of the sections begins and ends, if that is known. */
  sectionEnds: SectionEnds;
}

export type PlanPreference = { kind: 'luggage' } | { kind: 'pass'; passId: PassId };

export interface PassPlan {
  result: RoutePlanResult;
  /** For a pass, in the order of the itineraries; empty for luggage. */
  verdicts: PassRouteVerdict[];
  /** For luggage, in the order of the itineraries; empty for a pass. */
  efforts: LuggageEffort[];
}

export interface PassService {
  catalogue(): Promise<PassSheet[]>;
  compare(request: PassTripRequest): Promise<PassComparisonView>;
  coverage(region: AppRegion, passId: PassId): Promise<PassMapCoverage>;
  rideServices(rides: readonly RidePath[], date: string): Promise<RideService[][]>;
  plan(query: RouteQuery, preference: PlanPreference): Promise<PassPlan>;
}

interface RegionTrack {
  graph: TrackGraph;
  index: TrackGraphIndex;
  patterns: readonly ServicePattern[];
}

interface KansaiData extends RegionTrack {
  fares: ItineraryFareContext;
  network(): RouteNetwork;
}

const ANY_DAY = '2026-12-01';

function definitionOf(passId: PassId): PassDefinition {
  const definition = PASS_DEFINITIONS.find(({ product }) => product.id === passId);
  if (definition === undefined) {
    throw new RangeError(`Unknown pass ${passId}`);
  }
  return definition;
}

function sheetOf({ product, terms }: PassDefinition): PassSheet {
  const { coveredSegmentIds: _segments, coveredLineIds: _lines, coverageRules, ...rest } = product;
  const clauses: PassSheetClause[] = [
    ...PASS_CLAUSE_ROLES.map((role) => ({ role, ...terms[role] })),
    ...terms.corridors.map(({ clause }) => ({ role: 'through' as const, ...clause })),
    ...terms.expressSections.map(({ clause }) => ({ role: 'trains' as const, ...clause })),
    ...terms.open.map(({ clause }) => ({ role: 'open' as const, ...clause })),
  ];
  return {
    ...rest,
    clauses: clauses.filter(
      (clause, index) =>
        clauses.findIndex(
          ({ role, ruleId }) => role === clause.role && ruleId === clause.ruleId,
        ) === index,
    ),
    extraTrains: coverageRules.flatMap((rule) =>
      rule.kind === 'train_supplement'
        ? [
            {
              categories: rule.trainCategories,
              supplement: rule.supplement,
              officialUrl: rule.citation.officialUrl,
            },
          ]
        : [],
    ),
    sources: Object.values(PASS_SOURCES).filter(({ id }) =>
      product.provenance.sourceIds.includes(id),
    ),
  };
}

/** The same terms without dates, so that a map or a route search asks about the area only. */
function undated({ product, terms }: PassDefinition): PassDefinition {
  return {
    terms: { ...terms, dayRule: 'midnight', startLimits: {} },
    product: {
      ...product,
      validity: { kind: 'consecutive_days', days: 1 },
      validityDays: 1,
      usagePeriods: null,
      salesPeriods: null,
    },
  };
}

function tripOf(
  passIds: PassId[],
  date: string,
  rides: ItineraryFareRide[],
  journeyId = 'j',
): PassTripRequest {
  return {
    traveller: { category: 'adult', statements: {} },
    purchase: { date, channel: null },
    journeys: [
      {
        journeyId,
        departureTime: null,
        itinerary: {
          itineraryId: journeyId,
          travelDate: date,
          ticketType: 'ordinary_paper',
          rides,
        },
      },
    ],
    passIds,
  };
}

/**
 * Verdict for one train category on one section, on its own. `through` marks a section that the
 * pass covers only as part of a longer ride, which a single section cannot show.
 */
type SectionVerdict = PassCoverageStatus | 'through';

const keyOf = (category: string, segmentId: SegmentId) => `${category}\n${segmentId}`;

/** Categories to ask about on each section: the published services, else what the line runs. */
function categoriesOf(
  track: RegionTrack,
  definition: PassDefinition,
): ReadonlyMap<SegmentId, ReadonlySet<string>> {
  const byLine = new Map<string, Set<string>>();
  for (const { railLineIds, serviceCategory } of track.patterns) {
    for (const id of railLineIds) {
      byLine.set(id, (byLine.get(id) ?? new Set()).add(serviceCategory));
    }
  }
  for (const line of track.graph.lines) {
    const known = byLine.get(line.id) ?? new Set();
    if (line.lineClass !== 'shinkansen') {
      byLine.set(line.id, known.add('普通'));
      continue;
    }
    if (known.size === 0) {
      known.add('新幹線');
    }
    // Without services, a train with its own prices runs where two of the priced stations lie.
    const stations = new Set<string>(line.stationIds);
    for (const rule of definition.product.coverageRules) {
      const priced = rule.kind === 'train_supplement' ? rule.amounts : [];
      const here = new Set(
        priced
          .flatMap(({ fromStationId, toStationId }) => [fromStationId, toStationId])
          .filter((id) => stations.has(id)),
      );
      if (rule.kind === 'train_supplement' && here.size >= 2) {
        known.add(rule.trainCategories[0] ?? '新幹線');
      }
    }
    byLine.set(line.id, known);
  }
  return new Map(
    track.graph.segments.map(({ id, railLineIds }) => [
      id,
      new Set(railLineIds.flatMap((line) => [...(byLine.get(line) ?? [])])),
    ]),
  );
}

const BATCH = 120;

function judgeSections(
  definition: PassDefinition,
  track: RegionTrack,
): ReadonlyMap<string, SectionVerdict> {
  const pass = undated(definition);
  const throughRules = new Set(definition.terms.corridors.map(({ clause }) => clause.ruleId));
  const categories = categoriesOf(track, definition);
  const questions = track.graph.segments.flatMap((segment) =>
    [...(categories.get(segment.id) ?? [])].map((category) => ({ segment, category })),
  );
  const verdicts = new Map<string, SectionVerdict>();
  for (let start = 0; start < questions.length; start += BATCH) {
    const batch = questions.slice(start, start + BATCH);
    const { options } = comparePassTrip(
      tripOf(
        [definition.product.id],
        ANY_DAY,
        batch.map(({ segment, category }, index) => ({
          legId: `r${index}`,
          operatorIds: [segment.operatorId],
          railLineIds: [...segment.railLineIds],
          segmentIds: [segment.id],
          boardStationId: segment.fromStationId,
          alightStationId: segment.toStationId,
          servicePatternId: 'sk:service:web:any',
          serviceCategory: category,
          throughServiceId: null,
          surcharges: [],
        })),
      ),
      { getSegment: (id) => track.index.getSegment(id), tickets: [], passes: [pass] },
    );
    for (const { legId, status, explanation } of options[0]?.sections ?? []) {
      const question = batch[Number(legId.slice(1))];
      if (question !== undefined) {
        verdicts.set(
          keyOf(question.category, question.segment.id),
          explanation.some(({ ruleId }) => throughRules.has(ruleId)) ? 'through' : status,
        );
      }
    }
  }
  return verdicts;
}

function mapClassOf(verdicts: readonly SectionVerdict[]): PassMapClass {
  if (verdicts.includes('covered') || verdicts.includes('supplement_required')) {
    return verdicts.includes('supplement_required') ? 'supplement' : 'covered';
  }
  if (verdicts.includes('through')) {
    return 'conditional';
  }
  return verdicts.length === 0 || verdicts.includes('unverified') ? 'unverified' : 'separate';
}

/** The stations at both ends of a run of sections; `null` when they do not join up. */
function endsOf(
  segments: readonly (TrackSegment | undefined)[],
  board: StationId | null,
): { from: StationId; to: StationId } | null {
  const [first, second] = segments;
  if (first === undefined) {
    return null;
  }
  const touches = (segment: TrackSegment | undefined, id: StationId) =>
    segment !== undefined && (segment.fromStationId === id || segment.toStationId === id);
  let at: StationId;
  if (board !== null && touches(first, board)) {
    at = board;
  } else if (touches(second, first.toStationId)) {
    at = first.fromStationId;
  } else if (touches(second, first.fromStationId)) {
    at = first.toStationId;
  } else {
    return null;
  }
  const from = at;
  for (const segment of segments) {
    if (segment === undefined || !touches(segment, at)) {
      return null;
    }
    at = segment.fromStationId === at ? segment.toStationId : segment.fromStationId;
  }
  return { from, to: at };
}

function sectionEndsOf(
  { sections }: PassOption,
  request: PassTripRequest,
  index: TrackGraphIndex,
): SectionEnds {
  const rides = new Map<string, ItineraryFareRide>(
    request.journeys.flatMap(({ journeyId, itinerary }) =>
      itinerary.rides.map((ride) => [`${journeyId}\n${ride.legId}`, ride] as const),
    ),
  );
  const reached = new Map<string, StationId | null>();
  return sections.map((section) => {
    const key = `${section.journeyId}\n${section.legId}`;
    const start = reached.has(key) ? reached.get(key) : rides.get(key)?.boardStationId;
    const ends = endsOf(
      section.segmentIds.map((id) => index.getSegment(id)),
      start ?? null,
    );
    reached.set(key, ends?.to ?? null);
    return ends;
  });
}

const STATUS_RANK: Record<PassRouteVerdict['status'], number> = {
  covered: 0,
  extra: 1,
  unverified: 2,
  outside: 3,
};

/** Cheapest on top of the pass first; an unknown amount never counts as a low one. */
export function comparePassVerdicts(a: PassRouteVerdict, b: PassRouteVerdict): number {
  return (
    STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
    (a.extraYen ?? Number.MAX_SAFE_INTEGER) - (b.extraYen ?? Number.MAX_SAFE_INTEGER)
  );
}

export interface PassEngineData {
  kansai(): Promise<{
    graph: TrackGraph;
    routes: typeof import('@senkiro/data-kansai/route').kansaiRouteNetwork;
  }>;
  kanto(): Promise<TrackGraph>;
}

export function createPassEngine(data: PassEngineData): PassService {
  let kansai: Promise<KansaiData> | undefined;
  let kanto: Promise<RegionTrack> | undefined;
  const judged = new Map<string, ReadonlyMap<string, SectionVerdict>>();

  const loadKansai = () => {
    kansai ??= data.kansai().then(({ graph, routes }) => {
      const index = new TrackGraphIndex(graph);
      const { serviceGraph, areas } = routes;
      let network: RouteNetwork | undefined;
      return {
        graph,
        index,
        patterns: serviceGraph.servicePatterns,
        fares: createKansaiItineraryFareContext(index, serviceGraph.servicePatterns),
        network: () => {
          network ??= buildRouteNetwork({
            region: 'kansai',
            trackGraph: graph,
            serviceGraph,
            areas,
            hubTransferProfiles,
          });
          return network;
        },
      };
    });
    kansai.catch(() => {
      kansai = undefined;
    });
    return kansai;
  };
  const loadTrack = (region: AppRegion): Promise<RegionTrack> => {
    if (region === 'kansai') {
      return loadKansai();
    }
    kanto ??= data
      .kanto()
      .then((graph) => ({ graph, index: new TrackGraphIndex(graph), patterns: [] }));
    kanto.catch(() => {
      kanto = undefined;
    });
    return kanto;
  };

  const verdictsFor = (region: AppRegion, passId: PassId, track: RegionTrack) => {
    const key = `${region} ${passId}`;
    const verdicts = judged.get(key) ?? judgeSections(definitionOf(passId), track);
    judged.set(key, verdicts);
    return verdicts;
  };

  const compareIn = (track: KansaiData, request: PassTripRequest) => {
    const calculate = (fare: Parameters<typeof calculateItineraryFare>[0]) =>
      calculateItineraryFare(fare, track.fares);
    const context: PassTripContext = {
      getSegment: (id) => track.index.getSegment(id),
      tickets: request.journeys.flatMap(({ journeyId, itinerary }) =>
        ticketsFromItineraryFare(journeyId, calculate(itinerary)),
      ),
      quoteSection: quoteSectionsWith(calculate),
    };
    return comparePassTrip(request, context);
  };

  const judgeRoute = (
    track: KansaiData,
    itinerary: RouteItinerary,
    { time, ticketType }: RouteQuery,
    passId: PassId,
  ): PassRouteVerdict => {
    const rides = itinerary.legs.flatMap((leg): ItineraryFareRide[] =>
      leg.kind === 'ride'
        ? [
            {
              legId: leg.id,
              operatorIds: leg.operatorIds,
              railLineIds: leg.railLineIds,
              segmentIds: leg.segmentIds,
              boardStationId: leg.boardStationId,
              alightStationId: leg.alightStationId,
              servicePatternId: leg.servicePatternId,
              serviceCategory: leg.serviceCategory,
              throughServiceId: leg.throughServiceId,
              surcharges: leg.fareProducts?.required.flatMap(([first]) => first ?? []) ?? [],
            },
          ]
        : [],
    );
    const request = tripOf([passId], time.date, rides, itinerary.id);
    for (const journey of request.journeys) {
      journey.itinerary.ticketType = ticketType;
    }
    const [option] = compareIn(track, request).options;
    const sections = option?.sections ?? [];
    const onTop = option?.cost.items.filter(({ kind }) => kind !== 'pass_price') ?? [];
    const { usagePeriods } = definitionOf(passId).product;
    const isUsable =
      usagePeriods === null ||
      usagePeriods.some(
        ({ from, to }) => (from === null || from <= time.date) && (to === null || time.date <= to),
      );
    return {
      itineraryId: itinerary.id,
      sections,
      sectionEnds: option === undefined ? [] : sectionEndsOf(option, request, track.index),
      status: !isUsable
        ? 'outside'
        : sections.some(({ status }) => status === 'unverified')
          ? 'unverified'
          : onTop.length === 0
            ? 'covered'
            : 'extra',
      extraYen: onTop.some(({ amountYen }) => amountYen === null)
        ? null
        : onTop.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0),
    };
  };

  return {
    catalogue: () => Promise.resolve(PASS_DEFINITIONS.map(sheetOf)),

    async compare(request) {
      const track = await loadKansai();
      const comparison = compareIn(track, request);
      return {
        comparison,
        sectionEnds: Object.fromEntries(
          comparison.options.map((option) => [
            option.passId,
            sectionEndsOf(option, request, track.index),
          ]),
        ),
      };
    },

    async coverage(region, passId) {
      const track = await loadTrack(region);
      const verdicts = verdictsFor(region, passId, track);
      const categories = categoriesOf(track, definitionOf(passId));
      const coverage: PassMapCoverage = {
        covered: [],
        supplement: [],
        conditional: [],
        separate: [],
        unverified: [],
      };
      for (const { id } of track.graph.segments) {
        const own = [...(categories.get(id) ?? [])].flatMap(
          (category) => verdicts.get(keyOf(category, id)) ?? [],
        );
        coverage[mapClassOf(own)].push(id);
      }
      return coverage;
    },

    async rideServices(rides, date) {
      const track = await loadKansai();
      return rides.map(({ boardStationId, alightStationId, segmentIds }) => {
        const segments = segmentIds.map((id) => track.index.getSegment(id));
        const operators = new Set(segments.map((segment) => segment?.operatorId));
        const found = new Map<string, RideService>();
        for (const pattern of track.patterns) {
          const { stopStationIds, serviceCategory, railLineIds } = pattern;
          const runs =
            stopStationIds.includes(boardStationId) &&
            stopStationIds.includes(alightStationId) &&
            (pattern.validFrom === null || pattern.validFrom <= date) &&
            (pattern.validTo === null || date <= pattern.validTo) &&
            segments.every((segment) =>
              segment?.railLineIds.some((line) => railLineIds.includes(line)),
            );
          if (runs && !found.has(serviceCategory)) {
            const products = kansaiFareProductsForDate(pattern, date);
            found.set(serviceCategory, {
              servicePatternId: pattern.id,
              serviceCategory,
              throughServiceId: operators.size > 1 ? pattern.throughServiceId : null,
              surcharges: products?.required.flatMap(([first]) => first ?? []) ?? [],
            });
          }
        }
        return [...found.values()];
      });
    },

    async plan(query, preference) {
      const track = await loadKansai();
      const verdicts =
        preference.kind === 'pass' ? verdictsFor('kansai', preference.passId, track) : undefined;
      const result = planRoute(track.network(), query, {
        fareCalculator: (request) => calculateItineraryFare(request, track.fares),
        resolveFareProducts: kansaiFareProductsForDate,
        preference:
          verdicts === undefined
            ? { kind: 'luggage' }
            : {
                kind: 'pass',
                // A ride through another railway is judged as a whole further down.
                needsExtraTicket: (category, segmentId) => {
                  const verdict = verdicts.get(keyOf(category, segmentId));
                  return verdict !== 'covered' && verdict !== 'through';
                },
              },
      });
      if (preference.kind === 'luggage') {
        return { result, verdicts: [], efforts: result.itineraries.map(luggageEffort) };
      }
      const judgedRoutes = result.itineraries.map((itinerary) => ({
        itinerary,
        verdict: judgeRoute(track, itinerary, query, preference.passId),
      }));
      judgedRoutes.sort((a, b) => comparePassVerdicts(a.verdict, b.verdict));
      return {
        result: { ...result, itineraries: judgedRoutes.map(({ itinerary }) => itinerary) },
        verdicts: judgedRoutes.map(({ verdict }) => verdict),
        efforts: [],
      };
    },
  };
}
