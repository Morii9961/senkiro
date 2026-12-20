import { SignCode } from '@senkiro/ui-kit';
import { type ReactNode, type Ref, useEffect, useId, useRef } from 'react';
import { useAppSearch, useMessages } from '../app/hooks.ts';
import { MODULE_CODES } from './CommandDock.tsx';
import styles from './ModulePage.module.css';
import { PaneToggle } from './PaneToggle.tsx';

/** Set once the shell has rendered, so a page opened by the first load keeps focus where it is. */
let shellBooted = false;

/** Called by the shell after its first render. */
export function useShellBooted(): void {
  useEffect(() => {
    shellBooted = true;
  }, []);
}

export interface ModulePageProps {
  footer: ReactNode;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

/**
 * Full-viewport page: the full pane of Route, Journey and Profile (P3.5-W2 feedback #11,
 * P3.5-W4-S1). The module owns the whole content area, the resident Atlas map is not
 * mounted behind it, and the browser's Back / the dock's Atlas link return to the map with
 * its URL state. Unlike the half-pane drawer this is not a dialog, so Escape never closes
 * it; Escape belongs to the on-demand views inside (endpoint map, in-station 3D). The
 * header's pane switch returns the module to its column beside the map.
 */
export function ModulePage({ footer, children, ref }: ModulePageProps) {
  const search = useAppSearch();
  const m = useMessages();
  const copy = m.modules[search.module];
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  // Arriving from another module, move focus to the page title unless a control inside
  // the page already asked for it (Route focuses its origin field from the dock search).
  // A page opened by the first load leaves focus to the browser.
  const module = search.module;
  useEffect(() => {
    if (!shellBooted) {
      return;
    }
    const active = document.activeElement;
    const page = heading.current?.closest(`[data-module-page="${module}"]`);
    if (page && active !== null && page.contains(active)) {
      return;
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [module]);

  return (
    <main
      ref={ref}
      className={styles.page}
      aria-labelledby={titleId}
      data-module-page={search.module}
    >
      <header className={styles.header}>
        <p className={styles.eyebrow}>
          <SignCode code={MODULE_CODES[search.module]} active />
          {copy.subtitle}
        </p>
        <h1 id={titleId} ref={heading} tabIndex={-1} className={styles.title}>
          {copy.title}
        </h1>
        <p className={styles.description}>{copy.description}</p>
        <PaneToggle className={styles.paneToggle} focusOnArrival={false} />
      </header>
      <div className={styles.body}>{children}</div>
      <footer className={styles.footer}>{footer}</footer>
    </main>
  );
}
