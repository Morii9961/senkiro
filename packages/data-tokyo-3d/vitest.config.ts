import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/data-tokyo-3d',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
