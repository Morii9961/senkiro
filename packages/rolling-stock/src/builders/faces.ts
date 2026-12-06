import { BoxGeometry, CylinderGeometry, type Group, MeshStandardMaterial } from 'three';
import type { LodLevel } from '../types.ts';
import { addPart, type MaterialBank } from './primitives.ts';

/**
 * Series-specific cab faces for flat-fronted cars (P3.5-W1-S5 S3).
 *
 * Each face follows the licensed reference photo named in `identification.ts`. Sizes are
 * schematic: the photos give layout and colour, not dimensions, so every value here is an
 * approximation chosen to keep the cue readable at catalogue thumbnail size.
 */
export interface FaceFrame {
  /** X of the hull's front station (car front faces +X). */
  readonly frontX: number;
  readonly floorY: number;
  readonly topY: number;
  /** Half width of the face at the front station. */
  readonly halfWidth: number;
}

function material(color: string, metalness = 0.2, roughness = 0.45): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, metalness, roughness });
}

function bar(
  group: Group,
  name: string,
  mat: MeshStandardMaterial,
  size: readonly [number, number, number],
  pos: readonly [number, number, number],
  rot?: readonly [number, number, number],
): void {
  addPart(group, name, new BoxGeometry(size[0], size[1], size[2]), mat, pos, rot);
}

function roundLamp(
  group: Group,
  name: string,
  mat: MeshStandardMaterial,
  radius: number,
  pos: readonly [number, number, number],
): void {
  const geo = new CylinderGeometry(radius, radius, 0.06, 16);
  geo.rotateZ(Math.PI / 2);
  addPart(group, name, geo, mat, pos);
}

/**
 * JR West 223 (photo VEH-223-01): flat light-grey face, three near-flat panes, destination
 * display above the door, blue and brown lines under the windows, a horizontal pair of round
 * lamps on each side, silver skirt.
 */
export function addJr223Face(
  group: Group,
  lod: LodLevel,
  frame: FaceFrame,
  materials: MaterialBank,
): void {
  const { frontX: x, floorY: f, halfWidth: hw } = frame;
  const w = hw * 2;
  const face = material('#b9bec5', 0.35, 0.4);
  const frameGrey = material('#9aa0a8', 0.4, 0.4);
  const silver = material('#c9cdd3', 0.55, 0.32);
  bar(group, 'Face223_Panel', face, [0.08, 2.18, w], [x + 0.02, f + 1.13, 0]);
  bar(group, 'Face223_Header', materials.cabMask, [0.09, 0.2, w * 0.86], [x + 0.04, f + 2.06, 0]);
  bar(
    group,
    'Face223_GlassL',
    materials.glass,
    [0.09, 0.92, hw * 0.62],
    [x + 0.05, f + 1.48, -hw * 0.6],
  );
  bar(
    group,
    'Face223_GlassR',
    materials.glass,
    [0.09, 0.92, hw * 0.62],
    [x + 0.05, f + 1.48, hw * 0.6],
  );
  bar(group, 'Face223_DoorFrame', frameGrey, [0.085, 1.92, hw * 0.42], [x + 0.045, f + 1.02, 0]);
  bar(group, 'Face223_DoorGlass', materials.glass, [0.1, 0.78, hw * 0.3], [x + 0.055, f + 1.46, 0]);
  bar(group, 'Face223_LineBlue', materials.accentPrimary, [0.1, 0.07, w], [x + 0.05, f + 0.92, 0]);
  bar(
    group,
    'Face223_LineBrown',
    materials.accentSecondary,
    [0.1, 0.05, w],
    [x + 0.05, f + 0.84, 0],
  );
  if (lod !== 'low') {
    for (const side of [-1, 1]) {
      for (const [i, dz] of [0.56, 0.82].entries()) {
        roundLamp(group, `Face223_Lamp_${side}_${i}`, materials.headlight, 0.085, [
          x + 0.08,
          f + 0.62,
          side * hw * dz,
        ]);
      }
    }
  }
  bar(group, 'Face223_Skirt', silver, [0.42, 0.42, w * 0.9], [x + 0.08, f - 0.12, 0]);
}

/**
 * JR West 225 (photo VEH-225-01): dark mask over the upper face whose outline drops toward the
 * centre door, a lower crash zone that juts forward, slanted triangular lamp housings at the
 * outer lower edge of the mask, silver posts at both corners, and the blue/brown lines only on
 * the lower bulge.
 */
