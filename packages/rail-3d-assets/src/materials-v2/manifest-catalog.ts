/**
 * SENKIRO 3D v2 CC0 PBR material & four-period HDRI catalog (`P3.5-3D-V2-W1-S2` M1).
 *
 * Mirrors `docs/3d-research/v2-pbr-hdri-manifest.json` (Poly Haven CC0 1.0 Universal)
 * without importing files outside `rootDir: "src"`, while also providing a runtime parser
 * (`parseV2PbrHdriManifest`) to ingest and validate the JSON manifest directly.
 */

export const V2_PBR_MATERIAL_IDS = [
  'asphalt_02',
  'concrete_pavement',
  'gravel_stones',
  'concrete_floor_worn_001',
  'concrete_wall_007',
  'rusty_metal_02',
  'anti_slip_concrete',
  'granite_tile',
] as const;

export type V2PbrMaterialId = (typeof V2_PBR_MATERIAL_IDS)[number];

export const V2_HDRI_SLOTS = ['noon_clear', 'golden_hour', 'blue_hour', 'night_sky'] as const;
export type V2HdriSlotId = (typeof V2_HDRI_SLOTS)[number];

export type V2TimeOfDaySlot = 'shibuya_noon' | 'golden_hour' | 'blue_hour' | 'night';

export type V2TextureResolution = '1k' | '2k';

export type V2MaterialFileRole =
  | 'albedo_sRGB'
  | 'normal_OpenGL'
  | 'arm_AO_Rough_Metal_packed'
  | 'displacement';

export type V2MaterialChannel = 'albedo' | 'normal' | 'arm';

export type V2ProxyEnhancementKind = 'none' | 'jis_tactile_paving' | 'rail_ballast';

export interface V2ManifestFileEntry {
  readonly role: V2MaterialFileRole;
  readonly resolution: V2TextureResolution;
  readonly format: 'jpg' | 'png' | 'webp';
  readonly url: string;
  readonly md5: string;
  readonly apiSizeBytes: number;
}

export interface V2Ktx2EncodeSpec {
  readonly input: string;
  readonly encode: string;
  readonly command: string;
}

export interface V2Ktx2Recommendation {
  readonly resolution: V2TextureResolution;
  readonly albedo: V2Ktx2EncodeSpec;
  readonly normal: V2Ktx2EncodeSpec;
  readonly arm: V2Ktx2EncodeSpec;
}

export interface V2MaterialPbrDefaults {
  /** World-space metres covered by one UV [0..1] tile. */
  readonly tileSizeM: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly normalScale: number;
  readonly aoMapIntensity: number;
  readonly envMapIntensity: number;
  readonly albedoTintHex: number;
  readonly proxyEnhancement: V2ProxyEnhancementKind;
}

export interface V2PbrMaterialEntry {
  readonly id: V2PbrMaterialId;
  readonly nameEn: string;
  readonly nameZh: string;
  readonly intendedUse: string;
  readonly whereInScene: string;
  readonly pageUrl: string;
  readonly license: 'CC0';
  readonly licenseUrl: string;
  readonly physicalScale: string | null;
  readonly recommendedRuntimeResolution: V2TextureResolution;
  readonly files: readonly V2ManifestFileEntry[];
  readonly ktx2Recommendation: V2Ktx2Recommendation;
  readonly pbrDefaults: V2MaterialPbrDefaults;
}

export interface V2HdriFileEntry {
  readonly role: 'hdri_equirect';
  readonly resolution: V2TextureResolution;
  readonly format: 'hdr' | 'exr';
  readonly url: string;
  readonly md5: string;
  readonly apiSizeBytes: number;
}

export interface V2HdriEntry {
  readonly id: string;
  readonly slot: V2HdriSlotId;
  readonly timeOfDaySlot: V2TimeOfDaySlot;
  readonly nameEn: string;
  readonly nameZh: string;
  readonly intendedUse: string;
  readonly pageUrl: string;
  readonly license: 'CC0';
  readonly licenseUrl: string;
  readonly files: readonly V2HdriFileEntry[];
  readonly recommendedRuntimeNote: string;
}

export interface V2PbrHdriManifest {
  readonly schemaVersion: string;
  readonly workOrder: string;
  readonly licenseName: string;
  readonly licenseUrl: string;
  readonly materials: readonly V2PbrMaterialEntry[];
  readonly hdris: readonly V2HdriEntry[];
}

const POLY_HAVEN_LICENSE_URL = 'https://polyhaven.com/license';

