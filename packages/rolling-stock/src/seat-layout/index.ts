import type { SeatLayoutBook } from './types.ts';

export { SEAT_LAYOUT_MESSAGES, type SeatLayoutMessages } from './messages.ts';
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
import { JR_WEST_223_BOOK } from './data/jr-west-223.ts';
import { JR_WEST_225_BOOK } from './data/jr-west-225.ts';
import { JR_WEST_281_BOOK } from './data/jr-west-281.ts';
import { KEIHAN_8000_BOOK } from './data/keihan-8000.ts';
import { KINTETSU_80000_BOOK } from './data/kintetsu-80000.ts';
import { N700S_BOOK } from './data/n700s.ts';

export const SEAT_LAYOUT_BOOKS: readonly SeatLayoutBook[] = [
  E235_0_BOOK,
  JR_WEST_223_BOOK,
  JR_WEST_225_BOOK,
  JR_WEST_281_BOOK,
  KEIHAN_8000_BOOK,
  KINTETSU_80000_BOOK,
  N700S_BOOK,
];

/** `null` for vehicles that have no seat layout yet. */
export function getSeatLayoutBook(vehicleId: string): SeatLayoutBook | null {
  return SEAT_LAYOUT_BOOKS.find((book) => book.vehicleId === vehicleId) ?? null;
}
