import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/route-engine',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
