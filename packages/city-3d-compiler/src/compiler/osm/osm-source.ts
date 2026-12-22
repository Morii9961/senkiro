/**
 * Loads OSM data for the pack area from every `CityPackConfig.osmSources` entry: Geofabrik PBF
 * extracts (resolved to their dated snapshot URL for provenance) or an Overpass API endpoint.
 */

import type { OsmSource } from '@senkiro/city-3d-core';
import type { CompileContext } from '../context.ts';
import { fetchInChunks } from '../sources/fetcher.ts';
import type { LonLatBox } from '../sources/geo-grids.ts';
import { type OsmData, readOsmPbf, readOverpassJson } from './osm-pbf.ts';

export interface OsmProvenance {
  readonly sourceId: string;
  readonly kind: OsmSource['kind'];
  readonly url: string;
  readonly resolvedUrl: string;
  readonly bytes: number;
  readonly replicationTimestamp: string | null;
  readonly attributionId: string;
  readonly nodes: number;
  readonly ways: number;
  readonly relations: number;
}

export function overpassQuery(box: LonLatBox): string {
  const b = `${box.south},${box.west},${box.north},${box.east}`;
  return `[out:json][timeout:180];(way[highway](${b});way[railway](${b});way[waterway](${b});way[natural=water](${b});way[landuse~"^(reservoir|basin)$"](${b});way[barrier=kerb](${b});way[building=roof](${b});way[man_made=canopy](${b});relation[type=multipolygon][natural=water](${b});relation[type=multipolygon][highway=pedestrian](${b});node[natural=tree](${b});node[highway~"^(street_lamp|crossing|bus_stop)$"](${b});node[amenity~"^(bench|vending_machine|waste_basket|post_box|telephone|bicycle_parking)$"](${b});node[emergency=fire_hydrant](${b}););out body;>;out skel qt;`;
}

export async function loadOsm(
  ctx: CompileContext,
  box: LonLatBox,
): Promise<{ data: OsmData; provenance: OsmProvenance[] }> {
  const merged: OsmData = {
    nodes: new Map(),
    ways: new Map(),
    relations: [],
    replicationTimestamp: null,
  };
  const provenance: OsmProvenance[] = [];
  const relationIds = new Set<number>();
  for (const source of ctx.config.osmSources) {
    let data: OsmData;
    let resolvedUrl: string;
    let bytes: number;
    if (source.kind === 'geofabrik-pbf') {
      resolvedUrl = await ctx.fetcher.resolve(source.url);
      ctx.log(`  OSM ${resolvedUrl}`);
      const pbf = await fetchInChunks(ctx.fetcher, resolvedUrl);
      bytes = pbf.length;
      data = readOsmPbf(pbf, box);
    } else {
      resolvedUrl = `${source.url}?data=${encodeURIComponent(overpassQuery(box))}`;
      const json = await ctx.fetcher.fetch(resolvedUrl);
      bytes = json.length;
      data = readOverpassJson(new TextDecoder().decode(json));
    }
    for (const [id, n] of data.nodes) {
      merged.nodes.set(id, n);
    }
    for (const [id, w] of data.ways) {
      merged.ways.set(id, w);
    }
    for (const r of data.relations) {
      if (!relationIds.has(r.id)) {
        relationIds.add(r.id);
        merged.relations.push(r);
      }
    }
    provenance.push({
      sourceId: source.id,
      kind: source.kind,
      url: source.url,
      resolvedUrl,
      bytes,
      replicationTimestamp: data.replicationTimestamp,
      attributionId: source.attributionId,
      nodes: data.nodes.size,
      ways: data.ways.size,
      relations: data.relations.length,
    });
  }
  return { data: merged, provenance };
}
