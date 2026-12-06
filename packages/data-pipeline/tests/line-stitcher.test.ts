import { describe, expect, it } from 'vitest';
import { stitchLineSegments } from '../src/line-stitcher.ts';

describe('stitchLineSegments', () => {
  it('joins consecutive and reversed segments into one continuous polyline', () => {
    const chains = stitchLineSegments([
      {
        fromId: 's3',
        toId: 's2',
        coords: [
          [135.52, 34.7],
          [135.51, 34.7],
        ],
      },
      {
        fromId: 's1',
        toId: 's2',
        coords: [
          [135.5, 34.7],
          [135.51, 34.7],
        ],
      },
      {
        fromId: 's3',
        toId: 's4',
        coords: [
          [135.52, 34.7],
          [135.53, 34.7],
        ],
      },
    ]);
    expect(chains).toHaveLength(1);
    expect(chains[0]).toEqual([
      [135.5, 34.7],
      [135.51, 34.7],
      [135.52, 34.7],
      [135.53, 34.7],
    ]);
  });

  it('produces identical output regardless of input segment order', () => {
    const segA = {
      fromId: 'a',
      toId: 'b',
      coords: [
        [135.5, 34.68],
        [135.51, 34.68],
      ] as const,
    };
    const segB = {
      fromId: 'b',
      toId: 'c',
      coords: [
        [135.51, 34.68],
        [135.52, 34.68],
      ] as const,
    };
    const first = stitchLineSegments([segA, segB]);
    const second = stitchLineSegments([segB, segA]);
    expect(first).toEqual(second);
  });

  it('keeps disconnected branches separate without creating false jumps', () => {
    const chains = stitchLineSegments([
      {
        fromId: 'a',
        toId: 'b',
        coords: [
          [135.4, 34.6],
          [135.45, 34.6],
        ],
      },
      {
        fromId: 'x',
        toId: 'y',
        coords: [
          [135.7, 34.9],
          [135.75, 34.9],
        ],
      },
    ]);
    expect(chains).toHaveLength(2);
  });
});
