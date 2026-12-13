import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import type {
  DecodedDracoAttribute,
  DracoDecodedGeometry,
  DracoDecoderAdapter,
  TypedAttributeArray,
} from './types.ts';

interface DracoStatus {
  ok(): boolean;
  error_msg(): string;
}

interface DracoAttribute {
  num_components(): number;
  data_type(): number;
}

interface DracoMesh {
  num_faces(): number;
  num_points(): number;
}

interface DracoArrayHandle {
  GetValue(index: number): number;
}

interface DracoDecoderInstance {
  GetEncodedGeometryType(buffer: unknown): number;
  DecodeBufferToMesh(buffer: unknown, mesh: DracoMesh): DracoStatus;
  GetAttributeByUniqueId(mesh: DracoMesh, uniqueId: number): DracoAttribute | null;
  GetFaceFromMesh(mesh: DracoMesh, faceIndex: number, outFace: DracoArrayHandle): boolean;
  GetAttributeDataArrayForAllPoints(
    mesh: DracoMesh,
    attribute: DracoAttribute,
    dataType: number,
    byteLength: number,
    outPtr: number,
  ): boolean;
}

interface DracoModule {
  TRIANGULAR_MESH: number;
  DT_INT8: number;
  DT_UINT8: number;
  DT_INT16: number;
  DT_UINT16: number;
  DT_INT32: number;
  DT_UINT32: number;
  DT_FLOAT32: number;
  HEAPF32: Float32Array;
  HEAP8: Int8Array;
  HEAPU8: Uint8Array;
  HEAP16: Int16Array;
  HEAPU16: Uint16Array;
  HEAP32: Int32Array;
  HEAPU32: Uint32Array;
  Decoder: new () => DracoDecoderInstance;
  DecoderBuffer: new () => { Init(data: Int8Array, byteLength: number): void };
  Mesh: new () => DracoMesh;
  DracoInt32Array: new () => DracoArrayHandle;
  _malloc(byteLength: number): number;
  _free(ptr: number): void;
  destroy(obj: unknown): void;
}

type DracoFactory = (config: { readonly wasmBinary: Uint8Array }) => Promise<DracoModule>;

let cachedDracoModulePromise: Promise<DracoModule> | null = null;

async function loadThreeDracoModule(): Promise<DracoModule> {
  if (cachedDracoModulePromise !== null) {
    return cachedDracoModulePromise;
  }

  cachedDracoModulePromise = (async () => {
    const req = createRequire(import.meta.url);
    const wrapperPath = req.resolve('three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js');
    const wasmPath = req.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.wasm');

    const [wrapperSource, wasmBinary] = await Promise.all([
      readFile(wrapperPath, 'utf8'),
      readFile(wasmPath),
    ]);

    const sandbox: Record<string, unknown> = {
      WebAssembly: Reflect.get(globalThis, 'WebAssembly'),
      TextDecoder,
      Uint8Array,
      Int8Array,
      Uint16Array,
      Int16Array,
      Uint32Array,
      Int32Array,
      Float32Array,
      Float64Array,
      ArrayBuffer,
      DataView,
      Math,
      Promise,
      setTimeout,
      clearTimeout,
      performance,
    };

    const factory = runInNewContext(
      `${wrapperSource}\nDracoDecoderModule;`,
      sandbox,
    ) as DracoFactory;

    return factory({ wasmBinary: new Uint8Array(wasmBinary) });
  })();

  return cachedDracoModulePromise;
}

