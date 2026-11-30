import type { StationHubDataset } from '@senkiro/contracts';
import { OrthographicCamera } from 'three';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import { homePose, sceneExtent } from '../src/scene/camera.ts';
import {
  boxHitsPolygon,
  crossedLength,
  type FloorMark,
  type FloorSlot,
  floorColumn,
  leaderHitsPolygon,
  leaderStart,
  leadersTouch,
  slabOutlines,
} from '../src/scene/floorColumn.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildLabelCandidates } from '../src/scene/labelModel.ts';

function expectOrder(slots: readonly FloorSlot[], height: number) {
  const ordinals = slots.map(({ ordinal }) => ordinal);
  expect(ordinals).toEqual(ordinals.toSorted((a, b) => b - a));
  for (const [i, slot] of slots.entries()) {
    const next = slots[i + 1];
    if (next) {
      // Strictly top to bottom, without overlap.
      expect(slot.y + slot.height).toBeLessThan(next.y);
    }
    expect(slot.y).toBeGreaterThanOrEqual(0);
    expect(slot.y + slot.height).toBeLessThanOrEqual(height);
  }
}

/** Badges sitting on a slab, leaders through a slab, and leaders running into each other. */
function clashes(slots: readonly FloorSlot[], marks: readonly FloorMark[]) {
  const slabs = marks.flatMap(({ slabs }) => slabs ?? []);
  const wires = slots.flatMap((slot) =>
    slot.leader ? [[leaderStart(slot, slot.anchor), slot.anchor] as const] : [],
  );
  return {
    // Badges over another floor's slab (sitting on the floor's own slab only labels it).
    covered: slots.filter((slot) =>
      marks.some(
        (mark) =>
          mark.key !== slot.key && (mark.slabs ?? []).some((slab) => boxHitsPolygon(slot, slab)),
      ),
    ).length,
    longest: Math.max(0, ...wires.map(([from, to]) => Math.hypot(to.x - from.x, to.y - from.y))),
    overModel: Math.max(0, ...wires.map(([from, to]) => crossedLength(from, to, slabs))),
    crossing: wires.filter(([from, to]) => slabs.some((slab) => leaderHitsPolygon(from, to, slab)))
      .length,
    tangled: wires.filter((a, i) => wires.slice(i + 1).some((b) => leadersTouch(a, b, 4))).length,
  };
}

const square = (x: number, y: number, size: number) => [
  { x, y },
  { x: x + size, y },
  { x, y: y + size },
  { x: x + size, y: y + size },
];

