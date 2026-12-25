import type { Locale, SkId, StationHubDataset } from '@senkiro/contracts';
import { nameText } from '../i18n.ts';
import { floorLabel } from '../plan2d/layout.ts';

/**
 * How one station complex is presented in 3D and in the explorer chrome. Values are view
 * settings carried over from the Labs (B: Umeda, C: Shinjuku) and the Kyoto round-3 review, not
 * facts about the station; a complex without an entry gets `DEFAULT_PRESENTATION`. Hub-specific
 * behaviour lives here so the UI components never test a complex ID.
 */
export interface StationPresentation {
  /** Display units per metre of elevation; `null` derives 5 units per storey. */
  elevationScale: number | null;
  /** Spreading the floors apart adds `step` display units of height per floor (ordinal). */
  explode: { step: number };
  /** «All floors» opens with the floors spread apart (the toggle starts pressed). */
  explodedByDefault: boolean;
  /**
   * Fixed home camera instead of the one derived from the 2D plan's turn: spherical
   * angles (radians, three.js `setFromSphericalCoords`) or a direction vector.
   */
  home:
    | { north: 'up' | 'left'; polar: number; azimuth: number }
    | { north: 'up' | 'left'; vector: readonly [number, number, number] }
    | null;
  /**
   * Stations that share the model with a bigger one. Opened with a place of one of these
   * picked (a link from the atlas, a refresh), the view starts on those stations.
   */
  openOnStations: readonly SkId<'station'>[];
  /** Station names float above the station's whole footprint, without line chips (Lab C). */
  stationLabelsOverFootprint: boolean;
  /** Floor buttons and titles use each level's own localized name instead of the shared label. */
  localizedFloorNames: boolean;
  /** Selecting a facility expands the guide and opens its details tab. */
  detailsOnSelect: boolean;
  /** The toolbar lists floors in a compact menu instead of a row of buttons. */
  compactFloors: boolean;
}

export const DEFAULT_PRESENTATION: StationPresentation = {
  elevationScale: null,
  explode: { step: 7.5 },
  explodedByDefault: true,
  home: null,
  openOnStations: [],
  stationLabelsOverFootprint: false,
  localizedFloorNames: false,
  detailsOnSelect: false,
  compactFloors: false,
};

const PRESENTATIONS: Readonly<Record<string, Partial<StationPresentation>>> = {
  // Kyoto (P1-S3 round 3): five floors fit a compact floor menu, floor names come from the
  // levels, and picking a facility shows its details card straight away.
  'sk:complex:kansai:kyoto': {
    localizedFloorNames: true,
    detailsOnSelect: true,
    compactFloors: true,
  },
  // Lab B: Umeda opens exploded, floors 4 units apart, from a fixed corner.
  'sk:complex:kansai:osaka-umeda': {
    explode: { step: 4 },
    home: { north: 'up', vector: [53, 67, 116] },
  },
  // Lab C: Shinjuku opens as a compact stack (decided 2026-11-29). Exploding lifts every
  // floor by 6 units, about 2.5 times Lab C's former exploded storey (×1.72) and enough for
  // adjacent floors to sit ≥ 6 % of the view apart at aspect 1.6, so covered floors such as
  // B1F show.
  'sk:complex:kanto:shinjuku': {
    elevationScale: 0.55,
    explode: { step: 6 },
    explodedByDefault: false,
    home: { north: 'left', polar: 1.1, azimuth: -0.36 },
    stationLabelsOverFootprint: true,
  },
  // Yokohama: the derived camera follows the largest floor, and the schematic areas of B1F and
  // 1F are close enough to swap; this pins the south-west view its review settled on.
  'sk:complex:kanto:yokohama': {
    home: { north: 'up', vector: [-0.805, 0.465, 0.369] },
  },
  // Tokyo and Otemachi are two complexes in the atlas and one model here.
  'sk:complex:kanto:tokyo': {
    openOnStations: ['sk:station:kanto:tokyo-metro-otemachi', 'sk:station:kanto:toei-otemachi'],
  },
};

export function presentationOf(dataset: Pick<StationHubDataset, 'complex'>): StationPresentation {
  return { ...DEFAULT_PRESENTATION, ...PRESENTATIONS[dataset.complex.id] };
}

/** Floor name for buttons and view titles, following the complex's presentation. */
export function floorDisplayName(
  dataset: Pick<StationHubDataset, 'complex' | 'levels'>,
  ordinal: number,
  locale: Locale,
): string {
  const fallback = floorLabel(dataset.levels, ordinal, locale);
  const entry = presentationOf(dataset).localizedFloorNames
    ? dataset.levels.find((level) => level.ordinal === ordinal)
    : undefined;
  return (entry ? nameText(entry.names, locale) : null) ?? fallback;
}
