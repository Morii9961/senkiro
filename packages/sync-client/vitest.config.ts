import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/sync-client',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
