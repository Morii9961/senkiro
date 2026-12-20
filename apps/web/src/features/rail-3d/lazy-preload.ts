import { type ComponentType, type LazyExoticComponent, lazy } from 'react';

export interface PreloadableComponent<P extends object> {
  readonly Component: LazyExoticComponent<ComponentType<P>>;
  /** Starts (or joins) the chunk download; safe to call any number of times. */
  readonly preload: () => Promise<ComponentType<P>>;
}

/**
 * `React.lazy` with a preload hook, for the shell pieces kept out of the entry chunk
 * (P3.5-3D-V2-W0-S2, CR-1: the merged entry chunk must stay under 200 KiB gzip).
 *
 * Callers start `preload()` as soon as their own module runs, so the chunk downloads right
 * after the entry instead of blocking it. When that download has finished before the lazy
 * component first renders, the factory hands React a thenable that settles at once, so the
 * component renders on the first pass instead of suspending; the UI then behaves exactly as
 * it did with a static import. React keeps the component resolved for every later mount.
 */
export function lazyWithPreload<P extends object>(
  load: () => Promise<ComponentType<P>>,
): PreloadableComponent<P> {
  let loaded: ComponentType<P> | undefined;
  let pending: Promise<ComponentType<P>> | undefined;
  const preload = () => {
    pending ??= load().then(
      (component) => {
        loaded = component;
        return component;
      },
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  };
  const Component = lazy(() => {
    const component = loaded;
    if (component === undefined) {
      return preload().then((ready) => ({ default: ready }));
    }
    const settled = {
      // biome-ignore lint/suspicious/noThenProperty: React.lazy skips suspending only for a thenable that settles synchronously.
      then(resolve: (module: { default: ComponentType<P> }) => void) {
        resolve({ default: component });
      },
    };
    return settled as unknown as Promise<{ default: ComponentType<P> }>;
  });
  return { Component, preload };
}
