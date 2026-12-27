/**
 * Loads PLATEAU features for an area from the datasets a `CityPackConfig` declares. CityGML is
 * preferred: the per-municipality zip is read through HTTP ranges and only the third-level mesh
 * files covering the area are fetched. Datasets without a CityGML zip fall back to their 3D Tiles
 * tileset (buildings only). Provenance (zip entries, CRCs, sizes) is recorded for the manifest.
 */

import type { GeoidSampler, PlateauDatasetSource } from '@senkiro/city-3d-core';
import type { CompileContext } from '../context.ts';
import type { DatasetHeightGuard } from '../height-policy.ts';
import { type LonLatBox, mesh3CodesCovering } from '../sources/geo-grids.ts';
import { RemoteZip, type ZipEntry } from '../sources/remote-zip.ts';
import {
  type PlateauBuilding,
  type PlateauPointFeature,
  parseBuildings,
  parseCityFurniture,
  parseCodeList,
  parseSolitaryVegetation,
} from './citygml-parser.ts';
import { readTiles3dBuildings } from './tiles3d-reader.ts';

export type PlateauFeatureKind = 'bldg' | 'veg' | 'frn';

export interface PlateauEntryRecord {
  readonly name: string;
  readonly crc32: string;
  readonly compressedBytes: number;
  readonly uncompressedBytes: number;
}

export interface PlateauProvenance {
  readonly catalogIds: string[];
  readonly attributionId: string;
  readonly kind: 'citygml-zip' | '3dtiles';
  readonly url: string;
  readonly resolvedUrl: string;
  readonly totalBytes: number | null;
  readonly entries: PlateauEntryRecord[];
  readonly featureCount: number;
}

export interface PlateauBuildingWithSource extends PlateauBuilding {
  readonly attributionId: string;
  readonly datum: 'orthometric_tp';
}

export interface PlateauPointWithSource extends PlateauPointFeature {
  readonly attributionId: string;
  /** Resolved code-list label of `functionCode`, if a code list was available. */
  readonly functionLabel: string | null;
}

