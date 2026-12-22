/**
 * Serves the tile pack on this computer with byte ranges, and a map page to look at it.
 * `preview-pack.ts [folder] [port]`; stops with Ctrl+C.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { log, REPO_ROOT } from './lib/archives.ts';
import { PACK_DIR, PACK_FILES, packProblems } from './lib/pack.ts';
import { startRangeServer } from './lib/range-server.ts';

const [dirArg, portArg] = process.argv.slice(2);
const dir = path.resolve(dirArg ?? PACK_DIR);
const problems = packProblems(dir);
if (problems.length > 0) {
  throw new Error(`Pack ${dir}:\n${problems.join('\n')}`);
}
// MapLibre comes from the web app's own install; nothing is loaded from the network.
const web = createRequire(path.join(REPO_ROOT, 'apps', 'web', 'package.json'));
const own = createRequire(import.meta.url);
const maplibre = path.dirname(web.resolve('maplibre-gl'));
const pmtiles = path.resolve(path.dirname(own.resolve('pmtiles')), '..', 'pmtiles.js');

const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>SENKIRO 全国瓦片预览</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/vendor/maplibre-gl.css">
<style>html,body,#map{margin:0;height:100%}#info{position:absolute;z-index:1;left:12px;top:12px;
background:#fff;padding:8px 12px;font:13px/1.5 sans-serif;max-width:320px;white-space:pre-line}</style>
</head><body><div id="info">点选车站、线路或市区町村查看属性</div><div id="map"></div>
<script src="/vendor/maplibre-gl.js"></script><script src="/vendor/pmtiles.js"></script><script>
maplibregl.addProtocol('pmtiles', new pmtiles.Protocol().tile);
const source = (file) => ({ type: 'vector', url: 'pmtiles://' + location.origin + '/' + file });
const colors = ['match', ['get', 't'], 1, '#1f4e9e', 2, '#2b7a4b', 3, '#b0552a', 4, '#7a3f8f', 5, '#a08020', '#666'];
const text = { 'text-font': ['sans-serif'], 'text-size': 11 };
const map = window.map = new maplibregl.Map({ container: 'map', hash: true, center: [137, 37], zoom: 5,
  localIdeographFontFamily: 'sans-serif',
  style: { version: 8, sources: { rail: source('${PACK_FILES.rail}'), muni: source('${PACK_FILES.municipalities}') },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#dfe7ec' } },
      { id: 'muni', type: 'fill', source: 'muni', 'source-layer': 'municipalities', paint: { 'fill-color': '#fbfaf6', 'fill-antialias': false } },
      { id: 'muni-line', type: 'line', source: 'muni', 'source-layer': 'municipalities', paint: { 'line-color': '#b9b4a6', 'line-width': 0.6 } },
      { id: 'rail', type: 'line', source: 'rail', 'source-layer': 'rail', paint: { 'line-color': colors, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.7, 12, 2.2] } },
      { id: 'platforms', type: 'line', source: 'rail', 'source-layer': 'platforms', paint: { 'line-color': '#222', 'line-width': 5, 'line-opacity': 0.35 } },
      { id: 'stations', type: 'circle', source: 'rail', 'source-layer': 'stations', minzoom: 8, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 13, 5], 'circle-color': '#fff', 'circle-stroke-color': colors, 'circle-stroke-width': 1.4 } },
    ] } });
map.addControl(new maplibregl.NavigationControl());
map.on('click', (e) => { const f = map.queryRenderedFeatures(e.point);
  document.getElementById('info').textContent = f.map((x) => x.layer.id + ' ' + JSON.stringify(x.properties)).join('\\n') || '—'; });
</script></body></html>`;

const { url } = await startRangeServer(
  {
    root: dir,
    extra: {
      '/': { html },
      '/vendor/maplibre-gl.js': path.join(maplibre, 'maplibre-gl.js'),
      '/vendor/maplibre-gl.css': path.join(maplibre, 'maplibre-gl.css'),
      '/vendor/pmtiles.js': pmtiles,
    },
  },
  Number(portArg ?? process.env.PORT ?? 4630),
);
log(`[preview] ${url}/ serves ${dir}`);
