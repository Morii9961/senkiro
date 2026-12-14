import type { Rail3dSlotProps } from '../../slots/slots.tsx';

/**
 * Placeholder M1 viewport shell; replaced in M2 with the full Three.js WebGL2 engine,
 * Exhibition Timetable HUD, attribution drawer, and QA regression hook.
 */
export function Rail3dViewport({ corridor, onExitToAtlas }: Rail3dSlotProps) {
  return (
    <div data-rail-3d-viewport={corridor}>
      <button type="button" onClick={onExitToAtlas}>
        Return
      </button>
    </div>
  );
}
