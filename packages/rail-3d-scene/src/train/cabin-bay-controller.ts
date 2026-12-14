import type { OpeningSide } from '@senkiro/contracts';
import { e235Formation } from '@senkiro/rail-3d-assets';
import * as THREE from 'three';

import type { E235ConsistRenderer, E235TemplateSet } from './e235-assembler.ts';

interface CabinDoorBinding {
  readonly node: THREE.Object3D;
  readonly localSide: 'L' | 'R';
  readonly baseClosedX: number;
  readonly slideX: number;
}

const CABIN_DOOR_RE = /^cabin_door_([LR])([23])_([ab])$/;

export interface CabinBayState {
  readonly mounted: boolean;
  readonly hostCarNumber: number;
  readonly exteriorGlassHidden: boolean;
  readonly innerGlassRenderOrder: number;
  readonly innerGlassDepthWrite: boolean;
  readonly innerGlassDepthTest: boolean;
  readonly innerGlassOpacity: number;
  readonly innerGlassEnvMapIntensity: number;
}

/**
 * On-demand single-bay simplified cabin controller (`e235-cabin-bay.glb`).
 * - Exterior cameras: NEVER mounted; host `mat_e235_glass_ext` remains visible.
 * - `side_window` camera: mounts single instance on host standard mid-car (default Car 7, never Car 10),
 *   hides host `mat_e235_glass_ext`, configures `cabin_glass_inner_L/R` with
 *   `depthWrite: false`, `depthTest: true`, `renderOrder: 10`, `opacity: 0.14`.
 */
export class CabinBayController {
  readonly hostCarNumber: number;
  private cabinInstance: THREE.Object3D | null = null;
  private innerGlassMeshes: THREE.Mesh[] = [];
  private innerGlassMaterial: THREE.MeshStandardMaterial | null = null;
  private cabinLightMaterial: THREE.MeshStandardMaterial | null = null;
  private cabinDoors: CabinDoorBinding[] = [];
  private mounted = false;
  private lastEnvMapIntensity = 0.25;

  constructor(
    private readonly templates: E235TemplateSet,
    private readonly consist: E235ConsistRenderer,
    hostCarNumber = 7,
  ) {
    // Host must be a standard mid-car (never Car 10 with offset D1 door or end cab cars 1/11).
    if (hostCarNumber === 10 || hostCarNumber === 1 || hostCarNumber === 11) {
      throw new RangeError(
        `Cabin bay host car must be a standard intermediate car (not Car ${hostCarNumber})`,
      );
    }
    this.hostCarNumber = hostCarNumber;
  }

  get isMounted(): boolean {
    return this.mounted;
  }

  mount(): void {
    if (this.mounted) {
      return;
    }
    const hostCar = this.consist.getCar(this.hostCarNumber);
    if (!hostCar) {
      throw new RangeError(`Missing host car ${this.hostCarNumber} for cabin bay`);
    }

    if (!this.cabinInstance) {
      const clone = this.templates.cabinBay.clone(true);
      clone.name = 'senkiro_active_cabin_bay';
      this.cabinDoors = [];
      this.innerGlassMeshes = [];

      clone.traverse((obj) => {
        const doorMatch = CABIN_DOOR_RE.exec(obj.name);
        if (doorMatch) {
          const localSide = doorMatch[1] as 'L' | 'R';
          const leaf = doorMatch[3] as 'a' | 'b';
          const defaultSlide =
            leaf === 'a'
              ? e235Formation.doorMotion.leafADeltaM
              : e235Formation.doorMotion.leafBDeltaM;
          const slideX =
            typeof obj.userData.slideX === 'number' ? obj.userData.slideX : defaultSlide;
          this.cabinDoors.push({
            node: obj,
            localSide,
            baseClosedX: obj.position.x,
            slideX,
          });
        }

        const mesh = obj as Partial<THREE.Mesh>;
        if (!mesh.isMesh) {
          return;
        }
        const mats = mesh.material
          ? Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material]
          : [];
        for (const mat of mats) {
          if (
            mat.name === 'mat_cabin_light_emissive' &&
            mat instanceof THREE.MeshStandardMaterial
          ) {
            this.cabinLightMaterial = mat;
          }
          if (
            mat.name === 'mat_cabin_glass_inner' ||
            obj.name === 'cabin_glass_inner_L' ||
            obj.name === 'cabin_glass_inner_R'
          ) {
            const glassMesh = mesh as THREE.Mesh;
            glassMesh.renderOrder = 10;
            this.innerGlassMeshes.push(glassMesh);
            if (mat instanceof THREE.MeshStandardMaterial) {
              mat.transparent = true;
              mat.opacity = 0.14;
              mat.depthWrite = false;
              mat.depthTest = true;
              mat.side = THREE.FrontSide;
              mat.envMapIntensity = this.lastEnvMapIntensity;
              mat.needsUpdate = true;
              this.innerGlassMaterial = mat;
            }
          }
        }
      });

      this.cabinInstance = clone;
      clone.updateMatrixWorld(true);
      clone.traverse((obj) => {
        obj.matrixAutoUpdate = false;
      });
    }

