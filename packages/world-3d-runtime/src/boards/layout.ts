import type { SignText } from '../rail-alignment.ts';

export { UNKNOWN } from '../signage.ts';

export type SignLanguage = 'ja' | 'en';

/** Colours are CSS values, or `$name` for one that comes with the content. */
export type SignColour = string;

/** When something is shown. All given conditions must hold. */
export interface SignWhen {
  readonly phase?: readonly string[];
  readonly notPhase?: readonly string[];
  readonly language?: SignLanguage;
  /** Shown while the `everyS` long step number, modulo `of`, is one of `is`. */
  readonly turn?: { readonly everyS: number; readonly of: number; readonly is: readonly number[] };
  /** Shown only if every one of these fields is known, or only if one of them is not. */
  readonly known?: readonly string[];
  readonly unknown?: readonly string[];
  /** Shown only if this field has this value, or does not have it. */
  readonly equals?: readonly [field: string, value: string];
  readonly notEquals?: readonly [field: string, value: string];
}

/** Literal text, or a template: `{field}` is replaced by that field of the content. */
export type SignTemplate = string | SignText;

export type SignItem =
  | {
      readonly kind: 'rect';
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly fill?: SignColour;
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly radius?: number;
      readonly when?: SignWhen;
    }
  | {
      readonly kind: 'ellipse';
      /** Centre and radii. */
      readonly x: number;
      readonly y: number;
      readonly rx: number;
      readonly ry: number;
      readonly fill?: SignColour;
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly when?: SignWhen;
    }
  | {
      readonly kind: 'polygon';
      readonly points: readonly (readonly [number, number])[];
      /** An open line instead of a closed shape. */
      readonly open?: boolean;
      readonly fill?: SignColour;
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly lineCap?: 'butt' | 'round' | 'square';
      readonly when?: SignWhen;
    }
  | {
      readonly kind: 'text';
      readonly text: SignTemplate;
      readonly x: number;
      readonly y: number;
      /** Longer text is squeezed into this width, never cut off. */
      readonly w?: number;
      readonly size: number;
      readonly weight?: number;
      readonly fill?: SignColour;
      readonly align?: 'left' | 'center' | 'right';
      readonly baseline?: 'alphabetic' | 'middle';
      /** Extra space between characters, in pixels. */
      readonly tracking?: number;
      /** Extra space by number of characters, in ems: short names are set wide on many signs. */
      readonly gaps?: readonly number[];
      /** Items that stand behind the text wherever it ends, placed from there. */
      readonly trail?: readonly SignItem[];
      /** Gap added after the text end before clamping with `trailMinX`, in pixels. */
      readonly trailGap?: number;
      /** Minimum X coordinate for `trail` origin, in pixels. */
      readonly trailMinX?: number;
      readonly when?: SignWhen;
    }
  | {
      /**
       * Text set to fill a box, as on a matrix with fixed columns. A line break in the text halves
       * the characters; anything too long is squeezed.
       */
      readonly kind: 'box';
      readonly text: SignTemplate;
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly weight?: number;
      readonly fill?: SignColour;
      readonly align?: 'left' | 'center' | 'right';
      /** Two characters stand one character apart, as Japanese boards set short names. */
      readonly spread?: boolean;
      readonly capitals?: boolean;
      /** Width of a letter's cell on a matrix; half the height unless given. */
      readonly halfW?: number;
      readonly when?: SignWhen;
    }
  | {
      /** The two hands of a clock around `x`, `y`; `time` names a field such as `9:05`. */
      readonly kind: 'hands';
      readonly time: string;
      readonly x: number;
      readonly y: number;
      /** Length and width of the hour hand and of the minute hand. */
      readonly hour: readonly [number, number];
      readonly minute: readonly [number, number];
      readonly stroke: SignColour;
      readonly when?: SignWhen;
    }
  | {
      /** The same columns for one train of the list, moved down by `y`. */
      readonly kind: 'row';
      readonly row: number;
      readonly y: number;
      readonly items: readonly SignItem[];
      readonly when?: SignWhen;
    };

export type SignBackground =
  | SignColour
  | { readonly gradient: readonly (readonly [number, SignColour])[] };

/**
 * `print` is a sheet that only catches light, `lightbox` one lit from behind, `led` a matrix with
 * one canvas pixel per diode, `lcd` a screen.
 */
export type PanelKind = 'print' | 'lightbox' | 'led' | 'lcd';

/** One flat display surface: everything on it is drawn on one canvas. */
export interface SignPanel {
  readonly id: string;
  readonly kind: PanelKind;
  readonly px: readonly [number, number];
  readonly background: SignBackground;
  readonly font?: string;
  /** Matrix rows between dark separators, and the colour of diodes that are off. */
  readonly matrix?: { readonly rowDots: number; readonly gapDots: number; readonly unlit: number };
  readonly items: readonly SignItem[];
}

export interface PlacedPanel extends SignPanel {
  readonly sizeM: readonly [number, number];
  /** Centre of the front face in the frame of the hanging point. */
  readonly at: readonly [number, number, number];
  readonly tiltRad?: number;
}

export interface HousingBox {
  readonly size: readonly [number, number, number];
  readonly at: readonly [number, number, number];
  readonly colour: number;
  readonly metalness?: number;
  readonly roughness?: number;
}

/** Everything that makes one operator's departure board: the shape, the columns and the timing. */
export interface BoardLayout {
  readonly id: string;
  /** Seconds each language stays; the list runs round. */
  readonly languages: readonly (readonly [SignLanguage, number])[];
  readonly panels: readonly PlacedPanel[];
  /** `null` when the board hangs in a housing model of its own. */
  readonly housing: readonly HousingBox[] | null;
}

/**
 * `lit` wraps the face in the world lighting shader; `backlit-acrylic` renders a pure self-lit
 * emissive diffuser without lamp specular haze.
 */
export type SignMaterialMode = 'lit' | 'backlit-acrylic';

export interface SignHanger {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly height: number;
  readonly colour: number;
  readonly metalness?: number;
  readonly roughness?: number;
}

/** A station name board: one printed face in a box, the same on both sides. */
export interface NameSignLayout {
  readonly id: string;
  readonly panel: SignPanel;
  readonly sizeM: readonly [number, number];
  /** How far the face stands in front of the middle of the box. */
  readonly faceZ: number;
  /** Middle of the board below its hanging point. */
  readonly dropM: number;
  readonly housing: readonly HousingBox[];
  readonly hangers?: readonly SignHanger[];
  /** Brightness of the light behind the face. */
  readonly glow: number;
  readonly materialMode?: SignMaterialMode;
}

/** A suspended exit and transfer guide board, the same layout on both sides. */
export interface GuideSignLayout {
  readonly id: string;
  readonly panel: SignPanel;
  readonly sizeM: readonly [number, number];
  readonly faceZ: number;
  readonly dropM: number;
  readonly housing: readonly HousingBox[];
  readonly hangers?: readonly SignHanger[];
  readonly glow: number;
  readonly materialMode?: SignMaterialMode;
}