function buildStandardKtx2Rec(id: V2PbrMaterialId, res: V2TextureResolution): V2Ktx2Recommendation {
  return {
    resolution: res,
    albedo: {
      input: 'Diffuse jpg (sRGB)',
      encode: 'ETC1S (basis-lz)',
      command: `toktx --t2 --encode basis-lz --clevel 4 --qlevel 160 --genmipmap --assign_oetf srgb --assign_primaries bt709 ${id}_diff_${res}.ktx2 ${id}_diff_${res}.jpg`,
    },
    normal: {
      input: 'nor_gl jpg (OpenGL, +Y up，与 three.js 一致)',
      encode: 'UASTC + RDO',
      command: `toktx --t2 --encode uastc --uastc_quality 2 --uastc_rdo_l 1 --zcmp 18 --genmipmap --normal_mode --assign_oetf linear --assign_primaries none ${id}_nor_gl_${res}.ktx2 ${id}_nor_gl_${res}.jpg`,
    },
    arm: {
      input: 'arm jpg（R=AO, G=Roughness, B=Metallic，线性）',
      encode: 'ETC1S（线性）',
      command: `toktx --t2 --encode basis-lz --clevel 4 --qlevel 128 --genmipmap --assign_oetf linear --assign_primaries none ${id}_arm_${res}.ktx2 ${id}_arm_${res}.jpg`,
    },
  };
}