    hostCar.root.add(this.cabinInstance);
    this.cabinInstance.visible = true;
    this.cabinInstance.updateMatrixWorld(true);
    // Contract rule: hide host car exterior glass when inside side_window cabin bay
    this.consist.setExteriorGlassVisible(this.hostCarNumber, false);
    this.mounted = true;
  }

  unmount(): void {
    if (!this.mounted) {
      return;
    }
    if (this.cabinInstance) {
      this.cabinInstance.visible = false;
      this.cabinInstance.removeFromParent();
    }
    this.consist.setExteriorGlassVisible(this.hostCarNumber, true);
    this.mounted = false;
  }

  applyLightingBalance(cabinLightIntensity: number, innerGlassEnvMapIntensity: number): void {
    const clampedEnv = Math.max(0, Math.min(0.25, innerGlassEnvMapIntensity));
    this.lastEnvMapIntensity = clampedEnv;
    if (this.cabinLightMaterial) {
      this.cabinLightMaterial.emissiveIntensity = cabinLightIntensity;
    }
    if (this.innerGlassMaterial) {
      this.innerGlassMaterial.envMapIntensity = clampedEnv;
    }
  }

  applyDoors(openingSide: OpeningSide, requestedFraction: number, doorSyncAllowed: boolean): void {
    if (!this.mounted) {
      return;
    }
    const effectiveRatio =
      doorSyncAllowed && openingSide !== 'unknown'
        ? Math.max(0, Math.min(1, requestedFraction))
        : 0;
    const activeLocalSide: 'L' | 'R' | null =
      effectiveRatio <= 0 || openingSide === 'unknown' ? null : openingSide === 'left' ? 'L' : 'R';

    for (const door of this.cabinDoors) {
      const ratio = activeLocalSide === door.localSide ? effectiveRatio : 0;
      const nextX = door.baseClosedX + door.slideX * ratio;
      if (door.node.position.x !== nextX) {
        door.node.position.x = nextX;
        door.node.updateMatrix();
        if (door.node.parent) {
          door.node.matrixWorld.multiplyMatrices(door.node.parent.matrixWorld, door.node.matrix);
        }
      }
    }
  }

  getState(): CabinBayState {
    const hostCar = this.consist.getCar(this.hostCarNumber);
    const exteriorGlassHidden =
      hostCar !== undefined &&
      hostCar.exteriorGlassMeshes.length > 0 &&
      hostCar.exteriorGlassMeshes.every((m) => !m.visible);

    const firstInner = this.innerGlassMeshes[0];
    return {
      mounted: this.mounted,
      hostCarNumber: this.hostCarNumber,
      exteriorGlassHidden,
      innerGlassRenderOrder: firstInner?.renderOrder ?? 0,
      innerGlassDepthWrite: this.innerGlassMaterial?.depthWrite ?? true,
      innerGlassDepthTest: this.innerGlassMaterial?.depthTest ?? true,
      innerGlassOpacity: this.innerGlassMaterial?.opacity ?? 0,
      innerGlassEnvMapIntensity:
        this.innerGlassMaterial?.envMapIntensity ?? this.lastEnvMapIntensity,
    };
  }

  dispose(): void {
    this.unmount();
    this.cabinInstance = null;
    this.innerGlassMeshes = [];
    this.innerGlassMaterial = null;
    this.cabinLightMaterial = null;
    this.cabinDoors = [];
  }
}
