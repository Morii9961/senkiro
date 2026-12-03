import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  type Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { LodLevel } from '../types.ts';
import type { HullStation } from './types.ts';

export interface MaterialBank {
  body: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  underframe: MeshStandardMaterial;
  accentPrimary: MeshStandardMaterial;
  accentSecondary: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  cabMask: MeshStandardMaterial;
  metalDark: MeshStandardMaterial;
  headlight: MeshStandardMaterial;
  taillight: MeshStandardMaterial;
}

export function createMaterialBank(colors: {
  body: string;
  roof: string;
  underframe: string;
  accentPrimary: string;
  accentSecondary: string | null;
  windowGlass: string;
  cabMask: string;
  metallicBody?: boolean;
}): MaterialBank {
  const metalness = colors.metallicBody ? 0.45 : 0.14;
  const roughness = colors.metallicBody ? 0.34 : 0.44;
  return {
    body: new MeshStandardMaterial({ color: colors.body, metalness, roughness }),
    roof: new MeshStandardMaterial({ color: colors.roof, metalness: 0.16, roughness: 0.56 }),
    underframe: new MeshStandardMaterial({
      color: colors.underframe,
      metalness: 0.25,
      roughness: 0.68,
    }),
    accentPrimary: new MeshStandardMaterial({
      color: colors.accentPrimary,
      metalness: 0.22,
      roughness: 0.36,
    }),
    accentSecondary: new MeshStandardMaterial({
      color: colors.accentSecondary ?? colors.accentPrimary,
      metalness: 0.28,
      roughness: 0.36,
    }),
    glass: new MeshStandardMaterial({ color: colors.windowGlass, metalness: 0.6, roughness: 0.14 }),
    cabMask: new MeshStandardMaterial({ color: colors.cabMask, metalness: 0.18, roughness: 0.42 }),
    metalDark: new MeshStandardMaterial({ color: '#2b3038', metalness: 0.55, roughness: 0.48 }),
    headlight: new MeshStandardMaterial({
      color: '#fff7d6',
      emissive: '#ffe799',
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
    taillight: new MeshStandardMaterial({
      color: '#d92b2b',
      emissive: '#a61c1c',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    }),
  };
}

function stationRing(
  s: HullStation,
  includeSideCheeks: boolean,
): readonly [number, number, number][] {
  const w = Math.max(0.08, s.halfWidth);
  const yb = s.yBottom;
  const yt = s.yTop;
  const cheek = Math.min(w * 0.45, s.cheekSlope);
  const crownY = yt + s.roofCrown;
  if (!includeSideCheeks) {
    return [
      [s.x, yb, -w],
      [s.x, yt, -w * 0.96],
      [s.x, crownY, 0],
      [s.x, yt, w * 0.96],
      [s.x, yb, w],
    ];
  }
  return [
    [s.x, yb, -w * 0.92],
    [s.x, yb + (yt - yb) * 0.18, -w],
    [s.x, yt - cheek * 0.35, -w],
    [s.x, yt, -(w - cheek)],
    [s.x, crownY, -w * 0.28],
    [s.x, crownY, w * 0.28],
    [s.x, yt, w - cheek],
    [s.x, yt - cheek * 0.35, w],
    [s.x, yb + (yt - yb) * 0.18, w],
    [s.x, yb, w * 0.92],
  ];
}

/**
 * Lofts a closed multi-station cross-section into an indexed BufferGeometry.
 * Used for aerodynamic Shinkansen / Haruka / Hinotori / 225 noses and contoured carbodies.
 */
export function createLoftedHullGeometry(
  stations: readonly HullStation[],
  detailedCrossSection: boolean,
): BufferGeometry {
  const rings = stations.map((station) => stationRing(station, detailedCrossSection));
  const firstRing = rings[0];
  if (!firstRing || rings.length < 2) {
    return new BoxGeometry(1, 1, 1);
  }
  const ringSize = firstRing.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const ring of rings) {
    for (const [x, y, z] of ring) {
      positions.push(x, y, z);
    }
  }

  for (let s = 0; s < rings.length - 1; s += 1) {
    const rowA = s * ringSize;
    const rowB = (s + 1) * ringSize;
    for (let k = 0; k < ringSize; k += 1) {
      const next = (k + 1) % ringSize;
      const a = rowA + k;
      const b = rowA + next;
      const c = rowB + next;
      const d = rowB + k;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Cap rear (-X) and front (+X)
  const rearCenterIdx = positions.length / 3;
  const rearStation = stations[0];
  if (rearStation) {
    positions.push(rearStation.x, (rearStation.yBottom + rearStation.yTop) * 0.5, 0);
    for (let k = 0; k < ringSize; k += 1) {
      const next = (k + 1) % ringSize;
      indices.push(rearCenterIdx, next, k);
    }
  }

  const frontCenterIdx = positions.length / 3;
  const frontStation = stations[stations.length - 1];
  const lastRow = (rings.length - 1) * ringSize;
  if (frontStation) {
    positions.push(frontStation.x, (frontStation.yBottom + frontStation.yTop) * 0.5, 0);
    for (let k = 0; k < ringSize; k += 1) {
      const next = (k + 1) % ringSize;
      indices.push(frontCenterIdx, lastRow + k, lastRow + next);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function addPart(
  parent: Group,
  name: string,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  position: readonly [number, number, number],
  rotation?: readonly [number, number, number],
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(position[0], position[1], position[2]);
  if (rotation) {
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  }
  parent.add(mesh);
  return mesh;
}

export function addSymmetricStripe(
  parent: Group,
  name: string,
  xCenter: number,
  length: number,
  yCenter: number,
  height: number,
  halfWidth: number,
  material: MeshStandardMaterial,
): void {
  const thickness = 0.025;
  const geoLeft = new BoxGeometry(length, height, thickness);
  const geoRight = new BoxGeometry(length, height, thickness);
  addPart(parent, `${name}_L`, geoLeft, material, [
    xCenter,
    yCenter,
    -(halfWidth + thickness * 0.35),
  ]);
  addPart(parent, `${name}_R`, geoRight, material, [
    xCenter,
    yCenter,
    halfWidth + thickness * 0.35,
  ]);
}

export function addDoorsAndWindows(
  parent: Group,
  lod: LodLevel,
  options: {
    xStart: number;
    xEnd: number;
    halfWidth: number;
    floorY: number;
    windowY: number;
    windowHeight: number;
    doorsPerSide: number;
    doorHeight: number;
    doorWidth: number;
    materials: MaterialBank;
    continuousWindowBand?: boolean;
  },
): void {
  const {
    xStart,
    xEnd,
    halfWidth,
    floorY,
    windowY,
    windowHeight,
    doorsPerSide,
    doorHeight,
    doorWidth,
    materials,
    continuousWindowBand,
  } = options;
  const span = xEnd - xStart;

  if (lod === 'low') {
    const bandGeo = new BoxGeometry(span * 0.92, windowHeight, halfWidth * 2 + 0.02);
    addPart(parent, 'WindowBand_Low', bandGeo, materials.glass, [(xStart + xEnd) / 2, windowY, 0]);
    return;
  }

  if (continuousWindowBand) {
    const bandGeo = new BoxGeometry(span * 0.94, windowHeight, halfWidth * 2 + 0.025);
    addPart(parent, 'WindowBand_Express', bandGeo, materials.glass, [
      (xStart + xEnd) / 2,
      windowY,
      0,
    ]);
  }

  const doorPositions: number[] = [];
  for (let i = 0; i < doorsPerSide; i += 1) {
    const ratio = doorsPerSide === 1 ? 0.16 : (i + 0.5) / doorsPerSide;
    doorPositions.push(xStart + span * (0.1 + ratio * 0.8));
  }

  for (const [idx, doorX] of doorPositions.entries()) {
    const doorGeo = new BoxGeometry(doorWidth, doorHeight, halfWidth * 2 + 0.032);
    addPart(parent, `Door_${idx + 1}`, doorGeo, materials.body, [
      doorX,
      floorY + doorHeight / 2 + 0.08,
      0,
    ]);
    const doorGlass = new BoxGeometry(doorWidth * 0.68, windowHeight * 0.85, halfWidth * 2 + 0.042);
    addPart(parent, `DoorGlass_${idx + 1}`, doorGlass, materials.glass, [doorX, windowY, 0]);

    if (lod === 'high') {
      const seam = new BoxGeometry(0.025, doorHeight * 0.96, halfWidth * 2 + 0.046);
      addPart(parent, `DoorSeam_${idx + 1}`, seam, materials.metalDark, [
        doorX,
        floorY + doorHeight / 2 + 0.08,
        0,
      ]);
    }
  }

  if (!continuousWindowBand) {
    const edges = [
      xStart + 0.35,
      ...doorPositions.flatMap((x) => [x - doorWidth * 0.65, x + doorWidth * 0.65]),
      xEnd - 0.35,
    ];
    for (let i = 0; i < edges.length - 1; i += 2) {
      const segStart = edges[i] ?? xStart;
      const segEnd = edges[i + 1] ?? xEnd;
      const segLen = segEnd - segStart;
      if (segLen < 0.6) {
        continue;
      }
      if (lod === 'medium') {
        const winGeo = new BoxGeometry(segLen * 0.86, windowHeight, halfWidth * 2 + 0.028);
        addPart(parent, `WindowBay_${i}`, winGeo, materials.glass, [
          (segStart + segEnd) / 2,
          windowY,
          0,
        ]);
      } else {
        const panes = Math.max(1, Math.min(3, Math.floor(segLen / 1.25)));
        const paneStep = segLen / panes;
        for (let p = 0; p < panes; p += 1) {
          const px = segStart + paneStep * (p + 0.5);
          const winGeo = new BoxGeometry(paneStep * 0.82, windowHeight, halfWidth * 2 + 0.03);
          addPart(parent, `Window_${i}_${p}`, winGeo, materials.glass, [px, windowY, 0]);
        }
      }
    }
  }
}

export function addBogies(
  parent: Group,
  lod: LodLevel,
  options: {
    bogieCentersX: readonly number[];
    trackGaugeM: number;
    yBase: number;
    wheelRadius: number;
    materials: MaterialBank;
    skirted?: boolean;
  },
): void {
  const { bogieCentersX, trackGaugeM, yBase, wheelRadius, materials, skirted } = options;
  const halfGauge = trackGaugeM / 2;

  if (lod === 'low') {
    const minX = Math.min(...bogieCentersX) - 1.2;
    const maxX = Math.max(...bogieCentersX) + 1.2;
    const block = new BoxGeometry(maxX - minX, wheelRadius * 1.4, trackGaugeM * 1.25);
    addPart(parent, 'Underframe_Low', block, materials.underframe, [
      (minX + maxX) / 2,
      yBase + wheelRadius * 0.7,
      0,
    ]);
    return;
  }

  const wheelbase = 2.1;
  const wheelRadialSegments = lod === 'high' ? 16 : 8;
  for (const [bIdx, bx] of bogieCentersX.entries()) {
    const frameGeo = new BoxGeometry(wheelbase + 0.7, 0.24, trackGaugeM + 0.36);
    addPart(parent, `BogieFrame_${bIdx + 1}`, frameGeo, materials.metalDark, [
      bx,
      yBase + wheelRadius + 0.14,
      0,
    ]);
    if (!skirted) {
      for (const [aIdx, dx] of [-wheelbase / 2, wheelbase / 2].entries()) {
        const axleGeo = new CylinderGeometry(0.07, 0.07, trackGaugeM + 0.2, 8);
        axleGeo.rotateX(Math.PI / 2);
        addPart(parent, `Axle_${bIdx + 1}_${aIdx + 1}`, axleGeo, materials.metalDark, [
          bx + dx,
          yBase + wheelRadius,
          0,
        ]);
        for (const [sIdx, side] of [-1, 1].entries()) {
          const wheelGeo = new CylinderGeometry(
            wheelRadius,
            wheelRadius,
            0.13,
            wheelRadialSegments,
          );
          wheelGeo.rotateX(Math.PI / 2);
          addPart(parent, `Wheel_${bIdx + 1}_${aIdx + 1}_${sIdx}`, wheelGeo, materials.metalDark, [
            bx + dx,
            yBase + wheelRadius,
            side * halfGauge,
          ]);
        }
      }
    }
    if (lod === 'high') {
      const boxGeo = new BoxGeometry(0.32, 0.22, trackGaugeM + 0.44);
      addPart(parent, `BogieBolster_${bIdx + 1}`, boxGeo, materials.underframe, [
        bx,
        yBase + wheelRadius + 0.24,
        0,
      ]);
    }
  }
}

export function addRoofEquipment(
  parent: Group,
  lod: LodLevel,
  options: {
    xCenter: number;
    roofTopY: number;
    hasPantograph: boolean;
    pantographX: number;
    streamlinedHvac?: boolean;
    materials: MaterialBank;
  },
): void {
  const { xCenter, roofTopY, hasPantograph, pantographX, streamlinedHvac, materials } = options;
  if (lod === 'low') {
    return;
  }

  if (streamlinedHvac) {
    const cowling = new BoxGeometry(4.4, 0.22, 1.45);
    addPart(parent, 'HVAC_Streamlined', cowling, materials.roof, [xCenter, roofTopY + 0.1, 0]);
  } else {
    for (const [idx, dx] of [-2.8, 2.8].entries()) {
      const hvac = new BoxGeometry(2.6, 0.28, 1.42);
      addPart(parent, `HVAC_${idx + 1}`, hvac, materials.roof, [xCenter + dx, roofTopY + 0.12, 0]);
      if (lod === 'high') {
        const grille = new BoxGeometry(1.9, 0.04, 1.05);
        addPart(parent, `HVACGrille_${idx + 1}`, grille, materials.metalDark, [
          xCenter + dx,
          roofTopY + 0.27,
          0,
        ]);
      }
    }
  }

  if (hasPantograph) {
    const base = new BoxGeometry(1.1, 0.1, 1.05);
    addPart(parent, 'Pantograph_Base', base, materials.metalDark, [
      pantographX,
      roofTopY + 0.05,
      0,
    ]);
    if (lod === 'high') {
      const armLower = new BoxGeometry(0.85, 0.05, 0.08);
      addPart(
        parent,
        'Pantograph_ArmLower',
        armLower,
        materials.metalDark,
        [pantographX - 0.1, roofTopY + 0.28, 0],
        [0, 0, 0.48],
      );
      const armUpper = new BoxGeometry(0.95, 0.05, 0.08);
      addPart(
        parent,
        'Pantograph_ArmUpper',
        armUpper,
        materials.metalDark,
        [pantographX + 0.05, roofTopY + 0.56, 0],
        [0, 0, -0.32],
      );
      const collector = new BoxGeometry(0.14, 0.04, 1.38);
      addPart(parent, 'Pantograph_Shoe', collector, materials.metalDark, [
        pantographX - 0.35,
        roofTopY + 0.72,
        0,
      ]);
    } else {
      const folded = new BoxGeometry(0.9, 0.18, 1.15);
      addPart(parent, 'Pantograph_Folded', folded, materials.metalDark, [
        pantographX,
        roofTopY + 0.16,
        0,
      ]);
    }
  }
}

export function measureObjectTrianglesAndBounds(root: Object3D): {
  triangles: number;
  meshCount: number;
  boundingBox: Box3;
} {
  let triangles = 0;
  let meshCount = 0;
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      meshCount += 1;
      const geo = obj.geometry;
      if (geo.index) {
        triangles += geo.index.count / 3;
      } else {
        const pos = geo.getAttribute('position');
        if (pos) {
          triangles += pos.count / 3;
        }
      }
    }
  });
  const boundingBox = new Box3().setFromObject(root);
  return {
    triangles: Math.round(triangles),
    meshCount,
    boundingBox,
  };
}
