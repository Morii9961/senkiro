/**
 * Cross-section profiles in track coordinates: `u` metres to the right of the centreline, `v` metres
 * above rail top. Closed profiles are listed clockwise (solid on the right of travel), so the outward
 * normal of each edge is its left perpendicular. Dimensions are nominal engineering proportions for
 * Japanese 1,067 mm narrow-gauge track; every value is overridable through `TrackCorridorOptions`.
 */

export type Profile2 = readonly (readonly [number, number])[];

/** Track gauge between the running faces of the rail heads. */
export const NARROW_GAUGE_M = 1.067;
/** Rail head width (approximately the proportions of a JIS 50N rail). */
export const RAIL_HEAD_WIDTH_M = 0.065;
export const RAIL_HEIGHT_M = 0.153;

/** Lateral offset of each rail's centre: half the gauge plus half the head width. */
export function railCentreOffsetM(
  gaugeM: number = NARROW_GAUGE_M,
  headWidthM: number = RAIL_HEAD_WIDTH_M,
): number {
  return gaugeM / 2 + headWidthM / 2;
}

/** Flat-bottom (I-section) rail around its own centre; top of rail at v = 0. */
export function railProfile(
  headWidthM: number = RAIL_HEAD_WIDTH_M,
  heightM: number = RAIL_HEIGHT_M,
): Profile2 {
  const hw = headWidthM / 2;
  const k = heightM / RAIL_HEIGHT_M;
  const web = 0.0075 * k;
  const foot = 0.0635 * k;
  return [
    [-hw, -0.012 * k],
    [-hw + 0.0045, -0.002 * k],
    [-hw + 0.0145, 0],
    [hw - 0.0145, 0],
    [hw - 0.0045, -0.002 * k],
    [hw, -0.012 * k],
    [hw, -0.04 * k],
    [web, -0.052 * k],
    [web, -0.112 * k],
    [foot, -0.14 * k],
    [foot, -heightM],
    [-foot, -heightM],
    [-foot, -0.14 * k],
    [-web, -0.112 * k],
    [-web, -0.052 * k],
    [-hw, -0.04 * k],
  ];
}

export interface BallastSection {
  /** Ballast top surface height (below sleeper top so sleepers stand proud). */
  readonly topV: number;
  readonly shoulderHalfWidthM: number;
  readonly bottomV: number;
  /** Horizontal run per metre of drop on the side slopes (1 : slope). */
  readonly slope: number;
}

/** Open profile across the top and both slopes of the ballast bed (left → right). */
export function ballastProfile(s: BallastSection): Profile2 {
  const run = (s.topV - s.bottomV) * s.slope;
  const outer = s.shoulderHalfWidthM + run;
  return [
    [-outer, s.bottomV],
    [-s.shoulderHalfWidthM - 0.08, s.topV - 0.03],
    [-s.shoulderHalfWidthM, s.topV],
    [s.shoulderHalfWidthM, s.topV],
    [s.shoulderHalfWidthM + 0.08, s.topV - 0.03],
    [outer, s.bottomV],
  ];
}

export interface ViaductSection {
  readonly deckTopV: number;
  readonly deckHalfWidthM: number;
  readonly girderDepthM: number;
  readonly bottomHalfWidthM: number;
  readonly parapetHeightM: number;
  readonly parapetThicknessM: number;
}

/** Closed box-girder section with cantilevered deck edges. */
export function boxGirderProfile(s: ViaductSection): Profile2 {
  const top = s.deckTopV;
  const bottom = top - s.girderDepthM;
  const w = s.deckHalfWidthM;
  const b = s.bottomHalfWidthM;
  return [
    [-w, top],
    [w, top],
    [w, top - 0.25],
    [b + 0.2, top - 0.35],
    [b, bottom],
    [-b, bottom],
    [-b - 0.2, top - 0.35],
    [-w, top - 0.25],
  ];
}

/** Closed parapet wall section on one deck edge (`side` = +1 right, −1 left). */
export function parapetProfile(s: ViaductSection, side: 1 | -1): Profile2 {
  const outer = s.deckHalfWidthM;
  const inner = outer - s.parapetThicknessM;
  const bottom = s.deckTopV;
  const top = s.deckTopV + s.parapetHeightM;
  const pts: Array<[number, number]> = [
    [inner, bottom],
    [inner, top - 0.05],
    [inner + 0.05, top],
    [outer, top],
    [outer, bottom],
  ];
  // Mirroring flips the winding; reverse to stay clockwise.
  return side === 1 ? pts : pts.map(([u, v]) => [-u, v] as [number, number]).reverse();
}
