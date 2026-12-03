import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/ticket-museum',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
