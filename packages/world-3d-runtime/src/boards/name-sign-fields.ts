import type { SignText } from '../rail-alignment.ts';

/** A station number, whole and in its two parts: signs set them apart in many ways. */
export interface StationCode {
  readonly whole: string;
  readonly letters: string;
  readonly digits: string;
}

export interface NeighbourFields {
  readonly name: SignText;
  readonly reading?: string;
  /** Upper-case name for operators that set it so. */
  readonly nameCapitals?: string;
  readonly code?: StationCode;
}

/** Everything a platform's name sign can show. What is left out does not appear. */
export interface NameSignFields extends NeighbourFields {
  /** Smaller first part of a name, such as a company or a province. */
  readonly namePrefix?: string;
  /** Simplified Chinese and Korean names, for signs that carry them. */
  readonly nameZh?: string;
  readonly nameKo?: string;
  readonly left?: NeighbourFields;
  readonly right?: NeighbourFields;
  /** The side trains of this platform run towards. */
  readonly towards: 'left' | 'right';
  readonly line: SignText;
  readonly lineCode?: string;
  readonly lineColorHex: string;
  /** A second number and colour where the platform belongs to two through-running lines. */
  readonly code2?: StationCode;
  readonly lineColor2Hex?: string;
  /** Town the station is in. */
  readonly town?: string;
  /** Fare zone character in the corner. */
  readonly zone?: string;
}

export function stationCode(whole: string): StationCode {
  const letters = /^\D*/.exec(whole)?.[0] ?? '';
  return { whole, letters: letters.replace(/-$/, ''), digits: whole.slice(letters.length) };
}
