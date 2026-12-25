import type { SignText } from '../rail-alignment.ts';

export type GuidePictogram = 'stairs' | 'escalator' | 'elevator' | 'exit' | 'airport' | 'none';
export type GuideArrow = 'down' | 'up' | 'left' | 'right' | 'none';

export interface GuideExitEntry {
  readonly ja: string;
  readonly en: string;
  /** Exit number or gate code (e.g. `A1`, `B4`, `1`), when the operator uses one. */
  readonly code?: string;
}

export interface GuideTransferEntry {
  readonly code: string;
  readonly colorHex: string;
  readonly textHex: string;
  readonly ja: string;
  readonly en: string;
  /** Circular badges for metro systems, rounded squares for rail systems. */
  readonly shape?: 'square' | 'circle';
}

/** Everything a suspended exit / transfer guide sign can show. Concrete names come from data. */
export interface GuideSignFields {
  readonly lineColorHex?: string;
  readonly accentColorHex?: string;
  readonly lineCode?: string;
  readonly arrow?: GuideArrow;
  readonly pictogram?: GuidePictogram;
  readonly exitsLabel?: SignText;
  readonly transfersLabel?: SignText;
  readonly exits: readonly GuideExitEntry[];
  readonly transfers: readonly GuideTransferEntry[];
  /** Connecting lines operated by other companies, shown in a secondary strip when present. */
  readonly otherTransfers?: SignText;
  /** Operator-specific note such as reserved-car or airport-express guidance. */
  readonly specialNote?: SignText;
}
