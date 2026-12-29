/**
 * Extracts one rail alignment document (`rail-alignments/<cityId>.json`) for a compiled city pack.
 *
 * Everything comes from data the pack already cites: the same OSM snapshot its RAIL trackbeds were
 * cut from (route relations, stop positions, platforms, bridge tags) and the pack's own terrain
 * lattice for heights. Nothing city specific lives here; the job file names the relations.
 *
 *   node --max-old-space-size=8192 scripts/extract-rail-alignment.mjs --job scripts/jobs/<cityId>.json
 *
 * `--osm-json <file>` caches the filtered OSM extract between runs (reading a regional PBF takes
 * about two minutes). `--overpass-json <file>` reads an Overpass answer instead; it must have been
 * asked with `[date:"<replicationTimestamp of the pack>"]`, and `--overpass-date` repeats that date.
 *
 * Packs live in `city-3d-compiler/packs` or, for the cities outside Git, in `SENKIRO_PACKS_DIR`.
 *
 * `vertical.mode` in the job file says how the rails lie: `ground` (default) on the terrain,
 * `viaduct` at a stated height above it, `underground` at a stated depth below it, with both tracks
 * and the platforms laid out by `underground-pair.mjs`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CachingHttpFetcher,
  readOsmPbf,
  TerrainField,
  TerrainFieldError,
} from '@senkiro/city-3d-compiler';
import {
  createCityFrame,
  decodeTerrainGrid,
  getBuiltinCityPack,
  tileIndexForJprcs,
} from '@senkiro/city-3d-core';
import { fetchInChunks } from '../../city-3d-compiler/src/compiler/sources/fetcher.ts';
import { layUndergroundPair } from './underground-pair.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const flag = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};
const jobPath = resolve(flag('job') ?? '');
const job = JSON.parse(readFileSync(jobPath, 'utf8'));
const config = getBuiltinCityPack(job.cityId);
const frame = createCityFrame(config);
const packDir = [
  resolve(here, '../../city-3d-compiler/packs', job.cityId),
  ...(process.env.SENKIRO_PACKS_DIR ? [resolve(process.env.SENKIRO_PACKS_DIR, job.cityId)] : []),
].find((dir) => existsSync(join(dir, 'pack-manifest.json')));
if (!packDir) {
  throw new Error(`No pack for ${job.cityId}. Set SENKIRO_PACKS_DIR.`);
}
const vertical = job.vertical ?? { mode: 'ground' };
const manifest = JSON.parse(readFileSync(join(packDir, 'pack-manifest.json'), 'utf8'));
const osmSource = manifest.sources.osm[0];
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

/** An Overpass answer in the shape of the filtered extract. */
function readOverpass(file) {
  const { elements } = JSON.parse(readFileSync(file, 'utf8'));
  const of = (type) => elements.filter((e) => e.type === type);
  return {
    ts: flag('overpass-date'),
    nodes: of('node').map((n) => ({ id: n.id, lon: n.lon, lat: n.lat, tags: n.tags })),
    ways: of('way').map((w) => ({ id: w.id, refs: w.nodes, tags: w.tags ?? {} })),
    relations: of('relation').map((r) => ({ id: r.id, tags: r.tags ?? {}, members: r.members })),
  };
}

async function loadOsmExtract() {
  if (flag('overpass-json')) {
    return readOverpass(flag('overpass-json'));
  }
  const cache = flag('osm-json');
  if (cache && existsSync(cache)) {
    return JSON.parse(readFileSync(cache, 'utf8'));
  }
  const fetcher = new CachingHttpFetcher({
    cacheDir: join(tmpdir(), 'senkiro-city-3d-cache'),
    concurrency: 6,
  });
  const pbf = await fetchInChunks(fetcher, osmSource.resolvedUrl);
  const { west, south, east, north } = config.bboxWgs84;
  const m = job.bboxMarginDeg;
  const data = readOsmPbf(pbf, {
    west: west - m,
    south: south - m,
    east: east + m,
    north: north + m,
  });
  const rail = (tags) => Boolean(tags.railway || tags.public_transport);
  const out = { ts: data.replicationTimestamp, nodes: [], ways: [], relations: [] };
  const need = new Set();
  const isPlatform = (tags) => tags.railway === 'platform' || tags.public_transport === 'platform';
  const outers = new Map();
  for (const relation of data.relations) {
    if (relation.tags.type === 'multipolygon' && isPlatform(relation.tags)) {
      for (const m of relation.members) {
        if (m.type === 'way' && m.role === 'outer') {
          outers.set(m.ref, relation.tags);
        }
      }
    }
  }
  for (const [id, way] of data.ways) {
    // An island platform mapped as a multipolygon carries its tags on the relation.
    const w = outers.has(id) ? { refs: way.refs, tags: { ...outers.get(id), ...way.tags } } : way;
    if (rail(w.tags)) {
      out.ways.push({ id, refs: w.refs, tags: w.tags });
      for (const ref of w.refs) {
        need.add(ref);
      }
    }
  }
  for (const [id, n] of data.nodes) {
    if (need.has(id) || (n.tags && rail(n.tags))) {
      out.nodes.push({ id, lon: n.lon, lat: n.lat, tags: n.tags });
    }
  }
  const wanted = new Set(job.tracks.map((t) => t.relationId));
  out.relations = data.relations.filter((r) => wanted.has(r.id));
  if (cache) {
    writeFileSync(cache, JSON.stringify(out));
  }
  return out;
}

