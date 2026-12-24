import type { SignText } from '../rail-alignment.ts';
import type { BoardPhase } from '../signage.ts';
import type { StationCode } from './name-sign-fields.ts';

/**
 * One train on a board. A field that is left out is unknown and shows as a dash or not at all.
 * A text with a line break is set in two half-height lines where the board has them.
 */
export interface TrainFields {
  readonly hour: string;
  readonly minute: string;
  readonly type: SignText;
  readonly typeColour: string;
  /** One or two characters for boards that set the type in a square. */
  readonly typeShort?: string;
  readonly typeReading?: string;
  /** Block behind the type, for boards that set some types reversed. */
  readonly typeGround?: string;
  readonly destination: SignText;
  /** Half-width text before the destination and the small word after it: a direction or a route. */
  readonly via?: SignText;
  readonly viaWord?: string;
  /** Small word after the destination, where the board gives a direction instead of a terminus. */
  readonly destinationWord?: string;
  /** Station number, and the colour of its line with the lettering on it. */
  readonly destinationCode?: StationCode;
  readonly destinationColour?: string;
  readonly destinationInk?: string;
  readonly destinationReading?: string;
  /** Shape and numbers painted on the platform where the doors open. */
  readonly mark?: string;
  readonly from?: string;
  readonly to?: string;
  /** Train name, or whatever takes its column, such as the station it runs fast from. */
  readonly name?: SignText;
  readonly nameColour?: string;
  readonly cars?: string;
  /** Stops, in the lines the board has for them. */
  readonly stops?: readonly string[];
  readonly delay?: SignText;
  /** On an island platform's shared board: which side the train leaves from. */
  readonly side?: 'left' | 'right';
}

/** One line of a header: its symbol, its name and where it goes. */
export interface ThroughLine {
  readonly letter: string;
  readonly colorHex: string;
  readonly inkHex: string;
}

export interface HeaderFields {
  readonly lineCode: string;
  readonly lineColorHex: string;
  readonly line: SignText;
  readonly direction: SignText;
  /** Second line of a direction that is set in two. */
  readonly direction2?: SignText;
  /** Codes of the lines that trains run on to, drawn small under the line's own. */
  readonly through?: readonly ThroughLine[];
  /** Next station and terminus, on boards that print the way there. */
  readonly next?: StationCode;
  readonly last?: StationCode;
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
  /** Time of day such as `9:05`, for boards with a clock. */
  readonly clock?: string;
  readonly rows: readonly TrainFields[];
  /** This station and the one before it, for boards with a train position row. */
  readonly here?: SignText;
  readonly hereReading?: string;
  readonly hereCode?: StationCode;
  readonly previous?: SignText;
  readonly previousReading?: string;
  readonly previousCode?: StationCode;
  /** The station before the previous one. */
  readonly earlier?: SignText;
  readonly earlierCode?: StationCode;
}
