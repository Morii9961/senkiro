/** Indoor routing entry point for consumers that do not render station models. */
export {
  buildIndoorGraph,
  complexIdOf,
  effectiveStepFree,
  floorOrdinals,
  floorSpanBetween,
  type GraphEdge,
  type GraphNode,
  type IndoorGraph,
  type IndoorGraphInput,
  type IndoorGraphSource,
  isSlopedPassage,
  isVerticalLinkKind,
} from './graph/build.ts';
export { type CrossingVerdict, crossingVerdict } from './graph/policy.ts';
export {
  edgeAllowed,
  findStationRoute,
  findStationRoutesFrom,
  type RoutesFrom,
  routesFrom,
} from './route/search.ts';
export { type PlatformTransfer, platformTransfers } from './route/transfers.ts';
