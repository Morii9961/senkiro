# @senkiro/world-3d-assets

Real-photo CC0 textures and HDRIs from [Poly Haven](https://polyhaven.com/license) for SENKIRO 3D
V3, and a loader that refuses to run without them. Files live in `assets/` and are loaded lazily
by path; they are not imported into any app entry bundle.

## Contents (12.0 MiB)

| Slot | Poly Haven asset | Notes |
| --- | --- | --- |
| `wall_concrete` | `concrete_slab_wall_02` | precast exterior concrete panels |
| `wall_tile` | `rectangular_facade_tiles` | exterior facade tiles |
| `wall_plaster` | `plastered_wall_02` | exterior plaster |
| `wall_brick` | `brick_wall_001` | fired brick |
| `wall_siding` | `box_profile_metal_sheet` | box-profile sheet-metal siding |
| `roof_concrete` | `concrete_floor_worn_001` | worn slab for flat roofs |
| `asphalt_worn` | `asphalt_02` | road asphalt |
| `pavers_tactile` | `interlocking_concrete_pavers` | Poly Haven has no tactile paving; tactile strips need their own geometry or decals |
| `gravel_ballast` | `gravel_stones` | track ballast |
| `metal_plate_brushed` | `metal_plate` | Poly Haven has no brushed steel; this is patterned steel plate |
| `day_puresky.hdr` | `kloofendal_38d_partly_cloudy_puresky` 1k | |
| `dusk_puresky.hdr` | `qwantani_dusk_1_puresky` 1k | |
| `night_station.hdr` | `dresden_station_night` 1k | |

Each PBR set has `diff.jpg` (sRGB), `nor.jpg` (OpenGL normal, linear) and `rough.jpg` (linear),
all 1024×1024. `assets/pbr-hdri-manifest.json` records, per file, the Poly Haven id, the download
URL, the md5 Poly Haven published, and SHA-256 of the download and of the file on disk.

The six building diffuse maps are mean-normalised neutral detail maps: linear luminance scaled so
its mean equals linear sRGB 128 (0.2158605), written to R, G and B. Tint them directly with the
building colour: `albedo = buildingColorLinear * texLinear / 0.2158605`. Ground sets keep their
photographed colour. HDRIs are copied byte for byte.

## Scripts

```
pnpm --filter @senkiro/world-3d-assets fetch-assets    # download, verify md5, process, write
pnpm --filter @senkiro/world-3d-assets verify-assets   # re-hash files on disk against the manifest
```

The fetch is deterministic: re-running it reproduces every file byte for byte while Poly Haven's
sources are unchanged. Any failure aborts the run and leaves `assets/` untouched.

## Strict loader

```ts
import { openStrictAssetLibrary, createFetchAssetReader } from '@senkiro/world-3d-assets';

const library = await openStrictAssetLibrary({ read: createFetchAssetReader(assetBaseUrl) });
const wall = await library.loadPbrSet('wall_tile'); // { maps: { diff, nor, rough } }
const sky = await library.loadHdri('day_puresky');
```

Node code can use `createNodeFsAssetReader()` and `nodeSha256` from
`@senkiro/world-3d-assets/node`. Every load checks the header (JPEG SOI/SOF/EOI, `#?RADIANCE`
header and RLE scanline), size, dimensions and SHA-256. Failures throw
`MissingRealWorldAssetError` with a code: `MISSING`, `UNREADABLE`, `BAD_HEADER`, `SIZE_MISMATCH`,
`DIMENSION_MISMATCH`, `HASH_MISMATCH`, `MANIFEST_INVALID` or `NOT_IN_MANIFEST`. There is no
fallback path: no noise, no gradient sky, no flat colour.
