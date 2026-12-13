import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/rail-3d-pipeline',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
