import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import type { SignText } from '../rail-alignment.ts';
import type { BoardPhase } from '../signage.ts';
import type { SignPanel } from './layout.ts';
import { pen } from './pen.ts';

// Dynamic station platform facilities: analog clock hands, multi-colour hanging boarding position
// lamps (e.g. 4-5 colour lanes), platform screen door state contract, and single-train sync.

export interface AnalogClockHands {
  readonly root: THREE.Object3D;
  readonly hour: THREE.Object3D;
  readonly minute: THREE.Object3D;
  readonly second: THREE.Object3D;
}

/** Formats simulation hour (0..24) as `HH:MM` for digital/analog sign panels. */
export function formatPlatformClock(hour: number): string {
  const totalMinutes = Math.floor((((hour % 24) + 24) % 24) * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Updates hour/minute/second hand rotations in radians from a continuous simulation hour. */
export function updateAnalogClockHands(clock: AnalogClockHands, hour: number): void {
  const seconds = (((hour % 24) + 24) % 24) * 3600;
  clock.second.rotation.z = -((Math.floor(seconds) % 60) / 60) * Math.PI * 2;
  clock.minute.rotation.z = -((seconds % 3600) / 3600) * Math.PI * 2;
  clock.hour.rotation.z = -((seconds % 43200) / 43200) * Math.PI * 2;
  clock.second.updateMatrix();
  clock.minute.updateMatrix();
  clock.hour.updateMatrix();
}

/** Canvas panel for a crisp platform analog clock face driven by a `clock` field (`HH:MM`). */
export function analogClockPanel(
  id: string,
  sizePx = 256,
  options: {
    readonly timeField?: string;
    readonly faceColour?: string;
    readonly bezelColour?: string;
    readonly inkColour?: string;
  } = {},
): SignPanel {
  const p = pen(sizePx, sizePx);
  const timeField = options.timeField ?? 'clock';
  const face = options.faceColour ?? '#f5f6f3';
  const bezel = options.bezelColour ?? '#26292c';
  const ink = options.inkColour ?? '#121417';
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = major ? 0.34 : 0.38;
    const r1 = 0.43;
    return {
      kind: 'polygon' as const,
      open: true,
      points: [
        [(0.5 + Math.sin(angle) * r0) * sizePx, (0.5 - Math.cos(angle) * r0) * sizePx],
        [(0.5 + Math.sin(angle) * r1) * sizePx, (0.5 - Math.cos(angle) * r1) * sizePx],
      ] as const,
      stroke: ink,
      lineWidth: (major ? 0.032 : 0.014) * sizePx,
    };
  });
  return {
    id,
    kind: 'lightbox',
    px: [sizePx, sizePx],
    background: bezel,
    items: [
      p.disc(0.5, 0.5, 0.46, face, { stroke: bezel, lineWidth: sizePx * 0.02 }),
      ...ticks,
      {
        kind: 'hands',
        time: timeField,
        x: sizePx / 2,
        y: sizePx / 2,
        hour: [sizePx * 0.23, sizePx * 0.04],
        minute: [sizePx * 0.35, sizePx * 0.024],
        stroke: ink,
      },
      p.disc(0.5, 0.5, 0.028, ink),
    ],
  };
}

/** One colour-coded hanging boarding position lamp (labels are supplied by city/station data). */
export interface BoardingLampSpec {
  readonly id: string;
  readonly colorHex: string;
  readonly offHex?: string;
  readonly label?: SignText;
}

/** Five-colour lane palette used on 1-side boarding indicator racks (labels come from data). */
export const FIVE_COLOR_BOARDING_LAMPS: readonly BoardingLampSpec[] = [
  { id: 'blue', colorHex: '#1d5fe0', offHex: '#0d224f' },
  { id: 'green', colorHex: '#1e9e4a', offHex: '#0d391c' },
  { id: 'aqua', colorHex: '#36b8e6', offHex: '#124052' },
  { id: 'yellow', colorHex: '#f2d11b', offHex: '#50450a' },
  { id: 'purple', colorHex: '#7f42c9', offHex: '#2c1747' },
];

/** Four-colour lane palette used on opposite-side boarding indicator racks (labels come from data). */
export const FOUR_COLOR_BOARDING_LAMPS: readonly BoardingLampSpec[] =
  FIVE_COLOR_BOARDING_LAMPS.slice(0, 4);

