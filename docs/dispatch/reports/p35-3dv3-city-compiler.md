# Dispatch Report — P3.5-3D-V3-W1-S1 · city-3d-compiler (p35-3dv3-city-compiler)

- **Status**: `PAUSED_QUOTA`
- **Branch**: `feat/p35-3dv3-city-compiler`
- **Base Commit**: `b314c32346523016ef2d033a82277207f911db13`
- **Latest green commit**: none yet (base). All code below is **uncommitted** in this worktree.
- **Model Used**: `Claude Opus 5.5`

## State
- `packages/city-3d-compiler/**` written (uncommitted): sources (cached HTTP fetcher, Range-based remote zip, JIS mesh / XYZ grids, PNG codec), terrain-compiler, building-compiler (CityGML scanner + 3D Tiles b3dm/glb reader, LOD2→LOD1, skirts, aFacade/aBldg), OSM PBF/Overpass reader + osm-features + osm-drape-compiler (coplanar SW→NE drape, WALK/RAIL extension chunks), ortho-atlas-baker, gi-probe-baker, pack-compiler, pack-manifest (zod), pack-verify, CLI, streaming (protocol, tile-loader, worker host/shell/client, CityTileStreamManager), tests/fixtures/synthetic-city.ts, tests/multi-city-compile.test.ts.
- `tsc -p packages/city-3d-compiler/tsconfig.json --noEmit` → exit 0. Lockfile untouched (`pnpm install --no-lockfile`).
- `vitest run tests/multi-city-compile.test.ts` → **fails**: `OsmPbfError: Unsupported wire type 6` while reading the synthetic PBF (bug in `src/compiler/osm/osm-pbf.ts` reader or `tests/fixtures/synthetic-city.ts` `buildOsmPbf`).
- Kanto PBF (531 MB) download into `%TEMP%/senkiro-city-3d-cache` was started; check it completed.

## Resume Instructions
1. Fix the PBF wire-type bug; get `multi-city-compile.test.ts` green (Tokyo/Osaka/Sapporo dry runs).
2. Add unit tests (geo-grids, PNG/GSI decode, terrain seams, height-policy double-subtraction, CityGML, 3D Tiles, drape coplanarity, PBF roundtrip, source scan for zero city hardcoding, streaming: rings/LRU/10× load-unload leak, manifest 404 / tile 404 / CRC errors, worker transfer list).
3. Real compile: `node packages/city-3d-compiler/src/cli.ts compile --city tokyo-yamanote-west --out packages/city-3d-compiler/packs/tokyo-yamanote-west --generated-at 2026-12-21` (114 tiles at 600 m buffer, 53 at `--buffer 300`; pick by measured size), then `verify --pack …`.
4. Commit M1/M2/M3 with only `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; run `pnpm check`, package test/build, `pnpm build`; finish this report.
5. Contract notes for the report: core `CITY_PACK_MANIFEST_FILE` is `citypack.json` but the dispatch requires `pack-manifest.json`; WALK/RAIL extension chunks; core `sampleTerrainHeight` is bilinear while draping uses the SW→NE triangulation.
