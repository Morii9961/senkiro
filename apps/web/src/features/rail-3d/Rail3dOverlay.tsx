import { Suspense } from 'react';
import { lazyWithPreload } from './lazy-preload.ts';

const overlay = lazyWithPreload(() =>
  import('./Rail3dOverlayView.tsx').then((module) => module.Rail3dOverlay),
);
void overlay.preload();
const Rail3dOverlayView = overlay.Component;

/**
 * Entry-chunk stub for the full-viewport 3D host. The host itself (its copy, the return
 * snapshot logic and the slot wiring) is a separate chunk fetched right after the entry, so
 * the 2D shell's entry chunk stays inside its gzip budget (P3.5-3D-V2-W0-S2, CR-1). The `rail3d` slot inside stays lazy as
 * before.
 */
export function Rail3dOverlay() {
  return (
    <Suspense fallback={null}>
      <Rail3dOverlayView />
    </Suspense>
  );
}
