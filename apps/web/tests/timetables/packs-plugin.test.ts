/** `/timetable-packs/**`: only the pack files of the timetable folder, anything else 404. */
// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { type ClientRequest, createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  timetablePacks,
  timetablePacksMiddleware,
} from '../../src/modules/timetables/vite/timetable-packs.ts';

const dir = mkdtempSync(join(tmpdir(), 'timetable-packs-'));
const PACK = 'kobe/2026.12.26-1';
let server: Server;

/** `fetch` would resolve `..` before sending; this sends the path as written. */
function get(path: string, method = 'GET'): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    const { port } = server.address() as AddressInfo;
    const sent: ClientRequest = request({ host: '127.0.0.1', port, path, method }, (response) => {
      let body = '';
      response.on('data', (part) => {
        body += part;
      });
      response.on('end', () => resolve({ status: response.statusCode, body }));
    });
    sent.on('error', reject);
    sent.end();
  });
}

beforeAll(async () => {
  mkdirSync(join(dir, 'timetables', PACK), { recursive: true });
  writeFileSync(join(dir, 'timetables', PACK, 'service.json'), '{"a":1}');
  writeFileSync(join(dir, 'timetables', PACK, 'notes.txt'), 'private');
  writeFileSync(join(dir, 'service.json'), 'outside');
  const handle = timetablePacksMiddleware(dir);
  server = createServer((req, res) => handle(req, res, () => res.end('<!doctype html>')));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rmSync(dir, { recursive: true, force: true });
});

describe('timetable packs of the preview server', () => {
  it('answers a pack file and leaves other paths to Vite', async () => {
    const path = `/timetable-packs/${PACK}/service.json`;
    expect(await get(path)).toEqual({ status: 200, body: '{"a":1}' });
    expect(await get(path, 'HEAD')).toEqual({ status: 200, body: '' });
    expect((await get(path, 'POST')).status).toBe(405);
    expect((await get('/assets/x.js')).body).toBe('<!doctype html>');
  });

  it.each([
    'toei/2026.12.26-1/service.json',
    `${PACK}/notes.txt`,
    `${PACK}/`,
    '../service.json',
    '%2e%2e/service.json',
    '..%2fservice.json',
    '..\\service.json',
    `${PACK}/../../../service.json`,
    '%E0%A4%A',
  ])('answers 404 for %s', async (name) => {
    expect(await get(`/timetable-packs/${name}`)).toEqual({ status: 404, body: 'Not found' });
  });

  it('adds nothing to a build', () => {
    expect(timetablePacks()).not.toHaveProperty('generateBundle');
  });
});
