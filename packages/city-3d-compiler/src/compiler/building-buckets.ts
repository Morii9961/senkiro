import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { CITY_TILE_SIZE_M, type TileIndex } from '@senkiro/city-3d-core';
import { type ProjectedBuilding, projectBuildings } from './building-compiler.ts';
import type { CompileContext } from './context.ts';
import { GI_APRON_M } from './gi-probe-baker.ts';
import type { PlateauBuildingWithSource } from './plateau/plateau-source.ts';

function key({ tx, ty }: TileIndex): string {
  return `${tx}_${ty}`;
}

/** One fragment per source file and target tile. V8 preserves float64 rings exactly.
 * These files live for a single run only, never in a pack or a resumable checkpoint. */
export class BuildingBuckets {
  readonly #dir: string;
  readonly #files = new Map<string, string[]>();

  private constructor(dir: string, tiles: readonly TileIndex[]) {
    this.#dir = dir;
    for (const tile of tiles) {
      this.#files.set(key(tile), []);
    }
  }

  static async create(tiles: readonly TileIndex[], parent = tmpdir()): Promise<BuildingBuckets> {
    await mkdir(parent, { recursive: true });
    return new BuildingBuckets(await mkdtemp(join(parent, 'buildings-')), tiles);
  }

  async close(): Promise<void> {
    await rm(this.#dir, { recursive: true, force: true });
  }

  async add(ctx: CompileContext, batch: readonly PlateauBuildingWithSource[]): Promise<number> {
    const groups = new Map<string, ProjectedBuilding[]>();
    const projected = projectBuildings(ctx, batch);
    for (const building of projected) {
      // Include the actual footprint in neighbouring GI rasters, even for a long cut building.
      let minE = building.centroidE,
        maxE = minE;
      let minN = building.centroidN,
        maxN = minN;
      for (const { exterior } of building.polygons) {
        for (let i = 0; i < exterior.length; i += 3) {
          const e = exterior[i] as number;
          const n = exterior[i + 1] as number;
          minE = Math.min(minE, e);
          maxE = Math.max(maxE, e);
          minN = Math.min(minN, n);
          maxN = Math.max(maxN, n);
        }
      }
      // The original WGS84 rings are no longer read after projection.
      const record = { ...building, source: { ...building.source, polygons: [] } };
      for (
        let ty = Math.floor((minN - GI_APRON_M) / CITY_TILE_SIZE_M);
        ty <= Math.floor((maxN + GI_APRON_M) / CITY_TILE_SIZE_M);
        ty++
      ) {
        for (
          let tx = Math.floor((minE - GI_APRON_M) / CITY_TILE_SIZE_M);
          tx <= Math.floor((maxE + GI_APRON_M) / CITY_TILE_SIZE_M);
          tx++
        ) {
          const id = key({ tx, ty });
          if (!this.#files.has(id)) {
            continue;
          }
          const group = groups.get(id) ?? [];
          group.push(record);
          groups.set(id, group);
        }
      }
    }
    for (const [id, group] of groups) {
      const paths = this.#files.get(id) as string[];
      const path = join(this.#dir, `${id}-${paths.length}`);
      await writeFile(path, serialize(group));
      paths.push(path);
    }
    return projected.length;
  }

  async read(tile: TileIndex): Promise<ProjectedBuilding[]> {
    const out: ProjectedBuilding[] = [];
    for (const path of this.#files.get(key(tile)) ?? []) {
      for (const building of deserialize(await readFile(path))) {
        out.push(building);
      }
    }
    return out;
  }
}
