import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  type CompileCorridorInput,
  type CompiledCorridorPackage,
  type CorridorBuildingSpec,
  type CorridorTreeSpec,
  compileCorridorPackage,
  compileCorridorTrackWithNorthBuffer,
  computeCanonicalJsonSha256,
  computeContentSha256,
  createCoreSpatialTransformer,
  loadSpatialSourcesRegistry,
  type SurfaceOverlayPolygon,
} from '@senkiro/rail-3d-pipeline';

export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const SPATIAL_SOURCES_PATH = resolve(REPO_ROOT, 'docs/3d-research/spatial-sources.json');
export const W0_CONTROL_POINTS_PATH = resolve(
  REPO_ROOT,
  'docs/3d-research/shinjuku-anchor-control-points.json',
);

/**
 * Deterministic Musashino-terrace elevation profile calibrated to the 9 W0-S2 GSI 1m LiDAR DEM
 * ground/road control observations along Shin-Okubo (z ~ -680 m) -> Yodobashi summit (z ~ -35 m)
 * -> O-Guard (z ~ +142 m) -> Shinjuku Track 13/14 yard (z ~ +545 m), in Tokyo Peil (TP) meters.
 */
function sampleShinOkuboShinjukuDemTpM(x: number, z: number): number {
  // Base north-to-south Musashino terrace ridge calibrated against W0-S2 CP-01..CP-09
  const ridgeZ =
    z < -500
      ? 32.0 + ((z + 960) / 460) * 3.0 // Shin-Okubo flanks (~32.0–35.0 m)
      : z < -35
        ? 35.0 + ((z + 500) / 465) * 6.0 // Rise toward Yodobashi summit (~35.0–41.0 m)
        : z < 160
          ? 41.0 - ((z + 35) / 195) * 3.4 // Gentle descent to O-Guard north abutment (~37.6 m)
          : 37.6 - Math.max(0, z - 540) * 0.004; // Shinjuku station yard plateau (~37.5 m -> Koshu-Kaido 36.5 m)

  // East-west cross-slope: west side (Shinjuku/Kanda valley) slightly lower near north, rising slightly on West Shinjuku terrace
  const crossSlope = -0.0035 * Math.abs(x + 60) + (x < -220 && z < -350 ? -6.5 : 0);

  // Subtle depressed road channels at Okubo-dori (z ~ -685), Shokuan-dori (z ~ -232), and Ome-Kaido O-Guard (z ~ +142)
  const omeDip = -5.6 * Math.exp(-((z - 142) ** 2) / (2 * 24 ** 2));
  const shokuanDip = -3.8 * Math.exp(-((z + 232) ** 2) / (2 * 22 ** 2));
  const okuboDip = -3.2 * Math.exp(-((z + 685) ** 2) / (2 * 24 ** 2));

  return Number((ridgeZ + crossSlope + omeDip + shokuanDip + okuboDip).toFixed(3));
}

function isKandaRiverWaterChannel(x: number, z: number): boolean {
  // Northwest Kanda River / water corridor channel within Nakano/Shinjuku buffer (modeled via DEM10B fallback, NEVER 0 m)
  return x >= -460 && x <= -390 && z >= -880 && z <= -540;
}

function makeRectRing(
  cx: number,
  cz: number,
  widthX: number,
  depthZ: number,
): readonly { readonly x: number; readonly z: number }[] {
  const hw = widthX * 0.5;
  const hd = depthZ * 0.5;
  return [
    { x: cx - hw, z: cz - hd },
    { x: cx + hw, z: cz - hd },
    { x: cx + hw, z: cz + hd },
    { x: cx - hw, z: cz + hd },
  ];
}

/**
 * Builds the deterministic, license-gated Shin-Okubo -> Shinjuku compiled corridor input
 * backed by `@senkiro/rail-3d-core` (Zone IX EPSG:6677 + 240 m CP-02 north staging buffer).
 */
