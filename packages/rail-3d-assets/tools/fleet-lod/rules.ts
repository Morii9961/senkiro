/** What each level keeps, and how coarse it may get. Metres; names are regular expressions. */
export type LodLevel = 'mid' | 'far';

export interface LevelRule {
  /** Largest distance a surface may move. */
  readonly errorM: number;
  /** The same for skin, stripes, windows and doors, which lie millimetres apart. */
  readonly skinErrorM: number;
  /** The same for what stands behind the windows. */
  readonly insideErrorM: number;
  /** Loose parts smaller than this are left out. */
  readonly pruneM: number;
  /** Nodes that keep their name and pivot. Everything else is joined into `body_shell`. */
  readonly keep: RegExp;
  /** Nodes left out altogether. */
  readonly drop: RegExp;
  /** Door leaves slide, so what they hide while closed stays. */
  readonly doorsOpen: boolean;
  /** Longest side of a picture, by the name of its material; the first match counts. */
  readonly pictures: readonly (readonly [RegExp, number])[];
  /** Cell of the depth pictures used to find out what can be seen from outside. */
  readonly cellM: number;
  readonly positionBits: number;
}

/** Runtime contract, see `blender-src/p4-fleet/common/README.md`. */
export const CONTRACT_NODES =
  /^(?:door_[LR]\d_[ab]|bogie_\w+|wheelset_\w+|sign_\w+|saloon_lcd_\w+|cab_\w+)$/;

/** Parts of the saloon: seen from outside only through the windows. */
export const INSIDE = /^(?:saloon_(?!lcd_)|tsurikawa|luggage_(?:racks|storage)|toilet_|washroom_)/;

/** Outer skin with everything that sits flush in it. */
export const SKIN =
  /^(?:body_(?:shell|decals)|side_glazing|deck_(?:shell|glazing)|door_[LR]\d_[ab]|door_headers_and_sills|cab_(?:front|chin|fender)\w*|roof_covers|sign_\w+|\w+_side_trim|pocket_glazing|door_frieze_caps)$/;

const UNDERLAY_SINK_M = 0.005;

/** Paint that lies on the sheet of a door instead of taking its place. */
export const DOOR_PAINT = /^mat_v3_(?:stripe(?:_\w+)?|film_\w+|yellow)$/;

/**
 * How far a layer sinks into the car because another one lies only 0.4 to 1.5 mm above it: the
 * roof under its colour, the core of a door under its sheet, and that sheet under the stripes of a
 * `striped` door. From 80 m a depth buffer cannot tell such a pair apart, and coarser triangles
 * would cross.
 */
export function sinkM(source: string, material: string, striped: boolean): number {
  if (!/^door_[LR]\d_[ab]$/.test(source)) {
    return SKIN.test(source) && material === 'mat_v3_roof' ? UNDERLAY_SINK_M : 0;
  }
  if (material === 'mat_v3_alloy') {
    return UNDERLAY_SINK_M * (striped ? 2 : 1);
  }
  return striped && /^mat_v3_(?:brushed|dull|red)$/.test(material) ? UNDERLAY_SINK_M : 0;
}

/**
 * Nodes on which `mat_v3_labels` are stickers on the outside of the car. They keep their picture
 * under the name `STICKERS`; the labels of the other trains are inside, on the doors.
 */
export const STICKERS = 'mat_v3_stickers';
export const LABELS_OUTSIDE = /^(?:door_header_stripes|side_glazing)$/;

/** Pictures, lamps and lettering: never pruned away. */
export const SIGNAL_MATERIALS =
  /^mat_v3_(?:head|tail|decals|destination|side_led|service_id|(?:front|side)_(?:dest|type)|lcd\w*|speed|monitor\w*)$/;

export const RULES: Readonly<Record<LodLevel, LevelRule>> = {
  mid: {
    errorM: 0.008,
    skinErrorM: 0.002,
    insideErrorM: 0.03,
    pruneM: 0.02,
    keep: /./,
    drop: /^(?:tsurikawa|luggage_(?:racks|storage)|saloon_(?!lcd_|floor|ceiling|benches|boxes|seats|end_seat)|toilet_|washroom_)/,
    doorsOpen: true,
    pictures: [
      [/_(?:decals|front|stickers)$/, 1024],
      [/_(?:destination|side_led|service_id|\w+_dest|\w+_type)$/, 768],
      [/_(?:lcd\w*|speed|monitor\w*)$/, 256],
      [/_(?:brushed|dull)$/, 512],
      [/./, 256],
    ],
    cellM: 0.02,
    positionBits: 16,
  },
  far: {
    errorM: 0.03,
    skinErrorM: 0.003,
    insideErrorM: 0.06,
    pruneM: 0.07,
    keep: /^(?:body_shell|bogie_\w+|wheelset_\w+|sign_\w+|light_\w+)$/,
    drop: /^(?:tsurikawa|luggage_(?:racks|storage)|saloon_(?!floor|ceiling)|toilet_|washroom_|cab_(?:master|reverser|mfd|seat|partition_desk))/,
    doorsOpen: false,
    pictures: [
      [/_(?:decals|front)$/, 512],
      [/_stickers$/, 256],
      [/_head$/, 64],
      [/_(?:destination|side_led|\w+_dest|\w+_type)$/, 384],
    ],
    cellM: 0.03,
    positionBits: 14,
  },
};