function utf8(bytes: Uint8Array): string {
  // PLATEAU files start with a UTF-8 BOM.
  const text = new TextDecoder('utf-8').decode(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function datasetsOf(ctx: CompileContext, kind: PlateauFeatureKind): PlateauDatasetSource[] {
  return ctx.config.plateauDatasets.filter((d) => {
    if (d.featureType !== kind) {
      return false;
    }
    // Vegetation: only solitary trees become instances; plant-cover areas are not used.
    return kind !== 'veg' || /SolitaryVegetationObject/i.test(d.catalogId);
  });
}

export class PlateauSource {
  readonly #ctx: CompileContext;
  readonly #guard: DatasetHeightGuard;
  readonly #geoid: GeoidSampler | null;
  readonly #zips = new Map<string, Promise<RemoteZip>>();
  readonly provenance: PlateauProvenance[] = [];

  constructor(ctx: CompileContext, guard: DatasetHeightGuard, geoid: GeoidSampler | null) {
    this.#ctx = ctx;
    this.#guard = guard;
    this.#geoid = geoid;
  }

  #zip(url: string): Promise<RemoteZip> {
    let pending = this.#zips.get(url);
    if (!pending) {
      pending = RemoteZip.open(this.#ctx.fetcher, url);
      this.#zips.set(url, pending);
    }
    return pending;
  }

  /** Groups datasets of one kind by their CityGML zip (several catalog ids share one zip). */
  #groups(kind: PlateauFeatureKind): { zipUrl: string | null; datasets: PlateauDatasetSource[] }[] {
    const groups = new Map<string, PlateauDatasetSource[]>();
    const tiles: PlateauDatasetSource[] = [];
    for (const d of datasetsOf(this.#ctx, kind)) {
      if (d.citygmlZipUrl) {
        const list = groups.get(d.citygmlZipUrl) ?? [];
        list.push(d);
        groups.set(d.citygmlZipUrl, list);
      } else {
        tiles.push(d);
      }
    }
    return [
      ...[...groups].map(([zipUrl, datasets]) => ({ zipUrl, datasets })),
      ...tiles.map((d) => ({ zipUrl: null, datasets: [d] })),
    ];
  }

  /** The mesh files of one feature type inside `box`, inflated one at a time. */
  async *#meshFiles(
    zip: RemoteZip,
    kind: PlateauFeatureKind,
    box: LonLatBox,
  ): AsyncGenerator<{ entry: ZipEntry; bytes: Uint8Array }> {
    const meshes = new Set(mesh3CodesCovering(box));
    const name = new RegExp(`^udx/${kind}/(\\d{8})_${kind}_\\d+(_[A-Za-z0-9]+)*\\.gml$`);
    for (const entry of zip.entries) {
      if (meshes.has(name.exec(entry.name)?.[1] ?? '')) {
        this.#ctx.log(`  PLATEAU ${entry.name} (${(entry.compressedSize / 1e6).toFixed(1)} MB)`);
        yield { entry, bytes: await zip.read(entry) };
      }
    }
  }

  #record(
    datasets: readonly PlateauDatasetSource[],
    kind: PlateauProvenance['kind'],
    url: string,
    resolvedUrl: string,
    totalBytes: number | null,
    entries: readonly ZipEntry[],
    featureCount: number,
  ): void {
    this.provenance.push({
      catalogIds: datasets.map((d) => d.catalogId),
      attributionId: (datasets[0] as PlateauDatasetSource).attributionId,
      kind,
      url,
      resolvedUrl,
      totalBytes,
      entries: entries.map((e) => ({
        name: e.name,
        crc32: e.crc32.toString(16).padStart(8, '0'),
        compressedBytes: e.compressedSize,
        uncompressedBytes: e.uncompressedSize,
      })),
      featureCount,
    });
  }

  async loadBuildings(box: LonLatBox): Promise<PlateauBuildingWithSource[]> {
    const all: PlateauBuildingWithSource[] = [];
    for await (const batch of this.buildingBatches(box)) {
      for (const building of batch) {
        all.push(building);
      }
    }
    return all;
  }

  /** Keep first occurrence and ZIP order across files, without retaining their geometry. */
  async *buildingBatches(box: LonLatBox): AsyncGenerator<PlateauBuildingWithSource[]> {
    const seen = new Set<string>();
    for (const group of this.#groups('bldg')) {
      const first = group.datasets[0] as PlateauDatasetSource;
      if (group.zipUrl) {
        const zip = await this.#zip(group.zipUrl);
        const entries: ZipEntry[] = [];
        let count = 0;
        for await (const { entry, bytes } of this.#meshFiles(zip, 'bldg', box)) {
          entries.push(entry);
          const parsed = parseBuildings(bytes);
          const heights = new Float64Array(
            parsed.reduce(
              (n, b) => n + b.polygons.reduce((m, p) => m + p.exterior.length / 3, 0),
              0,
            ),
          );
          let k = 0;
          for (const b of parsed) {
            for (const p of b.polygons) {
              for (let i = 2; i < p.exterior.length; i += 3) {
                heights[k] = p.exterior[i] as number;
                k += 1;
              }
            }
          }
          this.#guard.passThrough(`${zip.url}#${entry.name}`, 'plateau-citygml', heights);
          const batch: PlateauBuildingWithSource[] = [];
          for (const b of parsed) {
            if (!seen.has(b.gmlId)) {
              seen.add(b.gmlId);
              batch.push({
                ...b,
                attributionId: first.attributionId,
                datum: 'orthometric_tp',
              });
              count += 1;
            }
          }
          yield batch;
        }
        this.#record(
          group.datasets,
          'citygml-zip',
          group.zipUrl,
          zip.url,
          zip.totalBytes,
          entries,
          count,
        );
      } else {
        const result = await readTiles3dBuildings(this.#ctx.fetcher, first.url, box);
        const batch: PlateauBuildingWithSource[] = [];
        for (const b of result.buildings) {
          const n = b.polygons.reduce((m, p) => m + p.exterior.length / 3, 0);
          const heights = new Float64Array(n);
          const lonLat = new Float64Array(n * 2);
          let k = 0;
          for (const p of b.polygons) {
            for (let i = 0; i < p.exterior.length; i += 3) {
              lonLat[k * 2] = p.exterior[i] as number;
              lonLat[k * 2 + 1] = p.exterior[i + 1] as number;
              heights[k] = p.exterior[i + 2] as number;
              k += 1;
            }
          }
          this.#guard.subtractGeoidOnce(
            `${first.url}#${b.gmlId}`,
            'plateau-3dtiles',
            heights,
            lonLat,
            this.#geoid,
          );
          k = 0;
          for (const p of b.polygons) {
            const ext = p.exterior as Float64Array;
            for (let i = 2; i < ext.length; i += 3) {
              ext[i] = heights[k] as number;
              k += 1;
            }
          }
          if (!seen.has(b.gmlId)) {
            seen.add(b.gmlId);
            batch.push({
              ...b,
              attributionId: first.attributionId,
              datum: 'orthometric_tp',
            });
          }
        }
        yield batch;
        this.#record(
          group.datasets,
          '3dtiles',
          first.url,
          first.url,
          null,
          [],
          result.buildings.length,
        );
      }
    }
  }

  async loadPointFeatures(kind: 'veg' | 'frn', box: LonLatBox): Promise<PlateauPointWithSource[]> {
    const out = new Map<string, PlateauPointWithSource>();
    for (const group of this.#groups(kind)) {
      if (!group.zipUrl) {
        continue; // Point features are read from CityGML only.
      }
      const first = group.datasets[0] as PlateauDatasetSource;
      const zip = await this.#zip(group.zipUrl);
      const entries: ZipEntry[] = [];
      let labels = new Map<string, string>();
      if (kind === 'frn') {
        const codeList = zip.entry('codelists/CityFurniture_function.xml');
        if (codeList) {
          labels = parseCodeList(utf8(await zip.read(codeList)));
        }
      }
      let count = 0;
      for await (const { entry, bytes } of this.#meshFiles(zip, kind, box)) {
        entries.push(entry);
        const parsed = kind === 'veg' ? parseSolitaryVegetation(bytes) : parseCityFurniture(bytes);
        this.#guard.passThrough(
          `${zip.url}#${entry.name}`,
          'plateau-citygml',
          Float64Array.from(parsed, (p) => p.lonLatH[2]),
        );
        for (const p of parsed) {
          if (!out.has(p.gmlId)) {
            out.set(p.gmlId, {
              ...p,
              attributionId: first.attributionId,
              functionLabel: p.functionCode !== null ? (labels.get(p.functionCode) ?? null) : null,
            });
            count += 1;
          }
        }
      }
      this.#record(
        group.datasets,
        'citygml-zip',
        group.zipUrl,
        zip.url,
        zip.totalBytes,
        entries,
        count,
      );
    }
    return [...out.values()];
  }
}
