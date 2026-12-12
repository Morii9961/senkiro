// Placeholder until scripts/build-japan.ts runs; replaced by the generated file.
import type { JapanBounds } from '../index.ts';

export const JAPAN_NATIONAL_ARCHIVE = {
  file: 'tiles/japan-national.pmtiles',
  bytes: 0,
} as const;

export const GENERATED_PREFECTURE_STATS: Readonly<
  Record<string, { municipalities: number; sourceVertices: number; parts: number }>
> = {};

export const GENERATED_PREFECTURE_GEOMETRY: Readonly<
  Record<string, { frame: JapanBounds; labelPoint: readonly [number, number] }>
> = {};
