/**
 * Stitches adjacent segments of one railway line into continuous polylines for
 * `symbol-placement: 'line'` labels (`rail_line_labels`), so line names flow smoothly
 * across intermediate stations instead of breaking at every station stop.
 */

export interface StitchSegmentInput {
  fromId: string;
  toId: string;
  coords: ReadonlyArray<readonly [number, number]>;
}

const COORD_EPS = 1e-5;

function sameCoord(a: readonly [number, number], b: readonly [number, number]): boolean {
  return Math.abs(a[0] - b[0]) <= COORD_EPS && Math.abs(a[1] - b[1]) <= COORD_EPS;
}

function appendCoords(
  dest: Array<readonly [number, number]>,
  incoming: ReadonlyArray<readonly [number, number]>,
): void {
  for (const pt of incoming) {
    const prev = dest[dest.length - 1];
    if (prev === undefined || !sameCoord(prev, pt)) {
      dest.push([pt[0], pt[1]]);
    }
  }
}

/**
 * Deterministically stitches segments sharing station endpoints into continuous polylines.
 * Prefers starting from degree-1 termini so trunk lines remain unbroken end-to-end.
 */
export function stitchLineSegments(
  segments: ReadonlyArray<StitchSegmentInput>,
): Array<Array<readonly [number, number]>> {
  const valid = segments
    .filter((s) => s.coords.length >= 2)
    .map((s) => ({
      fromId: s.fromId,
      toId: s.toId,
      coords: s.coords.map(([lon, lat]) => [lon, lat] as readonly [number, number]),
    }))
    .sort(
      (a, b) =>
        a.fromId.localeCompare(b.fromId) ||
        a.toId.localeCompare(b.toId) ||
        (a.coords[0]?.[0] ?? 0) - (b.coords[0]?.[0] ?? 0) ||
        (a.coords[0]?.[1] ?? 0) - (b.coords[0]?.[1] ?? 0),
    );

  if (valid.length === 0) {
    return [];
  }

  const degree = new Map<string, number>();
  for (const seg of valid) {
    degree.set(seg.fromId, (degree.get(seg.fromId) ?? 0) + 1);
    degree.set(seg.toId, (degree.get(seg.toId) ?? 0) + 1);
  }

  const used = new Array<boolean>(valid.length).fill(false);
  const seedOrder = valid
    .map((_, idx) => idx)
    .sort((a, b) => {
      const sa = valid[a];
      const sb = valid[b];
      if (sa === undefined || sb === undefined) {
        return 0;
      }
      const termA = degree.get(sa.fromId) === 1 || degree.get(sa.toId) === 1 ? 0 : 1;
      const termB = degree.get(sb.fromId) === 1 || degree.get(sb.toId) === 1 ? 0 : 1;
      return termA - termB || a - b;
    });

  const chains: Array<Array<readonly [number, number]>> = [];

  for (const seedIdx of seedOrder) {
    if (used[seedIdx]) {
      continue;
    }
    const seed = valid[seedIdx];
    if (seed === undefined) {
      continue;
    }
    used[seedIdx] = true;

    let startId = seed.fromId;
    let endId = seed.toId;
    let chain: Array<readonly [number, number]> = [];
    appendCoords(chain, seed.coords);

    // Orient seed starting from degree-1 station if possible so forward extension goes far.
    if (degree.get(startId) !== 1 && degree.get(endId) === 1) {
      chain.reverse();
      [startId, endId] = [endId, startId];
    }

    // Extend forward
    while (true) {
      const endCoord = chain[chain.length - 1];
      let nextIdx = -1;
      let reversed = false;
      for (let i = 0; i < valid.length; i++) {
        if (used[i]) {
          continue;
        }
        const cand = valid[i];
        if (cand === undefined) {
          continue;
        }
        const first = cand.coords[0];
        const last = cand.coords[cand.coords.length - 1];
        if (
          cand.fromId === endId ||
          (endCoord !== undefined && first !== undefined && sameCoord(endCoord, first))
        ) {
          nextIdx = i;
          reversed = false;
          break;
        }
        if (
          cand.toId === endId ||
          (endCoord !== undefined && last !== undefined && sameCoord(endCoord, last))
        ) {
          nextIdx = i;
          reversed = true;
          break;
        }
      }
      if (nextIdx === -1) {
        break;
      }
      used[nextIdx] = true;
      const picked = valid[nextIdx];
      if (picked === undefined) {
        break;
      }
      const seq = reversed ? [...picked.coords].reverse() : picked.coords;
      appendCoords(chain, seq);
      endId = reversed ? picked.fromId : picked.toId;
    }

    // Extend backward
    while (true) {
      const startCoord = chain[0];
      let prevIdx = -1;
      let reversed = false;
      for (let i = 0; i < valid.length; i++) {
        if (used[i]) {
          continue;
        }
        const cand = valid[i];
        if (cand === undefined) {
          continue;
        }
        const first = cand.coords[0];
        const last = cand.coords[cand.coords.length - 1];
        if (
          cand.toId === startId ||
          (startCoord !== undefined && last !== undefined && sameCoord(startCoord, last))
        ) {
          prevIdx = i;
          reversed = false;
          break;
        }
        if (
          cand.fromId === startId ||
          (startCoord !== undefined && first !== undefined && sameCoord(startCoord, first))
        ) {
          prevIdx = i;
          reversed = true;
          break;
        }
      }
      if (prevIdx === -1) {
        break;
      }
      used[prevIdx] = true;
      const picked = valid[prevIdx];
      if (picked === undefined) {
        break;
      }
      const seq = reversed ? [...picked.coords].reverse() : picked.coords;
      const prefixed: Array<readonly [number, number]> = [];
      appendCoords(prefixed, seq);
      appendCoords(prefixed, chain);
      chain = prefixed;
      startId = reversed ? picked.toId : picked.fromId;
    }

    if (chain.length >= 2) {
      chains.push(chain);
    }
  }

  return chains;
}
