import type { LocalizedNames, SkId, SourceRecord } from '@senkiro/contracts';

/**
 * 2D seat layout data (P4-S5-B). Everything is in millimetres on a plan drawing:
 * `x` runs from the left body end to the right, `y` from the top side of the drawing to the
 * bottom side. Which way the left end points is stated by `Formation.ends`.
 */

/** Plan position of a rectangle. `length` runs along the car, `width` across it. */
export interface PlanRect {
  x: number;
  y: number;
  length: number;
  width: number;
}

/** Double-decker cars have `main` floors at both ends and `upper` / `lower` in the middle. */
export type DeckId = 'main' | 'upper' | 'lower';

export interface DeckExtent {
  id: DeckId;
  xStart: number;
  xEnd: number;
}

export type SeatForm =
  /** Bench along the side wall. */
  | 'longitudinal'
  /** Row seat that cannot be turned. */
  | 'transverse-fixed'
  /** Row seat whose backrest flips over (転換クロスシート). */
  | 'transverse-flip'
  /** Row seat that rotates on its base (回転リクライニングシート). */
  | 'transverse-rotating';

/** Direction a passenger faces on the drawing; `variable` when the seat can be reversed. */
export type SeatFacing = 'left' | 'right' | 'up' | 'down' | 'variable';

export type SeatClass = 'ordinary' | 'green' | 'premium';

export type SeatTag =
  /** Reserved first for wheelchair users and companions. */
  | 'wheelchair-priority'
  /** Not offered on some trains; the reason is in `note`. */
  | 'restricted-sale';

export interface SeatRecord extends PlanRect {
  /** Unique within the car. An internal key, never shown as a seat number. */
  id: string;
  deck: DeckId;
  form: SeatForm;
  facing: SeatFacing;
  reversible: boolean;
  /** Official seat number, or `null` when there is none or none could be found. */
  seatNo: string | null;
  seatClass: SeatClass;
  /** `null` when no source settles whether this is a priority seat. */
  priority: boolean | null;
  tags: readonly SeatTag[];
  note: LocalizedNames | null;
}

export type AreaKind =
  | 'cab'
  | 'crew-room'
  | 'toilet'
  | 'accessible-toilet'
  | 'women-toilet'
  | 'urinal'
  | 'washroom'
  | 'wheelchair-space'
  | 'free-space'
  | 'multipurpose-room'
  | 'luggage'
  | 'service'
  | 'cafe'
  | 'bench'
  | 'booth'
  | 'stairs'
  /** Drawn in the source without saying what it is. */
  | 'unidentified';

export interface AreaRecord extends PlanRect {
  id: string;
  deck: DeckId;
  kind: AreaKind;
  /** Some wheelchair spaces carry an official seat number. */
  seatNo: string | null;
  note: LocalizedNames | null;
}

export type CarSide = 'top' | 'bottom';

export interface DoorRecord {
  id: string;
  side: CarSide;
  /** Left edge of the clear opening. */
  x: number;
  width: number;
  kind: 'passenger' | 'crew';
}

export interface WindowRecord {
  side: CarSide;
  x: number;
  length: number;
}

export interface AisleRecord extends PlanRect {
  deck: DeckId;
}

export interface BodyEnd {
  kind: 'gangway' | 'cab';
  /** Length over which the body narrows; `0` for a square end. */
  taperMm: number;
  /** Width left at the very tip. Ignored when `taperMm` is `0`. */
  tipWidthMm: number;
}

export type EvidenceLevel =
  /** Read off a drawing published by the operator. */
  | 'official-diagram'
  /** Worked out from photos, press articles and published counts. */
  | 'inferred';

export type NumberingStatus =
  /** Numbers come from the operator. */
  | 'official'
  /** The car runs without seat numbers. */
  | 'none'
  /** The car has seat numbers but no reliable source for them was found. */
  | 'not-found';

export interface LayoutEvidence {
  /** Which seats exist and where they are relative to one another. */
  arrangement: EvidenceLevel;
  numbering: NumberingStatus;
  /** Positions in millimetres. */
  geometry: 'scaled-from-diagram' | 'inferred';
  windows: 'official-diagram' | 'photo' | 'not-found';
  note: LocalizedNames;
}

/** Why the drawn seats differ from the published count. */
export interface CapacityDifference {
  published: number;
  drawn: number;
  reason: LocalizedNames;
}

export interface CapacityRecord {
  /** Published number of seats, `null` when not found. */
  seats: number | null;
  /** Published capacity including standing passengers, `null` when not found. */
  total: number | null;
  sourceIds: readonly string[];
  /** `null` exactly when the drawn count equals `seats`, or `seats` is unknown. */
  difference: CapacityDifference | null;
  /** Folding seats that the published count leaves out. */
  note: LocalizedNames | null;
}

export interface CarLayout {
  /** Unique within the book. */
  id: string;
  names: LocalizedNames;
  lengthMm: number;
  widthMm: number;
  leftEnd: BodyEnd;
  rightEnd: BodyEnd;
  decks: readonly DeckExtent[];
  doors: readonly DoorRecord[];
  /** `null` when no source shows the windows. */
  windows: readonly WindowRecord[] | null;
  seats: readonly SeatRecord[];
  areas: readonly AreaRecord[];
  aisles: readonly AisleRecord[];
  capacity: CapacityRecord;
  evidence: LayoutEvidence;
  sourceIds: readonly string[];
}

export type DesignationKind =
  | 'green'
  | 'premium'
  | 'reserved'
  | 'non-reserved'
  | 'women-only'
  | 'business'
  | 'mild-cooling';

export interface CarDesignation {
  kind: DesignationKind;
  /** When it applies. `null` means at all times. */
  condition: LocalizedNames | null;
  sourceIds: readonly string[];
}

export interface AlternateLayout {
  layoutId: string;
  condition: LocalizedNames;
}

export interface MissingCar {
  reason: LocalizedNames;
  /** Where we looked before giving up. */
  checked: readonly string[];
}

interface FormationCarBase {
  carNo: number;
  modelCode: string | null;
  designations: readonly CarDesignation[];
}

export interface DrawnFormationCar extends FormationCarBase {
  layoutId: string;
  alternates: readonly AlternateLayout[];
  missing: null;
}

/** A car we could not draw. It is shown as missing and never replaced by another car. */
export interface MissingFormationCar extends FormationCarBase {
  layoutId: null;
  alternates: readonly [];
  missing: MissingCar;
}

export type FormationCar = DrawnFormationCar | MissingFormationCar;

export interface Formation {
  id: string;
  names: LocalizedNames;
  /** Direction or terminus each end of the drawing points to. */
  ends: { left: LocalizedNames; right: LocalizedNames };
  /** In drawing order, left to right. */
  cars: readonly FormationCar[];
  /** Published figures for the whole train, `null` when not found. */
  published: { seats: number | null; total: number | null };
  note: LocalizedNames | null;
  sourceIds: readonly string[];
}

/** Something the book leaves out, with where we looked. */
export interface LayoutGap {
  subject: LocalizedNames;
  reason: LocalizedNames;
  checked: readonly string[];
}

export interface SeatLayoutBook {
  vehicleId: SkId<'vehicle'>;
  sources: readonly SourceRecord[];
  layouts: readonly CarLayout[];
  formations: readonly Formation[];
  gaps: readonly LayoutGap[];
}
