/**
 * Framework-free input adapters for `SixViewCamera`. The package has no DOM dependency: these handlers
 * accept the structural subset of `PointerEvent` / `WheelEvent` / `KeyboardEvent` they read, so an app
 * wires them with `element.addEventListener('pointermove', handlers.onPointerMove)` etc.
 */

import type { CameraInputFrame } from './six-view-camera.ts';

export interface PointerLikeEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
}

export interface WheelLikeEvent {
  readonly deltaY: number;
  /** 0 = pixels, 1 = lines, 2 = pages. */
  readonly deltaMode?: number;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  preventDefault?(): void;
}

export interface KeyLikeEvent {
  readonly code: string;
}

export interface CameraInputHandlers {
  onPointerDown(event: PointerLikeEvent): void;
  onPointerMove(event: PointerLikeEvent): void;
  onPointerUp(event: PointerLikeEvent): void;
  onWheel(event: WheelLikeEvent): void;
  onKeyDown(event: KeyLikeEvent): void;
  onKeyUp(event: KeyLikeEvent): void;
  /** Releases held keys and drags (window blur, pointer cancel). */
  onBlur(): void;
}

const KEY_MAP: Readonly<Record<string, keyof CameraInputFrame['keys']>> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'up',
  KeyQ: 'down',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

export function createCameraInputHandlers(input: CameraInputFrame): CameraInputHandlers {
  let drag: { button: number; x: number; y: number } | null = null;
  const release = () => {
    drag = null;
  };
  return {
    onPointerDown(e) {
      drag = { button: e.button, x: e.clientX, y: e.clientY };
    },
    onPointerMove(e) {
      if (!drag) {
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.button === 0) {
        input.rotateDx += dx;
        input.rotateDy += dy;
      } else {
        input.panDx += dx;
        input.panDy += dy;
      }
    },
    onPointerUp() {
      release();
    },
    onWheel(e) {
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      input.wheelDelta += e.deltaY * scale;
      input.wheelAdjustsFov = e.ctrlKey || e.altKey;
      e.preventDefault?.();
    },
    onKeyDown(e) {
      const key = KEY_MAP[e.code];
      if (key) {
        input.keys[key] = true;
      }
    },
    onKeyUp(e) {
      const key = KEY_MAP[e.code];
      if (key) {
        input.keys[key] = false;
      }
    },
    onBlur() {
      release();
      for (const k of Object.keys(input.keys) as Array<keyof CameraInputFrame['keys']>) {
        input.keys[k] = false;
      }
    },
  };
}
