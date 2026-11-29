import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  kyotoHubDataset,
  shinjukuHubDataset,
  umedaHubDataset,
} from '../../data-stations/src/index.ts';
import {
  displayScale,
  displayY,
  homeDirection,
  homePose,
  projectedShare,
  refitPose,
  sceneExtent,
  storeySeparation,
} from '../src/scene/camera.ts';
import { presentationOf } from '../src/scene/presentation.ts';

const aspects = [1.6, 1, 0.75] as const;

describe.each([
  {
    dataset: kyotoHubDataset,
    north: 'up',
    pitch: 27.7,
    scale: 1.25,
    shortSide: [0.45, 0.42, 0.31],
    storeyGap: [0.11, 0.07, 0.05],
    explodedByDefault: true,
  },
  {
    dataset: umedaHubDataset,
    north: 'up',
    pitch: 27.716,
    scale: 1,
    shortSide: [0.45, 0.45, 0.42],
    storeyGap: [0.04, 0.029, 0.021],
    explodedByDefault: true,
  },
  {
    dataset: shinjukuHubDataset,
    north: 'left',
    pitch: 90 - (1.1 * 180) / Math.PI,
    scale: 0.55,
    // Compact stack (Lab C home): flatter than an exploded view.
    shortSide: [0.45, 0.38, 0.28],
    storeyGap: [0.022, 0.014, 0.01],
    explodedByDefault: false,
  },
])(
  '$dataset.complex.id axonometric view',
  ({ dataset, north, pitch, scale, shortSide, storeyGap, explodedByDefault }) => {
    const home = { activeLevel: null, exploded: explodedByDefault };
    it('opens «all floors» exploded or stacked as configured', () => {
      expect(presentationOf(dataset).explodedByDefault).toBe(explodedByDefault);
    });

    it('preserves the dataset elevations and the frozen north and pitch', () => {
      expect(displayScale(dataset)).toBe(scale);
      expect(homeDirection(dataset).north).toBe(north);
      expect((Math.asin(homeDirection(dataset).direction.y) * 180) / Math.PI).toBeCloseTo(pitch, 1);
      for (const level of dataset.levels) {
        expect(displayY(level, dataset, false)).toBeCloseTo(level.elevation * scale);
        expect(displayY(level, dataset, true)).toBeCloseTo(
          level.elevation * scale +
            level.ordinal *
              (dataset === shinjukuHubDataset ? 6 : dataset === umedaHubDataset ? 4 : 7.5),
        );
      }
    });

    it.each(aspects)(
      'fits the model with the agreed short-axis and storey minima at aspect %d',
      (aspect) => {
        const position = aspects.indexOf(aspect);
        const pose = homePose(dataset, home, aspect);
        const { width, height } = projectedShare(pose, sceneExtent(dataset, home), aspect);
        expect(width).toBeLessThanOrEqual(0.88);
        expect(height).toBeLessThanOrEqual(0.84);
        expect(Math.max(width, height)).toBeGreaterThanOrEqual(0.8);
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(shortSide[position] ?? 0.45);
        expect(storeySeparation(pose, dataset, aspect)).toBeGreaterThanOrEqual(
          storeyGap[position] ?? 0.09,
        );
      },
    );
  },
);

it('spreads Shinjuku floors at least 6 % of the view apart once exploded', () => {
  const exploded = { activeLevel: null, exploded: true };
  const pose = homePose(shinjukuHubDataset, exploded, 1.6);
  expect(storeySeparation(pose, shinjukuHubDataset, 1.6)).toBeGreaterThanOrEqual(0.06);
  // Exploded storeys are about 2.5 times Lab C's former exploded storey (elevation × 1.72).
  const storey = 6 + 3.3 * 0.55;
  expect(storey / (3.3 * 0.55 * 1.72)).toBeCloseTo(2.5, 0);
  const share = projectedShare(pose, sceneExtent(shinjukuHubDataset, exploded), 1.6);
  expect(Math.max(share.width, share.height)).toBeGreaterThanOrEqual(0.8);
});

it('keeps both orbit angles when the visible floors change', () => {
  const aspect = 1.6;
  const view = { activeLevel: 0, exploded: false };
  const dataset = kyotoHubDataset;
  const rotated = {
    ...homePose(dataset, { activeLevel: null, exploded: true }, aspect),
    direction: new Vector3(0.8, 0.4, -0.2).normalize(),
  };
  const floor = sceneExtent(dataset, view);
  const refit = refitPose(rotated, floor, aspect);
  expect(refit.direction.toArray()).toEqual(rotated.direction.toArray());
  expect(refit.target.equals(rotated.target)).toBe(false);
});
