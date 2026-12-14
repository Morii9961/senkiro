import * as THREE from 'three';

import { RAIL_MATERIAL_SLOTS } from './types.ts';

/**
 * Material-bucketed static geometry & instanced batcher (M3, inspired by Technical Research §2.3 C `batch.ts`).
 *
 * Guarantees:
 * - Preserves `THREE.InstancedMesh` (and optionally merges identical-geometry/material instanced meshes
 *   across chunks into a single `InstancedMesh` for dramatic Draw Call savings).
 * - Preserves multi-material meshes (`Array.isArray(mesh.material)`) verbatim.
 * - Preserves transparent, textured, emissive, or un-tone-mapped materials (such as `mat_stn_*_canvas`
 *   station signs) in exact material buckets without merging colors.
 * - Optionally bakes compatible opaque solid-color `MeshStandardMaterial` paint slots into vertex colors
 *   and merges them under a shared `mat_rail_batched_paint` (`vertexColors: true`) material.
 * - Strictly preserves world bounding box (`Box3`) and total triangle count with zero NaN/Infinity.
 */

export interface RailBatchOptions {
  /** Bake compatible opaque solid-color PBR paint slots into vertex colors (default true). */
  readonly enableOpaquePaintVertexColorBatching?: boolean | undefined;
  /** Combine multiple `InstancedMesh` nodes that share identical geometry & material (default true). */
  readonly mergeIdenticalInstancedMeshes?: boolean | undefined;
  /** Roughness/metalness quantization step for opaque paint bucket grouping (default 0.1). */
  readonly paintPbrQuantizeStep?: number | undefined;
  /** Name for the returned batched group. */
  readonly groupName?: string | undefined;
}

export interface RailBatchStats {
  readonly beforeDrawCalls: number;
  readonly afterDrawCalls: number;
  readonly drawCallReductionRatio: number;
  readonly beforeTriangles: number;
  readonly afterTriangles: number;
  readonly instancedMeshCount: number;
  readonly mergedStaticMeshCount: number;
  readonly preservedMeshCount: number;
  readonly vertexColorBatchedBuckets: number;
  readonly boundsMaxErrorM: number;
  readonly cpuBackingBytes: number;
}

export interface RailBatchResult {
  readonly root: THREE.Group;
  readonly beforeBounds: THREE.Box3;
  readonly afterBounds: THREE.Box3;
  readonly stats: RailBatchStats;
  dispose(): void;
}

interface StaticMeshEntry {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly matrixWorld: THREE.Matrix4;
  readonly receiveShadow: boolean;
  readonly castShadow: boolean;
  readonly bakeColor?: THREE.Color | undefined;
}

function measureBufferGeometryBytes(geometry: THREE.BufferGeometry): number {
  const seen = new Set<ArrayBufferLike>();
  let bytes = 0;
  const add = (arr: ArrayBufferView | null | undefined) => {
    if (!arr || seen.has(arr.buffer)) {
      return;
    }
    seen.add(arr.buffer);
    bytes += arr.buffer.byteLength;
  };
  add(geometry.getIndex()?.array);
  for (const attr of Object.values(geometry.attributes)) {
    if ('array' in attr && attr.array) {
      add(attr.array as ArrayBufferView);
    }
  }
  return bytes;
}

export function measureObjectCpuGeometryBytes(root: THREE.Object3D): number {
  const seenGeo = new Set<string>();
  let bytes = 0;
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.geometry) {
      return;
    }
    if (!seenGeo.has(mesh.geometry.uuid)) {
      seenGeo.add(mesh.geometry.uuid);
      bytes += measureBufferGeometryBytes(mesh.geometry);
    }
    const inst = obj as Partial<THREE.InstancedMesh>;
    if (inst.isInstancedMesh && inst.instanceMatrix) {
      bytes += inst.instanceMatrix.array.byteLength;
      if (inst.instanceColor) {
        bytes += inst.instanceColor.array.byteLength;
      }
    }
  });
  return bytes;
}

