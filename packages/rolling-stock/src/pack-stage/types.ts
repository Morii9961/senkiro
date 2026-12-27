import type { AppTheme, Locale } from '@senkiro/contracts';

/** A point in car space: metres, +X towards the front, +Y up, +Z right, rail top Y=0. */
export type Point3 = readonly [x: number, y: number, z: number];

export interface PackFile {
  readonly url: string;
  readonly bytes: number;
  readonly sha256: string;
}

/** A place to stand inside the car. */
export interface InteriorSpot {
  readonly id: string;
  readonly label: Readonly<Record<Locale, string>>;
  readonly eye: Point3;
  readonly look: Point3;
  /** Focal length on a 36 mm wide frame. */
  readonly lensMm: number;
  /**
   * How far the eye may move along the car: a stretch of the aisle that was measured free of
   * seats, poles and walls. Null keeps the eye where it is.
   */
  readonly walkX: readonly [min: number, max: number] | null;
  /** Underside of the ceiling at its lowest: the lamps are lit just below it. */
  readonly ceilingY: number;
}

export interface PackStageCar {
  /** Changes whenever another model has to be shown. */
  readonly key: string;
  /** Spoken name of the picture, for example "E259 クハE258-3". */
  readonly title: string;
  readonly original: PackFile;
  /** A smaller version of the same car, shown until the original has arrived. */
  readonly preview: PackFile | null;
  readonly lengthM: number;
  readonly widthM: number;
  readonly topM: number;
  readonly gaugeM: number;
  readonly bogieCentersM: readonly number[];
  readonly saloon: readonly InteriorSpot[];
  readonly cab: InteriorSpot | null;
  /** Colour of the lamps in the saloon; white when left out. */
  readonly lampColor?: string;
}

export type PackStageView = 'exterior' | 'saloon' | 'cab';
export type ExteriorAngle = 'quarter' | 'side' | 'rear' | 'roof' | 'bogie';

export type PackFailure =
  /** The request never reached a server. */
  | 'network'
  /** The server has no such file. */
  | 'missing'
  /** The file is not the one named in the manifest. */
  | 'checksum'
  /** The file arrived but could not be shown. */
  | 'decode'
  | 'webgl';

export type PackStagePhase =
  /** Nothing to see yet, a file is on its way. */
  | 'loading'
  /** The preview is on the stage; the original may be on its way. */
  | 'preview'
  | 'original'
  /** No preview exists and the original was not asked for. */
  | 'empty'
  | 'failed';

export interface PackStageState {
  readonly phase: PackStagePhase;
  /** Set while the original is being downloaded. */
  readonly download: { readonly loaded: number; readonly total: number } | null;
  /** Why nothing is shown (`failed`), or why the original is missing (`preview`). */
  readonly failure: PackFailure | null;
}

export interface PackStageStats {
  readonly key: string | null;
  readonly view: PackStageView;
  readonly theme: AppTheme;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly framesRendered: number;
  readonly framePending: boolean;
  readonly liveModels: number;
  readonly camera: Point3;
  readonly disposed: boolean;
}
