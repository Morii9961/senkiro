import type { FareZone, StationHubDataset, StationPlace } from '@senkiro/contracts';
import type { Matrix4 } from 'three';
import type { StationSelectionId } from '../../plan2d/StationPlan2D.tsx';
import type { StationPalette } from '../../theme.ts';
import { Finish } from '../materials.ts';
import { barMatrix, boxMatrix, type Point3 } from '../shape.ts';

export const SLAB_TOP = 0.14;
export const PLATFORM_TOP = 0.3;
export type SceneLayer = 'architecture' | 'glass' | 'contact';
type Tone = keyof StationPalette;
type Role = 'deck' | 'wall' | 'pilaster' | 'lintel' | 'fitting' | 'stairLanding' | 'liftDoor';

export interface StationInstance {
  owner: StationSelectionId;
  tone: Tone;
  matrix: Matrix4;
  layer: SceneLayer;
  finish: (typeof Finish)[keyof typeof Finish];
  fareZone?: FareZone;
  role?: Role;
}

function finishFor(tone: Tone, layer: SceneLayer): StationInstance['finish'] {
  if (layer === 'glass') {
    return Finish.glass;
  }
  if (tone === 'tactile') {
    return Finish.tactile;
  }
  if (tone === 'trackBed' || tone === 'roadway') {
    return Finish.ballast;
  }
  if (tone === 'unpaid' || tone === 'paid') {
    return Finish.tile;
  }
  if (tone === 'platform' || tone === 'wall' || tone === 'stairs' || tone === 'column') {
    return Finish.concrete;
  }
  return Finish.metal;
}

interface PartOptions {
  layer?: SceneLayer;
  yaw?: number;
  role?: Role;
  fareZone?: FareZone;
}

export function brushes(instances: StationInstance[], owner: StationSelectionId) {
  return {
    box(tone: Tone, point: Point3, size: Point3, options: PartOptions = {}) {
      const { yaw, layer = 'architecture', ...rest } = options;
      instances.push({
        owner,
        tone,
        layer,
        finish: finishFor(tone, layer),
        matrix: boxMatrix(point, size, yaw),
        ...rest,
      });
    },
    bar(
      tone: Tone,
      a: Point3,
      b: Point3,
      width: number,
      depth: number,
      options: Omit<PartOptions, 'yaw' | 'layer'> = {},
    ) {
      const matrix = barMatrix(a, b, width, depth);
      if (matrix) {
        instances.push({
          owner,
          tone,
          matrix,
          layer: 'architecture',
          finish: finishFor(tone, 'architecture'),
          ...options,
        });
      }
    },
  };
}

export type Brushes = ReturnType<typeof brushes>;

export interface ArchitectureContext {
  dataset: StationHubDataset;
  places: ReadonlyMap<StationPlace['id'], StationPlace>;
  elevation: (place: StationPlace) => number;
  /** Floor (ordinal) of a level record. */
  floorOf: (levelId: StationPlace['levelId']) => number | undefined;
}

export function deckTop(place: StationPlace) {
  return place.kind === 'platform' ? PLATFORM_TOP : SLAB_TOP;
}
