import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { prepareZXingModule, readBarcodes, writeBarcode } from 'zxing-wasm/full';

const requireFromHere = createRequire(import.meta.url);

const CALIBRATION_SYMBOLOGIES = [
  { format: 'QRCode', payload: 'SENKIRO-POSITIVE-QR-CALIBRATION-01' },
  { format: 'Aztec', payload: 'SENKIRO-POSITIVE-AZTEC-CALIBRATION-02' },
  { format: 'Code128', payload: 'SENKIRO-CODE128-03' },
  { format: 'PDF417', payload: 'SENKIRO-POSITIVE-PDF417-CALIBRATION-04' },
] as const;

describe('zxing-wasm 4-symbology positive control calibration & source isolation', () => {
  beforeAll(async () => {
    const wasmPath = requireFromHere.resolve('zxing-wasm/full/zxing_full.wasm');
    const bytes = readFileSync(wasmPath);
    const wasmBinary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    await prepareZXingModule({
      overrides: { wasmBinary },
      fireImmediately: true,
    });
  });

  it('writes and decodes QRCode, Aztec, Code128, and PDF417 positive controls', async () => {
    for (const sample of CALIBRATION_SYMBOLOGIES) {
      const encoded = await writeBarcode(sample.payload, {
        format: sample.format,
        scale: 4,
        withHRT: false,
      });
      expect(encoded.error, sample.format).toBe('');
      expect(encoded.image, sample.format).not.toBeNull();
      if (encoded.image === null) {
        continue;
      }

      const decoded = await readBarcodes(encoded.image, {
        formats: ['QRCode', 'Aztec', 'Code128', 'PDF417'],
        tryHarder: true,
      });
      expect(decoded.length, sample.format).toBeGreaterThanOrEqual(1);
      expect(decoded[0]?.format).toBe(sample.format);
      expect(decoded[0]?.text).toBe(sample.payload);
    }
  });

  it('verifies production src/ never imports zxing-wasm or barcode generator packages', () => {
    const srcRoot = new URL('../src', import.meta.url);
    const collectFiles = (dirPath: string): string[] => {
      const entries = readdirSync(dirPath, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const full = join(dirPath, entry.name);
        if (entry.isDirectory()) {
          files.push(...collectFiles(full));
        } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
          files.push(full);
        }
      }
      return files;
    };

    const srcFiles = collectFiles(srcRoot.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
    expect(srcFiles.length).toBeGreaterThan(0);
    for (const filePath of srcFiles) {
      const text = readFileSync(filePath, 'utf8');
      expect(text).not.toContain('zxing-wasm');
      expect(text).not.toContain('writeBarcode');
    }
  });
});
