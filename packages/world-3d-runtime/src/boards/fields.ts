import type { SignText } from '../rail-alignment.ts';
import type { BoardPhase } from '../signage.ts';

/**
 * One train on a board. A field that is left out is unknown and shows as a dash or not at all.
 * A text with a line break is set in two half-height lines where the board has them.
 */
export interface TrainFields {
  readonly hour: string;
  readonly minute: string;
  readonly type: SignText;
  readonly typeColour: string;
  readonly destination: SignText;
  /** Half-width text before the destination and the small word after it: a direction or a route. */
  readonly via?: SignText;
  readonly viaWord?: string;
  /** Small word after the destination, where the board gives a direction instead of a terminus. */
  readonly destinationWord?: string;
  readonly destinationCode?: string;
  readonly destinationReading?: string;
  /** Shape and numbers painted on the platform where the doors open. */
  readonly mark?: string;
  readonly from?: string;
  readonly to?: string;
  /** Train name, or whatever takes its column, such as the station it runs fast from. */
  readonly name?: SignText;
  readonly nameColour?: string;
  readonly cars?: string;
  readonly delay?: SignText;
  /** On an island platform's shared board: which side the train leaves from. */
  readonly side?: 'left' | 'right';
}

/** One line of a header: its symbol, its name and where it goes. */
export interface HeaderFields {
  readonly lineCode: string;
  readonly lineColorHex: string;
  readonly line: SignText;
  readonly direction: SignText;
}

/** Everything a board can show. Row 0 is always the train that really comes next. */
export interface BoardFields {
  /** The track, on boards that always show it in one place. */
  readonly track?: string;
  /** Track numbers by the side of the board they stand on. */
  readonly left?: string;
  readonly right?: string;
  readonly header: HeaderFields;
  /** The other track's line where a board serves two. */
  readonly header2?: HeaderFields;
  readonly phase: BoardPhase;
  readonly rows: readonly TrainFields[];
  /** This station and the one before it, for boards with a train position row. */
  readonly here?: SignText;
  readonly hereReading?: string;
  readonly hereCode?: string;
  readonly previous?: SignText;
  readonly previousReading?: string;
  readonly previousCode?: string;
}
