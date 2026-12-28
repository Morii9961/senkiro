/**
 * Indoor route search over an {@link IndoorGraph}.
 *
 * No surveyed distances exist, so a route's cost is never metres or minutes. It is a tuple
 * compared lexicographically (Lab C, generalised to the contract's place/link graph):
 *
 *   1. fewest paid areas of a company at neither end. Such an area is entered only when nothing
 *      else connects, however far round, and the result names it with the reason: an operator's
 *      plan draws the way (`paidAreaWays`), or the model merely knows no other;
 *   2. fewest gate passes      — never leave a paid area and come back in;
 *   3. fewest floors changed   — a lift past three floors counts three;
 *   4. fewest boardings        — consecutive stairs / escalator / lift links of one kind are
 *                                one ride, so one lift through three floors beats two lifts.
 *                                A slope to another floor counts as one too, unless it is
 *                                known to have no steps: nothing says it is easier than stairs;
 *   5. (`step_free` only) fewest links whose step-free status no source confirms;
 *   6. fewest segments;
 *   7. (`standard` only) a mild preference escalator < stairs < lift, so lifts stay free for
 *      those who need them. It only ever breaks ties.
 *
 * In `step_free` mode rule 2 is followed by "every link is confirmed step-free". That is no sum,
 * so it cannot be a slot: a second search uses confirmed links only, and its route wins unless it
 * enters more foreign areas or passes more gates (a second ticket) than the best over all links.
 *
 * Lexicographic order on additive, non-negative tuples is compatible with addition, so a
 * plain Dijkstra stays optimal. Ties resolve by state key, so results are deterministic.
 *
 * Hard boundaries, independent of cost: a link touching `'roadway'` is never used, and two
 * operators' paid areas are joined only by a verified transfer gate ({@link crossingVerdict}).
 */
import {
  type FareZone,
  isPaidFareZone,
  type SkId,
  type StationLinkKind,
  type StationPaidAreaReason,
  type StationRouteFound,
  type StationRouteMode,
  type StationRouteNotFound,
  type StationRouteQuery,
  type StationRouteResult,
  type StationRouteStep,
  type StationRouteViaPaidArea,
} from '@senkiro/contracts';
import {
  effectiveStepFree,
  type GraphEdge,
  type IndoorGraph,
  isVerticalLinkKind,
} from '../graph/build.ts';
import { crossingVerdict } from '../graph/policy.ts';

type Cost = readonly [number, number, number, number, number, number, number];
const ZERO: Cost = [0, 0, 0, 0, 0, 0, 0];
const COST_SLOTS = 7;

function lessCost(a: Cost, b: Cost): boolean {
  for (let i = 0; i < COST_SLOTS; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) {
      return x < y;
    }
  }
  return false;
}

function addCost(a: Cost, b: Cost): Cost {
  return [
    a[0] + b[0],
    a[1] + b[1],
    a[2] + b[2],
    a[3] + b[3],
    a[4] + b[4],
    a[5] + b[5],
    a[6] + b[6],
  ];
}

const PREFERENCE: Readonly<Partial<Record<StationLinkKind, number>>> = {
  escalator: 0,
  stairs: 1,
  elevator: 2,
};

type RideKind = StationLinkKind | 'none';

interface State {
  key: string;
  place: SkId<'place'>;
  ride: RideKind;
}

function stateKey(place: SkId<'place'>, ride: RideKind): string {
  return `${place}|${ride}`;
}

/** Whether `edge` may be used at all in `mode`. */
export function edgeAllowed(
  graph: IndoorGraph,
  edge: GraphEdge,
  mode: StationRouteMode,
  allowInferred: boolean,
): boolean {
  const link = edge.link;
  if (!allowInferred && link.connection === 'inferred') {
    return false;
  }
  const from = graph.nodes.get(edge.from);
  const to = graph.nodes.get(edge.to);
  if (from === undefined || to === undefined) {
    return false;
  }
  if (crossingVerdict(link, from.zone, to.zone) !== 'open') {
    return false;
  }
  if (mode === 'step_free') {
    if (isVerticalLinkKind(link.kind) && link.kind !== 'elevator') {
      return false;
    }
    if (effectiveStepFree(link) === false) {
      return false;
    }
  }
  return true;
}