describe('floor badges', () => {
  it('orders badges by floor whatever the corners project to', () => {
    const marks = [
      { key: '1F', ordinal: 0, corners: [{ x: 120, y: 80 }], width: 30, height: 20 },
      { key: '3F', ordinal: 2, corners: [{ x: 300, y: 300 }], width: 30, height: 20 },
      { key: 'B1F', ordinal: -1, corners: [{ x: 90, y: 40 }], width: 36, height: 20 },
      { key: '2F', ordinal: 1, corners: [{ x: 200, y: 500 }], width: 30, height: 20 },
      { key: 'gone', ordinal: 5, corners: [{ x: -10, y: 40 }], width: 30, height: 20 },
    ];
    const slots = floorColumn(marks, { width: 800, height: 600 });
    expect(slots.map(({ key }) => key)).toEqual(['3F', '2F', '1F', 'B1F']);
    expectOrder(slots, 600);
    expect(slots.some(({ leader }) => leader)).toBe(true);
  });

  it('puts a badge beside its own floor instead of drawing a leader across another', () => {
    // 3F sits far right; 2F is a wide slab between the left margin and 3F.
    const upper = square(600, 100, 80);
    const wide = [
      { x: 60, y: 200 },
      { x: 700, y: 200 },
      { x: 60, y: 260 },
      { x: 700, y: 260 },
    ];
    const marks: FloorMark[] = [
      { key: '3F', ordinal: 2, corners: upper, slabs: slabOutlines(upper), width: 30, height: 18 },
      { key: '2F', ordinal: 1, corners: wide, slabs: slabOutlines(wide), width: 30, height: 18 },
    ];
    const slots = floorColumn(marks, { width: 800, height: 600 });
    expectOrder(slots, 600);
    expect(clashes(slots, marks)).toMatchObject({
      covered: 0,
      crossing: 0,
      tangled: 0,
      overModel: 0,
    });
    const third = slots.find(({ key }) => key === '3F');
    // Next to the 3F slab, not in a column at the far left.
    expect(third?.x).toBeGreaterThan(500);
    expect(
      third ? Math.hypot(third.anchor.x - third.x, third.anchor.y - third.y) : Infinity,
    ).toBeLessThan(80);
  });

  const hubs: [string, StationHubDataset][] = [
    ['kyoto', kyotoHubDataset],
    ['umeda', umedaHubDataset],
    ['shinjuku', shinjukuHubDataset],
  ];
  const cases = hubs.flatMap(([name, dataset]) =>
    [true, false].map(
      (exploded) => [`${name} ${exploded ? 'exploded' : 'stacked'}`, dataset, exploded] as const,
    ),
  );
  it.each(cases)(
    '%s: every floor has a badge, in order, clear of the model',
    (_, dataset, exploded) => {
      const width = 1200;
      const height = 750;
      const aspect = width / height;
      const { anchors } = buildStationInstances(dataset, null, exploded);
      const pose = homePose(dataset, { activeLevel: null, exploded }, aspect);
      const camera = new OrthographicCamera(
        (-pose.span * aspect) / 2,
        (pose.span * aspect) / 2,
        pose.span / 2,
        -pose.span / 2,
        0.1,
        5000,
      );
      camera.position.copy(pose.target).addScaledVector(pose.direction, 1000);
      camera.lookAt(pose.target);
      camera.zoom = pose.zoom;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const project = (v: {
        clone(): { project(c: OrthographicCamera): { x: number; y: number } };
      }) => {
        const p = v.clone().project(camera);
        return { x: (p.x * 0.5 + 0.5) * width, y: (-p.y * 0.5 + 0.5) * height };
      };
      const marks: FloorMark[] = buildLabelCandidates(
        dataset,
        { anchors, tier: 0, selection: null, currentLink: null, endpoints: [null, null] },
        'zh-CN',
      ).flatMap(({ key, floor }) => {
        if (!floor) {
          return [];
        }
        const corners = floor.corners.map(project);
        return [
          {
            key,
            ordinal: floor.ordinal,
            corners,
            slabs: slabOutlines(corners),
            width: 34,
            height: 20,
          },
        ];
      });
      const slots = floorColumn(marks, { width, height }, 8, 6, 40);
      expect(slots.length).toBe(new Set(marks.map(({ ordinal }) => ordinal)).size);
      expect(slots.length).toBe(new Set(dataset.levels.map(({ ordinal }) => ordinal)).size);
      expectOrder(slots, height);
      const clash = clashes(slots, marks);
      // No badge on the model, no leaders running together, short leaders (the single column
      // drew Shinjuku leaders of ~450 px across the model). Kyoto's 3F, the top of the stack, is
      // ringed by lower floors on screen, so its short leader may graze them by a few px.
      expect(clash).toMatchObject({ covered: 0, tangled: 0 });
      // A compact stack packs floors on top of each other, so badges kept in floor order can sit
      // further from their slab there (Shinjuku B7F, ~117 px down the model's right edge).
      expect(clash.longest).toBeLessThanOrEqual(exploded ? 60 : 120);
      expect(clash.overModel).toBeLessThanOrEqual(40);
      if (dataset !== kyotoHubDataset) {
        // At most a corner graze where a leader meets its own slab end.
        expect(clash.overModel, JSON.stringify(clash)).toBeLessThanOrEqual(6);
      }
      expect(sceneExtent(dataset, { activeLevel: null, exploded }).length).toBeGreaterThan(0);
    },
  );
});
