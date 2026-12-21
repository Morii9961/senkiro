# @senkiro/city-3d-core

City-agnostic spatial core for SENKIRO 3D V3. Nothing in `src/*.ts` names a city; every city
difference lives in a `CityPackConfig` JSON file. A test scans the sources to keep it that way.

## Japan Plane Rectangular CS (`jprcs.ts`)

- All nineteen JGD2011 zones, `EPSG:6669`–`EPSG:6687`, origins from the MLIT notice.
- GRS80 transverse Mercator, Krüger series to fifth order (the GSI formulation), double precision.
- `projectToJprcs(zone, lon, lat)` → `{ easting, northing, scaleFactor, gridConvergenceDeg }`;
  `unprojectFromJprcs(zone, easting, northing)`; batch variants for compilers.
- `northing` is the GSI/EPSG axis `X`, `easting` is `Y`. `gridConvergenceDeg` uses the GSI sign.
- Checked against the GSI surveying calculator (< 0.3 mm) and round-trip (< 1e-6 m) in every zone.
- `assertPlausibleZone` rejects a zone that does not fit the location.

## Vertical datum guard (`vertical-datum.ts`)

Engine heights are orthometric (`orthometric_tp`, T.P.). Ellipsoidal heights (`ellipsoidal_h`)
are converted once with `toOrthometricOnce` (H = h − N, N from a caller-supplied `GeoidSampler`);
converting again throws `GeoidDoubleSubtractionError`. `GeoidSubtractionLedger` applies the same
rule to whole datasets.

## CityPackConfig (`city-pack-config.ts`)

`parseCityPackConfig(json)` validates the schema (zod, strict) and cross-references: zone
plausibility, origin and anchors inside the bbox, unique ids, resolvable attributions, corridor
anchors, `{z}/{x}/{y}` tile templates. `createCityFrame(config)` gives lon/lat ⇄ plane ⇄ local
conversions and the tiles covering the bbox.

Tiles are 256 m squares on the zone plane anchored at the zone origin (not the pack origin), so
packs in one zone share tile keys (`6677/-47_-135`). Pack layout:

```
citypack.json
tiles/{tx}_{ty}/tile.senk3d     # kind 1
tiles/{tx}_{ty}/terrain.bin     # kind 2, absolute 5 m lattice, shared edges
tiles/{tx}_{ty}/gi-probes.bin   # kind 3, six-direction irradiance probes
```

Built-in packs (`src/city-packs/*.json`): `tokyo-yamanote-west` (Zone IX), `osaka-umeda-loop`
(Zone VI), `sapporo-chuo` (Zone XII).

## SENK3D v1 (`city-tile-format.ts`)

Little-endian container: 32-byte header (`SENK3D`, version 1, kind, length, CRC-32, EPSG, tile
size, tile x/y, chunk count, flags), then `FourCC + length + payload (padded to 4)` chunks.

| Chunk | Content |
| --- | --- |
| `META` | UTF-8 JSON `{ cityId, attributionIds }` (required, at least one attribution) |
| `STRS` | string table (gml ids, usages, instance source refs) |
| `BLDG` | positions, snorm8 normals, UVs (m), `aFacade`, `aBldg`, indices, 24-byte building records |
| `ROAD` `XWLK` `CURB` `WATR` | draped surfaces: positions, UVs, indices |
| `INST` | street lights, trees, furniture: position, yaw, scale, kind, variant, source ref |
| `TERR` | height grid (float64 origin, spacing, cols, rows, summary, float32 heights, NaN = no data) |
| `GIPR` | probe volume (origin, spacing, dims, binary16 RGB × 6 directions, validity) |

Tile coordinates are metres from the tile's south-west corner (east, north) plus orthometric
height. Decoders verify magic, version, kind, exact length, CRC-32, chunk bounds, index ranges,
facade classes and value ranges, and throw `SenK3dFormatError` with a code; unknown chunks are kept
in `unknownChunks`. `aFacade` classes 1–6 map to the six building PBR sets in
`@senkiro/world-3d-assets`; class 7 (glass curtain wall) is shaded by the renderer's reflection path.