export interface BoardingLampState {
  readonly phase: BoardPhase;
  /** Which lamp matches the next/approaching train's destination colour; null leaves all idle. */
  readonly activeLampId: string | null;
  readonly elapsedS: number;
}

const LAMP_BLINK_PERIOD_S = 0.5;
const LAMP_IDLE_GLOW = 0.14;
const LAMP_DIM_GLOW = 0.06;
const LAMP_ON_GLOW = 2.1;

/**
 * Suspended array of colour-coded boarding position lamps. Flashes only the matching lamp when a
 * train approaches, holds it steady while dwelling, and skips GPU material writes when unchanged.
 */
export class BoardingLampBar {
  readonly specs: readonly BoardingLampSpec[];
  readonly #registry: GpuResourceRegistry;
  readonly #housingGeo: THREE.BoxGeometry;
  readonly #housingMat: THREE.MeshStandardMaterial;
  readonly #lensGeo: THREE.BoxGeometry;
  readonly #pitch: number;
  readonly #lenses = new Map<
    string,
    {
      readonly material: THREE.MeshStandardMaterial;
      readonly onColor: THREE.Color;
      readonly offColor: THREE.Color;
    }
  >();
  #lastKey = '';

  constructor(
    registry: GpuResourceRegistry,
    specs: readonly BoardingLampSpec[],
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
    dimensions: {
      readonly pitchM?: number;
      readonly heightM?: number;
      readonly depthM?: number;
    } = {},
  ) {
    this.#registry = registry;
    this.specs = specs;
    const pitch = dimensions.pitchM ?? 0.34;
    this.#pitch = pitch;
    const height = dimensions.heightM ?? 0.22;
    const depth = dimensions.depthM ?? 0.14;
    const width = Math.max(pitch, specs.length * pitch + 0.08);
    this.#housingGeo = registry.trackGeometry(new THREE.BoxGeometry(width, height, depth));
    this.#housingMat = lit(
      new THREE.MeshStandardMaterial({ color: 0x222529, metalness: 0.45, roughness: 0.48 }),
    );
    this.#lensGeo = registry.trackGeometry(
      new THREE.BoxGeometry(pitch * 0.78, height * 0.68, depth + 0.012),
    );
    for (const spec of specs) {
      const onColor = new THREE.Color(spec.colorHex);
      const offColor = new THREE.Color(spec.offHex ?? spec.colorHex).multiplyScalar(0.35);
      const material = lit(
        new THREE.MeshStandardMaterial({
          color: offColor.clone(),
          emissive: onColor.clone(),
          emissiveIntensity: LAMP_IDLE_GLOW,
          roughness: 0.28,
          metalness: 0.05,
        }),
      );
      this.#lenses.set(spec.id, { material, onColor, offColor });
    }
  }

  /** Hanging rack centred at origin, visible from both sides of the platform. */
  body(): THREE.Object3D {
    const root = new THREE.Group();
    root.name = 'senk-boarding-lamp-bar';
    root.add(new THREE.Mesh(this.#housingGeo, this.#housingMat));
    const pitch = this.#pitch;
    const startX = -((this.specs.length - 1) * pitch) / 2;
    this.specs.forEach((spec, idx) => {
      const lens = this.#lenses.get(spec.id);
      if (!lens) {
        return;
      }
      const mesh = new THREE.Mesh(this.#lensGeo, lens.material);
      mesh.position.set(startX + idx * pitch, 0, 0);
      mesh.name = `senk-boarding-lamp-${spec.id}`;
      root.add(mesh);
    });
    return root;
  }

  /** Updates emissive brightness only when phase, active lamp, or blink half-cycle changes. */
  update(state: BoardingLampState): boolean {
    const blinkOn =
      state.phase !== 'approaching' || Math.floor(state.elapsedS / LAMP_BLINK_PERIOD_S) % 2 === 0;
    const key = `${state.phase}|${state.activeLampId ?? ''}|${blinkOn ? 1 : 0}`;
    if (key === this.#lastKey) {
      return false;
    }
    this.#lastKey = key;
    const hasTarget = state.activeLampId !== null && this.#lenses.has(state.activeLampId);
    for (const [id, lens] of this.#lenses) {
      const isTarget = id === state.activeLampId;
      let intensity = LAMP_IDLE_GLOW;
      if (state.phase === 'approaching' && hasTarget) {
        intensity = isTarget ? (blinkOn ? LAMP_ON_GLOW : LAMP_DIM_GLOW) : LAMP_DIM_GLOW;
      } else if (state.phase === 'dwelling' && hasTarget) {
        intensity = isTarget ? LAMP_ON_GLOW * 0.85 : LAMP_DIM_GLOW;
      }
      lens.material.emissiveIntensity = intensity;
      lens.material.color.copy(intensity > 0.5 ? lens.onColor : lens.offColor);
    }
    return true;
  }

  dispose(): void {
    this.#registry.untrackAndDisposeGeometry(this.#housingGeo);
    this.#registry.untrackAndDisposeGeometry(this.#lensGeo);
  }
}

/** Platform screen door state contract for P4-S6-E integration. */
export type PlatformDoorStatus = 'closed' | 'opening' | 'open' | 'closing';

export interface PlatformDoorState {
  readonly status: PlatformDoorStatus;
  /** Normalised opening fraction: `0` closed, `1` fully open. */
  readonly progress: number;
  /** Whether the platform actually has doors installed; `null` when unknown. */
  readonly installed: boolean | null;
  /** Identifier of the train this door cycle is locked to, or `null` when idle. */
  readonly syncedTrainId: string | null;
}

/** Target interface implemented by P4-S6-E's 3D platform screen door model. */
export interface PlatformDoorSink {
  applyDoorState(state: PlatformDoorState): void;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

/**
 * Pure state derivation for platform screen doors from a single train's phase and opening
 * progress. When `installed` is `false` or `null`, doors report closed at progress `0`.
 */
export function computePlatformDoorState(input: {
  readonly installed: boolean | null;
  readonly trainId: string | null;
  readonly phase: BoardPhase;
  /** Normalised door leaf travel `[0, 1]`. */
  readonly progress: number;
  readonly closing?: boolean;
}): PlatformDoorState {
  if (input.installed !== true) {
    return {
      status: 'closed',
      progress: 0,
      installed: input.installed,
      syncedTrainId: null,
    };
  }
  const progress = clamp01(input.progress);
  if (input.phase !== 'dwelling' && progress === 0) {
    return {
      status: 'closed',
      progress: 0,
      installed: true,
      syncedTrainId: null,
    };
  }
  let status: PlatformDoorStatus;
  if (progress <= 0) {
    status = 'closed';
  } else if (progress >= 1) {
    status = 'open';
  } else {
    status = input.closing ? 'closing' : 'opening';
  }
  return {
    status,
    progress,
    installed: true,
    syncedTrainId: input.trainId,
  };
}

/** Single-train state snapshot shared across boards, clocks, boarding lamps and platform doors. */
export interface StationFacilitySnapshot {
  readonly trainId: string | null;
  readonly hour: number;
  readonly elapsedS: number;
  readonly phase: BoardPhase;
  readonly activeLampId: string | null;
  readonly platformDoorsInstalled: boolean | null;
  readonly doorProgress: number;
  readonly doorClosing?: boolean;
}

export interface StationFacilityBindings {
  readonly clock?: AnalogClockHands;
  readonly lamps?: BoardingLampBar;
  readonly doors?: PlatformDoorSink;
}

/** Applies one coherent train snapshot across clock hands, boarding lamps and platform door state. */
export function syncStationFacilities(
  snapshot: StationFacilitySnapshot,
  bindings: StationFacilityBindings,
): {
  readonly clockTime: string;
  readonly doorState: PlatformDoorState;
  readonly lampsDirty: boolean;
} {
  if (bindings.clock) {
    updateAnalogClockHands(bindings.clock, snapshot.hour);
  }
  const lampsDirty = bindings.lamps
    ? bindings.lamps.update({
        phase: snapshot.phase,
        activeLampId: snapshot.activeLampId,
        elapsedS: snapshot.elapsedS,
      })
    : false;
  const doorState = computePlatformDoorState({
    installed: snapshot.platformDoorsInstalled,
    trainId: snapshot.trainId,
    phase: snapshot.phase,
    progress: snapshot.doorProgress,
    ...(snapshot.doorClosing !== undefined ? { closing: snapshot.doorClosing } : {}),
  });
  bindings.doors?.applyDoorState(doorState);
  return {
    clockTime: formatPlatformClock(snapshot.hour),
    doorState,
    lampsDirty,
  };
}
