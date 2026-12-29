import { copyFile, mkdir } from 'node:fs/promises';

const STYLES = [
  ['ui', 'RollingStockStage.module.css'],
  ['pack-stage', 'PackStage.module.css'],
  ['seat-layout', 'SeatLayoutViewer.module.css'],
];

await Promise.all(
  STYLES.map(async ([folder, name]) => {
    const source = new URL(`../src/${folder}/`, import.meta.url);
    const destination = new URL(`../dist/${folder}/`, import.meta.url);
    await mkdir(destination, { recursive: true });
    await Promise.all(
      [name, `${name}.d.ts`].map((file) =>
        copyFile(new URL(file, source), new URL(file, destination)),
      ),
    );
  }),
);
