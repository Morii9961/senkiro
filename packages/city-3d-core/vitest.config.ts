import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/city-3d-core',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
