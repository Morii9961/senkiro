import { jrWestIslandBoard, jrWestLoopBoard } from './jr-west.ts';
import type { BoardLayout } from './layout.ts';
import { osakaMetroBoard } from './osaka-metro.ts';

export { StationBoard } from './board.ts';
export type { BoardFields, HeaderFields, TrainFields } from './fields.ts';
export { housingMeshes } from './housing.ts';
export type * from './layout.ts';
export { NameSign } from './name-sign.ts';
export * from './name-sign-fields.ts';
export { NAME_SIGN_LAYOUTS } from './name-signs.ts';

/** Every departure board there is, by id. A station chooses one and brings its content. */
export const BOARD_LAYOUTS: Readonly<Record<string, BoardLayout>> = Object.fromEntries(
  [jrWestLoopBoard, jrWestIslandBoard, osakaMetroBoard].map((layout) => [layout.id, layout]),
);
