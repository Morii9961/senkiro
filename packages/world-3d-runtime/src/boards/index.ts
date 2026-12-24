import { jrWestIslandBoard, jrWestLoopBoard } from './jr-west.ts';
import type { BoardLayout } from './layout.ts';

export { StationBoard } from './board.ts';
export type { BoardFields, HeaderFields, TrainFields } from './fields.ts';
export { housingMeshes } from './housing.ts';
export type * from './layout.ts';
export { NameSign, type NameSignFields, nameSignFields } from './name-sign.ts';

/** Every departure board there is, by id. A station chooses one and brings its content. */
export const BOARD_LAYOUTS: Readonly<Record<string, BoardLayout>> = Object.fromEntries(
  [jrWestLoopBoard, jrWestIslandBoard].map((layout) => [layout.id, layout]),
);
