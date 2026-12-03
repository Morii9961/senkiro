import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/journey-store',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.mjs'],
    environment: 'node',
  },
});
