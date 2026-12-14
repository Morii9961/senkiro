/**
 * Lazy-loaded 3D rail corridor slot adapter (`React.lazy` in `registry.ts`).
 * Everything imported from here — `@senkiro/rail-3d-scene`, `three`, `@senkiro/rail-3d-core`,
 * `@senkiro/rail-3d-assets`, `@senkiro/data-tokyo-3d` — stays strictly in async chunks.
 */
import { Rail3dViewport } from '../../features/rail-3d/Rail3dViewport.tsx';
import type { Rail3dSlotProps } from '../slots.tsx';

export function Rail3dSlot(props: Rail3dSlotProps) {
  return <Rail3dViewport {...props} />;
}
