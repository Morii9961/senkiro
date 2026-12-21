import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/world-3d-renderer',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