export function addJr225Face(
  group: Group,
  lod: LodLevel,
  frame: FaceFrame,
  materials: MaterialBank,
): void {
  const { frontX: x, floorY: f, halfWidth: hw } = frame;
  const w = hw * 2;
  const mask = material('#3a4047', 0.25, 0.5);
  const silver = material('#d3d7dc', 0.6, 0.3);
  const bulge = material('#c3c8ce', 0.45, 0.36);
  const jut = 0.32;
  bar(group, 'Face225_Bulge', bulge, [jut, 0.92, w * 0.94], [x + jut / 2, f + 0.46, 0]);
  bar(group, 'Face225_Mask', mask, [0.1, 1.32, w * 0.96], [x + 0.04, f + 1.58, 0]);
  bar(group, 'Face225_MaskDip', mask, [0.1, 0.5, hw * 0.62], [x + jut + 0.02, f + 0.72, 0]);
  bar(
    group,
    'Face225_GlassL',
    materials.glass,
    [0.08, 0.86, hw * 0.6],
    [x + 0.08, f + 1.62, -hw * 0.6],
  );
  bar(
    group,
    'Face225_GlassR',
    materials.glass,
    [0.08, 0.86, hw * 0.6],
    [x + 0.08, f + 1.62, hw * 0.6],
  );
  bar(group, 'Face225_DoorGlass', materials.glass, [0.09, 0.82, hw * 0.3], [x + 0.09, f + 1.58, 0]);
  bar(
    group,
    'Face225_LineBlue',
    materials.accentPrimary,
    [jut + 0.02, 0.07, w * 0.95],
    [x + jut / 2 + 0.01, f + 0.34, 0],
  );
  bar(
    group,
    'Face225_LineBrown',
    materials.accentSecondary,
    [jut + 0.02, 0.05, w * 0.95],
    [x + jut / 2 + 0.01, f + 0.26, 0],
  );
  for (const side of [-1, 1]) {
    bar(
      group,
      `Face225_Post_${side}`,
      silver,
      [jut + 0.14, 2.1, 0.14],
      [x + jut / 2, f + 1.05, side * hw * 0.98],
    );
    if (lod !== 'low') {
      const tilt = side * 0.52;
      bar(
        group,
        `Face225_LampHousing_${side}`,
        mask,
        [0.12, 0.2, hw * 0.4],
        [x + jut + 0.04, f + 0.8, side * hw * 0.64],
        [tilt, 0, 0],
      );
      bar(
        group,
        `Face225_Lamp_${side}`,
        materials.headlight,
        [0.06, 0.11, hw * 0.3],
        [x + jut + 0.1, f + 0.8, side * hw * 0.64],
        [tilt, 0, 0],
      );
    }
  }
  bar(group, 'Face225_Skirt', silver, [0.6, 0.46, w * 0.92], [x + 0.2, f - 0.12, 0]);
}

/**
 * Keihan 8000 (photo VEH-KEIHAN-8000-01): red upper face, black mask with three panes, square
 * lamps at the lower corners on the yellow part, grey skirt. The dove emblem is a trademark and
 * is deliberately not modelled.
 */
export function addKeihan8000Face(
  group: Group,
  lod: LodLevel,
  frame: FaceFrame,
  materials: MaterialBank,
): void {
  const { frontX: x, floorY: f, halfWidth: hw } = frame;
  const w = hw * 2;
  const grey = material('#8e949b', 0.4, 0.45);
  bar(
    group,
    'Face8000_RedHeader',
    materials.accentPrimary,
    [0.08, 0.32, w * 0.98],
    [x + 0.03, f + 2.08, 0],
  );
  bar(group, 'Face8000_Mask', materials.cabMask, [0.08, 1.02, w * 0.96], [x + 0.035, f + 1.42, 0]);
  bar(
    group,
    'Face8000_GlassL',
    materials.glass,
    [0.09, 0.78, hw * 0.6],
    [x + 0.05, f + 1.46, -hw * 0.62],
  );
  bar(
    group,
    'Face8000_GlassR',
    materials.glass,
    [0.09, 0.78, hw * 0.6],
    [x + 0.05, f + 1.46, hw * 0.62],
  );
  bar(
    group,
    'Face8000_DoorGlass',
    materials.glass,
    [0.09, 0.7, hw * 0.32],
    [x + 0.05, f + 1.42, 0],
  );
  bar(
    group,
    'Face8000_RedLine',
    materials.accentPrimary,
    [0.09, 0.06, w * 0.98],
    [x + 0.04, f + 0.88, 0],
  );
  if (lod !== 'low') {
    for (const side of [-1, 1]) {
      bar(
        group,
        `Face8000_Lamp_${side}`,
        materials.headlight,
        [0.06, 0.18, hw * 0.24],
        [x + 0.06, f + 0.5, side * hw * 0.72],
      );
    }
  }
  bar(group, 'Face8000_Skirt', grey, [0.4, 0.42, w * 0.88], [x + 0.06, f - 0.12, 0]);
}
