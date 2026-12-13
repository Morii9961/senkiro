import {
  type DecodeWorkerRequest,
  type DecodeWorkerResponse,
  decodeTileChunkBinary,
  inspectAndValidateGlb,
} from './protocol.ts';

export interface DecodeWorkerOutcome {
  readonly response: DecodeWorkerResponse;
  readonly transferables: Transferable[];
}

export async function processDecodeRequest(
  request: DecodeWorkerRequest,
  fetcher: typeof fetch | undefined = typeof fetch === 'function' ? fetch : undefined,
): Promise<DecodeWorkerOutcome> {
  try {
    let rawBuffer = request.payload;
    if (!rawBuffer) {
      if (!request.url) {
        return {
          response: {
            id: request.id,
            generation: request.generation,
            assetId: request.assetId,
            contentHash: request.contentHash,
            kind: request.kind,
            ok: false,
            error: 'Missing both payload and URL for decode request',
          },
          transferables: [],
        };
      }
      if (!fetcher) {
        return {
          response: {
            id: request.id,
            generation: request.generation,
            assetId: request.assetId,
            contentHash: request.contentHash,
            kind: request.kind,
            ok: false,
            error: 'Fetch API unavailable in decode worker',
          },
          transferables: [],
        };
      }
      const res = await fetcher(request.url);
      if (!res.ok) {
        return {
          response: {
            id: request.id,
            generation: request.generation,
            assetId: request.assetId,
            contentHash: request.contentHash,
            kind: request.kind,
            ok: false,
            error: `HTTP ${res.status} fetching ${request.assetId}`,
            statusCode: res.status,
          },
          transferables: [],
        };
      }
      rawBuffer = await res.arrayBuffer();
    }

    if (request.kind === 'tile_chunk') {
      const tile = decodeTileChunkBinary(rawBuffer);
      const cpuBackingBytes =
        tile.positions.byteLength +
        tile.normals.byteLength +
        tile.uvs.byteLength +
        tile.indices.byteLength;
      return {
        response: {
          id: request.id,
          generation: request.generation,
          assetId: request.assetId,
          contentHash: request.contentHash,
          kind: 'tile_chunk',
          ok: true,
          cpuBackingBytes,
          tile,
        },
        transferables: [tile.positions, tile.normals, tile.uvs, tile.indices],
      };
    }

    const glb = inspectAndValidateGlb(rawBuffer);
    return {
      response: {
        id: request.id,
        generation: request.generation,
        assetId: request.assetId,
        contentHash: request.contentHash,
        kind: 'e235_glb',
        ok: true,
        cpuBackingBytes: glb.glbBuffer.byteLength,
        glb,
      },
      transferables: [glb.glbBuffer],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      response: {
        id: request.id,
        generation: request.generation,
        assetId: request.assetId,
        contentHash: request.contentHash,
        kind: request.kind,
        ok: false,
        error: message,
      },
      transferables: [],
    };
  }
}

interface DedicatedWorkerScopeLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(
    type: 'message',
    listener: (event: { readonly data: DecodeWorkerRequest }) => void,
  ): void;
}

const maybeWorkerGlobal = globalThis as unknown as Partial<DedicatedWorkerScopeLike> & {
  readonly window?: unknown;
};

// Dedicated 3D decode worker — completely isolated from apps/web/src/workers/route.worker.ts.
if (
  typeof maybeWorkerGlobal.window === 'undefined' &&
  typeof maybeWorkerGlobal.postMessage === 'function' &&
  typeof maybeWorkerGlobal.addEventListener === 'function'
) {
  maybeWorkerGlobal.addEventListener('message', (event) => {
    void processDecodeRequest(event.data).then(({ response, transferables }) => {
      maybeWorkerGlobal.postMessage?.(response, transferables);
    });
  });
}