function countMeshTriangles(mesh: THREE.Mesh): number {
  const geo = mesh.geometry;
  const idx = geo.index;
  const pos = geo.attributes.position;
  const baseTris = idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
  const inst = mesh as Partial<THREE.InstancedMesh>;
  return inst.isInstancedMesh ? baseTris * (inst.count ?? 0) : baseTris;
}

function computeObjectBoundsAndCounts(root: THREE.Object3D): {
  readonly bounds: THREE.Box3;
  readonly drawCalls: number;
  readonly triangles: number;
} {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const tempBox = new THREE.Box3();
  const instMatrix = new THREE.Matrix4();
  const instBox = new THREE.Box3();
  let drawCalls = 0;
  let triangles = 0;

  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry) {
      return;
    }
    drawCalls += 1;
    triangles += countMeshTriangles(mesh as THREE.Mesh);

    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    const geoBox = mesh.geometry.boundingBox;
    if (!geoBox || geoBox.isEmpty()) {
      return;
    }

    const inst = obj as Partial<THREE.InstancedMesh>;
    if (inst.isInstancedMesh && typeof inst.getMatrixAt === 'function') {
      const count = inst.count ?? 0;
      for (let i = 0; i < count; i += 1) {
        inst.getMatrixAt(i, instMatrix);
        instMatrix.premultiply(obj.matrixWorld);
        instBox.copy(geoBox).applyMatrix4(instMatrix);
        bounds.union(instBox);
      }
    } else {
      tempBox.copy(geoBox).applyMatrix4(obj.matrixWorld);
      bounds.union(tempBox);
    }
  });

  return { bounds, drawCalls, triangles };
}

function isOpaqueSolidPaintMaterial(
  material: THREE.Material,
): material is THREE.MeshStandardMaterial {
  if (!(material instanceof THREE.MeshStandardMaterial)) {
    return false;
  }
  if (
    material.transparent ||
    material.opacity < 1 ||
    !material.toneMapped ||
    material.vertexColors ||
    material.map !== null ||
    material.normalMap !== null ||
    material.roughnessMap !== null ||
    material.metalnessMap !== null ||
    material.aoMap !== null ||
    material.emissiveMap !== null ||
    material.alphaMap !== null
  ) {
    return false;
  }
  // Exclude emissive materials (e.g. canopy light strips whose intensity updates dynamically)
  if (
    material.emissiveIntensity > 0 &&
    (material.emissive.r > 0 || material.emissive.g > 0 || material.emissive.b > 0)
  ) {
    return false;
  }
  return true;
}

function quantizeStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function mergeTransformedEntries(
  entries: readonly StaticMeshEntry[],
  name: string,
  includeVertexColors: boolean,
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const entry of entries) {
    const pos = entry.geometry.getAttribute('position');
    if (!pos || pos.count === 0) {
      continue;
    }
    totalVerts += pos.count;
    const idx = entry.geometry.getIndex();
    totalIndices += idx ? idx.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = includeVertexColors ? new Float32Array(totalVerts * 3) : null;
  const indices =
    totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  let vertOffset = 0;
  let idxOffset = 0;

  for (const entry of entries) {
    const pos = entry.geometry.getAttribute('position');
    if (!pos || pos.count === 0) {
      continue;
    }
    const norm = entry.geometry.getAttribute('normal');
    const uv = entry.geometry.getAttribute('uv');
    const colorAttr = entry.geometry.getAttribute('color');
    const idx = entry.geometry.getIndex();

    normalMat.getNormalMatrix(entry.matrixWorld);
    const bake = entry.bakeColor;

    for (let i = 0; i < pos.count; i += 1) {
      vPos.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(entry.matrixWorld);
      const outV = vertOffset + i;
      positions[outV * 3] = vPos.x;
      positions[outV * 3 + 1] = vPos.y;
      positions[outV * 3 + 2] = vPos.z;

      if (norm) {
        vNorm.set(norm.getX(i), norm.getY(i), norm.getZ(i)).applyMatrix3(normalMat);
        if (vNorm.lengthSq() > 1e-12) {
          vNorm.normalize();
        } else {
          vNorm.set(0, 1, 0);
        }
        normals[outV * 3] = vNorm.x;
        normals[outV * 3 + 1] = vNorm.y;
        normals[outV * 3 + 2] = vNorm.z;
      } else {
        normals[outV * 3] = 0;
        normals[outV * 3 + 1] = 1;
        normals[outV * 3 + 2] = 0;
      }

      if (uv) {
        uvs[outV * 2] = uv.getX(i);
        uvs[outV * 2 + 1] = uv.getY(i);
      }

      if (colors) {
        if (colorAttr) {
          colors[outV * 3] = colorAttr.getX(i);
          colors[outV * 3 + 1] = colorAttr.getY(i);
          colors[outV * 3 + 2] = colorAttr.getZ(i);
        } else if (bake) {
          colors[outV * 3] = bake.r;
          colors[outV * 3 + 1] = bake.g;
          colors[outV * 3 + 2] = bake.b;
        } else {
          colors[outV * 3] = 1;
          colors[outV * 3 + 1] = 1;
          colors[outV * 3 + 2] = 1;
        }
      }
    }

    if (idx) {
      for (let i = 0; i < idx.count; i += 1) {
        indices[idxOffset++] = idx.getX(i) + vertOffset;
      }
    } else {
      for (let i = 0; i < pos.count; i += 1) {
        indices[idxOffset++] = vertOffset + i;
      }
    }

    vertOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.name = name;
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Performs material-bucketed static geometry & instanced batching on `sourceRoot`.
 * Non-destructive: creates a new batched `THREE.Group` without mutating `sourceRoot`.
 */
export function batchRailGeometry(
  sourceRoot: THREE.Object3D,
  options: RailBatchOptions = {},
): RailBatchResult {
  const enablePaintVCol = options.enableOpaquePaintVertexColorBatching ?? true;
  const mergeInstanced = options.mergeIdenticalInstancedMeshes ?? true;
  const pbrStep = Math.max(0.02, options.paintPbrQuantizeStep ?? 0.1);

  const before = computeObjectBoundsAndCounts(sourceRoot);
  const batchedRoot = new THREE.Group();
  batchedRoot.name = options.groupName ?? `${sourceRoot.name || 'rail'}_batched`;

  const createdGeometries: THREE.BufferGeometry[] = [];
  const createdMaterials: THREE.Material[] = [];

  // Buckets
  const staticByMaterial = new Map<
    string,
    { material: THREE.Material; entries: StaticMeshEntry[] }
  >();
  const paintBySignature = new Map<
    string,
    {
      roughness: number;
      metalness: number;
      side: THREE.Side;
      entries: StaticMeshEntry[];
    }
  >();
  const instancedBuckets = new Map<
    string,
    {
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      meshes: THREE.InstancedMesh[];
    }
  >();
  const preservedMultiMat: THREE.Mesh[] = [];

  sourceRoot.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (!mesh.isMesh || !mesh.visible || !mesh.geometry || !mesh.material) {
      return;
    }

    // 1. Automatically preserve InstancedMesh (and optionally combine identical geometry+material pools)
    const inst = obj as Partial<THREE.InstancedMesh>;
    if (inst.isInstancedMesh && typeof inst.getMatrixAt === 'function') {
      const matKey = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m.uuid).join('|')
        : mesh.material.uuid;
      const bucketKey = mergeInstanced
        ? `${mesh.geometry.uuid}::${matKey}::${Boolean(inst.instanceColor)}`
        : `single::${obj.uuid}`;
      const existing = instancedBuckets.get(bucketKey);
      if (existing) {
        existing.meshes.push(obj as THREE.InstancedMesh);
      } else {
        instancedBuckets.set(bucketKey, {
          geometry: mesh.geometry,
          material: mesh.material,
          meshes: [obj as THREE.InstancedMesh],
        });
      }
      return;
    }

    // 2. Automatically preserve multi-material meshes verbatim
    if (Array.isArray(mesh.material)) {
      preservedMultiMat.push(obj as THREE.Mesh);
      return;
    }

    // 3. Static single-material meshes: route opaque solid paints to vertex-color buckets or exact material buckets
    const mat = mesh.material;
    if (enablePaintVCol && isOpaqueSolidPaintMaterial(mat)) {
      const qRough = quantizeStep(mat.roughness, pbrStep);
      const qMetal = quantizeStep(mat.metalness, pbrStep);
      const sig = `paint_r${qRough.toFixed(2)}_m${qMetal.toFixed(2)}_s${mat.side}`;
      const entry: StaticMeshEntry = {
        geometry: mesh.geometry,
        material: mat,
        matrixWorld: obj.matrixWorld.clone(),
        receiveShadow: obj.receiveShadow,
        castShadow: obj.castShadow,
        bakeColor: mat.color.clone(),
      };
      const bucket = paintBySignature.get(sig);
      if (bucket) {
        bucket.entries.push(entry);
      } else {
        paintBySignature.set(sig, {
          roughness: qRough,
          metalness: qMetal,
          side: mat.side,
          entries: [entry],
        });
      }
      return;
    }

    const matKey = mat.uuid;
    const entry: StaticMeshEntry = {
      geometry: mesh.geometry,
      material: mat,
      matrixWorld: obj.matrixWorld.clone(),
      receiveShadow: obj.receiveShadow,
      castShadow: obj.castShadow,
    };
    const bucket = staticByMaterial.get(matKey);
    if (bucket) {
      bucket.entries.push(entry);
    } else {
      staticByMaterial.set(matKey, { material: mat, entries: [entry] });
    }
  });

  let mergedStaticMeshCount = 0;
  let instancedMeshCount = 0;
  let preservedMeshCount = 0;
  let vertexColorBatchedBuckets = 0;

  // Emit vertex-color-batched opaque paint buckets
  let paintIdx = 0;
  for (const [sig, bucket] of paintBySignature.entries()) {
    if (bucket.entries.length === 0) {
      continue;
    }
    const mergedGeo = mergeTransformedEntries(
      bucket.entries,
      `batched_paint_${paintIdx}_${sig}`,
      true,
    );
    createdGeometries.push(mergedGeo);

    const paintMat = new THREE.MeshStandardMaterial({
      name: `${RAIL_MATERIAL_SLOTS.batchedPaint}_${paintIdx}`,
      color: 0xffffff,
      vertexColors: true,
      roughness: bucket.roughness,
      metalness: bucket.metalness,
      side: bucket.side,
    });
    createdMaterials.push(paintMat);

    const mesh = new THREE.Mesh(mergedGeo, paintMat);
    mesh.name = `rail_batched_paint_${paintIdx}`;
    mesh.receiveShadow = bucket.entries.some((e) => e.receiveShadow);
    mesh.castShadow = bucket.entries.some((e) => e.castShadow);
    batchedRoot.add(mesh);

    mergedStaticMeshCount += 1;
    vertexColorBatchedBuckets += 1;
    paintIdx += 1;
  }

  // Emit exact-material static buckets (e.g. un-tone-mapped line stripes, textured meshes)
  let exactIdx = 0;
  for (const bucket of staticByMaterial.values()) {
    if (bucket.entries.length === 0) {
      continue;
    }
    const mergedGeo = mergeTransformedEntries(
      bucket.entries,
      `batched_static_${exactIdx}_${bucket.material.name || 'mat'}`,
      false,
    );
    createdGeometries.push(mergedGeo);

    const mesh = new THREE.Mesh(mergedGeo, bucket.material);
    mesh.name = `rail_batched_static_${exactIdx}_${bucket.material.name || 'mat'}`;
    mesh.receiveShadow = bucket.entries.some((e) => e.receiveShadow);
    mesh.castShadow = bucket.entries.some((e) => e.castShadow);
    batchedRoot.add(mesh);

    mergedStaticMeshCount += 1;
    exactIdx += 1;
  }

  // Emit preserved / combined InstancedMeshes
  const tmpMat = new THREE.Matrix4();
  const tmpColor = new THREE.Color();
  for (const bucket of instancedBuckets.values()) {
    const totalCount = bucket.meshes.reduce((sum, m) => sum + m.count, 0);
    if (totalCount === 0) {
      continue;
    }
    const first = bucket.meshes[0] as THREE.InstancedMesh;
    const combined = new THREE.InstancedMesh(bucket.geometry, bucket.material, totalCount);
    combined.name =
      bucket.meshes.length === 1 ? first.name : `${first.name}_merged_${bucket.meshes.length}`;
    combined.receiveShadow = bucket.meshes.some((m) => m.receiveShadow);
    combined.castShadow = bucket.meshes.some((m) => m.castShadow);
    combined.userData = { ...first.userData };

    let cursor = 0;
    for (const src of bucket.meshes) {
      const hasColor = src.instanceColor !== null;
      for (let i = 0; i < src.count; i += 1) {
        src.getMatrixAt(i, tmpMat);
        tmpMat.premultiply(src.matrixWorld);
        combined.setMatrixAt(cursor, tmpMat);
        if (hasColor) {
          src.getColorAt(i, tmpColor);
          combined.setColorAt(cursor, tmpColor);
        }
        cursor += 1;
      }
    }
    combined.instanceMatrix.needsUpdate = true;
    if (combined.instanceColor) {
      combined.instanceColor.needsUpdate = true;
    }
    combined.computeBoundingBox();
    combined.computeBoundingSphere();
    batchedRoot.add(combined);
    instancedMeshCount += 1;
  }

  // Emit preserved multi-material meshes with baked world transform
  for (const orig of preservedMultiMat) {
    const clone = new THREE.Mesh(orig.geometry, orig.material);
    clone.name = orig.name;
    clone.applyMatrix4(orig.matrixWorld);
    clone.receiveShadow = orig.receiveShadow;
    clone.castShadow = orig.castShadow;
    batchedRoot.add(clone);
    preservedMeshCount += 1;
  }

  const after = computeObjectBoundsAndCounts(batchedRoot);

  let boundsMaxErrorM = 0;
  if (!before.bounds.isEmpty() && !after.bounds.isEmpty()) {
    boundsMaxErrorM = Math.max(
      Math.abs(before.bounds.min.x - after.bounds.min.x),
      Math.abs(before.bounds.min.y - after.bounds.min.y),
      Math.abs(before.bounds.min.z - after.bounds.min.z),
      Math.abs(before.bounds.max.x - after.bounds.max.x),
      Math.abs(before.bounds.max.y - after.bounds.max.y),
      Math.abs(before.bounds.max.z - after.bounds.max.z),
    );
  }

  const drawCallReductionRatio =
    before.drawCalls > 0
      ? Number(((before.drawCalls - after.drawCalls) / before.drawCalls).toFixed(4))
      : 0;

  return {
    root: batchedRoot,
    beforeBounds: before.bounds,
    afterBounds: after.bounds,
    stats: {
      beforeDrawCalls: before.drawCalls,
      afterDrawCalls: after.drawCalls,
      drawCallReductionRatio,
      beforeTriangles: before.triangles,
      afterTriangles: after.triangles,
      instancedMeshCount,
      mergedStaticMeshCount,
      preservedMeshCount,
      vertexColorBatchedBuckets,
      boundsMaxErrorM: Number(boundsMaxErrorM.toFixed(6)),
      cpuBackingBytes: measureObjectCpuGeometryBytes(batchedRoot),
    },
    dispose() {
      for (const geo of createdGeometries) {
        geo.dispose();
      }
      for (const mat of createdMaterials) {
        mat.dispose();
      }
      batchedRoot.clear();
    },
  };
}
