/** The plain list of 3D corridors against the data that the worlds are built from. */
// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { getBuiltinCityPack } from '@senkiro/city-3d-core';
import { parseRailAlignment, type RailAlignment } from '@senkiro/world-3d-runtime';
import { describe, expect, it } from 'vitest';
import {
  findStationPlatform,
  HUB_WORLD_BRIDGES,
  isTokyoSandboxCorridor,
} from '../../src/features/rail-3d/coverage.ts';
import {
  getWorldCorridor,
  WORLD_CORRIDORS,
  type WorldCorridor,
} from '../../src/features/rail-3d/world-corridors.ts';
import { riddenSegments } from '../../src/modules/rail-3d/ridden-segments.ts';
import { kansaiAtlasBundle } from '../../src/slots/adapters/atlas-kansai.ts';
import { kantoPreviewAtlasBundle } from '../../src/slots/adapters/atlas-kanto.ts';
import { loadHubDataset } from '../../src/slots/adapters/station-explorer.tsx';

const require = createRequire(import.meta.url);
const alignmentOf = ({ corridor, cityId }: WorldCorridor): RailAlignment => {
  const id = isTokyoSandboxCorridor(corridor) ? cityId : corridor;
  const file = require.resolve(`@senkiro/world-3d-runtime/rail-alignments/${id}.json`);
  return parseRailAlignment(JSON.parse(readFileSync(file, 'utf8')), getBuiltinCityPack(cityId));
};
const cases = WORLD_CORRIDORS.map((world) => [world.corridor, world] as const);
const ATLAS = { kansai: kansaiAtlasBundle, kanto: kantoPreviewAtlasBundle };

describe('world corridors', () => {
  it('has one entry per corridor and none for anything else', () => {
    expect(new Set(WORLD_CORRIDORS.map((c) => c.corridor)).size).toBe(WORLD_CORRIDORS.length);
    expect(getWorldCorridor('no-such-corridor')).toBeNull();
    expect(getWorldCorridor(undefined)).toBeNull();
  });

  it.each(cases)('%s says what its alignment says', (_id, world) => {
    const alignment = alignmentOf(world);
    const [track] = alignment.tracks;
    expect(alignment.cityId).toBe(world.cityId);
    expect(alignment.platformEnvironment ?? 'elevated').toBe(world.platforms);
    expect(track?.service.fleetPack !== null).toBe(world.train);
    const stops = track?.stops.map((s) => s.anchorId) ?? [];
    expect(stops).toContain(world.startAnchorId);
    for (const anchorId of stops) {
      expect(getBuiltinCityPack(world.cityId).stationHeroAnchors.map((a) => a.anchorId)).toContain(
        anchorId,
      );
    }
  });

  it.each(cases)('%s lights rides of a line that is on the regional map', (_id, world) => {
    if (world.ridesOf === null) {
      return;
    }
    const { region, lineId } = world.ridesOf;
    const { segments } = ATLAS[region].trackGraph;
    const called = new Set(alignmentOf(world).tracks[0]?.stops.map((s) => s.anchorId));
    const lit = riddenSegments(
      segments.map((s) => ({ segmentId: s.id, direction: 'forward' })),
      segments,
      getBuiltinCityPack(world.cityId).stationHeroAnchors.filter((a) => called.has(a.anchorId)),
      lineId,
    );
    // Every stretch between two neighbouring stops of the corridor, and nothing past its ends.
    expect(lit).toHaveLength(world.corridor === 'osaka-loop-line' ? 19 : called.size - 1);
  });
});

describe('platforms that open onto a corridor', () => {
  it.each(Object.entries(HUB_WORLD_BRIDGES))('%s names real platforms', async (hub, bridge) => {
    const world = getWorldCorridor(bridge.corridor) as WorldCorridor;
    const stops = alignmentOf(world).tracks.flatMap((t) => t.stops.map((s) => s.anchorId));
    const places = new Map(
      ((await loadHubDataset(bridge.hub))?.places ?? []).map((p) => [p.id, p]),
    );
    expect(bridge.sceneVersion).toBe(world.sceneVersion);
    for (const { placeId, anchorId } of bridge.platforms) {
      expect(places.get(placeId)?.kind, `${hub} ${placeId}`).toBe('platform');
      expect(stops, placeId).toContain(anchorId);
      expect(findStationPlatform(bridge.corridor, anchorId)?.bridge.hub).toBe(hub);
    }
    expect(findStationPlatform(bridge.corridor, 'nowhere')).toBeNull();
  });
});
