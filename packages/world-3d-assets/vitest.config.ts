import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/world-3d-assets',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    // Pixel decoding and hashing are CPU-bound; one worker keeps this suite from crowding
    // timing-sensitive suites of other packages during the full `pnpm test` fan-out.
    fileParallelism: false,
  },
});
