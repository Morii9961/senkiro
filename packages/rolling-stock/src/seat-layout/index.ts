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
import { N700S_BOOK } from './data/n700s.ts';

export const SEAT_LAYOUT_BOOKS: readonly SeatLayoutBook[] = [E235_0_BOOK, N700S_BOOK];

/** `null` for vehicles that have no seat layout yet. */
export function getSeatLayoutBook(vehicleId: string): SeatLayoutBook | null {
  return SEAT_LAYOUT_BOOKS.find((book) => book.vehicleId === vehicleId) ?? null;
}
