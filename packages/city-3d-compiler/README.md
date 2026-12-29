# @senkiro/city-3d-compiler

City-agnostic offline compiler and browser streamer for SENKIRO 3D V3 city packs. One
`CityPackConfig` (from `@senkiro/city-3d-core`) in, one pack of 256 m tiles out. No source file
under `src/` names a city, zone or municipality (`tests/source-scan.test.ts`).

| Entry | Runs in | Purpose |
|---|---|---|
| `@senkiro/city-3d-compiler` | Node ≥ 24 | compiler, verifier, source readers |
| `@senkiro/city-3d-compiler/streaming` | browser | `CityTileStreamManager`, `CityTileWorkerClient`, manifest and tile decoders |
| `@senkiro/city-3d-compiler/worker` | Web Worker | fetch + verify + decode, zero-copy transfer |
| `@senkiro/city-3d-compiler/packs/<cityId>/*` | static files | compiled packs |

## Command line

```powershell
node src/cli.ts plan    --city tokyo-yamanote-west --buffer 300
node src/cli.ts compile --city tokyo-yamanote-west --buffer 300 --out packs/tokyo-yamanote-west
node src/cli.ts verify  --pack packs/tokyo-yamanote-west
node src/cli.ts index   --pack <dir> --version 2026.12.24-1 --commit <full sha> --command "<compile command>"
```

`--config <file.json>` compiles any other city from its own config. `--scope bbox` takes the whole
bounding box; `--tiles=tx_ty,tx_ty` a hand-picked set. Downloads are cached in
`%TEMP%\senkiro-city-3d-cache` (`--cache-dir` to change); large files resume in 8 MiB ranges. The
53-tile Tokyo corridor takes about 8 minutes from a warm cache and peaks at 3.4 GiB of memory (run
with `--max-old-space-size=12288`). Compiling twice from the same sources gives identical files.

Lost connections and 5xx answers are retried with back-off (three
times; `--retries 10` for a poor connection); a 404 fails at once. If a compile stops
halfway, run the same command again: every finished tile is read back, checked (size, CRC-32,
decoding) and kept, provided the configuration, options and source files are unchanged. The state
lives in `<out>/.compile-state/` and is removed when the pack is complete, so `compileSeconds` in the
manifest covers the last run only. After changing the compiler's code, delete that folder before
continuing.

A building belongs to the tile that holds its centroid and may overhang it by the 256 m the format
allows. One that reaches further is cut at the tile edges: each tile it touches holds its own piece
under the same `gml:id`, so the building counts of those tiles add up to more than one.

A tile over open water has no elevation in any GSI product. Its terrain is written as "no data"
throughout and its GI probes as invalid; no height is made up. The compile fails if such a tile has
buildings, or if no tile of the pack has elevation.

`index` verifies a pack kept outside the repository and writes the `pack-index.json` that
`@senkiro/contracts` validates. It refuses files the manifest does not list.

## Pack layout

```
pack-manifest.json
tiles/{tx}_{ty}/tile.senk3d        SENK3D kind 1: BLDG ROAD XWLK CURB WATR INST + WALK RAIL
tiles/{tx}_{ty}/terrain.bin        SENK3D kind 2: absolute 5 m lattice, orthometric T.P.
tiles/{tx}_{ty}/gi-probes.bin      SENK3D kind 3: 6 directions × binary16 RGB
tiles/{tx}_{ty}/r_{tx}_{ty}.jpg    aerial top view, first row = north edge
```

The manifest lists every file with its size and whole-file CRC-32, per-tile statistics, the exact
sources (resolved URLs, zip entries with CRCs, OSM snapshot time) and the attributions to display.

## Conventions a renderer must follow

- **Axes**: tile-local metres (east, north) from the tile's south-west corner, up = T.P. height.
  `enuToSceneXYZ` in the core maps to three.js.
- **Ground**: each 5 m cell is two triangles split along its SW→NE diagonal. Use the `positions` and
  `indices` the worker returns; they are cut exactly at the tile square, so neighbours meet in
  identical vertices. The core's `sampleTerrainHeight` is *bilinear* and differs from this surface
  between lattice points; use `TerrainField.heightAt` offline.
- **Draped layers** sit parallel to those triangles at `conventions.drapeOffsetsM`. Their UVs are
  tile-local metres, so overlapping ribbons of one layer shade identically. Crosswalk `u` runs across
  the stripes. `CURB` also holds vertical, outward-facing curb and sidewalk edges.
- **`WALK` and `RAIL`** are extension chunks with the payload layout of `ROAD`. The v1 core decoder
  returns them in `unknownChunks`; `decodeCompiledCityTile` decodes them.
- **Aerial image**: `u = east / 256`, `v = north / 256` with the image flipped (`flipY`). Roof UVs use
  the same metres.
- **`aFacade`** is inferred from PLATEAU usage and height. PLATEAU does not survey facade materials.
- **GI** is indirect light only (sky + one sun bounce) for the reference sun in `gi.reference`; add
  direct sun separately. Values are relative, linear RGB irradiance.
- **Heights** of bridges and canopies used as GI occluders are estimates (6 m per OSM `layer`, or the
  tagged `min_height`). They are never drawn.

## Streaming

```ts
import { CityTileStreamManager, CityTileWorkerClient } from '@senkiro/city-3d-compiler/streaming';
import TileWorker from '@senkiro/city-3d-compiler/worker?worker';

const tiles = await CityTileStreamManager.open(
  packUrl,
  new CityTileWorkerClient(new TileWorker()),
  (url, init) => fetch(url, init),
  { onTileReady, onTileReleased, onError, maxResidentBytes: 384 * 1024 * 1024 },
);
// every frame: absolute plane easting/northing + T.P. height, inward frustum planes
tiles.update({ eye: [easting, northing, height], frustum });
```

Near tiles load everything, the middle ring drops GI, the far ring keeps terrain and aerial image.
`onTileReleased` must dispose the GPU resources of the named parts. A missing manifest makes `open`
reject; a 404, wrong size, CRC mismatch, decode failure or foreign tile reaches `onError` as a
`CityTileStreamError` with a specific `code`. Nothing is ever drawn in place of a failed tile.

### Building scratch space

The CLI spools each projected CityGML file into temporary per-tile fragments under
`--cache-dir`. Choose an external disk with room for the cache and these fragments.
Each tile reads its mesh owners and the buildings intersecting its 128 m GI apron in
source order. The temporary directory is unique to the run and removed on success or
exception. After a hard kill, only remove a `buildings-*` directory known to belong to
that stopped process. Checkpoints remain separate. Library callers can set
`scratchDir` independently (defaults to the OS temporary directory).

### Coastal DEM voids

For a scope independently checked to have coastal water in its DEM gaps, pass
`--coastal-water tp-zero` (library option `coastalWater: true`). Leave it off for unknown
or inland gaps. The compiler writes separate WATR faces at the T.P. zero display datum,
keeps the original no-data mask and probe validity, and uses that datum only for missing
corners in the street surface. Mapped highway bridges crossing a gap get a road ribbon.
These surfaces do not encode measured tide levels, deck elevations or navigation clearance.
The switch participates in the checkpoint fingerprint. Use a new pack version and output root.
