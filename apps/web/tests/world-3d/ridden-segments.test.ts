/** The night footprint shows only what was ridden here: no other line, no other city, no guess. */
import { describe, expect, it } from 'vitest';
import { riddenSegments } from '../../src/modules/rail-3d/ridden-segments.ts';

type Segments = Parameters<typeof riddenSegments>[1];
type Anchors = Parameters<typeof riddenSegments>[2];

const YAMANOTE = 'sk:line:kanto:jr-east-yamanote';
const segment = (id: string, from: string, to: string, line = YAMANOTE) => ({
  id,
  fromStationId: from,
  toStationId: to,
  railLineIds: [line],
});
const segments = [
  segment('a-b', 'st-a', 'st-b'),
  segment('b-c', 'st-b', 'st-c', 'sk:line:kanto:other'),
  segment('b-out', 'st-b', 'st-outside'),
] as unknown as Segments;
const anchors = [
  { anchorId: 'a', stationRef: 'st-a' },
  { anchorId: 'b', stationRef: 'st-b' },
  { anchorId: 'c', stationRef: 'st-c' },
] as unknown as Anchors;

describe('riddenSegments', () => {
  it('counts rides per direction and lights both ways when the direction is unknown', () => {
    const rows = [
      { segmentId: 'a-b', direction: 'forward' },
      { segmentId: 'a-b', direction: 'forward' },
      { segmentId: 'a-b', direction: 'unknown' },
    ];
    expect(riddenSegments(rows, segments, anchors, YAMANOTE)).toEqual([
      { fromAnchorId: 'a', toAnchorId: 'b', rides: 3 },
      { fromAnchorId: 'b', toAnchorId: 'a', rides: 1 },
    ]);
  });

  it('invents nothing for no rides, another line, another area or an unknown segment', () => {
    expect(riddenSegments([], segments, anchors, YAMANOTE)).toEqual([]);
    const rows = ['b-c', 'b-out', 'missing'].map((segmentId) => ({
      segmentId,
      direction: 'forward',
    }));
    expect(riddenSegments(rows, segments, anchors, YAMANOTE)).toEqual([]);
  });
});
