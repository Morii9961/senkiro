import { BufferAttribute, BufferGeometry, type Color, type Matrix4, Vector3 } from 'three';

const CORNERS = [-0.5, 0.5].flatMap((x) =>
  [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new Vector3(x, y, z))),
);
const EDGES = [
  [0, 1],
  [0, 2],
  [0, 4],
  [1, 3],
  [1, 5],
  [2, 3],
  [2, 6],
  [3, 7],
  [4, 5],
  [4, 6],
  [5, 7],
  [6, 7],
] as const;

export function buildEdges(matrices: readonly Matrix4[]) {
  const positions = new Float32Array(matrices.length * EDGES.length * 6);
  const point = new Vector3();
  for (const [index, matrix] of matrices.entries()) {
    for (const [edge, endpoints] of EDGES.entries()) {
      for (const [side, corner] of endpoints.entries()) {
        const unit = CORNERS[corner];
        if (unit) {
          point
            .copy(unit)
            .applyMatrix4(matrix)
            .toArray(positions, (index * EDGES.length + edge) * 6 + side * 3);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(positions.length), 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export function edgeColor(geometry: BufferGeometry, index: number, color: Color) {
  const attribute = geometry.getAttribute('color');
  const brightness = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  if (brightness < 0.12) {
    color.multiplyScalar(0.12 / Math.max(brightness, 0.001));
  }
  const count = EDGES.length * 2;
  for (let i = index * count; i < (index + 1) * count; i += 1) {
    attribute.setXYZ(i, color.r, color.g, color.b);
  }
  attribute.needsUpdate = true;
}
