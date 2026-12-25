// Design tokens and the global base, imported explicitly and in this order: the side-effect
// imports inside `@senkiro/ui-kit`'s entry are dropped by the production (rolldown) build,
// so without these lines `vite build` shipped no `--sk-*` definitions (found by the P0-W2
// Exit Gate 0 E2E run) and no base.css (8px body margin, content-box, no focus ring).
import '@senkiro/ui-kit/tokens.css';
import '@senkiro/ui-kit/base.css';
// Self-hosted OFL-1.1 faces (Exhibition Timetable): Hanken Grotesk + Archivo Variable for
// Latin and numerals in the entry CSS; CJK faces load lazily via fonts-cjk.ts.
import '@fontsource-variable/hanken-grotesk/wght.css';
import '@fontsource-variable/archivo/wdth.css';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createAppRouter } from './app/router.tsx';
import { DEFAULT_SHELL_SLOTS } from './slots/registry.ts';
import { ShellSlotsProvider } from './slots/slots.tsx';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('SENKIRO: #root element missing from index.html');
}

void import('./fonts-cjk.ts');
// Opening the app is a sync trigger on every page. A chunk of its own: no sync code in the entry.
void import('./features/profile/request-sync.ts').then(
  ({ requestSync }) => requestSync('open'),
  () => undefined,
);

const router = createAppRouter();

createRoot(container).render(
  <StrictMode>
    <ShellSlotsProvider slots={DEFAULT_SHELL_SLOTS}>
      <RouterProvider router={router} />
    </ShellSlotsProvider>
  </StrictMode>,
);
