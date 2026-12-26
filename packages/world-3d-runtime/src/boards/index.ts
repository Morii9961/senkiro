import { hankyuBoard } from './hankyu.ts';
import { jrEastBoard } from './jr-east.ts';
import { jrWestIslandBoard, jrWestLoopBoard } from './jr-west.ts';
import { kintetsuBoard } from './kintetsu.ts';
import { kyotoSubwayBoard } from './kyoto-subway.ts';
import type { BoardLayout } from './layout.ts';
import { meitetsuBoard } from './meitetsu.ts';
import { minatomiraiBoards } from './minatomirai.ts';
import { nagoyaSubwayBoard } from './nagoya-subway.ts';
import { osakaMetroBoard } from './osaka-metro.ts';
import { sapporoSubwayBoard } from './sapporo-subway.ts';

export { StationBoard } from './board.ts';
export {
  type AnalogClockHands,
  analogClockPanel,
  BoardingLampBar,
  type BoardingLampSpec,
  type BoardingLampState,
  computePlatformDoorState,
  FIVE_COLOR_BOARDING_LAMPS,
  FOUR_COLOR_BOARDING_LAMPS,
  formatPlatformClock,
  type PlatformDoorSink,
  type PlatformDoorState,
  type PlatformDoorStatus,
  type StationFacilityBindings,
  type StationFacilitySnapshot,
  syncStationFacilities,
  updateAnalogClockHands,
} from './facilities.ts';
export type { BoardFields, HeaderFields, TrainFields } from './fields.ts';
export { GuideSign } from './guide-sign.ts';
export type * from './guide-sign-fields.ts';
export { GUIDE_SIGN_LAYOUTS } from './guide-signs.ts';
export { housingMeshes } from './housing.ts';
export {
  JR_EAST_APPROACHING_MESSAGE,
  jrEastBoard,
  jrEastBoardFields,
  jrEastBoardMessage,
  jrEastGuideFields,
  jrEastGuideSign,
  jrEastNameFields,
  jrEastNameSign,
} from './jr-east.ts';
export type * from './layout.ts';
export { NameSign } from './name-sign.ts';
export * from './name-sign-fields.ts';
export { NAME_SIGN_LAYOUTS } from './name-signs.ts';
export { contentKey, paintPanel, panelInputs, signText, stateKey } from './painter.ts';
export {
  buildBoardFields,
  buildGuideSignFields,
  buildNameSignFields,
  resolveBoardLayout,
  resolveGuideSignLayout,
  resolveNameSignLayout,
} from './station-sign-wiring.ts';

/** Every departure board there is, by id. A station chooses one and brings its content. */
export const BOARD_LAYOUTS: Readonly<Record<string, BoardLayout>> = Object.fromEntries(
  [
    jrEastBoard,
    jrWestLoopBoard,
    jrWestIslandBoard,
    osakaMetroBoard,
    ...minatomiraiBoards,
    nagoyaSubwayBoard,
    meitetsuBoard,
    sapporoSubwayBoard,
    hankyuBoard,
    kintetsuBoard,
    kyotoSubwayBoard,
  ].map((layout) => [layout.id, layout]),
);