/** Companies whose paid areas a passenger between the two ends has business in. */
type HomeOperators = ReadonlySet<string>;

/** Companies running a paid area. An area of unknown company counts as its own. */
function operatorsOf(graph: IndoorGraph, zone: FareZone): readonly string[] {
  if (!isPaidFareZone(zone)) {
    return [];
  }
  const operators = graph.paidAreaOperators.get(zone);
  return operators?.length ? operators : [zone];
}

/** Whether `edge` enters the paid area of a company at neither end. */
function entersForeignArea(graph: IndoorGraph, edge: GraphEdge, home: HomeOperators): boolean {
  const from = graph.nodes.get(edge.from)?.zone;
  const to = graph.nodes.get(edge.to)?.zone;
  return (
    to !== undefined &&
    from !== to &&
    isPaidFareZone(to) &&
    !operatorsOf(graph, to).some((operator) => home.has(operator))
  );
}

function edgeCost(
  graph: IndoorGraph,
  edge: GraphEdge,
  ride: RideKind,
  mode: StationRouteMode,
  home: HomeOperators,
): Cost {
  const link = edge.link;
  const foreign = entersForeignArea(graph, edge, home) ? 1 : 0;
  const gate = link.kind === 'gate' ? 1 : 0;
  const unconfirmed = mode === 'step_free' && effectiveStepFree(link) === null ? 1 : 0;
  const vertical = isVerticalLinkKind(link.kind);
  const climb = vertical ? ride !== link.kind : edge.floorSpan > 0 && link.hasSteps !== false;
  const boarding = climb ? 1 : 0;
  const segment = vertical ? boarding : 1;
  const preference = mode === 'standard' && boarding === 1 ? (PREFERENCE[link.kind] ?? 0) : 0;
  return [foreign, gate, edge.floorSpan, boarding, unconfirmed, segment, preference];
}

/** Minimal binary heap ordered by (cost, state key). */
class StateHeap {
  private readonly items: { cost: Cost; state: State }[] = [];

  get size(): number {
    return this.items.length;
  }

  private before(i: number, j: number): boolean {
    const a = this.items[i];
    const b = this.items[j];
    if (a === undefined || b === undefined) {
      return false;
    }
    if (lessCost(a.cost, b.cost)) {
      return true;
    }
    if (lessCost(b.cost, a.cost)) {
      return false;
    }
    return a.state.key < b.state.key;
  }

  private swap(i: number, j: number): void {
    const a = this.items[i];
    const b = this.items[j];
    if (a !== undefined && b !== undefined) {
      this.items[i] = b;
      this.items[j] = a;
    }
  }

  push(cost: Cost, state: State): void {
    this.items.push({ cost, state });
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(i, parent)) {
        break;
      }
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): { cost: Cost; state: State } | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (top === undefined || last === undefined || this.items.length === 0) {
      return top;
    }
    this.items[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let best = i;
      if (l < this.items.length && this.before(l, best)) {
        best = l;
      }
      if (r < this.items.length && this.before(r, best)) {
        best = r;
      }
      if (best === i) {
        break;
      }
      this.swap(i, best);
      i = best;
    }
    return top;
  }
}

interface Tree {
  dist: Map<string, Cost>;
  prev: Map<string, { edge: GraphEdge; from: string }>;
  bestState: Map<SkId<'place'>, string>;
}