const osm = await loadOsmExtract();
if (osm.ts !== osmSource.replicationTimestamp) {
  throw new Error(
    `OSM snapshot ${osm.ts} differs from the pack's ${osmSource.replicationTimestamp}.`,
  );
}
const nodes = new Map(osm.nodes.map((n) => [n.id, n]));
const ways = new Map(osm.ways.map((w) => [w.id, w]));
const plane = (id) => {
  const n = nodes.get(id);
  return n ? frame.lonLatToJprcs(n.lon, n.lat) : null;
};

const tileByKey = new Map(manifest.tiles.map((t) => [`${t.tx}_${t.ty}`, t]));
const field = new TerrainField(({ tx, ty }) => {
  const tile = tileByKey.get(`${tx}_${ty}`);
  if (!tile) {
    throw new TerrainFieldError(`Tile ${tx}_${ty} is not in the pack.`);
  }
  return decodeTerrainGrid(new Uint8Array(readFileSync(join(packDir, tile.files.terrain.path))));
});
const groundAt = (e, n) => {
  const { tx, ty } = tileIndexForJprcs(e, n);
  if (!tileByKey.has(`${tx}_${ty}`)) {
    return null;
  }
  try {
    const h = field.heightAt(e, n);
    return Number.isFinite(h) ? h : null;
  } catch (error) {
    if (error instanceof TerrainFieldError) {
      return null;
    }
    throw error;
  }
};

/** Orders a relation's track ways into the longest unbroken node chain that visits both ends. */
function chainRelation(relationId) {
  const relation = osm.relations.find((r) => r.id === relationId);
  if (!relation) {
    throw new Error(`Relation ${relationId} is not in the snapshot.`);
  }
  const chains = [];
  let chain = null;
  const members = relation.members.filter((m) => m.type === 'way' && m.role === '');
  for (const m of members) {
    const way = ways.get(m.ref);
    if (!way) {
      chain = null;
      continue;
    }
    const oneway = { id: m.ref, tags: way.tags };
    let refs = way.refs;
    if (chain) {
      const tail = chain.refs.at(-1);
      if (refs[0] !== tail && refs.at(-1) === tail) {
        refs = [...refs].reverse();
      }
      if (refs[0] === tail) {
        const from = chain.refs.length - 1;
        chain.refs.push(...refs.slice(1));
        chain.spans.push({ ...oneway, from, to: chain.refs.length - 1 });
        continue;
      }
      if (chain.spans.length === 1) {
        const flipped = [...chain.refs].reverse();
        const last = flipped.at(-1);
        const next = refs[0] === last ? refs : refs.at(-1) === last ? [...refs].reverse() : null;
        if (next) {
          chain.refs = [...flipped, ...next.slice(1)];
          chain.spans.push({ ...oneway, from: flipped.length - 1, to: chain.refs.length - 1 });
          continue;
        }
      }
    }
    chain = { refs: [...refs], spans: [{ ...oneway, from: 0, to: refs.length - 1 }] };
    chains.push(chain);
  }
  // A loop line's relation starts and ends at the same stop, possibly inside the area.
  const head = job.closedLoop
    ? chains.find((c) => c !== chain && c.refs[0] === chain?.refs.at(-1))
    : null;
  if (head) {
    const from = chain.refs.length - 1;
    chain.refs.push(...head.refs.slice(1));
    chain.spans.push(...head.spans.map((s) => ({ ...s, from: s.from + from, to: s.to + from })));
    chains.splice(chains.indexOf(head), 1);
  }
  chains.sort((a, b) => b.refs.length - a.refs.length);
  return { chain: chains[0], relation, chainCount: chains.length };
}

