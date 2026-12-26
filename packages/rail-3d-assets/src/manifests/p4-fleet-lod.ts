import { p4Fleet } from './p4-fleet.ts';

/**
 * Coarser levels of the Phase 4 trains. The GLBs live outside Git in the pack folder
 * `p4-fleet-lod/<series>/<version>/`; the near level is the original in `p4-fleet/`.
 * Entries between the series markers are written by tools/fleet-lod/build.ts.
 */
export type FleetLodLevel = 'near' | 'mid' | 'far';

export interface FleetLodNumbers {
  readonly triangles: number;
  /** Meshes times materials, as a plain glTF viewer draws them. */
  readonly draws: number;
  /** After the runtime has joined equal materials and all plain paints. */
  readonly mergedDraws: number;
  readonly vertices: number;
  /** Pictures unpacked to RGBA with mipmaps, when no other car shares them. */
  readonly textureBytes: number;
}

export interface FleetLodFile extends FleetLodNumbers {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface FleetLodCar {
  /** The original these levels were made from. */
  readonly sourceSha256: string;
  readonly near: FleetLodNumbers;
  readonly mid: FleetLodFile;
  readonly far: FleetLodFile;
}

export interface FleetLodSeries {
  readonly packId: `p4-fleet-lod/${string}`;
  readonly version: string;
  /** Version of `p4-fleet/<series>` these levels belong to. */
  readonly sourceVersion: string;
  /**
   * Nodes of the original that a level no longer has, over all cars of the series. In `far` the
   * outside parts among them live on in `body_shell`, doors closed.
   */
  readonly droppedNodes: Readonly<Record<'mid' | 'far', readonly string[]>>;
  readonly cars: Readonly<Record<string, FleetLodCar>>;
}

/** Distance from the eye to the middle of a car from which on a level is good enough, metres. */
export const fleetLodFromM = { near: 0, mid: 30, far: 80 } as const;
/** Share of the distance a car has to come back before the finer level returns. */
export const fleetLodHysteresis = 0.1;

const ORDER: readonly FleetLodLevel[] = ['near', 'mid', 'far'];

/** Level for a car at `distanceM`; `current` keeps it from flickering at the border. */
export function pickFleetLod(distanceM: number, current?: FleetLodLevel): FleetLodLevel {
  const held = current ? ORDER.indexOf(current) : -1;
  let level: FleetLodLevel = 'near';
  ORDER.forEach((l, i) => {
    if (distanceM >= fleetLodFromM[l] * (i <= held ? 1 - fleetLodHysteresis : 1)) {
      level = l;
    }
  });
  return level;
}

/**
 * Path of a car below the pack root. `file` is the name of the original without `.glb`. Null when
 * there is no such level for this version of the train, so that the caller decides what to do.
 */
export function fleetLodPath(
  pack: { readonly series: string; readonly version: string },
  file: string,
  level: FleetLodLevel,
): string | null {
  const car = Object.entries(p4Fleet[pack.series]?.cars ?? {}).find(
    ([, c]) => c.file === `${file}.glb`,
  );
  if (level === 'near') {
    return `p4-fleet/${pack.series}/${pack.version}/${file}.glb`;
  }
  const lod = p4FleetLod[pack.series];
  const entry = car && lod?.cars[car[0]];
  return entry && lod.sourceVersion === pack.version
    ? `${lod.packId}/${lod.version}/${entry[level].file}`
    : null;
}

/** Whether a node of the original is still there, under its own name, in a level. */
export function fleetLodHasNode(series: string, level: FleetLodLevel, node: string): boolean {
  return level === 'near' || !p4FleetLod[series]?.droppedNodes[level].includes(node);
}

export const p4FleetLod: Readonly<Record<string, FleetLodSeries>> = {
  // new series go above
};