function shortestPathTree(
  graph: IndoorGraph,
  origin: SkId<'place'>,
  mode: StationRouteMode,
  allowInferred: boolean,
  home: HomeOperators,
  confirmedOnly: boolean,
): Tree {
  const dist = new Map<string, Cost>();
  const prev = new Map<string, { edge: GraphEdge; from: string }>();
  const done = new Set<string>();
  const bestState = new Map<SkId<'place'>, string>();
  const node = graph.nodes.get(origin);
  if (!node || node.zone === 'roadway') {
    return { dist, prev, bestState };
  }
  const heap = new StateHeap();
  const start: State = { key: stateKey(origin, 'none'), place: origin, ride: 'none' };
  dist.set(start.key, ZERO);
  heap.push(ZERO, start);

  while (heap.size > 0) {
    const item = heap.pop();
    if (item === undefined) {
      break;
    }
    const { cost, state } = item;
    if (done.has(state.key)) {
      continue;
    }
    done.add(state.key);
    if (!bestState.has(state.place)) {
      // States pop in (cost, key) order, so the first state of a place is its best one.
      bestState.set(state.place, state.key);
    }
    for (const edge of graph.outgoing.get(state.place) ?? []) {
      if (
        !edgeAllowed(graph, edge, mode, allowInferred) ||
        (confirmedOnly && effectiveStepFree(edge.link) !== true)
      ) {
        continue;
      }
      const nextRide: RideKind = isVerticalLinkKind(edge.link.kind) ? edge.link.kind : 'none';
      const next: State = { key: stateKey(edge.to, nextRide), place: edge.to, ride: nextRide };
      if (done.has(next.key)) {
        continue;
      }
      const candidate = addCost(cost, edgeCost(graph, edge, state.ride, mode, home));
      const known = dist.get(next.key);
      if (known === undefined || lessCost(candidate, known)) {
        dist.set(next.key, candidate);
        prev.set(next.key, { edge, from: state.key });
        heap.push(candidate, next);
      }
    }
  }
  return { dist, prev, bestState };
}

/** Foreign areas and gates on the best route of `tree` to `target`, or `undefined` without one. */
function faresOf(tree: Tree, target: SkId<'place'>): string | undefined {
  const key = tree.bestState.get(target);
  return key === undefined ? undefined : tree.dist.get(key)?.slice(0, 2).join('/');
}

/** The plan that draws the way through the foreign area entered at `path[entry]`, if one does. */
function drawnWay(
  graph: IndoorGraph,
  path: readonly GraphEdge[],
  entry: number,
  fareZone: FareZone,
): StationRouteViaPaidArea['drawnWay'] {
  const entered = path[entry]?.link.id;
  const left = path.slice(entry + 1).find(({ to }) => graph.nodes.get(to)?.zone !== fareZone)
    ?.link.id;
  const way = graph.paidAreaWays.find(
    ({ fareZone: zone, gateIds }) =>
      zone === fareZone &&
      entered !== undefined &&
      left !== undefined &&
      entered !== left &&
      gateIds.includes(entered) &&
      gateIds.includes(left),
  );
  return way && { gateIds: way.gateIds, sourceIds: way.sourceIds, note: way.note };
}

function notFound(
  mode: StationRouteMode,
  reason: StationRouteNotFound['reason'],
  detail: string,
): StationRouteNotFound {
  return { reachable: false, mode, reason, detail, steps: [] };
}

/** Edges are only ever built between existing nodes, so a miss is a programming error. */
function levelOf(graph: IndoorGraph, placeId: SkId<'place'>): SkId<'level'> {
  const node = graph.nodes.get(placeId);
  if (node === undefined) {
    throw new Error(`route edge references unknown place ${placeId}`);
  }
  return node.level.id;
}

