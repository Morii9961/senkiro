import { copyFile, mkdir } from 'node:fs/promises';

const source = new URL('../src/ui/', import.meta.url);
const destination = new URL('../dist/ui/', import.meta.url);
await mkdir(destination, { recursive: true });
await Promise.all(
  ['RollingStockStage.module.css', 'RollingStockStage.module.css.d.ts'].map((file) =>
    copyFile(new URL(file, source), new URL(file, destination)),
  ),
);