export const V2_MATERIAL_PBR_DEFAULTS: Readonly<Record<V2PbrMaterialId, V2MaterialPbrDefaults>> =
  Object.freeze({
    asphalt_02: {
      tileSizeM: 3.0,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 0.95,
      aoMapIntensity: 0.9,
      envMapIntensity: 0.65,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
    concrete_pavement: {
      tileSizeM: 2.4,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 0.9,
      aoMapIntensity: 0.85,
      envMapIntensity: 0.6,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
    gravel_stones: {
      tileSizeM: 1.8,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 1.35,
      aoMapIntensity: 1.0,
      envMapIntensity: 0.5,
      albedoTintHex: 0xdedad4,
      proxyEnhancement: 'rail_ballast',
    },
    concrete_floor_worn_001: {
      tileSizeM: 2.5,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 0.85,
      aoMapIntensity: 0.85,
      envMapIntensity: 0.68,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
    concrete_wall_007: {
      tileSizeM: 3.2,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 1.05,
      aoMapIntensity: 0.95,
      envMapIntensity: 0.58,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
    rusty_metal_02: {
      tileSizeM: 2.0,
      roughness: 1.0,
      metalness: 1.0,
      normalScale: 1.0,
      aoMapIntensity: 0.9,
      envMapIntensity: 1.0,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
    anti_slip_concrete: {
      tileSizeM: 0.6,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 1.25,
      aoMapIntensity: 0.9,
      envMapIntensity: 0.62,
      albedoTintHex: 0xf2c938,
      proxyEnhancement: 'jis_tactile_paving',
    },
    granite_tile: {
      tileSizeM: 1.6,
      roughness: 1.0,
      metalness: 0.0,
      normalScale: 0.75,
      aoMapIntensity: 0.8,
      envMapIntensity: 0.82,
      albedoTintHex: 0xffffff,
      proxyEnhancement: 'none',
    },
  });

export const V2_PBR_MATERIAL_CATALOG: readonly V2PbrMaterialEntry[] = Object.freeze([
  {
    id: 'asphalt_02',
    nameEn: 'Asphalt 02',
    nameZh: '道路沥青（磨损开裂）',
    intendedUse: 'road_asphalt',
    whereInScene: '车道/站前路面（涩谷十字路口、青梅街道）',
    pageUrl: 'https://polyhaven.com/a/asphalt_02',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: '3M x 3M',
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/asphalt_02/asphalt_02_diff_2k.jpg',
        md5: '336af399fd98a39ab986d8b3bf73b4ff',
        apiSizeBytes: 3075676,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/asphalt_02/asphalt_02_nor_gl_2k.jpg',
        md5: '77ebd1cc0b020ccaa1c6b58f103d1f75',
        apiSizeBytes: 4943950,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/asphalt_02/asphalt_02_arm_2k.jpg',
        md5: '152c0fb79ad6f33040b79779fea98664',
        apiSizeBytes: 1299186,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/asphalt_02/asphalt_02_disp_2k.png',
        md5: 'b1168067aaea6baf587248f925ed74e5',
        apiSizeBytes: 8503947,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg',
        md5: 'fa19772d4817754c3efab708c651f5a8',
        apiSizeBytes: 731707,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_nor_gl_1k.jpg',
        md5: '338da8de636ea36133170578cac82e8e',
        apiSizeBytes: 1240122,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_arm_1k.jpg',
        md5: '33820445f43af5e5ee484674b6939271',
        apiSizeBytes: 296770,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('asphalt_02', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.asphalt_02,
  },
  {
    id: 'concrete_pavement',
    nameEn: 'Concrete Pavement',
    nameZh: '人行道混凝土',
    intendedUse: 'sidewalk_concrete',
    whereInScene: '人行道/站前广场地面',
    pageUrl: 'https://polyhaven.com/a/concrete_pavement',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_pavement/concrete_pavement_diff_2k.jpg',
        md5: 'f7cdc6f38538e2739d48fbb4f1507ddb',
        apiSizeBytes: 3817566,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_pavement/concrete_pavement_nor_gl_2k.jpg',
        md5: '0b6ff8180e61242be0b89e8fe1d6fda7',
        apiSizeBytes: 5179971,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_pavement/concrete_pavement_arm_2k.jpg',
        md5: '850a6ac811d73e993555058cc21471a1',
        apiSizeBytes: 3465289,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/concrete_pavement/concrete_pavement_disp_2k.png',
        md5: '9b35c59404921e86594f61d3db06cfa6',
        apiSizeBytes: 7361792,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_diff_1k.jpg',
        md5: 'b7a0d071a3406d55a1c3e9a73a06df03',
        apiSizeBytes: 926197,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_nor_gl_1k.jpg',
        md5: '025a1d4e910cf3e5b3d63ada43a791d8',
        apiSizeBytes: 1184345,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement/concrete_pavement_arm_1k.jpg',
        md5: '92d5d1f6449deacd7dbd13d1dff26741',
        apiSizeBytes: 802384,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('concrete_pavement', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.concrete_pavement,
  },
  {
    id: 'gravel_stones',
    nameEn: 'Gravel Stones',
    nameZh: '碎石道砟（近似）',
    intendedUse: 'track_ballast_proxy',
    whereInScene: '铁路道床道砟；Poly Haven 无专门 ballast，此为粗灰色棱角碎石近似',
    pageUrl: 'https://polyhaven.com/a/gravel_stones',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/gravel_stones/gravel_stones_diff_2k.jpg',
        md5: 'f7a7720d37b7ca217936850cf87ab00d',
        apiSizeBytes: 3220057,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/gravel_stones/gravel_stones_nor_gl_2k.jpg',
        md5: '49cc587dbdf8d9674488e9c65f3c3326',
        apiSizeBytes: 5469483,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/gravel_stones/gravel_stones_arm_2k.jpg',
        md5: 'f17844a1ef9645325fd9e466e4907ec2',
        apiSizeBytes: 3805569,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/gravel_stones/gravel_stones_disp_2k.png',
        md5: '8a911317600673a7a67374d0d71275fa',
        apiSizeBytes: 6886225,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/gravel_stones/gravel_stones_diff_1k.jpg',
        md5: '0e04ba65c86cbc55554877bad6a40354',
        apiSizeBytes: 802344,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/gravel_stones/gravel_stones_nor_gl_1k.jpg',
        md5: 'ae11c45b9bf93346c4b521ab02ec165d',
        apiSizeBytes: 1485214,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/gravel_stones/gravel_stones_arm_1k.jpg',
        md5: 'c59176ad39cf572390a45463d94bc789',
        apiSizeBytes: 1051915,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('gravel_stones', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.gravel_stones,
  },
  {
    id: 'concrete_floor_worn_001',
    nameEn: 'Concrete Floor Worn 001',
    nameZh: '做旧混凝土（站台面）',
    intendedUse: 'platform_concrete',
    whereInScene: '站台面/高架桥面板',
    pageUrl: 'https://polyhaven.com/a/concrete_floor_worn_001',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_floor_worn_001/concrete_floor_worn_001_diff_2k.jpg',
        md5: '6a3645f19f2ac4b7f60f43419c5d09ec',
        apiSizeBytes: 482906,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_2k.jpg',
        md5: '210fbc9fe40492177e79fdb4afda268e',
        apiSizeBytes: 870609,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_floor_worn_001/concrete_floor_worn_001_arm_2k.jpg',
        md5: 'ed519bf68bcf8581447a9d3fbc1e8c45',
        apiSizeBytes: 649883,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/concrete_floor_worn_001/concrete_floor_worn_001_disp_2k.png',
        md5: '944f6bdc45f4d36f5a9ec7904c5421d5',
        apiSizeBytes: 9906565,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg',
        md5: 'e35597cca586150b1ab2aa9a331a39c5',
        apiSizeBytes: 118806,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_1k.jpg',
        md5: '9de6626758f8793b71182b892c110827',
        apiSizeBytes: 110906,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_arm_1k.jpg',
        md5: '8174fe8a5c982edef079c3c3775e5377',
        apiSizeBytes: 152919,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('concrete_floor_worn_001', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.concrete_floor_worn_001,
  },
  {
    id: 'concrete_wall_007',
    nameEn: 'Concrete Wall 007',
    nameZh: '风化混凝土墙（桥墩）',
    intendedUse: 'pier_concrete',
    whereInScene: '高架桥墩/桥台立面',
    pageUrl: 'https://polyhaven.com/a/concrete_wall_007',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_wall_007/concrete_wall_007_diff_2k.jpg',
        md5: '0805d124f36cc6c8408b66e4c49b8c50',
        apiSizeBytes: 2926629,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_wall_007/concrete_wall_007_nor_gl_2k.jpg',
        md5: '6f85128b9b5704228f865b090561163f',
        apiSizeBytes: 2572385,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/concrete_wall_007/concrete_wall_007_arm_2k.jpg',
        md5: '8a108de6ee9cb269da5200838cb3a902',
        apiSizeBytes: 2760239,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/concrete_wall_007/concrete_wall_007_disp_2k.png',
        md5: '597260c0576ace9d42636a7a0d3feb52',
        apiSizeBytes: 7448849,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_007/concrete_wall_007_diff_1k.jpg',
        md5: 'f8a951200ebe1a42ba57ef331d94f8e2',
        apiSizeBytes: 654485,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_007/concrete_wall_007_nor_gl_1k.jpg',
        md5: '7d62088fb4f40833226cdb2a09476a58',
        apiSizeBytes: 602349,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_007/concrete_wall_007_arm_1k.jpg',
        md5: 'ca6aa7493f967746b2e74461d4bf14c3',
        apiSizeBytes: 657491,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('concrete_wall_007', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.concrete_wall_007,
  },
  {
    id: 'rusty_metal_02',
    nameEn: 'Rusty Metal 02',
    nameZh: '锈蚀涂漆钢（桁架）',
    intendedUse: 'rusted_painted_steel',
    whereInScene: '大ガード/高架钢桁架、栏杆',
    pageUrl: 'https://polyhaven.com/a/rusty_metal_02',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rusty_metal_02/rusty_metal_02_diff_2k.jpg',
        md5: '385195f8de0117418d99dc1d06b7ff38',
        apiSizeBytes: 1952454,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rusty_metal_02/rusty_metal_02_nor_gl_2k.jpg',
        md5: '9d55427ccd90c8f54293232c87e36933',
        apiSizeBytes: 1307478,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rusty_metal_02/rusty_metal_02_arm_2k.jpg',
        md5: 'd28c9c1446e2373ff48d0d9c3e7f2ebb',
        apiSizeBytes: 705888,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/rusty_metal_02/rusty_metal_02_disp_2k.png',
        md5: '86cbabef75abf1068248a47aeef05257',
        apiSizeBytes: 7813121,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_diff_1k.jpg',
        md5: '476bff9959bc727bd4b83c0a9ac4aeaa',
        apiSizeBytes: 564932,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_nor_gl_1k.jpg',
        md5: '8d6dc7e26f2708ec59e2a739711c612b',
        apiSizeBytes: 403156,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_02/rusty_metal_02_arm_1k.jpg',
        md5: '888da78afd9bfc9fd3dafbbf2a5b8134',
        apiSizeBytes: 153031,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('rusty_metal_02', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.rusty_metal_02,
  },
  {
    id: 'anti_slip_concrete',
    nameEn: 'Anti Slip Concrete',
    nameZh: '防滑凸点混凝土（盲道近似）',
    intendedUse: 'tactile_paving_proxy',
    whereInScene: '触觉盲道近似；非日本 JIS 黄色盲道，需叠加黄色 tint 或自制',
    pageUrl: 'https://polyhaven.com/a/anti_slip_concrete',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '1k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/anti_slip_concrete/anti_slip_concrete_diff_1k.jpg',
        md5: '14c4c298c0f3d466ce7f5732e5ae190b',
        apiSizeBytes: 1059399,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/anti_slip_concrete/anti_slip_concrete_nor_gl_1k.jpg',
        md5: '3c55f6f198e75dd6fcb20c4e2e10f9cc',
        apiSizeBytes: 973425,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/anti_slip_concrete/anti_slip_concrete_arm_1k.jpg',
        md5: 'a3a3f9ff75cd5bc38af11d74b04d490e',
        apiSizeBytes: 604707,
      },
      {
        role: 'displacement',
        resolution: '1k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/1k/anti_slip_concrete/anti_slip_concrete_disp_1k.png',
        md5: '75c6321b5a3dcd19c894d0e7b4f383c5',
        apiSizeBytes: 1700375,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('anti_slip_concrete', '1k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.anti_slip_concrete,
  },
  {
    id: 'granite_tile',
    nameEn: 'Granite Tile',
    nameZh: '深灰花岗岩地砖',
    intendedUse: 'station_stone_tile',
    whereInScene: '站厅/出入口石材地砖',
    pageUrl: 'https://polyhaven.com/a/granite_tile',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    physicalScale: null,
    recommendedRuntimeResolution: '2k',
    files: [
      {
        role: 'albedo_sRGB',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/granite_tile/granite_tile_diff_2k.jpg',
        md5: '79a1eaac48a3d6720a88c216997dbd67',
        apiSizeBytes: 2938829,
      },
      {
        role: 'normal_OpenGL',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/granite_tile/granite_tile_nor_gl_2k.jpg',
        md5: 'da6b09b4f8bff2e4d28cd29294b1b10f',
        apiSizeBytes: 2486724,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '2k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/granite_tile/granite_tile_arm_2k.jpg',
        md5: 'd754c592f16e84b59d178ffd99ecf480',
        apiSizeBytes: 3017037,
      },
      {
        role: 'displacement',
        resolution: '2k',
        format: 'png',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/png/2k/granite_tile/granite_tile_disp_2k.png',
        md5: 'dca0f48dc7bf1c76b7a0839d822db1b4',
        apiSizeBytes: 6372255,
      },
      {
        role: 'albedo_sRGB',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/granite_tile/granite_tile_diff_1k.jpg',
        md5: '5dfd6dbdb5c0b22ca04505c6209cea9f',
        apiSizeBytes: 676597,
      },
      {
        role: 'normal_OpenGL',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/granite_tile/granite_tile_nor_gl_1k.jpg',
        md5: 'e9053333e3db348d10466a781456ec58',
        apiSizeBytes: 592362,
      },
      {
        role: 'arm_AO_Rough_Metal_packed',
        resolution: '1k',
        format: 'jpg',
        url: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/granite_tile/granite_tile_arm_1k.jpg',
        md5: '7c526438b1f83d77415227b81f24c964',
        apiSizeBytes: 718960,
      },
    ],
    ktx2Recommendation: buildStandardKtx2Rec('granite_tile', '2k'),
    pbrDefaults: V2_MATERIAL_PBR_DEFAULTS.granite_tile,
  },
]);

export const V2_HDRI_CATALOG: readonly V2HdriEntry[] = Object.freeze([
  {
    id: 'kloofendal_43d_clear_puresky',
    slot: 'noon_clear',
    timeOfDaySlot: 'shibuya_noon',
    nameEn: 'Kloofendal 43d Clear (Pure Sky)',
    nameZh: '正午晴空（纯天空）',
    intendedUse: '主光：高对比太阳；可见背景天空',
    pageUrl: 'https://polyhaven.com/a/kloofendal_43d_clear_puresky',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    files: [
      {
        role: 'hdri_equirect',
        resolution: '1k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_43d_clear_puresky_1k.hdr',
        md5: 'ebc2045f4fa29ba75cd3834089ad8d14',
        apiSizeBytes: 1184531,
      },
      {
        role: 'hdri_equirect',
        resolution: '2k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_43d_clear_puresky_2k.hdr',
        md5: '62f7cb7b1dac5a90a5bbde728606773b',
        apiSizeBytes: 4624289,
      },
    ],
    recommendedRuntimeNote:
      '2k .hdr（RGBELoader）→ PMREMGenerator.fromEquirectangular 预滤波；移动/兼容档用 1k',
  },
  {
    id: 'kloppenheim_06_puresky',
    slot: 'golden_hour',
    timeOfDaySlot: 'golden_hour',
    nameEn: 'Kloppenheim 06 (Pure Sky)',
    nameZh: '黄金落日（低太阳角）',
    intendedUse: '暖色低角太阳 + 散云；可见背景',
    pageUrl: 'https://polyhaven.com/a/kloppenheim_06_puresky',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    files: [
      {
        role: 'hdri_equirect',
        resolution: '1k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_06_puresky_1k.hdr',
        md5: '995d68b1656f26452572645c0ffe898b',
        apiSizeBytes: 1173154,
      },
      {
        role: 'hdri_equirect',
        resolution: '2k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloppenheim_06_puresky_2k.hdr',
        md5: '590a829b3cf71216451655e601d542c6',
        apiSizeBytes: 4434394,
      },
    ],
    recommendedRuntimeNote:
      '2k .hdr（RGBELoader）→ PMREMGenerator.fromEquirectangular 预滤波；移动/兼容档用 1k',
  },
  {
    id: 'golden_bay',
    slot: 'blue_hour',
    timeOfDaySlot: 'blue_hour',
    nameEn: 'Golden Bay',
    nameZh: '东京蓝调黄昏（深蓝暮色 + 暖灯）',
    intendedUse: '城市暮色环境光；含水岸/桥地物，建议仅作光照反射，天空可与 Preetham 天空混合',
    pageUrl: 'https://polyhaven.com/a/golden_bay',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    files: [
      {
        role: 'hdri_equirect',
        resolution: '1k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/golden_bay_1k.hdr',
        md5: '2ac30b0f7486597b9f0006c8f887958a',
        apiSizeBytes: 1411725,
      },
      {
        role: 'hdri_equirect',
        resolution: '2k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/golden_bay_2k.hdr',
        md5: 'f7322c149988fbe8913824e4992b2042',
        apiSizeBytes: 5694366,
      },
    ],
    recommendedRuntimeNote:
      '2k .hdr（RGBELoader）→ PMREMGenerator.fromEquirectangular 预滤波；移动/兼容档用 1k',
  },
  {
    id: 'kloppenheim_02',
    slot: 'night_sky',
    timeOfDaySlot: 'night',
    nameEn: 'Kloppenheim 02',
    nameZh: '深蓝夜空（月光/星空）',
    intendedUse: '夜间环境光与可见天空；城市灯光由场景自发光承担',
    pageUrl: 'https://polyhaven.com/a/kloppenheim_02',
    license: 'CC0',
    licenseUrl: POLY_HAVEN_LICENSE_URL,
    files: [
      {
        role: 'hdri_equirect',
        resolution: '1k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_02_1k.hdr',
        md5: '05e4593de982e73b687b3fdf62ad1769',
        apiSizeBytes: 1740414,
      },
      {
        role: 'hdri_equirect',
        resolution: '2k',
        format: 'hdr',
        url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloppenheim_02_2k.hdr',
        md5: 'f8a1442ec877bd87c584415d1268c8b1',
        apiSizeBytes: 6936669,
      },
    ],
    recommendedRuntimeNote:
      '2k .hdr（RGBELoader）→ PMREMGenerator.fromEquirectangular 预滤波；移动/兼容档用 1k',
  },
]);

export const DEFAULT_V2_PBR_HDRI_MANIFEST: V2PbrHdriManifest = Object.freeze({
  schemaVersion: '1.0.0',
  workOrder: 'P3.5-3D-V2-W0-S1',
  licenseName: 'CC0 1.0 Universal',
  licenseUrl: POLY_HAVEN_LICENSE_URL,
  materials: V2_PBR_MATERIAL_CATALOG,
  hdris: V2_HDRI_CATALOG,
});

const MATERIAL_ID_SET = new Set<string>(V2_PBR_MATERIAL_IDS);
const HDRI_SLOT_SET = new Set<string>(V2_HDRI_SLOTS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(obj: Record<string, unknown>, key: string, ctx: string): string {
  const val = obj[key];
  if (typeof val !== 'string' || val.length === 0) {
    throw new TypeError(`${ctx}: expected non-empty string for "${key}"`);
  }
  return val;
}

function isV2PbrMaterialId(id: string): id is V2PbrMaterialId {
  return MATERIAL_ID_SET.has(id);
}

function isV2HdriSlotId(slot: string): slot is V2HdriSlotId {
  return HDRI_SLOT_SET.has(slot);
}

function parseKtx2EncodeSpec(raw: unknown, ctx: string): V2Ktx2EncodeSpec {
  if (!isRecord(raw)) {
    throw new TypeError(`${ctx}: expected object`);
  }
  return {
    input: requireString(raw, 'input', ctx),
    encode: requireString(raw, 'encode', ctx),
    command: requireString(raw, 'command', ctx),
  };
}

/**
 * Parses and validates raw JSON matching `docs/3d-research/v2-pbr-hdri-manifest.json`.
 * Ensures all 8 CC0 materials and 4 HDRI slots are present with valid CC0 licensing and URLs.
 */
export function parseV2PbrHdriManifest(raw: unknown): V2PbrHdriManifest {
  if (!isRecord(raw)) {
    throw new TypeError('v2-pbr-hdri-manifest: root must be a JSON object');
  }
  const schemaVersion = requireString(raw, 'schemaVersion', 'manifest');
  const workOrder = requireString(raw, 'workOrder', 'manifest');
  const licenseObj = raw.license;
  if (!isRecord(licenseObj)) {
    throw new TypeError('manifest: missing license object');
  }
  const licenseName = requireString(licenseObj, 'name', 'manifest.license');
  const licenseUrl = requireString(licenseObj, 'url', 'manifest.license');

  if (!Array.isArray(raw.materials)) {
    throw new TypeError('manifest: materials must be an array');
  }
  if (!Array.isArray(raw.hdris)) {
    throw new TypeError('manifest: hdris must be an array');
  }

  const materials: V2PbrMaterialEntry[] = [];
  for (const item of raw.materials) {
    if (!isRecord(item)) {
      throw new TypeError('manifest.materials: entry must be an object');
    }
    const id = requireString(item, 'id', 'material');
    if (!isV2PbrMaterialId(id)) {
      throw new TypeError(`manifest.materials: unknown material id "${id}"`);
    }
    const license = requireString(item, 'license', `material:${id}`);
    if (license !== 'CC0') {
      throw new TypeError(`material:${id}: expected CC0 license, got "${license}"`);
    }
    const recResRaw = requireString(item, 'recommendedRuntimeResolution', `material:${id}`);
    if (recResRaw !== '1k' && recResRaw !== '2k') {
      throw new TypeError(`material:${id}: invalid resolution "${recResRaw}"`);
    }

    if (!Array.isArray(item.files)) {
      throw new TypeError(`material:${id}: files must be an array`);
    }
    const files: V2ManifestFileEntry[] = [];
    for (const f of item.files) {
      if (!isRecord(f)) {
        continue;
      }
      const role = requireString(f, 'role', `material:${id}.file`);
      const resolution = requireString(f, 'resolution', `material:${id}.file`);
      const format = requireString(f, 'format', `material:${id}.file`);
      if (
        (role !== 'albedo_sRGB' &&
          role !== 'normal_OpenGL' &&
          role !== 'arm_AO_Rough_Metal_packed' &&
          role !== 'displacement') ||
        (resolution !== '1k' && resolution !== '2k') ||
        (format !== 'jpg' && format !== 'png' && format !== 'webp')
      ) {
        continue;
      }
      files.push({
        role,
        resolution,
        format,
        url: requireString(f, 'url', `material:${id}.file`),
        md5: requireString(f, 'md5', `material:${id}.file`),
        apiSizeBytes: typeof f.apiSizeBytes === 'number' ? f.apiSizeBytes : 0,
      });
    }

    const ktx2Raw = item.ktx2Recommendation;
    const ktx2Recommendation: V2Ktx2Recommendation = isRecord(ktx2Raw)
      ? {
          resolution: ktx2Raw.resolution === '1k' ? '1k' : '2k',
          albedo: parseKtx2EncodeSpec(ktx2Raw.albedo, `material:${id}.ktx2.albedo`),
          normal: parseKtx2EncodeSpec(ktx2Raw.normal, `material:${id}.ktx2.normal`),
          arm: parseKtx2EncodeSpec(ktx2Raw.arm, `material:${id}.ktx2.arm`),
        }
      : buildStandardKtx2Rec(id, recResRaw);

    materials.push({
      id,
      nameEn: requireString(item, 'nameEn', `material:${id}`),
      nameZh: requireString(item, 'nameZh', `material:${id}`),
      intendedUse: requireString(item, 'intendedUse', `material:${id}`),
      whereInScene: requireString(item, 'whereInScene', `material:${id}`),
      pageUrl: requireString(item, 'pageUrl', `material:${id}`),
      license: 'CC0',
      licenseUrl: requireString(item, 'licenseUrl', `material:${id}`),
      physicalScale: typeof item.physicalScale === 'string' ? item.physicalScale : null,
      recommendedRuntimeResolution: recResRaw,
      files,
      ktx2Recommendation,
      pbrDefaults: V2_MATERIAL_PBR_DEFAULTS[id],
    });
  }

  const hdris: V2HdriEntry[] = [];
  for (const item of raw.hdris) {
    if (!isRecord(item)) {
      throw new TypeError('manifest.hdris: entry must be an object');
    }
    const id = requireString(item, 'id', 'hdri');
    const slot = requireString(item, 'slot', `hdri:${id}`);
    if (!isV2HdriSlotId(slot)) {
      throw new TypeError(`hdri:${id}: unknown slot "${slot}"`);
    }
    const timeOfDaySlotRaw = requireString(item, 'timeOfDaySlot', `hdri:${id}`);
    if (
      timeOfDaySlotRaw !== 'shibuya_noon' &&
      timeOfDaySlotRaw !== 'golden_hour' &&
      timeOfDaySlotRaw !== 'blue_hour' &&
      timeOfDaySlotRaw !== 'night'
    ) {
      throw new TypeError(`hdri:${id}: invalid timeOfDaySlot "${timeOfDaySlotRaw}"`);
    }
    const license = requireString(item, 'license', `hdri:${id}`);
    if (license !== 'CC0') {
      throw new TypeError(`hdri:${id}: expected CC0 license, got "${license}"`);
    }
    if (!Array.isArray(item.files)) {
      throw new TypeError(`hdri:${id}: files must be an array`);
    }
    const files: V2HdriFileEntry[] = [];
    for (const f of item.files) {
      if (!isRecord(f)) {
        continue;
      }
      const resolution = requireString(f, 'resolution', `hdri:${id}.file`);
      const format = requireString(f, 'format', `hdri:${id}.file`);
      if ((resolution !== '1k' && resolution !== '2k') || (format !== 'hdr' && format !== 'exr')) {
        continue;
      }
      files.push({
        role: 'hdri_equirect',
        resolution,
        format,
        url: requireString(f, 'url', `hdri:${id}.file`),
        md5: requireString(f, 'md5', `hdri:${id}.file`),
        apiSizeBytes: typeof f.apiSizeBytes === 'number' ? f.apiSizeBytes : 0,
      });
    }

    const runtimeObj = isRecord(item.recommendedRuntime) ? item.recommendedRuntime : null;
    hdris.push({
      id,
      slot,
      timeOfDaySlot: timeOfDaySlotRaw,
      nameEn: requireString(item, 'nameEn', `hdri:${id}`),
      nameZh: requireString(item, 'nameZh', `hdri:${id}`),
      intendedUse: requireString(item, 'intendedUse', `hdri:${id}`),
      pageUrl: requireString(item, 'pageUrl', `hdri:${id}`),
      license: 'CC0',
      licenseUrl: requireString(item, 'licenseUrl', `hdri:${id}`),
      files,
      recommendedRuntimeNote:
        runtimeObj && typeof runtimeObj.file === 'string'
          ? runtimeObj.file
          : '2k .hdr（RGBELoader）→ PMREMGenerator',
    });
  }

  return {
    schemaVersion,
    workOrder,
    licenseName,
    licenseUrl,
    materials,
    hdris,
  };
}

export function getV2PbrMaterialEntry(
  id: V2PbrMaterialId,
  manifest: V2PbrHdriManifest = DEFAULT_V2_PBR_HDRI_MANIFEST,
): V2PbrMaterialEntry {
  const found = manifest.materials.find((entry) => entry.id === id);
  if (!found) {
    throw new RangeError(`V2 PBR material "${id}" not found in manifest`);
  }
  return found;
}

export function getV2HdriEntryBySlot(
  slot: V2HdriSlotId,
  manifest: V2PbrHdriManifest = DEFAULT_V2_PBR_HDRI_MANIFEST,
): V2HdriEntry {
  const found = manifest.hdris.find((entry) => entry.slot === slot);
  if (!found) {
    throw new RangeError(`V2 HDRI slot "${slot}" not found in manifest`);
  }
  return found;
}

export function getV2HdriEntryByTimeOfDay(
  timeOfDaySlot: V2TimeOfDaySlot,
  manifest: V2PbrHdriManifest = DEFAULT_V2_PBR_HDRI_MANIFEST,
): V2HdriEntry {
  const found = manifest.hdris.find((entry) => entry.timeOfDaySlot === timeOfDaySlot);
  if (!found) {
    throw new RangeError(`V2 HDRI time-of-day "${timeOfDaySlot}" not found in manifest`);
  }
  return found;
}

export function channelToFileRole(channel: V2MaterialChannel): V2MaterialFileRole {
  switch (channel) {
    case 'albedo':
      return 'albedo_sRGB';
    case 'normal':
      return 'normal_OpenGL';
    case 'arm':
      return 'arm_AO_Rough_Metal_packed';
  }
}

export function channelToFileSuffix(channel: V2MaterialChannel): string {
  switch (channel) {
    case 'albedo':
      return 'diff';
    case 'normal':
      return 'nor_gl';
    case 'arm':
      return 'arm';
  }
}

/**
 * Resolves the best matching remote Poly Haven file entry for a material channel and target resolution,
 * automatically falling back to `1k` if `2k` is unavailable (e.g. `anti_slip_concrete`).
 */
export function resolveV2MaterialRemoteFile(
  entry: V2PbrMaterialEntry,
  channel: V2MaterialChannel,
  preferredResolution: V2TextureResolution = entry.recommendedRuntimeResolution,
): V2ManifestFileEntry | null {
  const role = channelToFileRole(channel);
  const exact = entry.files.find(
    (file) => file.role === role && file.resolution === preferredResolution,
  );
  if (exact) {
    return exact;
  }
  const fallbackRes: V2TextureResolution = preferredResolution === '2k' ? '1k' : '2k';
  return entry.files.find((file) => file.role === role && file.resolution === fallbackRes) ?? null;
}

export function resolveV2HdriFile(
  entry: V2HdriEntry,
  preferredResolution: V2TextureResolution = '2k',
  format: 'hdr' | 'exr' = 'hdr',
): V2HdriFileEntry | null {
  const exact = entry.files.find(
    (file) => file.resolution === preferredResolution && file.format === format,
  );
  if (exact) {
    return exact;
  }
  const fallbackRes: V2TextureResolution = preferredResolution === '2k' ? '1k' : '2k';
  return (
    entry.files.find((file) => file.resolution === fallbackRes && file.format === format) ?? null
  );
}
