import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@senkiro/api',
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Starting PGlite compiles a WebAssembly PostgreSQL; other sessions may share the CPU.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
