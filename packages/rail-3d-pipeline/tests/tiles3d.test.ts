import { describe, expect, it } from 'vitest';
import { createDecoupledReferenceTransformer, grs80GeodeticToEcef } from '../src/coords.ts';
import { createThreeDracoAdapter } from '../src/tiles3d/draco.ts';
import { parseTile3D } from '../src/tiles3d/parser.ts';
import { extractCorridorTilesetLeaves, parseTilesetJson } from '../src/tiles3d/tileset.ts';
import type { DracoDecoderAdapter } from '../src/tiles3d/types.ts';
import {
  buildLocalEnuBuildingBox,
  buildSyntheticB3dm,
  buildSyntheticGlb,
  buildSyntheticWebpLossless,
  packBinaryBuffers,
} from './fixtures.ts';

const TEXT_ENCODER = new TextEncoder();

describe('3D Tiles 1.0 (.b3dm) / 1.1 (.glb) dual-track parser & Q3 wall stripper', () => {
  it('parses tileset.json 1.0 and 1.1 using asset.version & leaf URI (ignoring catalog format_version) and filters corridor bbox', () => {
    const degToRad = Math.PI / 180;
    const tileset11 = parseTilesetJson({
      asset: { version: '1.1', gltfUpAxis: 'Y' },
      geometricError: 100,
      root: {
        boundingVolume: {
          region: [
            139.68 * degToRad,
            35.67 * degToRad,
            139.72 * degToRad,
            35.72 * degToRad,
            0,
            120,
          ],
        },
        geometricError: 50,
        transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 20, 30, 1],
        children: [
          {
            boundingVolume: {
              region: [
                139.698 * degToRad,
                35.688 * degToRad,
                139.703 * degToRad,
                35.693 * degToRad,
                10,
                90,
              ],
            },
            geometricError: 0,
            content: { uri: '18/232791/39546_brid_Bridge.glb' },
          },
          {
            boundingVolume: {
              region: [
                139.7 * degToRad,
                35.715 * degToRad,
                139.72 * degToRad,
                35.735 * degToRad,
                10,
                90,
              ],
            },
            geometricError: 0,
            content: { uri: '18/232799/39500_outside_toshima.glb' },
          },
        ],
      },
    });

    const leaves = extractCorridorTilesetLeaves(tileset11, {
      west: 139.69,
      south: 35.6815,
      east: 139.711,
      north: 35.71,
    });

    expect(leaves).toHaveLength(1);
    expect(leaves[0]?.uri).toBe('18/232791/39546_brid_Bridge.glb');
    expect(leaves[0]?.containerFormat).toBe('glb');
    expect(leaves[0]?.tilesetVersion).toBe('1.1');
    expect(leaves[0]?.accumulatedTransform[12]).toBe(10);
    expect(leaves[0]?.accumulatedTransform[13]).toBe(20);
    expect(leaves[0]?.accumulatedTransform[14]).toBe(30);
  });

  it('parses 3D Tiles 1.0 .b3dm with FeatureTable.RTC_CENTER + CESIUM_RTC, BatchTable metadata, EXT_texture_webp, and strips oblique wall atlases (Q2 & Q3)', async () => {
    const box = buildLocalEnuBuildingBox({
      lonDeg: 139.7005,
      latDeg: 35.695,
      ellipsoidalBaseH: 73.7, // ~37.0 m TP + 36.7 m geoid N
      widthM: 20,
      depthM: 14,
      heightM: 30,
    });

    // Split RTC between FeatureTable.RTC_CENTER and glTF extensions.CESIUM_RTC.center to verify both are accumulated in Float64!
    const ftRtc: readonly [number, number, number] = [
      box.originEcef.x - 100,
      box.originEcef.y + 50,
      box.originEcef.z - 25,
    ];
    const cesiumRtc: readonly [number, number, number] = [100, -50, 25];

    const batchIds = new Float32Array(8).fill(0);
    const wallWebp = buildSyntheticWebpLossless(512, 256, 2048);
    const roofWebp = buildSyntheticWebpLossless(128, 128, 512);

    const packed = packBinaryBuffers([
      new Uint8Array(box.positions.buffer), // 0: POSITION
      new Uint8Array(box.roofIndices.buffer), // 1: roof indices
      new Uint8Array(box.wallIndices.buffer), // 2: wall indices
      new Uint8Array(box.floorIndices.buffer), // 3: floor indices
      new Uint8Array(batchIds.buffer), // 4: _BATCHID
      wallWebp, // 5: wall WebP atlas
      roofWebp, // 6: roof WebP atlas
    ]);

    const gltfJson = {
      asset: { version: '2.0' },
      extensionsUsed: ['CESIUM_RTC', 'EXT_texture_webp'],
      extensions: {
        CESIUM_RTC: { center: cesiumRtc },
      },
      bufferViews: packed.views.map((v) => ({
        buffer: 0,
        byteOffset: v.byteOffset,
        byteLength: v.byteLength,
      })),
      accessors: [
        { bufferView: 0, componentType: 5126, count: 8, type: 'VEC3' },
        { bufferView: 1, componentType: 5123, count: box.roofIndices.length, type: 'SCALAR' },
        { bufferView: 2, componentType: 5123, count: box.wallIndices.length, type: 'SCALAR' },
        { bufferView: 3, componentType: 5123, count: box.floorIndices.length, type: 'SCALAR' },
        { bufferView: 4, componentType: 5126, count: 8, type: 'SCALAR' },
      ],
      images: [
        { bufferView: 5, mimeType: 'image/webp' },
        { bufferView: 6, mimeType: 'image/webp' },
      ],
      textures: [
        { extensions: { EXT_texture_webp: { source: 0 } } },
        { extensions: { EXT_texture_webp: { source: 1 } } },
      ],
      materials: [
        { pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }, // wall material
        { pbrMetallicRoughness: { baseColorTexture: { index: 1 } } }, // roof material
      ],
      meshes: [
        {
          primitives: [
            { attributes: { POSITION: 0, _BATCHID: 4 }, indices: 1, material: 1 }, // roof (2 tris)
            { attributes: { POSITION: 0, _BATCHID: 4 }, indices: 2, material: 0 }, // walls (8 tris)
            { attributes: { POSITION: 0, _BATCHID: 4 }, indices: 3 }, // floor (2 tris, untextured)
          ],
        },
      ],
      nodes: [{ mesh: 0 }],
      scenes: [{ nodes: [0] }],
      scene: 0,
    };

    const glbBytes = buildSyntheticGlb(gltfJson, packed.buffer);
    const b3dmBytes = buildSyntheticB3dm({
      featureTableJson: { BATCH_LENGTH: 1, RTC_CENTER: ftRtc },
      batchTableJson: {
        'gml:id': ['bldg_13104_shinjuku_001'],
        'bldg:usage': ['商業施設'],
        measuredHeight: [30.0],
        storeysAboveGround: [9],
      },
      glbBytes,
    });

    const transformer = createDecoupledReferenceTransformer({ geoidUndulationM: 36.7 });

    // Default Q3 mode: strip ALL wall & oblique atlases
    const parsed = await parseTile3D(b3dmBytes, {
      uri: 'data/data583.b3dm',
      transformer,
    });

    expect(parsed.containerFormat).toBe('b3dm');
    expect(parsed.tileVersion).toBe('1.0');
    expect(parsed.rtcSource).toBe('both');
    expect(parsed.rtcCenter?.[0]).toBeCloseTo(box.originEcef.x, 4);
    expect(parsed.rtcCenter?.[1]).toBeCloseTo(box.originEcef.y, 4);
    expect(parsed.rtcCenter?.[2]).toBeCloseTo(box.originEcef.z, 4);

    // WebP inspection
    expect(parsed.webpImages).toHaveLength(2);
    expect(parsed.webpImages[0]?.width).toBe(512);
    expect(parsed.webpImages[0]?.height).toBe(256);
    expect(parsed.webpImages[0]?.format).toBe('VP8L');
    expect(parsed.webpImages[0]?.referencedByExtTextureWebp).toBe(true);

    // Feature geometry, roof preservation, semantic metadata & coordinate transform
    expect(parsed.features).toHaveLength(1);
    const bldg = parsed.features[0];
    expect(bldg?.gmlId).toBe('bldg_13104_shinjuku_001');
    expect(bldg?.metadataSource).toBe('b3dm-batch-table');
    expect(bldg?.properties['bldg:usage']).toBe('商業施設');
    expect(bldg?.properties.measuredHeight).toBe(30.0);
    expect(bldg?.textureStats.roofTriangles).toBe(2);
    expect(bldg?.textureStats.wallTriangles).toBe(8);
    expect(bldg?.textureStats.floorTriangles).toBe(2);
    expect(bldg?.roofIndices.length).toBe(6); // 2 roof triangles preserved
    expect(bldg?.wallTexturesStripped).toBe(true);

    // Corridor local footprint around origin (139.7005, 35.6950): [-10, -7, +10, +7] m, base Y_tp ~37.0 m
    expect(bldg?.footprintBoundsLocal).not.toBeNull();
    expect(bldg?.footprintBoundsLocal?.[0]).toBeCloseTo(-10, 1);
    expect(bldg?.footprintBoundsLocal?.[1]).toBeCloseTo(-7, 1);
    expect(bldg?.footprintBoundsLocal?.[2]).toBeCloseTo(10, 1);
    expect(bldg?.footprintBoundsLocal?.[3]).toBeCloseTo(7, 1);

    // Verify Q3 wall stripping stats
    expect(parsed.wallStrip.wallAtlasesStripped).toBe(true);
    expect(parsed.wallStrip.strippedImageCount).toBe(2);
    expect(parsed.wallStrip.strippedWallImageBytes).toBe(wallWebp.byteLength + roofWebp.byteLength);
    expect(parsed.wallStrip.retainedRoofImageBytes).toBe(0);

    // Optional roof-only retention mode still strips the oblique wall atlas
    const keepRoof = await parseTile3D(b3dmBytes, {
      uri: 'data/data583.b3dm',
      transformer,
      stripWallAtlases: true,
      retainRoofTextures: true,
    });
    expect(keepRoof.wallStrip.strippedImageCount).toBe(1);
    expect(keepRoof.wallStrip.strippedWallImageBytes).toBe(wallWebp.byteLength);
    expect(keepRoof.wallStrip.retainedRoofImageCount).toBe(1);
    expect(keepRoof.wallStrip.retainedRoofImageBytes).toBe(roofWebp.byteLength);
  });

  it('parses 3D Tiles 1.1 .glb with EXT_mesh_features + EXT_structural_metadata + EXT_texture_webp (13113_brid_lod2 pattern)', async () => {
    const bridgeOrigin = grs80GeodeticToEcef(139.7006, 35.6897, 74.0);
    // Two distinct bridge decks (feature 0 and feature 1)
    const positions = new Float32Array([
      0,
      0,
      0,
      10,
      0,
      0,
      10,
      10,
      0, // feature 0
      20,
      0,
      0,
      30,
      0,
      0,
      30,
      10,
      0, // feature 1
    ]);
    const featureIds = new Uint16Array([0, 0, 0, 1, 1, 1]);
    const indices = new Uint16Array([0, 1, 2, 3, 4, 5]);

    // EXT_structural_metadata binary buffers:
    // gml:id strings: "brid_13113_south_01" (19 bytes), "brid_13113_south_02" (19 bytes)
    const str0 = TEXT_ENCODER.encode('brid_13113_south_01');
    const str1 = TEXT_ENCODER.encode('brid_13113_south_02');
    const stringValues = new Uint8Array(str0.byteLength + str1.byteLength);
    stringValues.set(str0, 0);
    stringValues.set(str1, str0.byteLength);
    const stringOffsets = new Uint32Array([0, str0.byteLength, stringValues.byteLength]);

    const deckHeights = new Float32Array([38.25, 39.5]);
    const isRailwayOverpass = new Uint8Array([0b00000010]); // bit0=false, bit1=true
    const structureTypes = new Uint16Array([1, 2]);
    const bridgeWebp = buildSyntheticWebpLossless(256, 256, 128);

    const packed = packBinaryBuffers([
      new Uint8Array(positions.buffer), // 0
      new Uint8Array(featureIds.buffer), // 1
      new Uint8Array(indices.buffer), // 2
      stringValues, // 3
      new Uint8Array(stringOffsets.buffer), // 4
      new Uint8Array(deckHeights.buffer), // 5
      isRailwayOverpass, // 6
      new Uint8Array(structureTypes.buffer), // 7
      bridgeWebp, // 8
    ]);

    const gltfJson = {
      asset: { version: '2.0' },
      extensionsUsed: ['EXT_mesh_features', 'EXT_structural_metadata', 'EXT_texture_webp'],
      extensions: {
        EXT_structural_metadata: {
          schema: {
            id: 'plateau_brid_schema',
            enums: {
              BridgeKind: {
                valueType: 'UINT16',
                values: [
                  { name: 'road_overpass', value: 1 },
                  { name: 'rail_girder', value: 2 },
                ],
              },
            },
            classes: {
              Bridge: {
                properties: {
                  'gml:id': { type: 'STRING' },
                  deckElevationM: { type: 'SCALAR', componentType: 'FLOAT32' },
                  isRailway: { type: 'BOOLEAN' },
                  bridgeKind: { type: 'ENUM', enumType: 'BridgeKind' },
                },
              },
            },
          },
          propertyTables: [
            {
              class: 'Bridge',
              count: 2,
              properties: {
                'gml:id': { values: 3, stringOffsets: 4, stringOffsetType: 'UINT32' },
                deckElevationM: { values: 5 },
                isRailway: { values: 6 },
                bridgeKind: { values: 7 },
              },
            },
          ],
        },
      },
      bufferViews: packed.views.map((v) => ({
        buffer: 0,
        byteOffset: v.byteOffset,
        byteLength: v.byteLength,
      })),
      accessors: [
        { bufferView: 0, componentType: 5126, count: 6, type: 'VEC3' },
        { bufferView: 1, componentType: 5123, count: 6, type: 'SCALAR' },
        { bufferView: 2, componentType: 5123, count: 6, type: 'SCALAR' },
      ],
      images: [{ bufferView: 8, mimeType: 'image/webp' }],
      textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }],
      materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
      meshes: [
        {
          primitives: [
            {
              attributes: { POSITION: 0, _FEATURE_ID_0: 1 },
              indices: 2,
              material: 0,
              extensions: {
                EXT_mesh_features: {
                  featureIds: [{ featureCount: 2, attribute: 0, propertyTable: 0 }],
                },
              },
            },
          ],
        },
      ],
      nodes: [
        {
          mesh: 0,
          translation: [bridgeOrigin.x, bridgeOrigin.y, bridgeOrigin.z],
        },
      ],
      scenes: [{ nodes: [0] }],
      scene: 0,
    };

    const glbBytes = buildSyntheticGlb(gltfJson, packed.buffer);
    const parsed = await parseTile3D(glbBytes, {
      uri: '18/232791/39546_brid_Bridge.glb',
      gltfUpAxis: 'Z',
    });

    expect(parsed.containerFormat).toBe('glb');
    expect(parsed.tileVersion).toBe('1.1');
    expect(parsed.structuralMetadataClasses).toEqual(['Bridge']);
    expect(parsed.features).toHaveLength(2);

    const f0 = parsed.features.find((f) => f.featureId === 0);
    const f1 = parsed.features.find((f) => f.featureId === 1);
    expect(f0?.gmlId).toBe('brid_13113_south_01');
    expect(f0?.metadataSource).toBe('ext-structural-metadata');
    expect(f0?.metadataClass).toBe('Bridge');
    expect(f0?.properties.deckElevationM).toBeCloseTo(38.25, 3);
    expect(f0?.properties.isRailway).toBe(false);
    expect(f0?.properties.bridgeKind).toBe('road_overpass');

    expect(f1?.gmlId).toBe('brid_13113_south_02');
    expect(f1?.properties.deckElevationM).toBeCloseTo(39.5, 3);
    expect(f1?.properties.isRailway).toBe(true);
    expect(f1?.properties.bridgeKind).toBe('rail_girder');
  });

  it('decodes KHR_draco_mesh_compression via injectable DracoDecoderAdapter and loads bundled three Draco WASM cleanly', async () => {
    const fakeDracoPayload = new Uint8Array([0x44, 0x52, 0x41, 0x43, 0x4f, 0x01, 0x02, 0x03]);
    const packed = packBinaryBuffers([fakeDracoPayload]);

    const rtc = grs80GeodeticToEcef(139.7002, 35.7001, 75.0);
    const gltfJson = {
      asset: { version: '2.0' },
      extensionsUsed: ['KHR_draco_mesh_compression', 'CESIUM_RTC'],
      extensionsRequired: ['KHR_draco_mesh_compression'],
      extensions: {
        CESIUM_RTC: { center: [rtc.x, rtc.y, rtc.z] },
      },
      bufferViews: packed.views.map((v) => ({
        buffer: 0,
        byteOffset: v.byteOffset,
        byteLength: v.byteLength,
      })),
      meshes: [
        {
          primitives: [
            {
              attributes: { POSITION: 0, _BATCHID: 1 },
              extensions: {
                KHR_draco_mesh_compression: {
                  bufferView: 0,
                  attributes: { POSITION: 0, _BATCHID: 1 },
                },
              },
            },
          ],
        },
      ],
      nodes: [{ mesh: 0 }],
      scenes: [{ nodes: [0] }],
      scene: 0,
    };

    const glbBytes = buildSyntheticGlb(gltfJson, packed.buffer);
    const b3dmBytes = buildSyntheticB3dm({
      featureTableJson: { BATCH_LENGTH: 1 },
      batchTableJson: { 'gml:id': ['bldg_13104_draco_01'] },
      glbBytes,
    });

    const mockAdapter: DracoDecoderAdapter = {
      async decode(bytes, attrMap) {
        expect(bytes.byteLength).toBe(fakeDracoPayload.byteLength);
        expect(attrMap.POSITION).toBe(0);
        expect(attrMap._BATCHID).toBe(1);
        return {
          indices: new Uint32Array([0, 1, 2]),
          attributes: {
            POSITION: {
              array: new Float32Array([0, 0, 0, 5, 0, 0, 0, 5, 0]),
              itemSize: 3,
            },
            _BATCHID: {
              array: new Float32Array([0, 0, 0]),
              itemSize: 1,
            },
          },
        };
      },
    };

    const parsed = await parseTile3D(b3dmBytes, {
      uri: 'data/data281.b3dm',
      dracoDecoder: mockAdapter,
    });

    expect(parsed.dracoPrimitivesDecoded).toBe(1);
    expect(parsed.features).toHaveLength(1);
    expect(parsed.features[0]?.gmlId).toBe('bldg_13104_draco_01');
    expect(parsed.features[0]?.positionsEcef[0]).toBeCloseTo(rtc.x, 4);

    // Also verify the real bundled three@0.187.0 Draco WASM adapter instantiates cleanly in Node
    // and rejects invalid Draco streams deterministically (without crashing or leaking handles).
    const realAdapter = createThreeDracoAdapter();
    await expect(realAdapter.decode(fakeDracoPayload, { POSITION: 0 })).rejects.toThrow(/Draco/i);
  });
});
