import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BrowserDecodeWorkerTransport,
  DECODE_WORKER_NAME,
  DedicatedDecodeClient,
  InlineDecodeWorkerTransport,
  spawnDecodeWorker,
} from '../src/worker/decode-client.ts';
import type { DecodeWorkerRequest, DecodeWorkerResponse } from '../src/worker/protocol.ts';
import { encodeTileChunkBinary } from '../src/worker/protocol.ts';

const srcDir = fileURLToPath(new URL('../src/', import.meta.url));

interface SpawnRecord {
  readonly url: string | URL;
  readonly options: WorkerOptions | undefined;
}

/** Records every `new Worker(...)` and echoes posted requests through the real decode routine. */
function stubWorker(): SpawnRecord[] {
  const spawned: SpawnRecord[] = [];
  class FakeWorker {
    readonly listeners: ((event: MessageEvent<DecodeWorkerResponse>) => void)[] = [];
    terminated = false;
    constructor(url: string | URL, options?: WorkerOptions) {
      spawned.push({ url, options });
    }
    addEventListener(_type: 'message', listener: (event: MessageEvent) => void): void {
      this.listeners.push(listener);
    }
    postMessage(request: DecodeWorkerRequest): void {
      const inline = new InlineDecodeWorkerTransport();
      inline.onMessage((response) => {
        for (const listener of this.listeners) {
          listener({ data: response } as MessageEvent<DecodeWorkerResponse>);
        }
      });
      inline.postMessage(request, []);
    }
    terminate(): void {
      this.terminated = true;
    }
  }
  vi.stubGlobal('Worker', FakeWorker);
  return spawned;
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
}

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(path);
    }
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('P3.5-3D-V2-W0-S2 · decode worker production bundling', () => {
  it('spawns the bundler-recognised worker entry next to decode-client.ts as a module worker', () => {
    const spawned = stubWorker();
    spawnDecodeWorker();
    new BrowserDecodeWorkerTransport().terminate();

    expect(spawned).toHaveLength(2);
    for (const record of spawned) {
      const url = record.url instanceof URL ? record.url : new URL(record.url);
      expect(url.pathname.endsWith('/src/worker/decode.worker.ts')).toBe(true);
      expect(record.options).toEqual({ type: 'module', name: DECODE_WORKER_NAME });
    }
  });

  it('keeps an explicit worker URL override for hosts that ship a prebuilt script', () => {
    const spawned = stubWorker();
    new BrowserDecodeWorkerTransport('/assets/custom-decode.worker.js').terminate();
    const override = new URL('https://example.test/decode.js');
    new BrowserDecodeWorkerTransport(override).terminate();

    expect(spawned.map((record) => record.url)).toEqual([
      '/assets/custom-decode.worker.js',
      override,
    ]);
    expect(spawned.every((record) => record.options?.type === 'module')).toBe(true);
    expect(spawned.every((record) => record.options?.name === DECODE_WORKER_NAME)).toBe(true);
  });

  it('DedicatedDecodeClient uses the browser worker transport whenever Worker exists', async () => {
    const spawned = stubWorker();
    const client = new DedicatedDecodeClient();
    const payload = encodeTileChunkBinary({
      positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
      indices: new Uint32Array([0, 1, 2]),
    });
    const result = await client.decode({
      generation: 1,
      kind: 'tile_chunk',
      assetId: 'w0-s2-probe',
      contentHash: 'w0-s2-probe',
      payload,
    });
    client.dispose();

    expect(spawned).toHaveLength(1);
    expect(result?.ok).toBe(true);
    expect(result?.tile?.vertexCount).toBe(3);
    expect(result?.tile?.triangleCount).toBe(1);
  });

  it('every `.ts` URL in package source sits inside a literal `new Worker(new URL(...))`', () => {
    // A `new URL('./x.ts', import.meta.url)` outside that literal shape is bundled as a plain
    // asset: Vite copies the raw TypeScript into dist/assets and preview serves video/mp2t.
    const offenders: string[] = [];
    let workerEntries = 0;
    for (const file of listSourceFiles(srcDir)) {
      const code = stripComments(readFileSync(file, 'utf8'));
      for (const match of code.matchAll(
        /new\s+URL\(\s*(['"`])([^'"`]+\.(?:ts|tsx|mts))\1\s*,\s*import\.meta\.url\s*\)/g,
      )) {
        const before = code.slice(0, match.index).trimEnd();
        if (/new\s+Worker\(\s*$/.test(before)) {
          workerEntries += 1;
        } else {
          offenders.push(`${relative(srcDir, file)}: ${match[0]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(workerEntries).toBe(1);
  });

  it('the worker entry passes static options only, so the bundler can read them', () => {
    const code = stripComments(readFileSync(join(srcDir, 'worker', 'decode-client.ts'), 'utf8'));
    expect(code).toMatch(
      /new\s+Worker\(\s*new\s+URL\(\s*'\.\/decode\.worker\.ts'\s*,\s*import\.meta\.url\s*\)\s*,\s*\{\s*type:\s*'module',\s*name:\s*'senkiro-rail-3d-decode',?\s*\}\s*\)/,
    );
    expect(DECODE_WORKER_NAME).toBe('senkiro-rail-3d-decode');
  });
});