const anchorPlane = new Map(
  config.stationHeroAnchors.map((a) => [a.anchorId, frame.lonLatToJprcs(...a.lonLat)]),
);
const corridor = config.railCorridors.find((c) => c.corridorId === job.corridorId);
const elevated = (tags) => tags.bridge !== undefined && tags.bridge !== 'no';

function buildTrack(spec) {
  const { chain, relation, chainCount } = chainRelation(spec.relationId);
  // Ways at the edge of the extract lose their outside nodes: keep the longest known run.
  const all = chain.refs.map((id) => {
    const p = plane(id);
    return p ? { id, ...p } : null;
  });
  let runStart = 0;
  let runEnd = 0;
  for (let i = 0, start = 0; i <= all.length; i += 1) {
    if (i === all.length || all[i] === null) {
      if (i - start > runEnd - runStart) {
        [runStart, runEnd] = [start, i];
      }
      start = i + 1;
    }
  }
  let pts = all.slice(runStart, runEnd);
  let spans = chain.spans
    .map((s) => ({
      ...s,
      from: Math.max(0, s.from - runStart),
      to: Math.min(pts.length - 1, s.to - runStart),
    }))
    .filter((s) => s.from < s.to);
  const nearest = (anchorId) => {
    const a = anchorPlane.get(anchorId);
    let best = 0;
    let bestD = Number.POSITIVE_INFINITY;
    pts.forEach((p, i) => {
      const d = Math.hypot(p.easting - a.easting, p.northing - a.northing);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const first = corridor.anchorSequence[0];
  const last = corridor.anchorSequence.at(-1);
  if (nearest(first) > nearest(last) !== (spec.travel === 'reverse')) {
    pts = pts.reverse();
    const n = pts.length - 1;
    spans = spans.map((s) => ({ ...s, from: n - s.to, to: n - s.from })).reverse();
  }
  // Every member way is one-way in OSM, so the relation itself says which way its trains run.
  const forwardNodes = new Set(pts.map((p, i) => `${pts[i - 1]?.id}>${p.id}`));
  const against = spans.filter((s) => {
    const refs = ways.get(s.id).refs;
    const along = refs.some((ref, i) => i > 0 && forwardNodes.has(`${refs[i - 1]}>${ref}`));
    return s.tags.oneway === 'yes' && !along;
  });
  if (against.length > 0) {
    throw new Error(`${spec.trackId}: ${against.length} ways run against the travel direction.`);
  }
  const chainage = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const d = Math.hypot(
      pts[i].easting - pts[i - 1].easting,
      pts[i].northing - pts[i - 1].northing,
    );
    chainage.push(chainage[i - 1] + d);
  }
  // Keep what the pack's terrain covers, on the stretch that contains both corridor ends.
  const covered = pts.map((p) => groundAt(p.easting, p.northing) !== null);
  let lo = Math.min(nearest(first), nearest(last));
  let hi = Math.max(nearest(first), nearest(last));
  const [startM, endM] = [chainage[lo], chainage[hi]];
  const tailM = job.tailM ?? Number.POSITIVE_INFINITY;
  while (lo > 0 && covered[lo - 1] && startM - chainage[lo - 1] <= tailM) {
    lo -= 1;
  }
  while (hi < pts.length - 1 && covered[hi + 1] && chainage[hi + 1] - endM <= tailM) {
    hi += 1;
  }
  const structures = [];
  for (const s of spans) {
    const from = Math.max(s.from, lo);
    const to = Math.min(s.to, hi);
    if (from < to && elevated(s.tags)) {
      const prev = structures.at(-1);
      const fromM = chainage[from] - chainage[lo];
      const toM = chainage[to] - chainage[lo];
      if (prev && Math.abs(prev.toM - fromM) < 0.5) {
        prev.toM = toM;
        prev.wayIds.push(s.id);
      } else {
        structures.push({ kind: 'bridge', fromM, toM, wayIds: [s.id] });
      }
    }
  }
  const onBridge = (m) => structures.some((s) => m > s.fromM - 0.01 && m < s.toM + 0.01);
  // Rail height: terrain lattice every 10 m at grade; the DEM is bare earth, so a bridge span is
  // the straight line between the ground at its two ends.
  const stations = [];
  const total = chainage[hi] - chainage[lo];
  let seg = lo;
  const at = (m) => {
    const target = m + chainage[lo];
    while (seg < hi - 1 && chainage[seg + 1] < target) {
      seg += 1;
    }
    while (seg > lo && chainage[seg] > target) {
      seg -= 1;
    }
    const t = (target - chainage[seg]) / Math.max(1e-9, chainage[seg + 1] - chainage[seg]);
    return [
      pts[seg].easting + (pts[seg + 1].easting - pts[seg].easting) * t,
      pts[seg].northing + (pts[seg + 1].northing - pts[seg].northing) * t,
    ];
  };
  const marks = new Set([0, total]);
  for (let i = lo; i <= hi; i += 1) {
    marks.add(chainage[i] - chainage[lo]);
  }
  for (let m = 10; m < total; m += 10) {
    marks.add(m);
  }
  for (const m of [...marks].sort((a, b) => a - b)) {
    if (stations.length > 0 && m - stations.at(-1).m < 0.5 && m !== total) {
      continue;
    }
    const [e, n] = at(m);
    stations.push({ m, e, n, ground: groundAt(e, n), h: null });
  }
  // A viaduct stands at its own height over the ground, not on it, bridges or not.
  const grade = stations.filter(
    (s) => (vertical.mode === 'viaduct' || !onBridge(s.m)) && s.ground !== null,
  );
  // The 5 m DEM reads road cuttings and platform edges beside the track: take the running median.
  const window = job.heightMedianWindowM;
  for (const s of grade) {
    const near = grade.filter((g) => Math.abs(g.m - s.m) <= window).map((g) => g.ground);
    near.sort((a, b) => a - b);
    s.h = near[near.length >> 1];
  }
  // Bare earth also drops viaducts that OSM does not tag as bridges. A railway cannot follow such
  // a drop, so the rail stays on the upper envelope of the ground under the maximum grade.
  const envelope = grade.map((s) =>
    Math.max(...grade.map((g) => g.h - Math.abs(g.m - s.m) * job.maxGrade)),
  );
  grade.forEach((s, i) => {
    s.h = envelope[i] + (vertical.mode === 'viaduct' ? vertical.railAboveGroundM : 0);
  });
  for (const s of stations) {
    if (s.h === null) {
      const before = grade.filter((g) => g.m <= s.m).at(-1);
      const after = grade.find((g) => g.m >= s.m);
      const a = before ?? after;
      const b = after ?? before;
      const t = a === b ? 0 : (s.m - a.m) / (b.m - a.m);
      s.h = a.h + (b.h - a.h) * t;
    }
  }
  const stops = [];
  for (const m of relation.members) {
    if (m.type !== 'node' || !m.role.startsWith('stop')) {
      continue;
    }
    const i = pts.findIndex((p, k) => p.id === m.ref && k >= lo && k <= hi);
    if (i >= 0) {
      stops.push({ nodeId: m.ref, chainageM: chainage[i] - chainage[lo], pt: pts[i] });
    }
  }
  return { spec, stations, structures, stops, total, chainCount };
}

const platforms = [];
const tracks =
  vertical.mode === 'underground' ? buildUndergroundTracks() : job.tracks.map(buildTrack);

/** Plan points and stops of one relation, in its own direction of travel. */
function planOf(spec) {
  const { chain, relation, chainCount } = chainRelation(spec.relationId);
  let points = chain.refs
    .map((id) => ({ id, ...plane(id) }))
    .filter((p) => p.easting !== undefined);
  const order = relation.members.filter((m) => m.type === 'node').map((m) => m.ref);
  const at = (id) => points.findIndex((p) => p.id === id);
  const known = order.map(at).filter((i) => i >= 0);
  if (known.length > 1 && known[0] > known.at(-1)) {
    points = points.reverse();
  }
  const stops = {};
  for (const id of order) {
    const p = plane(id);
    if (!p) {
      continue;
    }
    for (const anchorId of corridor.anchorSequence) {
      const a = anchorPlane.get(anchorId);
      const d = Math.hypot(a.easting - p.easting, a.northing - p.northing);
      if (d < (job.stopSearchM ?? 260) && !(stops[anchorId]?.d < d)) {
        stops[anchorId] = { d, id, en: [p.easting, p.northing] };
      }
    }
  }
  return { points: points.map((p) => [p.easting, p.northing]), stops, chainCount };
}

function buildUndergroundTracks() {
  const [a, b] = job.tracks.map(planOf);
  const stops = {};
  for (const id of corridor.anchorSequence) {
    if (!a.stops[id] || !b.stops[id]) {
      throw new Error(`No stop of both relations near ${id}.`);
    }
    stops[id] = { forward: a.stops[id].en, reverse: b.stops[id].en };
  }
  const laid = layUndergroundPair({
    forward: a.points,
    reverse: b.points,
    stops,
    specs: job.platforms,
    tunnel: job.undergroundStyle?.tunnelKind ?? 'box',
    tail: {
      beforeM: job.tailBeforeM ?? job.tailM ?? 400,
      afterM: job.tailAfterM ?? job.tailM ?? 400,
    },
    groundAt,
  });
  for (const s of laid.stations) {
    process.stdout.write(
      `${s.anchorId}: ${s.kind} ${s.widthM} x ${s.lengthM} m, mapped spacing ${s.mappedSpacingM.toFixed(1)} m, ground ${s.groundM?.toFixed(1)} m\n`,
    );
  }
  process.stdout.write(`steepest grade ${(laid.maxGrade * 1000).toFixed(1)} per mille\n`);
  platforms.push(
    ...laid.platforms.map((p, i) => ({
      wayId: -(i + 1),
      kind: p.kind,
      // Only where it differs from the rest of the line.
      ...(p.spec.screenDoors ? { screenDoors: p.spec.screenDoors } : {}),
      ref: p.ref,
      outline: p.outline.map(([e, n]) => [round(e, 2), round(n, 2)]),
      faces: p.faces.map(({ track, ...f }) => ({
        trackId: job.tracks[track].trackId,
        side: f.side,
        fromM: round(f.fromM, 1),
        toM: round(f.toM, 1),
        edgeOffsetM: f.edgeOffsetM,
      })),
    })),
  );
  return job.tracks.map((spec, i) => {
    const { points, cum, ground } = laid.tracks[i];
    const plan = [a, b][i];
    const order = i === 0 ? corridor.anchorSequence : [...corridor.anchorSequence].reverse();
    return {
      spec,
      stations: points.map(([e, n, h], k) => ({ m: cum[k], e, n, h, ground: ground[k] })),
      structures: [],
      stops: order.map((anchorId) => {
        const [easting, northing] = plan.stops[anchorId].en;
        return {
          nodeId: plan.stops[anchorId].id,
          anchorId,
          chainageM: laid.stopM(i, anchorId),
          pt: { easting, northing },
        };
      }),
      total: cum.at(-1),
      chainCount: plan.chainCount,
    };
  });
}

function distanceToTrack(track, e, n) {
  let best = { d: Number.POSITIVE_INFINITY, m: 0 };
  for (let i = 1; i < track.stations.length; i += 1) {
    const a = track.stations[i - 1];
    const b = track.stations[i];
    const l2 = (b.e - a.e) ** 2 + (b.n - a.n) ** 2;
    const t = Math.max(0, Math.min(1, ((e - a.e) * (b.e - a.e) + (n - a.n) * (b.n - a.n)) / l2));
    const pe = a.e + (b.e - a.e) * t;
    const pn = a.n + (b.n - a.n) * t;
    const d = Math.hypot(e - pe, n - pn);
    if (d < best.d) {
      const side = Math.sign((b.e - a.e) * (n - pn) - (b.n - a.n) * (e - pe));
      best = { d, m: a.m + (b.m - a.m) * t, side };
    }
  }
  return best;
}

/** Platform faces: OSM platform outlines whose edge runs beside a track (offset and extent). */
for (const w of vertical.mode === 'underground' ? [] : osm.ways) {
  const platform = w.tags.railway === 'platform' || w.tags.public_transport === 'platform';
  if (!platform || w.refs.length < 4 || w.tags.highway === 'bus_stop' || w.tags.bus === 'yes') {
    continue;
  }
  const ring = w.refs.map(plane);
  if (ring.some((p) => p === null)) {
    continue;
  }
  const dense = [];
  for (let i = 1; i < ring.length; i += 1) {
    const n = Math.max(
      1,
      Math.ceil(
        Math.hypot(ring[i].easting - ring[i - 1].easting, ring[i].northing - ring[i - 1].northing) /
          4,
      ),
    );
    for (let k = 0; k < n; k += 1) {
      dense.push([
        ring[i - 1].easting + ((ring[i].easting - ring[i - 1].easting) * k) / n,
        ring[i - 1].northing + ((ring[i].northing - ring[i - 1].northing) * k) / n,
      ]);
    }
  }
  const faces = [];
  for (const track of tracks) {
    const near = dense
      .map(([e, n]) => distanceToTrack(track, e, n))
      .filter((r) => r.d < job.platformFaceMaxM);
    const span =
      near.length > 0 ? Math.max(...near.map((r) => r.m)) - Math.min(...near.map((r) => r.m)) : 0;
    if (span < job.platformMinLengthM) {
      continue;
    }
    const sorted = near.map((r) => r.d).sort((a, b) => a - b);
    const sideSum = near.reduce((s, r) => s + r.side, 0);
    faces.push({
      trackId: track.spec.trackId,
      side: sideSum > 0 ? 'left' : 'right',
      fromM: round(Math.min(...near.map((r) => r.m)), 1),
      toM: round(Math.max(...near.map((r) => r.m)), 1),
      edgeOffsetM: round(sorted[sorted.length >> 1], 2),
    });
  }
  if (faces.length > 0) {
    platforms.push({
      wayId: w.id,
      ref: w.tags.ref ?? null,
      outline: ring.map((p) => [round(p.easting, 2), round(p.northing, 2)]),
      faces,
    });
  }
}

const doc = {
  schema: 'senkiro.rail-alignment/1',
  cityId: job.cityId,
  epsg: config.epsgZone,
  corridorId: job.corridorId,
  ...(job.platformEnvironment ? { platformEnvironment: job.platformEnvironment } : {}),
  ...(job.undergroundStyle ? { undergroundStyle: job.undergroundStyle } : {}),
  provenance: {
    osmSnapshot: osm.ts,
    osmUrl: osmSource.resolvedUrl,
    attributionIds: job.attributionIds,
    notes: job.notes,
  },
  tracks: tracks.map((t) => ({
    trackId: t.spec.trackId,
    name: t.spec.name,
    relationId: t.spec.relationId,
    lengthM: round(t.total, 2),
    points: t.stations.map((s) => [round(s.e, 2), round(s.n, 2), round(s.h, 2)]),
    groundM: t.stations.map((s) => round(s.ground ?? s.h, 2)),
    service: t.spec.service,
    maxFillM: round(Math.max(...t.stations.map((s) => s.h - (s.ground ?? s.h))), 1),
    structures: t.structures.map((s) => ({
      kind: s.kind,
      fromM: round(s.fromM, 1),
      toM: round(s.toM, 1),
      sourceId: `osm:way/${s.wayIds.join('+')}`,
    })),
    stops: t.stops.map((s) => {
      const near = [...anchorPlane].map(([id, a]) => [
        id,
        Math.hypot(a.easting - s.pt.easting, a.northing - s.pt.northing),
      ]);
      near.sort((a, b) => a[1] - b[1]);
      const [anchorId, anchorM] = s.anchorId ? near.find(([id]) => id === s.anchorId) : near[0];
      return {
        anchorId,
        osmNodeId: s.nodeId,
        trackRef: nodes.get(s.nodeId)?.tags?.local_ref ?? t.spec.trackRefs?.[anchorId] ?? null,
        stationCode: job.stationCodes?.[anchorId] ?? nodes.get(s.nodeId)?.tags?.ref ?? null,
        chainageM: round(s.chainageM, 1),
        anchorDistanceM: round(anchorM, 1),
      };
    }),
  })),
  platforms,
  ...(job.stationHalls ? { stationHalls: job.stationHalls } : {}),
  ...(job.stationSignage ? { stationSignage: job.stationSignage } : {}),
};
const outPath = resolve(here, '..', 'rail-alignments', `${job.outputId ?? job.cityId}.json`);
const pointsInline = JSON.stringify(doc, null, 2)
  .replace(/"groundM": \[[^\]]+\]/g, (m) => m.replace(/\s+/g, ' '))
  .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s+\]/g, (_, a, b, c) =>
    c === undefined ? `[${a}, ${b}]` : `[${a}, ${b}, ${c}]`,
  );
writeFileSync(outPath, `${pointsInline}\n`);
const report = (...parts) => process.stdout.write(`${parts.map(String).join(' ')}\n`);
for (const t of doc.tracks) {
  const hs = t.points.map((p) => p[2]);
  report(
    t.trackId,
    `${t.lengthM} m`,
    `h ${Math.min(...hs)}..${Math.max(...hs)} fill ${t.maxFillM}`,
    JSON.stringify(t.structures.map((s) => [s.fromM, s.toM])),
    JSON.stringify(t.stops),
  );
}
report('chains', JSON.stringify(tracks.map((t) => t.chainCount)));
for (const p of doc.platforms) {
  report('platform', p.wayId, p.ref, JSON.stringify(p.faces));
}
