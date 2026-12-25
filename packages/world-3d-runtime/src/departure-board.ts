import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import type * as THREE from 'three';
import {
  JR_EAST_APPROACHING_MESSAGE,
  jrEastBoard,
  jrEastBoardFields,
  jrEastBoardMessage,
  StationBoard,
} from './boards/index.ts';
import type { BoardContent } from './signage.ts';

export const ATOS_APPROACHING_MESSAGE = JR_EAST_APPROACHING_MESSAGE;

export function atosBoardMessage(
  phase: BoardContent['phase'],
): typeof JR_EAST_APPROACHING_MESSAGE | null {
  return jrEastBoardMessage(phase);
}

/**
 * Compatibility wrapper around `StationBoard` + `jrEastBoard`. New code should construct
 * `StationBoard` with a layout from `BOARD_LAYOUTS` directly.
 */
export class DepartureBoard {
  readonly #board: StationBoard;
  #content: BoardContent;

  constructor(
    registry: GpuResourceRegistry,
    content: BoardContent,
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ) {
    this.#content = content;
    this.#board = new StationBoard(registry, jrEastBoard, jrEastBoardFields(content), lit);
  }

  faces(): THREE.Object3D {
    return this.#board.faces();
  }

  get content(): BoardContent {
    return this.#content;
  }

  setGlow(led: number, header: number): void {
    this.#board.setGlow({ led, lcd: led, lightbox: header, print: header });
  }

  update(dt: number, content: BoardContent): void {
    this.#content = content;
    this.#board.update(dt, jrEastBoardFields(content));
  }

  dispose(): void {
    this.#board.dispose();
  }
}
