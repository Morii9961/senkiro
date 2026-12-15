import { test as base } from '@playwright/test';

const windowsTest = base.extend<Record<never, never>, { fileIsolation: string }>({
  fileIsolation: ['', { option: true, scope: 'worker' }],
});

export function testForSpecFile(file: string): typeof base {
  if (process.platform !== 'win32') {
    return base;
  }

  // A worker-scoped option makes Playwright use a separate worker for this spec.
  windowsTest.use({ fileIsolation: file });
  return windowsTest;
}