function assemble(
  graph: IndoorGraph,
  mode: StationRouteMode,
  origin: SkId<'place'>,
  path: readonly GraphEdge[],
  home: HomeOperators,
  /** Why the route enters a foreign area that no plan draws a way through. */
  undrawn: StationPaidAreaReason,
): StationRouteFound {
  const steps: StationRouteStep[] = path.map((edge, index) => ({
    index,
    linkId: edge.link.id,
    kind: edge.link.kind,
    fromPlaceId: edge.from,
    toPlaceId: edge.to,
    fromLevelId: levelOf(graph, edge.from),
    toLevelId: levelOf(graph, edge.to),
    stepFree: effectiveStepFree(edge.link),
    connection: edge.link.connection,
  }));
  const levelSequence: SkId<'level'>[] = [];
  const pushLevel = (levelId: SkId<'level'> | undefined) => {
    if (levelId !== undefined && levelSequence[levelSequence.length - 1] !== levelId) {
      levelSequence.push(levelId);
    }
  };
  pushLevel(levelOf(graph, origin));
  for (const step of steps) {
    pushLevel(step.toLevelId);
  }
  let levelChanges = 0;
  for (const edge of path) {
    levelChanges += edge.floorSpan;
  }
  const viaPaidAreas = path.flatMap((edge, stepIndex): StationRouteViaPaidArea[] => {
    const zone = graph.nodes.get(edge.to)?.zone;
    if (zone === undefined || !entersForeignArea(graph, edge, home)) {
      return [];
    }
    const drawn = drawnWay(graph, path, stepIndex, zone);
    return [
      {
        stepIndex,
        fareZone: zone,
        operatorIds: [...(graph.paidAreaOperators.get(zone) ?? [])],
        ...(drawn ? { reason: 'drawn_on_operator_plan', drawnWay: drawn } : { reason: undrawn }),
      },
    ];
  });
  return {
    reachable: true,
    mode,
    steps,
    levelSequence,
    gatePasses: steps.filter((step) => step.kind === 'gate').length,
    levelChanges,
    inferredLinkCount: steps.filter((step) => step.connection === 'inferred').length,
    unconfirmedStepFreeCount: steps.filter((step) => step.stepFree === null).length,
    ...(viaPaidAreas.length > 0 ? { viaPaidAreas } : {}),
    distanceMeters: null,
    durationMinutes: null,
  };
}

export interface RoutesFrom {
  origin: SkId<'place'>;
  mode: StationRouteMode;
  /** Best route to `target`, or `null` when no allowed path exists. */
  to(target: SkId<'place'>): StationRouteFound | null;
  /**
   * In `step_free` mode, when the best route has unconfirmed links: the best route on confirmed
   * links only, whatever it costs in gates or foreign areas. `null` when there is no such choice.
   */
  confirmedAlternative(target: SkId<'place'>): StationRouteFound | null;
  /** Places reachable from the origin (the origin included). */
  reachable(): ReadonlySet<SkId<'place'>>;
}

/**
 * Single-source search. What counts as another company's paid area depends on the target, so
 * there is one Dijkstra per company of the targets asked for, run on first use (in `step_free`
 * mode up to two: confirmed links only, then all).
 */
