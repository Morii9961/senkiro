import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/world-3d-motion',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