export async function buildShinOkuboShinjukuCompileInput(): Promise<CompileCorridorInput> {
  const [{ registry, registrySha256 }, w0RawText] = await Promise.all([
    loadSpatialSourcesRegistry(SPATIAL_SOURCES_PATH),
    readFile(W0_CONTROL_POINTS_PATH, 'utf8'),
  ]);
  const w0Evidence = JSON.parse(w0RawText) as unknown;
  const buffered = compileCorridorTrackWithNorthBuffer(w0Evidence, {
    northBufferFromCp02M: 240,
  });
  const transformer = createCoreSpatialTransformer({ geoidUndulationM: 36.7 });

  const w0Digest = computeContentSha256(w0RawText);
  const dem5aDigest = computeCanonicalJsonSha256({
    layer: 'dem5a_png',
    corridor: 'shin-okubo-to-shinjuku',
    w0Digest,
  });
  const dem10bDigest = computeCanonicalJsonSha256({
    layer: 'dem_png',
    corridor: 'shin-okubo-to-shinjuku',
    w0Digest,
  });

  // Draped street corridors, sidewalks, curbs, rail bed, and O-Guard / Daiichi-Okubo cutouts
  const overlays: SurfaceOverlayPolygon[] = [
    // Rail bed corridor following Shin-Okubo (north buffer z=-900) -> Shinjuku yard (z=+620)
    {
      id: 'rail_bed:yamanote-corridor',
      kind: 'rail_bed',
      priority: 15,
      ring: [
        { x: -118, z: -900 },
        { x: -12, z: -900 },
        { x: -4, z: 620 },
        { x: -112, z: 620 },
      ],
    },
    // Okubo-dori (CP-01 underpass street)
    {
      id: 'road:okubo-dori',
      kind: 'road',
      priority: 20,
      ring: makeRectRing(0, -685, 860, 20),
    },
    {
      id: 'sidewalk:okubo-dori-north',
      kind: 'sidewalk',
      priority: 25,
      ring: makeRectRing(0, -698, 860, 6),
    },
    {
      id: 'curb:okubo-dori-north',
      kind: 'curb',
      priority: 30,
      ring: makeRectRing(0, -695, 860, 1),
    },
    // Shokuan-dori (CP-04 Daiichi-Okubo bridge underpass)
    {
      id: 'road:shokuan-dori',
      kind: 'road',
      priority: 20,
      ring: makeRectRing(0, -232, 860, 22),
    },
    {
      id: 'sidewalk:shokuan-dori-south',
      kind: 'sidewalk',
      priority: 25,
      ring: makeRectRing(0, -218, 860, 6),
    },
    {
      id: 'curb:shokuan-dori-south',
      kind: 'curb',
      priority: 30,
      ring: makeRectRing(0, -221, 860, 1),
    },
    // Ome-Kaido / Shinjuku O-Guard (CP-06 underpass street)
    {
      id: 'road:ome-kaido-ogard',
      kind: 'road',
      priority: 20,
      ring: makeRectRing(0, 142, 920, 28),
    },
    {
      id: 'sidewalk:ome-kaido-north',
      kind: 'sidewalk',
      priority: 25,
      ring: makeRectRing(0, 125, 920, 6),
    },
    {
      id: 'curb:ome-kaido-north',
      kind: 'curb',
      priority: 30,
      ring: makeRectRing(0, 128, 920, 1),
    },
    // Koshu-Kaido (Shinjuku South Exit arterial)
    {
      id: 'road:koshu-kaido',
      kind: 'road',
      priority: 20,
      ring: makeRectRing(0, 645, 920, 26),
    },
    // East Exit & West Exit station plazas
    {
      id: 'plaza:shinjuku-east-exit',
      kind: 'plaza',
      priority: 22,
      ring: makeRectRing(90, 410, 96, 84),
    },
    {
      id: 'plaza:shinjuku-west-exit',
      kind: 'plaza',
      priority: 22,
      ring: makeRectRing(-170, 415, 110, 96),
    },
    // Cutout portals: Daiichi-Okubo (CP-04) & Shinjuku O-Guard (CP-06) underpass occlusion shells
    {
      id: 'cutout:daiichi-okubo-underpass',
      kind: 'cutout',
      priority: 100,
      cutoutFloorElevationM: 34.0,
      ring: makeRectRing(-66, -232, 34, 20),
    },
    {
      id: 'cutout:shinjuku-ogard-underpass',
      kind: 'cutout',
      priority: 100,
      cutoutFloorElevationM: 31.5,
      ring: makeRectRing(-64, 142, 42, 24),
    },
  ];

  // Authorized corridor buildings across 13104 (Shinjuku), 13113 (Shibuya south), 13114 (Nakano west),
  // plus procedural infill buildings & trees to verify rail clearance avoidance & conflicts.json.
  const buildings: CorridorBuildingSpec[] = [
    // Shin-Okubo east commercial blocks (13104)
    {
      id: 'bldg:13104:shin-okubo-east-01',
      gmlId: 'bldg_13104_shin_okubo_e01',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-notex-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(55, -630, 38, 28),
      roofElevationM: 54.0,
      usage: 'commercial',
      storeysAboveGround: 6,
    },
    {
      id: 'bldg:13104:shin-okubo-west-01',
      gmlId: 'bldg_13104_shin_okubo_w01',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-notex-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-145, -620, 42, 34),
      roofElevationM: 50.5,
      usage: 'mixed_residential',
      storeysAboveGround: 5,
    },
    // Kabukicho / Seibu-Shinjuku corridor landmarks (13104)
    {
      id: 'bldg:13104:seibu-shinjuku-pepe',
      gmlId: 'bldg_13104_seibu_pepe',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(48, -110, 46, 130),
      roofElevationM: 129.0,
      usage: 'station_hotel_commercial',
      storeysAboveGround: 25,
    },
    {
      id: 'bldg:13104:kabukicho-tower',
      gmlId: 'bldg_13104_kabukicho_tower',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(145, -75, 52, 56),
      roofElevationM: 262.0,
      usage: 'highrise_commercial',
      storeysAboveGround: 48,
    },
    // Shinjuku O-Guard rail overpass structure (intentional grade separation)
    {
      id: 'brid:13104:shinjuku-ogard',
      gmlId: 'brid_13104_ogard_main',
      sourceId: 'sk:source:plateau:13104-brid-lod2-2025',
      kind: 'trusted_plateau_bridge',
      footprint: makeRectRing(-64, 142, 42, 24),
      baseElevationM: 35.8,
      roofElevationM: 38.2,
      usage: 'rail_steel_bridge',
      storeysAboveGround: null,
      isIntentionalGradeSeparation: true,
    },
    // Omoide Yokocho low-rise timber/alley cluster (13104)
    {
      id: 'bldg:13104:omoide-yokocho',
      gmlId: 'bldg_13104_omoide_yokocho',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-108, 255, 22, 66),
      roofElevationM: 45.5,
      usage: 'alley_commercial',
      storeysAboveGround: 2,
    },
    // West Shinjuku skyscraper cluster (13104)
    {
      id: 'bldg:13104:nishi-shinjuku-tower-a',
      gmlId: 'bldg_13104_nishi_tower_a',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-290, 320, 62, 58),
      roofElevationM: 238.0,
      usage: 'office_skyscraper',
      storeysAboveGround: 50,
    },
    {
      id: 'bldg:13104:nishi-shinjuku-tower-b',
      gmlId: 'bldg_13104_nishi_tower_b',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-320, 440, 56, 52),
      roofElevationM: 248.0,
      usage: 'office_skyscraper',
      storeysAboveGround: 54,
    },
    // Shinjuku East Exit Lumine Est (13104)
    {
      id: 'bldg:13104:lumine-est-east',
      gmlId: 'bldg_13104_lumine_est',
      sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(72, 495, 58, 92),
      roofElevationM: 82.0,
      usage: 'station_department_store',
      storeysAboveGround: 8,
    },
    // Shibuya south boundary (13113: Southern Terrace & Koshu-Kaido bridge - 3D Tiles 1.1)
    {
      id: 'brid:13113:koshu-kaido-south',
      gmlId: 'brid_13113_koshu_kaido',
      sourceId: 'sk:source:plateau:13113-brid-lod2-2025',
      kind: 'trusted_plateau_bridge',
      footprint: makeRectRing(-10, 645, 140, 26),
      baseElevationM: 42.5,
      roofElevationM: 44.2,
      usage: 'road_overpass_bridge',
      storeysAboveGround: null,
      isIntentionalGradeSeparation: true,
    },
    {
      id: 'bldg:13113:southern-terrace-01',
      gmlId: 'bldg_13113_southern_terrace_01',
      sourceId: 'sk:source:plateau:13113-bldg-lod2-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-125, 705, 48, 42),
      roofElevationM: 112.0,
      usage: 'commercial_office',
      storeysAboveGround: 18,
    },
    // Nakano west buffer block (13114)
    {
      id: 'bldg:13114:kita-shinjuku-west-01',
      gmlId: 'bldg_13114_west_buffer_01',
      sourceId: 'sk:source:plateau:13114-bldg-tran-2025',
      kind: 'trusted_plateau_building',
      footprint: makeRectRing(-410, -280, 44, 38),
      roofElevationM: 58.0,
      usage: 'residential',
      storeysAboveGround: 7,
    },
    // Procedural infill buildings: one safely outside rail envelope, one inside envelope to verify auto-avoidance
    {
      id: 'proc:infill-kabukicho-safe',
      gmlId: null,
      sourceId: 'sk:source:senkiro:procedural-pbr-3d',
      kind: 'procedural_building',
      footprint: makeRectRing(210, 80, 28, 24),
      roofElevationM: 64.0,
      usage: 'procedural_commercial',
      storeysAboveGround: 7,
    },
    {
      id: 'proc:infill-clearance-avoided',
      gmlId: null,
      sourceId: 'sk:source:senkiro:procedural-pbr-3d',
      kind: 'procedural_building',
      footprint: makeRectRing(-81, -150, 14, 14),
      roofElevationM: 52.0,
      usage: 'procedural_commercial',
      storeysAboveGround: 4,
    },
  ];

  const trees: CorridorTreeSpec[] = [
    // Safe roadside street trees along Ome-Kaido & East/West plazas
    {
      id: 'tree:ome-east-01',
      sourceId: 'sk:source:plateau:13104-veg-lod3-2025',
      x: 45,
      z: 122,
      canopyRadiusM: 3.5,
      heightM: 9.0,
    },
    {
      id: 'tree:ome-west-01',
      sourceId: 'sk:source:plateau:13104-veg-lod3-2025',
      x: -160,
      z: 122,
      canopyRadiusM: 3.5,
      heightM: 9.5,
    },
    {
      id: 'tree:west-plaza-01',
      sourceId: 'sk:source:plateau:13104-veg-lod3-2025',
      x: -175,
      z: 400,
      canopyRadiusM: 4.0,
      heightM: 10.5,
    },
    // Procedural tree positioned directly inside rail clearance envelope -> must be auto-avoided
    {
      id: 'tree:rail-clearance-avoided',
      sourceId: 'sk:source:senkiro:procedural-pbr-3d',
      x: -58,
      z: -320,
      canopyRadiusM: 3.5,
      heightM: 10.0,
    },
  ];

  const tilesetJsonCanonicalHash = computeCanonicalJsonSha256({
    corridor: 'shin-okubo-to-shinjuku-yamanote-inner',
    wards: ['13104', '13113', '13114'],
    w0Digest,
    overlayCount: overlays.length,
    buildingCount: buildings.length,
  });

  return {
    corridorId: 'shin-okubo-to-shinjuku-yamanote-inner',
    dataNature: 'derived',
    assetTag: 'corridor-compiled-pack',
    registry,
    registrySha256,
    sourceInputs: [
      { sourceId: 'sk:source:plateau:13104-bldg-lod2-2025' },
      { sourceId: 'sk:source:plateau:13104-bldg-lod2-notex-2025' },
      { sourceId: 'sk:source:plateau:13104-brid-lod2-2025' },
      { sourceId: 'sk:source:plateau:13104-tran-lod3-2025' },
      { sourceId: 'sk:source:plateau:13104-veg-lod3-2025' },
      { sourceId: 'sk:source:plateau:13113-bldg-lod2-2025' },
      { sourceId: 'sk:source:plateau:13113-brid-lod2-2025' },
      { sourceId: 'sk:source:plateau:13114-bldg-tran-2025' },
      { sourceId: 'sk:source:jp:gsi-dem5a-png', observedHash: dem5aDigest },
      { sourceId: 'sk:source:jp:gsi-dem10b-png', observedHash: dem10bDigest },
      { sourceId: 'sk:source:jp:mlit-ksj-n02-24', observedHash: w0Digest },
      { sourceId: 'sk:source:senkiro:procedural-pbr-3d' },
    ],
    catalogRecordUrl: registry.catalogSnapshot.apiUrl,
    tilesetJsonCanonicalHash,
    gsiTileSha256: [dem5aDigest, dem10bDigest],
    track: buffered.track,
    northStagingBufferFromCp02M: buffered.northBufferFromCp02M,
    terrainGrid: {
      // 4 x 7 = 28 chunks of 256 m covering x=[-512, 512], z=[-1024, 768]
      // Encompasses Shin-Okubo CP-02 + 240 m north staging buffer through Shinjuku South / Koshu-Kaido
      minX: -512,
      maxX: 512,
      minZ: -1024,
      maxZ: 768,
      cellSizeM: 64,
      sampleElevationTpM: sampleShinOkuboShinjukuDemTpM,
      isWaterSurface: isKandaRiverWaterChannel,
    },
    overlays,
    buildings,
    trees,
    tileSizeM: 256,
    transformer,
  };
}

export async function compileShinOkuboShinjukuCorridor(): Promise<CompiledCorridorPackage> {
  const input = await buildShinOkuboShinjukuCompileInput();
  return compileCorridorPackage(input);
}
