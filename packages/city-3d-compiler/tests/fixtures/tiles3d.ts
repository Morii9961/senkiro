/** SYNTHETIC 3D Tiles payloads (one triangle, one feature) in the real 1.0/1.1 wire formats. */

const enc = new TextEncoder();

function pad(bytes: Uint8Array, fill: number, align = 4, offset = 0): Uint8Array {
  const out = new Uint8Array(
    bytes.length + ((align - ((bytes.length + offset) % align)) % align),
  ).fill(fill);
  out.set(bytes);
  return out;
}

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** GLB with positions relative to an RTC centre; glTF is y-up, so (x, y, z) → (x, z, −y). */
export function buildGlb(
  ecef: readonly (readonly number[])[],
  options: {
    gmlId?: string;
    height?: number;
    extensionsUsed?: string[];
    rtcInNode?: boolean;
    featureAttribute?: string;
  } = {},
): Uint8Array {
  const c = ecef[0] as readonly [number, number, number];
  const positions = new Float32Array(9);
  ecef.forEach((p, i) => {
    const [x, y, z] = [0, 1, 2].map((k) => (p[k] as number) - (c[k] as number)) as [
      number,
      number,
      number,
    ];
    positions.set([x, z, -y], i * 3);
  });
  const ids = new Float32Array(3);
  const id = enc.encode(options.gmlId ?? '');
  const chunks = [
    new Uint8Array(positions.buffer),
    new Uint8Array(ids.buffer),
    id,
    new Uint8Array(Uint32Array.of(0, id.length).buffer),
    new Uint8Array(Float64Array.of(options.height ?? 0).buffer),
  ];
  const views: { buffer: number; byteOffset: number; byteLength: number }[] = [];
  const padded: Uint8Array[] = [];
  let offset = 0;
  for (const chunk of chunks) {
    const p = pad(chunk, 0, 8);
    views.push({ buffer: 0, byteOffset: offset, byteLength: chunk.length });
    padded.push(p);
    offset += p.length;
  }
  const json = {
    asset: { version: '2.0' },
    extensionsUsed: options.extensionsUsed ?? ['EXT_mesh_features', 'EXT_structural_metadata'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      options.rtcInNode === false ? { mesh: 0 } : { mesh: 0, translation: [c[0], c[2], -c[1]] },
    ],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, [options.featureAttribute ?? '_FEATURE_ID_0']: 1 } },
        ],
      },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 3, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: offset }],
    extensions: {
      EXT_structural_metadata: {
        schema: {
          classes: {
            Building: {
              properties: {
                gml_id: { type: 'STRING' },
                'bldg:measuredHeight': { type: 'SCALAR', componentType: 'FLOAT64' },
              },
            },
          },
        },
        propertyTables: [
          {
            class: 'Building',
            count: 1,
            properties: {
              gml_id: { values: 2, stringOffsets: 3 },
              'bldg:measuredHeight': { values: 4 },
            },
          },
        ],
      },
    },
  };
  const jsonChunk = pad(enc.encode(JSON.stringify(json)), 0x20);
  const bin = concatBytes(padded);
  const head = new Uint8Array(20);
  const hv = new DataView(head.buffer);
  hv.setUint32(0, 0x46546c67, true);
  hv.setUint32(4, 2, true);
  hv.setUint32(8, 28 + jsonChunk.length + bin.length, true);
  hv.setUint32(12, jsonChunk.length, true);
  hv.setUint32(16, 0x4e4f534a, true);
  const binHead = new Uint8Array(8);
  new DataView(binHead.buffer).setUint32(0, bin.length, true);
  new DataView(binHead.buffer).setUint32(4, 0x004e4942, true);
  return concatBytes([head, jsonChunk, binHead, bin]);
}

/** b3dm with an `RTC_CENTER` and a JSON batch table around the same triangle. */
export function buildB3dm(
  ecef: readonly (readonly number[])[],
  gmlId: string,
  height: number,
): Uint8Array {
  const glb = buildGlb(ecef, {
    rtcInNode: false,
    featureAttribute: '_BATCHID',
    extensionsUsed: [],
  });
  const feature = pad(
    enc.encode(JSON.stringify({ BATCH_LENGTH: 1, RTC_CENTER: ecef[0] })),
    0x20,
    8,
    28,
  );
  const batch = pad(
    enc.encode(JSON.stringify({ gml_id: [gmlId], 'bldg:measuredHeight': [height] })),
    0x20,
    8,
  );
  const head = new Uint8Array(28);
  const hv = new DataView(head.buffer);
  head.set(enc.encode('b3dm'));
  hv.setUint32(4, 1, true);
  hv.setUint32(8, 28 + feature.length + batch.length + glb.length, true);
  hv.setUint32(12, feature.length, true);
  hv.setUint32(20, batch.length, true);
  return concatBytes([head, feature, batch, glb]);
}

export function buildTileset(uri: string, regionRad: readonly number[]): Uint8Array {
  const boundingVolume = { region: [...regionRad, 0, 100] };
  return enc.encode(
    JSON.stringify({
      asset: { version: uri.endsWith('.glb') ? '1.1' : '1.0' },
      geometricError: 100,
      root: {
        boundingVolume,
        geometricError: 50,
        refine: 'REPLACE',
        children: [{ boundingVolume, geometricError: 0, content: { uri } }],
      },
    }),
  );
}
