// Run after extract-rail-alignment.mjs for a complete closed OSM relation.
// Continue the extractor's grade envelope across the arbitrary cut in the ring.
import { readFileSync, writeFileSync } from 'node:fs';

const id = process.argv[2];
const root = new URL('../../world-3d-runtime/', import.meta.url);
const job = JSON.parse(readFileSync(new URL(`scripts/jobs/${id}.json`, root)));
const file = new URL(`rail-alignments/${id}.json`, root);
const doc = JSON.parse(readFileSync(file));
if (!job.closedLoop || !(job.maxGrade > 0)) {
  throw new Error('Expected a closed alignment job');
}
// The extractor takes min/max along an open chain. A platform across the cut
// then looks almost a lap long. Recover its local extent from the mapped edge,
// with the same 4 m sampling and distance threshold as the extractor.
function seamExtent(outline, points, distances) {
  const near = [];
  for (let i = 1; i < outline.length; i += 1) {
    const [x, y] = outline[i - 1];
    const dx = outline[i][0] - x;
    const dy = outline[i][1] - y;
    const steps = Math.ceil(Math.hypot(dx, dy) / 4);
    for (let k = 0; k < steps; k += 1) {
      let best = job.platformFaceMaxM;
      let at;
      for (let j = 1; j < points.length; j += 1) {
        const [e, n] = points[j - 1];
        const de = points[j][0] - e;
        const dn = points[j][1] - n;
        const u = x + (dx * k) / steps - e;
        const v = y + (dy * k) / steps - n;
        const t = Math.max(0, Math.min(1, (u * de + v * dn) / (de * de + dn * dn)));
        const d = Math.hypot(u - t * de, v - t * dn);
        if (d < best) {
          best = d;
          at = distances[j - 1] + t * (distances[j] - distances[j - 1]);
        }
      }
      if (at !== undefined) {
        near.push(at);
      }
    }
  }
  if (!near.length) {
    throw new Error('Cannot reproject a platform across the cut');
  }
  return [Math.min(...near), Math.max(...near)];
}

function moveCut(track) {
  const { points, lengthM } = track;
  const crosses = (face) => face.trackId === track.trackId && face.toM - face.fromM > lengthM / 2;
  if (!doc.platforms.some((p) => p.faces.some(crosses))) {
    return;
  }
  // Cut halfway from the preceding stop, so the entire platform and train
  // fit on a single span. Keep every original rail point and terrain sample.
  const distance = [0];
  for (let i = 1; i < points.length; i += 1) {
    const [e, n] = points[i];
    distance.push(distance[i - 1] + Math.hypot(e - points[i - 1][0], n - points[i - 1][1]));
  }
  const gap = lengthM - track.stops.at(-1).chainageM;
  const cut = distance.findIndex((s) => s >= distance.at(-1) - gap / 2);
  const shift = distance.at(-1) - distance[cut];
  const rotate = (values) => [...values.slice(cut, -1), ...values.slice(0, cut + 1)];
  const round = (s) => Math.round(s * 10) / 10;
  track.points = rotate(points);
  track.groundM = rotate(track.groundM);
  const local = rotate(distance).map((s, i) =>
    i < points.length - 1 - cut ? s - distance[cut] : s + shift,
  );
  for (const stop of track.stops) {
    stop.chainageM = round(stop.chainageM + shift);
  }
  track.structures = track.structures
    .flatMap((span) => {
      const fromM = round(span.fromM + shift);
      const toM = round(span.toM + shift);
      if (toM <= lengthM) {
        return [{ ...span, fromM, toM }];
      }
      return [
        ...(fromM < lengthM ? [{ ...span, fromM, toM: lengthM }] : []),
        { ...span, fromM: Math.max(0, round(fromM - lengthM)), toM: round(toM - lengthM) },
      ];
    })
    .sort((a, b) => a.fromM - b.fromM);
  for (const platform of doc.platforms) {
    platform.faces = platform.faces.filter((face) => {
      if (face.trackId !== track.trackId) {
        return true;
      }
      const wrapped = crosses(face);
      const [from, to] = wrapped
        ? seamExtent(platform.outline, track.points, local)
        : [face.fromM + shift, face.toM + shift];
      if (wrapped && to - from < job.platformMinLengthM) {
        return false;
      }
      if (from < 0 || to > lengthM || to - from > lengthM / 2) {
        throw new Error(`Platform ${platform.wayId} crosses the new cut`);
      }
      face.fromM = round(from);
      face.toM = round(to);
      return true;
    });
  }
  doc.platforms = doc.platforms.filter((p) => p.faces.length > 0);
}

for (const track of doc.tracks) {
  const p = track.points;
  const a = p[0];
  const b = p.at(-1);
  if (a[0] !== b[0] || a[1] !== b[1]) {
    throw new Error('Open relation');
  }
  const seam = Math.max(a[2], b[2]);
  for (const step of [1, -1]) {
    let distance = 0;
    for (let i = step === 1 ? 0 : p.length - 1; p[i]; i += step) {
      const prev = p[i - step];
      if (prev) {
        distance += Math.hypot(p[i][0] - prev[0], p[i][1] - prev[1]);
      }
      p[i][2] = Math.max(p[i][2], Math.round((seam - job.maxGrade * distance) * 100) / 100);
    }
  }
  track.maxFillM = Math.round(Math.max(...p.map((v, i) => v[2] - track.groundM[i])) * 10) / 10;
  // A route relation repeats its first stop, which need not be at the cut.
  if (track.stops.at(-1).osmNodeId === track.stops[0].osmNodeId) {
    track.stops.pop();
  }
  track.stops.sort((x, y) => x.chainageM - y.chainageM);
  moveCut(track);
}
writeFileSync(
  file,
  `${JSON.stringify(doc, null, 2)
    .replace(/"groundM": \[[^\]]+\]/g, (m) => m.replace(/\s+/g, ' '))
    .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s+\]/g, (_, a, b, c) =>
      c === undefined ? `[${a}, ${b}]` : `[${a}, ${b}, ${c}]`,
    )}\n`,
);
