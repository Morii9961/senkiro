import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const requireFromMuseum = createRequire(
  new URL('../../../../packages/ticket-museum/package.json', import.meta.url),
);
const { prepareZXingModule, readBarcodes, writeBarcode } = await import(
  pathToFileURL(requireFromMuseum.resolve('zxing-wasm/full')).href
);
const formats = ['QRCode', 'Aztec', 'Code128', 'PDF417'];
const wasm = await readFile(requireFromMuseum.resolve('zxing-wasm/full/zxing_full.wasm'));
await prepareZXingModule({
  overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) },
  fireImmediately: true,
});
for (const format of formats) {
  const payload = `CONTROL-SENKIRO-${format}`;
  const encoded = await writeBarcode(payload, { format, scale: 4, withHRT: false });
  assert.equal(encoded.error, '');
  const [decoded] = await readBarcodes(encoded.image, { formats, tryHarder: true });
  assert.equal(decoded?.format, format);
  assert.equal(decoded.text, payload);
  process.stdout.write(`[gate3] detector positive control ${format}\n`);
}

const output = new URL('../../playwright-report/p3-w2-exit-gate/downloads/', import.meta.url);
for (const name of [
  'ticket-jnr-seiji',
  'ticket-showa-b-ticket',
  'ticket-kansai-maroon',
  'journey-poster',
]) {
  const svg = await readFile(new URL(`${name}.svg`, output), 'utf8');
  assert.match(svg, /<text\b[^>]*>SAMPLE · 記念用 · 乗車不可<\/text>/);
  assert.doesNotMatch(svg, /<image\b|<foreignObject\b|<script\b|data:image/i);
  const png = await readFile(new URL(`${name}.png`, output));
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  const decoded = await readBarcodes(new Uint8Array(png), { formats, tryHarder: true });
  assert.equal(decoded.length, 0, `unexpected code in ${name}`);
  process.stdout.write(
    `[gate3] ${name}: ${png.readUInt32BE(16)}×${png.readUInt32BE(20)}, zero code hits, SVG watermark present\n`,
  );
}
