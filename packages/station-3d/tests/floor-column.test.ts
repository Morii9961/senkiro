import type { StationHubDataset } from '@senkiro/contracts';
import { OrthographicCamera } from 'three';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import { homePose, sceneExtent } from '../src/scene/camera.ts';
import { type FloorSlot, floorColumn } from '../src/scene/floorColumn.ts';
import { buildStationInstances } from '../src/scene/geometry.ts';
import { buildLabelCandidates } from '../src/scene/labelModel.ts';

function expectColumn(slots: readonly FloorSlot[], height: number) {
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
  // One column: every badge shares the right edge.
  expect(new Set(slots.map(({ x, width }) => Math.round(x + width))).size).toBe(1);
}

describe('floor badge column', () => {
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
    expectColumn(slots, 600);
    // Left of the model, tied to it by leaders where it sits apart.
    expect(Math.max(...slots.map(({ x, width }) => x + width))).toBeLessThanOrEqual(90);
    expect(slots.some(({ leader }) => leader)).toBe(true);
  });

  const hubs: [string, StationHubDataset][] = [
    ['kyoto', kyotoHubDataset],
    ['umeda', umedaHubDataset],
    ['shinjuku', shinjukuHubDataset],
  ];
  const cases = hubs.flatMap(([name, dataset]) =>
    [true, false].map((exploded) => [name, dataset, exploded] as const),
  );
  it.each(cases)('%s (exploded %s): home badges follow floor order', (_, dataset, exploded) => {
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
    const floors = buildLabelCandidates(
      dataset,
      { anchors, tier: 0, selection: null, currentLink: null, endpoints: [null, null] },
      'zh-CN',
    ).flatMap(({ key, floor }) =>
      floor
        ? [
            {
              key,
              ordinal: floor.ordinal,
              corners: floor.corners.map(project),
              width: 34,
              height: 20,
            },
          ]
        : [],
    );
    const slots = floorColumn(floors, { width, height });
    expect(slots.length).toBe(new Set(floors.map(({ ordinal }) => ordinal)).size);
    expectColumn(slots, height);
    expect(sceneExtent(dataset, { activeLevel: null, exploded }).length).toBeGreaterThan(0);
  });
});
