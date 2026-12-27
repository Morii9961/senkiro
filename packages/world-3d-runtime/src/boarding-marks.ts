import type { SmoothTrack } from '@senkiro/world-3d-motion';
import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { SIGN_FONT, whenSignFontReady } from './led-surface.ts';
import type { PlatformBay, PlatformRun, StationStopPlan } from './platform-plan.ts';
import type { AlignmentService } from './rail-alignment.ts';

/** One mark lies in front of each door; its near edge is this far behind the platform edge. */
const FROM_EDGE_M = 1.2;
const MARK_M = 1.5;
/** A narrow platform keeps the plate and loses the tail of the queue lines. */
const MIN_DEPTH_M = 0.95;
const CELL_PX = 256;
const ATLAS_COLUMNS = 8;

export interface BoardingDoor {
  readonly run: PlatformRun;
  readonly bay: PlatformBay;
  readonly chainageM: number;
  /** Which edge of the platform: that of the run's own track, or the one across. */
  readonly ownEdge: boolean;
  /** Painted car number and door from the front, both from 1. */
  readonly car: number;
  readonly door: number;
}

/** Chainage on `track` abreast of a point, to the centimetre. */
export function abreast(track: SmoothTrack, x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  let at = 0;
  for (let s = 0; s <= track.lengthM; s += 8) {
    const q = track.sample(s);
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < best) {
      best = d;
      at = s;
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const q = track.sample(at);
    const l = Math.hypot(q.hx, q.hz) || 1;
    at = Math.min(track.lengthM, Math.max(0, at + ((x - q.x) * q.hx + (z - q.z) * q.hz) / l));
  }
  return at;
}

/** Doors of the standing train along every platform edge where it stops. */
export function planBoardingDoors(options: {
  readonly runs: readonly PlatformRun[];
  readonly tracks: ReadonlyMap<string, SmoothTrack>;
  readonly stops: ReadonlyMap<string, readonly StationStopPlan[]>;
  readonly services: ReadonlyMap<string, AlignmentService>;
  readonly carPitchM: number;
  /** Door centres from the middle of a car, front to back or back to front. */
  readonly doorCentersM: readonly number[];
  /** Also doors abreast of the stairs, where nobody can queue; left out when absent. */
  readonly besideStairs?: boolean;
}): BoardingDoor[] {
  const doors: BoardingDoor[] = [];
  const fromFront = [...options.doorCentersM].sort((a, b) => b - a);
  for (const run of options.runs) {
    const own = options.tracks.get(run.trackId);
    if (!own) {
      continue;
    }
    for (const trackId of [run.trackId, run.shared?.trackId]) {
      const track = trackId ? options.tracks.get(trackId) : undefined;
      const service = trackId ? options.services.get(trackId) : undefined;
      const stop = trackId && options.stops.get(trackId)?.find((s) => s.anchorId === run.anchorId);
      if (!track || !service || !stop) {
        continue;
      }
      for (let i = 0; i < service.carCount; i += 1) {
        const middle = stop.headChainageM - (i + 0.5) * options.carPitchM;
        const car = service.headCarNumber === 1 ? i + 1 : service.carCount - i;
        fromFront.forEach((x, k) => {
          const p = track.sample(Math.min(track.lengthM, Math.max(0, middle + x)));
          const chainageM = track === own ? middle + x : abreast(own, p.x, p.z);
          const at = run.bays.findIndex((b) => Math.abs(b.chainageM - chainageM) <= 6);
          const bay = run.bays[at];
          if (bay && (options.besideStairs || at !== run.stairBay)) {
            doors.push({ run, bay, chainageM, ownEdge: track === own, car, door: k + 1 });
          }
        });
      }
    }
  }
  return doors;
}

