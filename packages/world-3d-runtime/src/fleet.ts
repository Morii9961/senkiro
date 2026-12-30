import { WorldRuntimeError } from './errors.ts';
import type { FleetPackRef } from './rail-alignment.ts';

/** Pixels from the upper left corner: x, y, width, height. */
export type PixelRect = readonly [number, number, number, number];

/** One stroke of a plate. Text stands where `artkit.ps1` of the models would set it. */
export type PlateMark =
  | {
      readonly t: 'label' | 'centered';
      readonly s: string;
      readonly at: readonly [number, number];
      readonly size: number;
      readonly color: string;
    }
  | {
      readonly t: 'round';
      readonly box: PixelRect;
      readonly radius: number;
      readonly color: string;
    }
  | {
      /** A piece of the sheet itself, `turned` by half a circle where one digit serves as another. */
      readonly t: 'copy';
      readonly from: PixelRect;
      readonly at: readonly [number, number];
      readonly turned?: boolean;
    };

/** A field of the lettering sheet that shows another car's text, and what belongs there. */
export interface FleetPlate {
  readonly rect: PixelRect;
  readonly draw: readonly PlateMark[];
}

export interface FleetCarSpec {
  /** Model file without its extension. */
  readonly file: string;
  readonly plates?: readonly FleetPlate[];
  /** Lowest floor and highest ceiling the saloon lamps light, where a car has two decks. */
  readonly lampsM?: readonly [number, number];
  /** Travel of doors with one leaf, which slides towards the middle of the car. */
  readonly singleLeafM?: number;
}

/** One stroke of a display page, as `artkit.ps1` of the models names its parts. */
export interface ScreenElement {
  readonly t: string;
  readonly color?: string;
  /** Second colour of a gradient, down the box or `along` it. */
  readonly to?: string;
  readonly along?: string;
  readonly box?: PixelRect;
  readonly at?: readonly [number, number];
  readonly radius?: number;
  /** Diameter. */
  readonly d?: number;
  readonly points?: readonly number[];
  readonly s?: string;
  readonly font?: string;
  readonly size?: number;
  /** Degrees, clockwise. */
  readonly rotate?: number;
  readonly slant?: number;
  readonly shape?: string;
  readonly ring?: string;
  readonly edge?: string;
  readonly code?: string;
  readonly top?: string;
  readonly bottom?: string;
  /** Lights up in the second colour from this speed on. */
  readonly lit?: readonly [number, string];
  readonly bind?: 'speed';
}

export interface FleetScreenFrame {
  readonly id: string;
  /** Already painted on the models. */
  readonly baked?: boolean;
  /** Next stop this page is about, for screens that follow the journey. */
  readonly next?: string;
  readonly palette?: readonly string[];
  /** One character per dot: `.` is dark, letters and digits count through the palette. */
  readonly rows?: readonly string[];
  readonly elements?: readonly ScreenElement[];
}

export interface FleetCarNumberTile {
  readonly rect: PixelRect;
  readonly back?: string;
  readonly radius?: number;
  readonly number: PixelRect;
  readonly unit: { readonly s: string; readonly box: PixelRect; readonly font: string };
  readonly font: string;
  readonly color: string;
}

export interface FleetScreen {
  readonly material: string;
  readonly kind: 'led' | 'lcd';
  /** Dots of a matrix, dot pitch in pixels and dots left blank (or cut off) around the field. */
  readonly dots?: readonly [number, number];
  readonly dotPx?: number;
  readonly margin?: readonly [number, number];
  /** Pixels of a display. */
  readonly size?: readonly [number, number];
  /** What decides the picture: time, the next stop or the speed. */
  readonly rule: 'rotate' | 'next' | 'speed';
  readonly frames: readonly FleetScreenFrame[];
  readonly carNumber?: FleetCarNumberTile;
}

export type GaugeId = 'speed' | 'monitor';

/** What the models of a series do not say themselves; written by `scripts/pack-fleet.mjs`. */
export interface FleetSpec {
  readonly schema: 'senkiro.fleet/1';
  readonly series: string;
  readonly source: string;
  /** Foremost point of a leading car, metres from its middle. */
  readonly noseM: number;
  /** Eyes of the driver, and of a passenger by a window, in the axes of the models. */
  readonly cabEyeM: readonly [number, number, number];
  readonly seatEyeM: readonly [number, number, number];
  /** The wall between cab and saloon; the lamps of the saloon end there. */
  readonly partitionM: readonly [number, number];
  /** Between the lining and the outer skin; the saloon lamps light only what is inside. */
  readonly wallM: readonly [number, number];
  /** Car 1 first. Models look towards car 1, the last one outwards. */
  readonly cars: readonly FleetCarSpec[];
  /** Cab displays that show the instruments of the running train instead of the painted page. */
  readonly gauges: Readonly<Record<string, GaugeId>>;
  readonly fonts: Readonly<Record<string, readonly [string, string]>>;
  readonly screens: readonly FleetScreen[];
}

const SPECS: Readonly<Record<string, () => Promise<{ default: unknown }>>> = {
  'jr-west-323': () => import('./fleet/jr-west-323.json'),
  'hankyu-9300': () => import('./fleet/hankyu-9300.json'),
  'jr-east-e233-0': () => import('./fleet/jr-east-e233-0.json'),
  'jr-east-e235-1000': () => import('./fleet/jr-east-e235-1000.json'),
};

/** Series of the train pack that the runtime can put on a line. */
export const FLEET_SERIES: readonly string[] = Object.keys(SPECS);

export async function loadFleetSpec(series: string): Promise<FleetSpec> {
  const load = SPECS[series];
  if (!load) {
    throw new WorldRuntimeError(
      'ALIGNMENT_INVALID',
      `No train ${series}; known: ${FLEET_SERIES.join(', ')}.`,
      series,
    );
  }
  return (await load()).default as FleetSpec;
}

/** Path of a model below the model base URL. */
export function fleetModelPath(pack: FleetPackRef, file: string): string {
  return `p4-fleet/${pack.series}/${pack.version}/${file}.glb`;
}

/**
 * Whether a car stands turned half round against the direction of travel. The last car of a pack
 * has its cab at the front of the model like every leading car, so it looks the other way.
 */
export function packCarFlipped(number: number, carCount: number, headCarNumber: number): boolean {
  const travelIsUp = headCarNumber !== 1;
  return number === carCount ? !travelIsUp : travelIsUp;
}
