import type { SeatLayoutBook } from './types.ts';

export { SEAT_LAYOUT_MESSAGES, type SeatLayoutMessages } from './messages.ts';
export { moreMarks, useOverflow } from './overflow.ts';
export {
  SeatLayoutViewer,
  type SeatLayoutViewerProps,
  type SeatSelection,
} from './SeatLayoutViewer.tsx';
export type * from './types.ts';
export {
  countSeats,
  DOOR_CLEARANCE_MM,
  type SeatLayoutIssue,
  type SeatLayoutIssueCode,
  validateCarLayout,
  validateSeatLayoutBook,
} from './validate.ts';

import { E235_0_BOOK } from './data/e235-0.ts';
import { HAKODATE_9600_BOOK } from './data/hakodate-9600.ts';
import { HANKYU_2300_BOOK } from './data/hankyu-2300.ts';
import { HANKYU_9300_BOOK } from './data/hankyu-9300.ts';
import { HANSHIN_1000_BOOK } from './data/hanshin-1000.ts';
import { JR_CENTRAL_315_BOOK } from './data/jr-central-315.ts';
import { JR_EAST_E233_0_BOOK } from './data/jr-east-e233-0.ts';
import { JR_EAST_E233_3000_BOOK } from './data/jr-east-e233-3000.ts';
import { JR_EAST_E235_1000_BOOK } from './data/jr-east-e235-1000.ts';
import { JR_EAST_E259_BOOK } from './data/jr-east-e259.ts';
import { JR_EAST_E353_BOOK } from './data/jr-east-e353.ts';
import { JR_HOKKAIDO_733_3000_BOOK } from './data/jr-hokkaido-733-3000.ts';
import { JR_WEST_223_BOOK } from './data/jr-west-223.ts';
import { JR_WEST_225_BOOK } from './data/jr-west-225.ts';
import { JR_WEST_281_BOOK } from './data/jr-west-281.ts';
import { JR_WEST_323_BOOK } from './data/jr-west-323.ts';
import { KEIHAN_8000_BOOK } from './data/keihan-8000.ts';
import { KINTETSU_80000_BOOK } from './data/kintetsu-80000.ts';
import { MEITETSU_2000_BOOK } from './data/meitetsu-2000.ts';
import { N700S_BOOK } from './data/n700s.ts';
import { ODAKYU_70000_BOOK } from './data/odakyu-70000.ts';
import { OSAKA_METRO_400_BOOK } from './data/osaka-metro-400.ts';
import { SHINKANSEN_E5_H5_BOOK } from './data/shinkansen-e5-h5.ts';
import { TOKYO_METRO_2000_BOOK } from './data/tokyo-metro-2000.ts';
import { TOKYO_METRO_17000_BOOK } from './data/tokyo-metro-17000.ts';
import { TOKYO_METRO_18000_BOOK } from './data/tokyo-metro-18000.ts';
import { TOKYU_2020_BOOK } from './data/tokyu-2020.ts';
import { YOKOHAMA_Y500_BOOK } from './data/yokohama-y500.ts';

export const SEAT_LAYOUT_BOOKS: readonly SeatLayoutBook[] = [
  E235_0_BOOK,
  HAKODATE_9600_BOOK,
  HANKYU_2300_BOOK,
  HANKYU_9300_BOOK,
  HANSHIN_1000_BOOK,
  JR_CENTRAL_315_BOOK,
  JR_EAST_E233_0_BOOK,
  JR_EAST_E233_3000_BOOK,
  JR_EAST_E235_1000_BOOK,
  JR_EAST_E259_BOOK,
  JR_EAST_E353_BOOK,
  JR_HOKKAIDO_733_3000_BOOK,
  JR_WEST_223_BOOK,
  JR_WEST_225_BOOK,
  JR_WEST_281_BOOK,
  JR_WEST_323_BOOK,
  KEIHAN_8000_BOOK,
  KINTETSU_80000_BOOK,
  MEITETSU_2000_BOOK,
  N700S_BOOK,
  ODAKYU_70000_BOOK,
  OSAKA_METRO_400_BOOK,
  SHINKANSEN_E5_H5_BOOK,
  TOKYO_METRO_17000_BOOK,
  TOKYO_METRO_18000_BOOK,
  TOKYO_METRO_2000_BOOK,
  TOKYU_2020_BOOK,
  YOKOHAMA_Y500_BOOK,
];

/** `null` for vehicles that have no seat layout yet. */
export function getSeatLayoutBook(vehicleId: string): SeatLayoutBook | null {
  return SEAT_LAYOUT_BOOKS.find((book) => book.vehicleId === vehicleId) ?? null;
}
