import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/world-3d-assets',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
