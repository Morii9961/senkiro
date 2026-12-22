/** Scalar helpers shared by the motion, camera and geometry modules. All maths is Float64. */

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const STANDARD_GRAVITY_MPS2 = 9.80665;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Hermite smoothstep on [0, 1]: `t*t*(3-2*t)` after clamping. */
export function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Smooth saturation: ~identity near zero, never exceeds `limit` in magnitude, C∞ everywhere. */
export function softClamp(value: number, limit: number): number {
  if (!(limit > 0)) {
    return 0;
  }
  return limit * Math.tanh(value / limit);
}

/** Wraps an angle to (−π, π]. */
export function wrapAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  let a = rad % twoPi;
  if (a <= -Math.PI) {
    a += twoPi;
  } else if (a > Math.PI) {
    a -= twoPi;
  }
  return a;
}

/** Positive modulo for chainage wrapping on closed loops. */
export function positiveModulo(value: number, modulus: number): number {
  const r = value % modulus;
  return r < 0 ? r + modulus : r;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Reads a typed-array element under `noUncheckedIndexedAccess` without a runtime branch. */
export function at(array: ArrayLike<number>, index: number): number {
  return array[index] as number;
}

export function assertFinite(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} must be a finite number (got ${value}).`);
  }
}

export function assertPositive(label: string, value: number): void {
  if (!(Number.isFinite(value) && value > 0)) {
    throw new RangeError(`${label} must be a positive finite number (got ${value}).`);
  }
}
