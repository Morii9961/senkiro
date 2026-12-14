import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/rail-3d-scene',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
  },
});
