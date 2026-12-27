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
}
writeFileSync(
  file,
  `${JSON.stringify(doc, null, 2)
    .replace(/"groundM": \[[^\]]+\]/g, (m) => m.replace(/\s+/g, ' '))
    .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s+\]/g, (_, a, b, c) =>
      c === undefined ? `[${a}, ${b}]` : `[${a}, ${b}, ${c}]`,
    )}\n`,
);