function readDracoAttributeArray(
  draco: DracoModule,
  decoder: DracoDecoderInstance,
  mesh: DracoMesh,
  attribute: DracoAttribute,
): DecodedDracoAttribute {
  const numComponents = attribute.num_components();
  const numPoints = mesh.num_points();
  const numValues = numPoints * numComponents;
  const dataType = attribute.data_type();

  let bytesPerElement = 4;
  let targetType = draco.DT_FLOAT32;

  if (dataType === draco.DT_INT8) {
    bytesPerElement = 1;
    targetType = draco.DT_INT8;
  } else if (dataType === draco.DT_UINT8) {
    bytesPerElement = 1;
    targetType = draco.DT_UINT8;
  } else if (dataType === draco.DT_INT16) {
    bytesPerElement = 2;
    targetType = draco.DT_INT16;
  } else if (dataType === draco.DT_UINT16) {
    bytesPerElement = 2;
    targetType = draco.DT_UINT16;
  } else if (dataType === draco.DT_INT32) {
    bytesPerElement = 4;
    targetType = draco.DT_INT32;
  } else if (dataType === draco.DT_UINT32) {
    bytesPerElement = 4;
    targetType = draco.DT_UINT32;
  }

  const byteLength = numValues * bytesPerElement;
  const ptr = draco._malloc(byteLength);
  try {
    const ok = decoder.GetAttributeDataArrayForAllPoints(
      mesh,
      attribute,
      targetType,
      byteLength,
      ptr,
    );
    if (!ok) {
      throw new Error(`Draco failed to extract attribute data (dataType=${dataType}).`);
    }

    let array: TypedAttributeArray;
    if (targetType === draco.DT_INT8) {
      array = new Int8Array(draco.HEAP8.buffer, ptr, numValues).slice();
    } else if (targetType === draco.DT_UINT8) {
      array = new Uint8Array(draco.HEAPU8.buffer, ptr, numValues).slice();
    } else if (targetType === draco.DT_INT16) {
      array = new Int16Array(draco.HEAP16.buffer, ptr, numValues).slice();
    } else if (targetType === draco.DT_UINT16) {
      array = new Uint16Array(draco.HEAPU16.buffer, ptr, numValues).slice();
    } else if (targetType === draco.DT_INT32) {
      array = new Int32Array(draco.HEAP32.buffer, ptr, numValues).slice();
    } else if (targetType === draco.DT_UINT32) {
      array = new Uint32Array(draco.HEAPU32.buffer, ptr, numValues).slice();
    } else {
      array = new Float32Array(draco.HEAPF32.buffer, ptr, numValues).slice();
    }

    return { array, itemSize: numComponents };
  } finally {
    draco._free(ptr);
  }
}

/**
 * Built-in Node.js Draco decoder adapter powered by `three@0.187.0`'s bundled
 * Apache-2.0 glTF Draco WASM binary (`sk:source:lib:three-ktx2-basis-draco`).
 */
export function createThreeDracoAdapter(): DracoDecoderAdapter {
  return {
    async decode(
      encodedBytes: Uint8Array,
      attributeIdMap: Readonly<Record<string, number>>,
    ): Promise<DracoDecodedGeometry> {
      const draco = await loadThreeDracoModule();
      const decoder = new draco.Decoder();
      const buffer = new draco.DecoderBuffer();
      const mesh = new draco.Mesh();
      const faceArray = new draco.DracoInt32Array();

      try {
        buffer.Init(
          new Int8Array(encodedBytes.buffer, encodedBytes.byteOffset, encodedBytes.byteLength),
          encodedBytes.byteLength,
        );

        const geometryType = decoder.GetEncodedGeometryType(buffer);
        if (geometryType !== draco.TRIANGULAR_MESH) {
          throw new Error(
            `Unsupported Draco geometry type ${geometryType}; only TRIANGULAR_MESH is supported.`,
          );
        }

        const status = decoder.DecodeBufferToMesh(buffer, mesh);
        if (!status.ok()) {
          throw new Error(`Draco DecodeBufferToMesh failed: ${status.error_msg()}`);
        }

        const numFaces = mesh.num_faces();
        const indices = new Uint32Array(numFaces * 3);
        for (let i = 0; i < numFaces; i += 1) {
          decoder.GetFaceFromMesh(mesh, i, faceArray);
          indices[i * 3] = faceArray.GetValue(0);
          indices[i * 3 + 1] = faceArray.GetValue(1);
          indices[i * 3 + 2] = faceArray.GetValue(2);
        }

        const attributes: Record<string, DecodedDracoAttribute> = {};
        for (const [semanticName, uniqueId] of Object.entries(attributeIdMap)) {
          const attr = decoder.GetAttributeByUniqueId(mesh, uniqueId);
          if (attr !== null) {
            attributes[semanticName] = readDracoAttributeArray(draco, decoder, mesh, attr);
          }
        }

        return { indices, attributes };
      } finally {
        draco.destroy(faceArray);
        draco.destroy(mesh);
        draco.destroy(buffer);
        draco.destroy(decoder);
      }
    },
  };
}