export function routesFrom(
  graph: IndoorGraph,
  origin: SkId<'place'>,
  mode: StationRouteMode,
  allowInferred = true,
): RoutesFrom {
  const operatorsAt = (id: SkId<'place'>) => {
    const zone = graph.nodes.get(id)?.zone;
    return zone === undefined ? [] : operatorsOf(graph, zone);
  };
  const originOperators = operatorsAt(origin);
  const trees = new Map<string, Tree>();
  const treeFor = (home: HomeOperators, confirmedOnly: boolean) => {
    const key = [confirmedOnly, ...[...home].sort()].join(' ');
    let tree = trees.get(key);
    if (tree === undefined) {
      tree = shortestPathTree(graph, origin, mode, allowInferred, home, confirmedOnly);
      trees.set(key, tree);
    }
    return tree;
  };
  const homeFor = (target: SkId<'place'>) => new Set([...originOperators, ...operatorsAt(target)]);
  const routeIn = (
    tree: Tree,
    target: SkId<'place'>,
    home: HomeOperators,
    undrawn: StationPaidAreaReason = 'only_way_in_model',
  ) => {
    const key = tree.bestState.get(target);
    if (key === undefined) {
      return null;
    }
    const path: GraphEdge[] = [];
    for (let at = key; ; ) {
      const step = tree.prev.get(at);
      if (step === undefined) {
        break;
      }
      path.push(step.edge);
      at = step.from;
    }
    path.reverse();
    return assemble(graph, mode, origin, path, home, undrawn);
  };
  let reachable: ReadonlySet<SkId<'place'>> | undefined;
  return {
    origin,
    mode,
    // Costs decide which way, never whether: any one tree knows every reachable place.
    reachable() {
      reachable ??= new Set(treeFor(new Set(originOperators), false).bestState.keys());
      return reachable;
    },
    to(target) {
      const home = homeFor(target);
      const all = treeFor(home, false);
      const confirmed = mode === 'step_free' ? treeFor(home, true) : all;
      const tree = faresOf(confirmed, target) === faresOf(all, target) ? confirmed : all;
      return routeIn(tree, target, home);
    },
    confirmedAlternative(target) {
      if (mode !== 'step_free' || !this.to(target)?.unconfirmedStepFreeCount) {
        return null;
      }
      const home = homeFor(target);
      // Other ways exist here, so an area on this one is not «the only way in the model».
      return routeIn(treeFor(home, true), target, home, 'only_confirmed_way');
    },
  };
}

/** Reuse one search tree for all queries with the same origin, mode and inference policy. */
export function findStationRoutesFrom(
  graph: IndoorGraph,
  query: Omit<StationRouteQuery, 'toPlaceId'>,
): (toPlaceId: SkId<'place'>) => StationRouteResult {
  const { complexId, fromPlaceId, mode, allowInferred = true } = query;
  if (complexId !== graph.complexId) {
    const failure = notFound(
      mode,
      'unknown-place',
      `query is for ${complexId}, graph is ${graph.complexId}`,
    );
    return () => failure;
  }
  if (!graph.nodes.has(fromPlaceId)) {
    const failure = notFound(
      mode,
      'unknown-place',
      `${fromPlaceId} is not a place of ${graph.complexId}`,
    );
    return () => failure;
  }

  const tree = routesFrom(graph, fromPlaceId, mode, allowInferred);
  let standard: RoutesFrom | undefined;
  return (toPlaceId) => {
    if (!graph.nodes.has(toPlaceId)) {
      return notFound(mode, 'unknown-place', `${toPlaceId} is not a place of ${graph.complexId}`);
    }
    const found = tree.to(toPlaceId);
    if (found) {
      return found;
    }
    if (mode === 'step_free') {
      standard ??= routesFrom(graph, fromPlaceId, 'standard', allowInferred);
      if (standard.reachable().has(toPlaceId)) {
        return notFound(
          mode,
          'step-free-unavailable',
          'Reachable only by stairs, escalators or links known to have steps.',
        );
      }
    }
    return notFound(
      mode,
      'unreachable',
      'No route in the verified model (roadways and unverified cross-operator links are never used).',
    );
  };
}

/** Contract entry point for one pair of places. */
export function findStationRoute(graph: IndoorGraph, query: StationRouteQuery): StationRouteResult {
  return findStationRoutesFrom(graph, query)(query.toPlaceId);
}

/**
 * The fully confirmed way beside a `step_free` route that has unconfirmed links, if there is one.
 * It costs more gates or a third company's area, or the search would have chosen it itself.
 */
export function findConfirmedAlternative(
  graph: IndoorGraph,
  { complexId, fromPlaceId, toPlaceId, mode, allowInferred = true }: StationRouteQuery,
): StationRouteFound | null {
  return complexId === graph.complexId && mode === 'step_free'
    ? routesFrom(graph, fromPlaceId, mode, allowInferred).confirmedAlternative(toPlaceId)
    : null;
}
