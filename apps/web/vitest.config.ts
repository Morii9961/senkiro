import react from '@vitejs/plugin-react';
import { defineProject } from 'vitest/config';

const nodeMajor = Number.parseInt(process.versions.node, 10);
// Upstream Node.js 24.x on Windows 11 (observed on v24.15.0 / build 26300): native __fastfail
// 0xC0000409 (3221226505) aborts worker processes during HTTP + fs loops such as
// tests/world-3d/assets-plugin.test.ts (no fatal JS/V8 report). Disabling Maglev reduced the
// measured crash rate ~10x (12/55 -> 1/45) without altering assertions; not a full upstream fix.
const winNode24ExecArgv = process.platform === 'win32' && nodeMajor === 24 ? ['--no-maglev'] : [];

export default defineProject({
  plugins: [react()],
  test: {
    name: '@senkiro/web',
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    ...(winNode24ExecArgv.length > 0 ? { execArgv: winNode24ExecArgv } : {}),
  },
});
