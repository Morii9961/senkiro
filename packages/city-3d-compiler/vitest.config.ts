import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/city-3d-compiler',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