/** Our own drawing: queue lines, a plate with car, door, train length and doors per side. */
function drawMark(
  c: CanvasRenderingContext2D,
  mark: { readonly car: number; readonly door: number; readonly priority: boolean },
  service: AlignmentService,
  plateOnly: boolean,
): void {
  const s = CELL_PX;
  c.clearRect(0, 0, s, s);
  if (plateOnly) {
    // Subways name car and door on a small plate; how long trains are goes without saying there.
    c.fillStyle = '#2b2e31';
    c.beginPath();
    c.roundRect(28, 6, s - 56, 84, 8);
    c.fill();
    c.fillStyle = '#f7f5ee';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 50px ${SIGN_FONT}`;
    c.fillText(`${mark.car}`, 72, 48, 60);
    c.fillText(`${mark.door}`, 168, 48, 60);
    c.font = `700 22px ${SIGN_FONT}`;
    c.fillText('号車', 112, 58, 44);
    c.fillText('ドア', 206, 58, 40);
    return;
  }
  c.fillStyle = '#e9e6dc';
  for (const x of [8, s / 2 - 5, s - 18]) {
    c.fillRect(x, 118, 10, s - 122);
  }
  // Two feet per queue, toes towards the train.
  for (const x of [s * 0.27, s * 0.73]) {
    for (const dx of [-13, 13]) {
      c.beginPath();
      c.ellipse(x + dx, 172, 8, 19, dx > 0 ? 0.12 : -0.12, 0, Math.PI * 2);
      c.fill();
    }
  }
  const plate = mark.priority ? '#c2417c' : '#1f4e8c';
  c.fillStyle = plate;
  c.beginPath();
  c.roundRect(6, 6, s - 12, 100, 10);
  c.fill();
  c.fillStyle = '#f7f5ee';
  c.beginPath();
  c.roundRect(12, 12, 78, 88, 6);
  c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = plate;
  c.font = `700 46px ${SIGN_FONT}`;
  c.fillText(`${mark.car}-${mark.door}`, 51, 46, 72);
  c.font = `700 19px ${SIGN_FONT}`;
  c.fillText('号車・ドア', 51, 83, 72);
  c.fillStyle = '#ffffff';
  const doors = service.signage?.doorsPerSide;
  c.font = `700 32px ${SIGN_FONT}`;
  c.fillText(doors ? `${service.carCount}両 ${doors}ドア` : `${service.carCount}両`, 170, 37, 146);
  c.font = `700 32px ${SIGN_FONT}`;
  c.fillText(mark.priority ? '優先席' : 'のりば', 170, 78, 146);
}

/**
 * Boarding marks on the paving where the doors of the standing train are. Car and door numbers
 * follow the train of this world; the design is our own. Priority seats are marked at the last door
 * of a car, which is representative, not a statement about one fleet.
 */
export class BoardingMarks {
  readonly mesh: THREE.Mesh | null = null;
  readonly #registry: GpuResourceRegistry;
  readonly #texture: THREE.Texture | null = null;

  constructor(options: {
    readonly doors: readonly BoardingDoor[];
    readonly services: ReadonlyMap<string, AlignmentService>;
    readonly doorsPerCar: number;
    /** Only the plate with car and door, without queue lines, feet and train length. */
    readonly plateOnly?: boolean;
    readonly frame: (door: BoardingDoor) => THREE.Matrix4;
    readonly registry: GpuResourceRegistry;
    readonly anisotropy: number;
    readonly lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial;
  }) {
    this.#registry = options.registry;
    const service = [...options.services.values()][0];
    if (typeof document === 'undefined' || !service || options.doors.length === 0) {
      return;
    }
    const cells = service.carCount * options.doorsPerCar;
    const rows = Math.ceil(cells / ATLAS_COLUMNS);
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_COLUMNS * CELL_PX;
    canvas.height = rows * CELL_PX;
    const c = canvas.getContext('2d');
    if (!c) {
      return;
    }
    const draw = () => {
      for (let i = 0; i < cells; i += 1) {
        const door = (i % options.doorsPerCar) + 1;
        c.save();
        c.translate((i % ATLAS_COLUMNS) * CELL_PX, Math.floor(i / ATLAS_COLUMNS) * CELL_PX);
        drawMark(
          c,
          {
            car: Math.floor(i / options.doorsPerCar) + 1,
            door,
            priority: door === options.doorsPerCar,
          },
          service,
          options.plateOnly ?? false,
        );
        c.restore();
      }
    };
    draw();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = options.anisotropy;
    this.#texture = options.registry.trackTexture(texture);
    whenSignFontReady('号車・ドア優先席のりば両0123456789-', () => {
      draw();
      texture.needsUpdate = true;
    });

    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const v = new THREE.Vector3();
    for (const d of options.doors) {
      const m = options.frame(d);
      const w = d.bay.widthM;
      const depth = Math.min(
        MARK_M,
        d.run.shared ? w / 2 - FROM_EDGE_M - 0.1 : w - FROM_EDGE_M - 0.5,
      );
      if (depth < MIN_DEPTH_M) {
        continue;
      }
      // Bay frame: X along the track, Z to the right. The run's track lies right of a left platform.
      const toTrack = (d.run.side === 'left') === d.ownEdge ? 1 : -1;
      const cell = (d.car - 1) * options.doorsPerCar + d.door - 1;
      const u0 = (cell % ATLAS_COLUMNS) / ATLAS_COLUMNS;
      const v0 = 1 - Math.floor(cell / ATLAS_COLUMNS) / rows;
      const base = position.length / 3;
      const near = toTrack * (w / 2 - FROM_EDGE_M);
      const far = near - toTrack * depth;
      for (const [side, z, t] of [
        [-1, near, 0],
        [1, near, 0],
        [1, far, depth / MARK_M],
        [-1, far, depth / MARK_M],
      ] as const) {
        // Read by someone who faces the train.
        v.set((-toTrack * side * MARK_M) / 2, 0.008, z).applyMatrix4(m);
        position.push(v.x, v.y, v.z);
        uv.push(u0 + (side + 1) / 2 / ATLAS_COLUMNS, v0 - t / rows);
      }
      index.push(base, base + 3, base + 1, base + 1, base + 3, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const material = options.lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-boarding-marks',
        map: texture,
        transparent: true,
        depthWrite: false,
        roughness: 0.55,
        color: 0xb8b8b8,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
    );
    this.mesh = new THREE.Mesh(options.registry.trackGeometry(g), material);
    this.mesh.name = 'senk-boarding-marks';
    this.mesh.receiveShadow = true;
  }

  dispose(): void {
    if (this.#texture) {
      this.#registry.untrackAndDisposeTexture(this.#texture);
    }
    if (this.mesh) {
      this.#registry.untrackAndDisposeGeometry(this.mesh.geometry);
    }
  }
}
