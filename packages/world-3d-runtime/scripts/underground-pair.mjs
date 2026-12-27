/**
 * Lays the two tracks of an underground line and its platforms so that one tunnel box fits both.
 *
 * OpenStreetMap maps underground tracks from plans, not from sight: the route is good, but the two
 * directions are often drawn a schematic 5 m apart even where an island platform stands between
 * them. So the mapped tracks give the centre line, and each station's documented platform form
 * (island or side, see `platforms` in the job file) gives the distance between them. Widths follow
 * the mapped spacing where that leaves room for a platform and the platform kit otherwise.
 */

const EDGE_M = 1.6;
/** Half the track spacing of the double-track box and of a side-platform station. */
const BOX_HALF_M = 2.2;
/** Two single bored tunnels, outer diameter 6.6 m each. */
const TUBE_HALF_M = 3.45;
const STEP_M = 5;

const smoothstep = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

function chainages(points) {
  const out = [0];
  for (let i = 1; i < points.length; i += 1) {
    out.push(
      out[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  return out;
}

/** Nearest point of a polyline: distance, chainage, foot. */
export function project(points, cum, e, n) {
  let best = { d: Number.POSITIVE_INFINITY, m: 0, e: 0, n: 0, side: 0 };
  for (let i = 1; i < points.length; i += 1) {
    const [ae, an] = points[i - 1];
    const [be, bn] = points[i];
    const l2 = (be - ae) ** 2 + (bn - an) ** 2;
    if (l2 < 1e-9) {
      continue;
    }
    const t = Math.min(1, Math.max(0, ((e - ae) * (be - ae) + (n - an) * (bn - an)) / l2));
    const pe = ae + (be - ae) * t;
    const pn = an + (bn - an) * t;
    const d = Math.hypot(e - pe, n - pn);
    if (d < best.d) {
      const side = Math.sign((be - ae) * (n - an) - (bn - an) * (e - ae));
      best = { d, m: cum[i - 1] + Math.sqrt(l2) * t, e: pe, n: pn, side };
    }
  }
  return best;
}

function at(points, cum, m) {
  let i = 1;
  while (i < points.length - 1 && cum[i] < m) {
    i += 1;
  }
  const span = Math.max(1e-9, cum[i] - cum[i - 1]);
  const t = (m - cum[i - 1]) / span;
  const [ae, an] = points[i - 1];
  const [be, bn] = points[i];
  return [ae + (be - ae) * t, an + (bn - an) * t];
}

/** Gaussian over `sigmaM`; the ends stay where they are. */
function smooth(points, sigmaM) {
  const half = Math.ceil((3 * sigmaM) / STEP_M);
  return points.map((p, i) => {
    const reach = Math.min(half, i, points.length - 1 - i);
    let [e, n, w] = [0, 0, 0];
    for (let k = -reach; k <= reach; k += 1) {
      const g = Math.exp(-((k * STEP_M) ** 2) / (2 * sigmaM ** 2));
      e += points[i + k][0] * g;
      n += points[i + k][1] * g;
      w += g;
    }
    return w > 0 ? [e / w, n / w] : p;
  });
}

/** Unit vector to the left of travel at sample `i`. */
function leftAt(points, i) {
  const a = points[Math.max(0, i - 1)];
  const b = points[Math.min(points.length - 1, i + 1)];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
}

/**
 * @param forward  [[e, n], ...] of the forward track, in its direction of travel
 * @param reverse  the same for the other track, in its own direction of travel
 * @param stops    { anchorId: { forward: [e, n], reverse: [e, n] } } in the forward order
 * @param specs    the job's `platforms`
 */
export function layUndergroundPair({ forward, reverse, stops, specs, tunnel, tail, groundAt }) {
  const f = forward;
  const fc = chainages(f);
  const r = [...reverse].reverse();
  const rc = chainages(r);
  const order = specs.map((s) => s.anchorId);
  const firstM = project(f, fc, ...stops[order[0]].forward).m;
  const lastM = project(f, fc, ...stops[order.at(-1)].forward).m;
  const from = Math.max(0, firstM - tail.beforeM);
  const to = Math.min(fc.at(-1), lastM + tail.afterM);
  const raw = [];
  for (let m = from; m < to; m += STEP_M) {
    raw.push(at(f, fc, m));
  }
  raw.push(at(f, fc, to));
  let leftVotes = 0;
  const spacing = [];
  const middle = [];
  for (const [e, n] of raw) {
    const other = project(r, rc, e, n);
    // Past the end of the shorter track there is nothing to pair with.
    if (other.d > 30) {
      continue;
    }
    leftVotes -= project(f, fc, other.e, other.n).side;
    spacing.push(other.d);
    middle.push([(e + other.e) / 2, (n + other.n) / 2]);
  }
  const centre = smooth(middle, 14);
  const cc = chainages(centre);
  const forwardOnLeft = leftVotes >= 0;
  const wide = tunnel === 'circle' ? TUBE_HALF_M : BOX_HALF_M;
  const stations = specs.map((spec) => {
    const s = stops[spec.anchorId];
    const a = project(centre, cc, ...s.forward).m;
    const b = project(centre, cc, ...s.reverse).m;
    const mid = spec.centreM ?? (Math.abs(a - b) < 40 ? (a + b) / 2 : a);
    const mapped = median(spacing.filter((_, i) => Math.abs(cc[i] - mid) < spec.lengthM / 2 - 20));
    const widthM =
      spec.kind === 'side' || spec.widthM !== undefined
        ? (spec.widthM ?? 4.8)
        : Math.min(11, Math.round((mapped - 2 * EDGE_M) * 10) / 10);
    const halfM = spec.kind === 'side' ? BOX_HALF_M : widthM / 2 + EDGE_M;
    const shift = Math.min(0, cc.at(-1) - 12 - (mid + spec.lengthM / 2));
    const middleM = Math.max(spec.lengthM / 2 + 12, mid + shift);
    return {
      ...spec,
      widthM,
      halfM,
      mappedSpacingM: mapped,
      fromM: middleM - spec.lengthM / 2,
      toM: middleM + spec.lengthM / 2,
      groundM: groundAt(...at(centre, cc, middleM)),
    };
  });
  const half = (m) => {
    let h = wide;
    let strongest = 0;
    for (const s of stations) {
      const run = Math.max(45, 13 * Math.abs(s.halfM - wide));
      const outside = Math.max(s.fromM - 10 - m, m - s.toM - 10, 0);
      const w = smoothstep(1 - outside / run);
      if (w > strongest) {
        strongest = w;
        h = wide + (s.halfM - wide) * w;
      }
    }
    return h;
  };
  // Level through each platform, one grade between two stations.
  const pvi = stations.flatMap((s) => {
    const h = s.groundM - s.railDepthM;
    return [
      { m: s.fromM - 25, h },
      { m: s.toM + 25, h },
    ];
  });
  const height = (m) => {
    if (m <= pvi[0].m) {
      return pvi[0].h;
    }
    for (let i = 1; i < pvi.length; i += 1) {
      if (m <= pvi[i].m) {
        const t = (m - pvi[i - 1].m) / Math.max(1, pvi[i].m - pvi[i - 1].m);
        return pvi[i - 1].h + (pvi[i].h - pvi[i - 1].h) * t;
      }
    }
    return pvi.at(-1).h;
  };
  const grades = pvi.slice(1).map((p, i) => Math.abs(p.h - pvi[i].h) / Math.max(1, p.m - pvi[i].m));
  const side = forwardOnLeft ? 1 : -1;
  const offset = (k) =>
    centre.map(([e, n], i) => {
      const [le, ln] = leftAt(centre, i);
      const h = half(cc[i]) * k;
      return [e + le * h, n + ln * h, height(cc[i])];
    });
  const build = (points) => {
    const cum = chainages(points);
    return { points, cum, ground: points.map(([e, n, h]) => groundAt(e, n) ?? h) };
  };
  const tracks = [build(offset(side)), build(offset(-side).reverse())];
  const edgeLine = (s, k) => {
    const line = [];
    for (let m = s.fromM; m < s.toM + 1e-6; m += Math.min(6, Math.max(0.5, s.toM - m)) || 1) {
      const p = at(centre, cc, m);
      const q = at(centre, cc, Math.min(cc.at(-1), m + 1));
      const o = at(centre, cc, Math.max(0, m - 1));
      const l = Math.hypot(q[0] - o[0], q[1] - o[1]);
      line.push([p[0] - ((q[1] - o[1]) / l) * k, p[1] + ((q[0] - o[0]) / l) * k]);
      if (m >= s.toM) {
        break;
      }
    }
    return line;
  };
  const faceOn = (track, s, onSide) => {
    const [a, b] = [at(centre, cc, s.fromM), at(centre, cc, s.toM)].map(
      (p) => project(track.points, track.cum, ...p).m,
    );
    return { side: onSide, fromM: Math.min(a, b), toM: Math.max(a, b), edgeOffsetM: EDGE_M };
  };
  const inner = forwardOnLeft ? 'right' : 'left';
  const outer = forwardOnLeft ? 'left' : 'right';
  const platforms = stations.flatMap((s) => {
    if (s.kind === 'side') {
      return tracks.map((track, i) => {
        const k = side * (i === 0 ? 1 : -1);
        const near = edgeLine(s, k * (s.halfM + EDGE_M));
        const far = edgeLine(s, k * (s.halfM + EDGE_M + s.widthM));
        return {
          spec: s,
          kind: 'side',
          ref: i === 0 ? '1' : '2',
          outline: [...near, ...far.reverse()],
          faces: [{ track: i, ...faceOn(track, s, outer) }],
        };
      });
    }
    return [
      {
        spec: s,
        kind: 'island',
        ref: '1;2',
        outline: [...edgeLine(s, s.widthM / 2), ...edgeLine(s, -s.widthM / 2).reverse()],
        faces: tracks.map((track, i) => ({ track: i, ...faceOn(track, s, inner) })),
      },
    ];
  });
  const stopM = (i, anchorId) => {
    const s = stations.find((x) => x.anchorId === anchorId);
    const mid = at(centre, cc, (s.fromM + s.toM) / 2);
    return project(tracks[i].points, tracks[i].cum, ...mid).m;
  };
  return { tracks, platforms, stations, stopM, maxGrade: Math.max(0, ...grades) };
}
