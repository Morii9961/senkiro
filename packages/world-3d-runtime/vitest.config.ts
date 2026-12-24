import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/world-3d-runtime',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
