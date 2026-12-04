import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/rolling-stock',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
  },
});
