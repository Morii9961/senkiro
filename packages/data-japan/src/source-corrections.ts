/** N02-25 records whose attributes contradict the rest of the same file (used by the build). */
export const N02_25_CORRECTIONS = [
  {
    kind: 'swapped-line-and-operator',
    source: { lineName: 'えちぜん鉄道', operatorName: '三国芦原線' },
    used: { lineName: '三国芦原線', operatorName: 'えちぜん鉄道' },
    reason:
      'One rail section with 路線名 and 運営会社 exchanged; the same line appears the right way round in 43 other sections and in every station record.',
  },
] as const;
