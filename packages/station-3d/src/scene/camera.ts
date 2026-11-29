import { type Box3, type Matrix4, type PerspectiveCamera, Vector3 } from 'three';

const VIEW = new Vector3(0.45, 1.17, 1).normalize();
const SCREEN_WIDTH = 0.71;
const SCREEN_HEIGHT = 0.73;
const CUBE = [-0.5, 0.5].flatMap((x) =>
  [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new Vector3(x, y, z))),
);

/** Fit the visible deck corners using the same perspective as the viewport. */
export function fitStationCamera(box: Box3, camera: PerspectiveCamera, decks?: readonly Matrix4[]) {
  const center = box.isEmpty() ? new Vector3() : box.getCenter(new Vector3());
  const right = new Vector3(0, 1, 0).cross(VIEW).normalize();
  const up = VIEW.clone().cross(right).normalize();
  const vertical = Math.tan((camera.fov * Math.PI) / 360);
  const horizontal = vertical * Math.max(camera.aspect, 0.01);
  const corners = decks?.length
    ? decks.flatMap((deck) => CUBE.map((corner) => corner.clone().applyMatrix4(deck)))
    : box.isEmpty()
      ? []
      : [box.min.x, box.max.x].flatMap((x) =>
          [box.min.y, box.max.y].flatMap((y) =>
            [box.min.z, box.max.z].map((z) => new Vector3(x, y, z)),
          ),
        );
  function distanceFor(target: Vector3) {
    let distance = 6;
    for (const corner of corners) {
      const relative = corner.clone().sub(target);
      const depth = relative.dot(VIEW);
      distance = Math.max(
        distance,
        depth + Math.abs(relative.dot(right)) / (horizontal * SCREEN_WIDTH),
        depth + Math.abs(relative.dot(up)) / (vertical * SCREEN_HEIGHT),
      );
    }
    return distance;
  }
  const initial = distanceFor(center);
  if (corners.length) {
    const image = corners.map((corner) => {
      const relative = corner.clone().sub(center);
      const depth = initial - relative.dot(VIEW);
      return { x: relative.dot(right) / depth, y: relative.dot(up) / depth };
    });
    const middle = (key: 'x' | 'y') =>
      (Math.min(...image.map((p) => p[key])) + Math.max(...image.map((p) => p[key]))) / 2;
    center.addScaledVector(right, middle('x') * initial).addScaledVector(up, middle('y') * initial);
  }
  const distance = distanceFor(center);
  return { center, position: center.clone().addScaledVector(VIEW, distance), distance };
}
