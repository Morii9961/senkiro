/**
 * Growable indexed-mesh builders with vertex welding on quantised attributes. Positions are
 * tile-local metres (east, north, up).
 */

import type { BuildingMesh, BuildingRecord, DrapedSurface } from '@senkiro/city-3d-core';

class F32 {
  data = new Float32Array(1024);
  length = 0;

  push(...values: number[]): void {
    if (this.length + values.length > this.data.length) {
      const next = new Float32Array(Math.max(this.data.length * 2, this.length + values.length));
      next.set(this.data);
      this.data = next;
    }
    for (const v of values) {
      this.data[this.length] = v;
      this.length += 1;
    }
  }

  view(): Float32Array {
    return this.data.slice(0, this.length);
  }
}

class U32 {
  data = new Uint32Array(1024);
  length = 0;

  push(...values: number[]): void {
    if (this.length + values.length > this.data.length) {
      const next = new Uint32Array(Math.max(this.data.length * 2, this.length + values.length));
      next.set(this.data);
      this.data = next;
    }
    for (const v of values) {
      this.data[this.length] = v;
      this.length += 1;
    }
  }

  view(): Uint32Array {
    return this.data.slice(0, this.length);
  }
}

const Q = 1000; // millimetre welding

/** Builder for draped surfaces (position + uv). */
export class SurfaceBuilder {
  readonly #pos = new F32();
  readonly #uv = new F32();
  readonly #idx = new U32();
  readonly #weld = new Map<string, number>();

  get vertexCount(): number {
    return this.#pos.length / 3;
  }

  get triangleCount(): number {
    return this.#idx.length / 3;
  }

  vertex(e: number, n: number, u: number, uu: number, vv: number): number {
    const key = `${Math.round(e * Q)},${Math.round(n * Q)},${Math.round(u * Q)},${Math.round(uu * Q)},${Math.round(vv * Q)}`;
    const found = this.#weld.get(key);
    if (found !== undefined) {
      return found;
    }
    const id = this.vertexCount;
    this.#pos.push(e, n, u);
    this.#uv.push(uu, vv);
    this.#weld.set(key, id);
    return id;
  }

  triangle(a: number, b: number, c: number): void {
    if (a !== b && b !== c && a !== c) {
      this.#idx.push(a, b, c);
    }
  }

  build(): DrapedSurface | null {
    if (this.#idx.length === 0) {
      return null;
    }
    return { positions: this.#pos.view(), uvs: this.#uv.view(), indices: this.#idx.view() };
  }
}

/** Builder for the BLDG chunk. Building polygons are flat-shaded (one normal per polygon). */
export class BuildingMeshBuilder {
  readonly #pos = new F32();
  readonly #uv = new F32();
  readonly #nrm: number[] = [];
  readonly #facade: number[] = [];
  readonly #bldg: number[] = [];
  readonly #weld = new Map<string, number>();
  #weldBuilding = -1;
  readonly #idx = new U32();
  readonly records: BuildingRecord[] = [];

  get vertexCount(): number {
    return this.#pos.length / 3;
  }

  get triangleCount(): number {
    return this.#idx.length / 3;
  }

  addRecord(record: BuildingRecord): number {
    this.records.push(record);
    return this.records.length - 1;
  }

  vertex(
    e: number,
    n: number,
    up: number,
    normal: readonly [number, number, number],
    u: number,
    v: number,
    facade: number,
    building: number,
  ): number {
    const nrm = normal.map((c) => Math.max(-127, Math.min(127, Math.round(c * 127))));
    // Coplanar neighbours (split roofs and walls, skirt strips) share fully identical vertices.
    const mm = [e, n, up, u, v].map((x) => Math.round(x * Q));
    const key = `${mm.join()}|${nrm.join()}|${facade}`;
    if (building !== this.#weldBuilding) {
      this.#weld.clear();
      this.#weldBuilding = building;
    }
    const found = this.#weld.get(key);
    if (found !== undefined) {
      return found;
    }
    const id = this.vertexCount;
    this.#weld.set(key, id);
    this.#pos.push(e, n, up);
    this.#uv.push(u, v);
    this.#nrm.push(...nrm);
    this.#facade.push(facade);
    this.#bldg.push(building);
    return id;
  }

  triangle(a: number, b: number, c: number): void {
    if (a !== b && b !== c && a !== c) {
      this.#idx.push(a, b, c);
    }
  }

  build(): BuildingMesh | null {
    if (this.#idx.length === 0) {
      return null;
    }
    return {
      positions: this.#pos.view(),
      normals: Int8Array.from(this.#nrm),
      uvs: this.#uv.view(),
      aFacade: Uint8Array.from(this.#facade),
      aBldg: Uint32Array.from(this.#bldg),
      indices: this.#idx.view(),
      records: this.records,
    };
  }
}
