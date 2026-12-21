/**
 * Closed-form second-order springs. Every step is the exact solution of
 * `x'' + 2ζω x' + ω² (x − target) = 0` over `dt`, so the result does not depend on how a frame is
 * split into sub-steps and stays stable for any `dt` (no explicit-Euler blow-up on frame hitches).
 */

export interface SpringState {
  x: number;
  v: number;
}

export function createSpring(x = 0, v = 0): SpringState {
  return { x, v };
}

/** Critically damped (ζ = 1): fastest approach with no overshoot. */
export function stepCriticalSpring(
  state: SpringState,
  target: number,
  omega: number,
  dt: number,
): void {
  if (!(dt > 0)) {
    return;
  }
  const delta = state.x - target;
  const b = state.v + omega * delta;
  const e = Math.exp(-omega * dt);
  state.x = target + (delta + b * dt) * e;
  state.v = (state.v - omega * b * dt) * e;
}

/** General damped spring; ζ < 1 under-damped, ζ = 1 critical, ζ > 1 over-damped. */
export function stepDampedSpring(
  state: SpringState,
  target: number,
  omega: number,
  zeta: number,
  dt: number,
): void {
  if (!(dt > 0)) {
    return;
  }
  if (Math.abs(zeta - 1) < 1e-9) {
    stepCriticalSpring(state, target, omega, dt);
    return;
  }
  const d0 = state.x - target;
  const v0 = state.v;
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const a = d0;
    const b = (v0 + zeta * omega * d0) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const c = Math.cos(wd * dt);
    const s = Math.sin(wd * dt);
    state.x = target + e * (a * c + b * s);
    state.v = e * ((-zeta * omega * a + wd * b) * c + (-zeta * omega * b - wd * a) * s);
    return;
  }
  const root = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega * (zeta - root);
  const r2 = -omega * (zeta + root);
  const c2 = (v0 - r1 * d0) / (r2 - r1);
  const c1 = d0 - c2;
  const e1 = Math.exp(r1 * dt);
  const e2 = Math.exp(r2 * dt);
  state.x = target + c1 * e1 + c2 * e2;
  state.v = c1 * r1 * e1 + c2 * r2 * e2;
}

/**
 * Snaps a spring exactly onto its target once both offset and velocity are below `epsilon`, so a
 * settled value is bit-exact (a stopped train is absolutely still, not asymptotically still).
 */
export function settleSpring(state: SpringState, target: number, epsilon: number): boolean {
  if (Math.abs(state.x - target) < epsilon && Math.abs(state.v) < epsilon) {
    state.x = target;
    state.v = 0;
    return true;
  }
  return false;
}
