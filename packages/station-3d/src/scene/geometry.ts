import type { StationHubDataset } from '@senkiro/contracts';
import { Vector3 } from 'three';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { joinsFloors, linkPorts, passageSpans } from '../planGeometry.ts';
import { brushes, deckTop, type StationInstance } from './arch/context.ts';
import { platformFittings } from './arch/fittings.ts';
import { gates } from './arch/gates.ts';
import { ramp, walkway } from './arch/passages.ts';
import { platforms } from './arch/platforms.ts';
import { entrance, slabs } from './arch/slabs.ts';
import { vertical, verticalCuts } from './arch/vertical.ts';
import { walls } from './arch/walls.ts';
import { displayScale, displayY } from './camera.ts';
import type { Point3 } from './shape.ts';

export type { SceneLayer, StationInstance } from './arch/context.ts';

/** The architectural rules draw a schematic. They don't describe surveyed fixtures. */
export function buildStationInstances(
  dataset: StationHubDataset,
  active: number | ReadonlySet<number> | null,
  exploded: boolean,
) {
  const instances: StationInstance[] = [];
  const anchors = new Map<StationSelectionId, Vector3>();
  const levels = new Map(dataset.levels.map((level) => [level.id, level]));
  const places = new Map(dataset.places.map((place) => [place.id, place]));
  const scale = displayScale(dataset);
  const ctx = {
    dataset,
    places,
    elevation: (place: (typeof dataset.places)[number]) =>
      displayY(levels.get(place.levelId), dataset, exploded && active === null, scale),
    floorOf: (id: (typeof dataset.levels)[number]['id']) => levels.get(id)?.ordinal,
  };
  const visible = (place: (typeof dataset.places)[number]) => {
    const level = levels.get(place.levelId);
    return (
      active === null ||
      (level !== undefined &&
        (typeof active === 'number' ? level.ordinal === active : active.has(level.ordinal)))
    );
  };
  const slopes = (link: (typeof dataset.links)[number]) => joinsFloors(link, places, ctx.floorOf);
  const cuts = verticalCuts(ctx);

  for (const place of dataset.places) {
    if (!visible(place)) {
      continue;
    }
    const base = ctx.elevation(place);
    const top = base + deckTop(place);
    anchors.set(place.id, new Vector3(place.anchor.x, top, place.anchor.z));
    const draw = brushes(instances, place.id);
    if (place.kind === 'entrance') {
      entrance(draw, place, top);
    } else if (place.kind !== 'landing') {
      slabs(draw, place, base, cuts.get(place.levelId) ?? []);
      if (place.kind === 'platform') {
        platforms(draw, place, base, top);
        platformFittings(draw, place, top, ctx);
      } else if (place.fareZone !== 'roadway') {
        walls(draw, place, top, ctx);
      }
    }
  }
  // Same-floor passages between places that do not touch: schematic walkways.
  for (const span of passageSpans(dataset.links, places, (id) => levels.get(id)?.ordinal)) {
    if (!visible(span.from) || !visible(span.to)) {
      continue;
    }
    const start: Point3 = [
      span.start.x,
      ctx.elevation(span.from) + deckTop(span.from),
      span.start.z,
    ];
    const end: Point3 = [span.end.x, ctx.elevation(span.to) + deckTop(span.to), span.end.z];
    anchors.set(
      span.link.id,
      new Vector3((start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2),
    );
    const underground = (levels.get(span.from.levelId)?.elevation ?? 0) < 0;
    walkway(brushes(instances, span.link.id), span, start, end, underground);
  }
  for (const link of dataset.links) {
    const a = places.get(link.fromPlaceId);
    const b = places.get(link.toPlaceId);
    if (!a || !b || (!visible(a) && !visible(b)) || (link.kind === 'passage' && !slopes(link))) {
      continue;
    }
    const [entry, exit] = linkPorts(link, a, b);
    const start: Point3 = [entry.x, ctx.elevation(a) + deckTop(a), entry.z];
    const end: Point3 = [exit.x, ctx.elevation(b) + deckTop(b), exit.z];
    const both = visible(a) && visible(b);
    const shown = visible(a) ? start : end;
    const center: Point3 = both
      ? [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2]
      : shown;
    anchors.set(link.id, new Vector3(...center));
    const draw = brushes(instances, link.id);
    if (link.kind === 'gate') {
      gates(draw, link, a, b, center);
    } else if (link.kind === 'passage') {
      ramp(draw, link, a.fareZone, start, end, both, shown);
    } else {
      vertical(draw, link.kind, start, end, center, both, shown);
    }
  }
  return { instances, anchors };
}
