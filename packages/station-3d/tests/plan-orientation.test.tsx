// @vitest-environment jsdom
import type { PlatformSide, StationHubDataset } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { kyotoHubDataset } from '../../data-stations/src/kyoto.ts';
import { shinjukuHubDataset } from '../../data-stations/src/shinjuku.ts';
import { umedaHubDataset } from '../../data-stations/src/umeda.ts';
import {
  floorLayout,
  floorsTopDown,
  fromSheet,
  northVector,
  planTurn,
  StationPlan2D,
  toSheet,
  turnedRect,
} from '../src/index.ts';
import { homeDirection } from '../src/scene/camera.ts';
import { render } from './render.tsx';

const UP = { x: 0, y: -1 };
const LEFT = { x: -1, y: 0 };
const WIDE = { x0: 0, x1: 100, z0: 0, z1: 20 };
const TALL = { x0: 0, x1: 20, z0: 0, z1: 100 };

describe('quarter turn of a plan', () => {
  it.each([
    // [planNorth, main block, expected north on the sheet]
    ['x-', WIDE, LEFT],
    ['x+', WIDE, LEFT],
    ['z-', WIDE, UP],
    ['z+', WIDE, UP],
    ['x-', TALL, UP],
    ['x+', TALL, UP],
    ['z-', TALL, LEFT],
    ['z+', TALL, LEFT],
  ] as const)('north %s with a %o main block points %o', (side, extent, expected) => {
    const turn = planTurn(extent, side);
    expect(northVector(turn, side)).toEqual(expected);
    // The main block always lies horizontally on the sheet.
    const sheet = turnedRect(turn, extent);
    expect(sheet.x1 - sheet.x0).toBeGreaterThanOrEqual(sheet.z1 - sheet.z0);
  });

  it('keeps the old quarter turn when north is unknown', () => {
    expect(planTurn(WIDE, null)).toBe(0);
    expect(planTurn(TALL, null)).toBe(1);
    expect(northVector(1, null)).toBeNull();
  });

  it('turns points and rectangles consistently and back', () => {
    const r = { x0: 2, x1: 7, z0: -3, z1: 1 };
    for (const turn of [0, 1, 2, 3] as const) {
      const corners = [toSheet(turn, { x: r.x0, z: r.z0 }), toSheet(turn, { x: r.x1, z: r.z1 })];
      const sheet = turnedRect(turn, r);
      expect(Math.min(...corners.map(({ x }) => x))).toBe(sheet.x0);
      expect(Math.max(...corners.map(({ y }) => y))).toBe(sheet.z1);
      const back = fromSheet(turn, toSheet(turn, { x: 3, z: -5 }));
      expect(back).toEqual({ x: 3, z: -5 });
    }
  });
});

const HUBS: [string, StationHubDataset][] = [
  ['kyoto', kyotoHubDataset],
  ['umeda', umedaHubDataset],
  ['shinjuku', shinjukuHubDataset],
];

describe('north of every real floor', () => {
  it.each(HUBS)('%s: every floor plan has north up or left', (_hub, dataset) => {
    const planNorth: PlatformSide | null = dataset.planNorth ?? null;
    expect(planNorth).not.toBeNull();
    for (const ordinal of floorsTopDown(dataset.levels)) {
      const north = northVector(floorLayout(dataset, ordinal, planNorth).turn, planNorth);
      expect([UP, LEFT], `floor ${ordinal}`).toContainEqual(north);
    }
  });

  it('draws the Kyoto B2F and Umeda 3F compasses up or left, not right', () => {
    const cases: [StationHubDataset, number][] = [
      [kyotoHubDataset, -2],
      [umedaHubDataset, 3],
    ];
    for (const [dataset, floor] of cases) {
      const view = render(
        <StationPlan2D
          dataset={dataset}
          locale="zh-CN"
          theme="light"
          activeFloor={floor}
          selectedId={null}
        />,
      );
      const arrows = [...view.container.querySelectorAll('[data-panel-north="known"] > span')];
      expect(arrows.length).toBeGreaterThan(0);
      for (const arrow of arrows) {
        expect(['rotate(0deg)', 'rotate(-90deg)']).toContain(
          (arrow as HTMLElement).style.transform,
        );
      }
      view.unmount();
    }
  });

  it('keeps the 3D home compass of Kyoto up and Shinjuku left', () => {
    expect(homeDirection(kyotoHubDataset).north).toBe('up');
    expect(homeDirection(shinjukuHubDataset).north).toBe('left');
  });
});
