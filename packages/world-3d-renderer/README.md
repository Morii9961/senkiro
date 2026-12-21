# `@senkiro/world-3d-renderer`

City-agnostic WebGL2 physically-based rendering engine for SENKIRO 3D V3 (`P3.5-3D-V3-W1-S2`).

## Hard Guarantees

1. **Zero Procedural Fallback**: Every PBR texture (10 Poly Haven CC0 sets = 30 maps) and 3 real-photo `.hdr` panoramas MUST be loaded through `@senkiro/world-3d-assets`'s `openStrictAssetLibrary()`. Missing, truncated, header-invalid, or hash-mismatched files immediately throw `MissingRealWorldAssetError`.
2. **100% City-Agnostic**: No city names, station names, or city coordinates exist anywhere in `src/**`. Solar ephemeris computes sun altitude/azimuth from any `CityPackConfig.originLonLat` + 24h local time.
3. **W0 Mean-Normalization Formula**: The 6 building diffuse maps (`aFacade` 1–6) are neutral-gray detail maps with linear mean `0.2158605`, tinted directly in linear space via `albedo = buildingColorLinear * texLinear / 0.2158605`.
4. **Honest Surface Metadata**: `pavers_tactile` is real interlocking concrete pavers and `metal_plate_brushed` is real treaded steel plate; tactile paving blocks are geometric and never fabricated from textures.

## Submodules

- `src/gpu`: `GpuResourceRegistry` (deterministic 10× mount/unmount zero-leak disposal) and WebGL2 capability probe.
- `src/materials`: Strict Poly Haven `DataArrayTexture` (1024²×6) + ground PBR + Radiance `.hdr` loader, `built-surface` (12 cm contact AO, 2.9 mm micro-bevel, restrained patina, GSI roof ortho blend), and single-draw-call `SENK3D v1` building material.
- `src/shaders`: GPU Ray-Boxed interior room parallax + blinds/curtains shader and GLSL ES 3.00 structural validator.
- `src/lighting`: City-agnostic solar ephemeris, zero-dependency Rayleigh + Mie physical atmosphere + aerial perspective + 3-period real `.hdr` PMREM blender, 2048² dual-layer height-encoded lamplight map, 6-direction `Data3DTexture` volumetric GI probe sampler, and station `CubeCamera → PMREM` reflection probe blender.
- `src/postfx`: Adaptive 32–56 step Screen-Space Reflections (`SSR`), `N8AO` + selective HDR `Bloom` (`> 1.05`) + `SMAA` + 8-bit dithering + `AgX` tone mapping, log2 asymmetric human-eye auto-exposure (`0.365 s` dark→bright, `0.76 s` bright→dark), and dynamic resolution scaler.
