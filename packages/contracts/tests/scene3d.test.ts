import { describe, expect, it } from 'vitest';

import {
  DOMAIN_CONTRACT_VERSION,
  parseAppSearchParams,
  RAIL_RUN_FIDELITIES,
  serializeAppSearchParams,
} from '../src/index.ts';

describe('rail scene search parameters', () => {
  it('round-trips public scene identifiers alongside existing state', () => {
    const view = {
      region: 'kanto',
      hub: 'shinjuku',
      station: 'sk:station:kanto:jr-east-shinjuku',
      corridor: 'shin-okubo-shinjuku',
      sceneVersion: '1.0.0',
      camera: 'side_window',
      trackNumber: '14',
    };
    const parsed = parseAppSearchParams(view);
    expect(parsed).toMatchObject(view);
    expect(parseAppSearchParams(serializeAppSearchParams(parsed))).toEqual(parsed);
  });

  it('drops invalid optional scene fields independently and keeps existing defaults', () => {
    const legacy = { hub: 'shinjuku', level: 'B1F', stepFree: 'true' };
    expect(parseAppSearchParams({ ...legacy, corridor: '../file', camera: 'forward' })).toEqual(
      parseAppSearchParams(legacy),
    );
    expect(
      parseAppSearchParams({ ...legacy, corridor: 'demo', camera: 'free', sceneVersion: 'v 1' }),
    ).toEqual({ ...parseAppSearchParams(legacy), corridor: 'demo' });
    expect(parseAppSearchParams({ region: 'kansai', corridor: 'demo' })).toEqual(
      parseAppSearchParams({ region: 'kansai' }),
    );
    expect(parseAppSearchParams({ region: 'kanto', module: 'journey', corridor: 'demo' })).toEqual(
      parseAppSearchParams({ region: 'kanto', module: 'journey' }),
    );
    expect(DOMAIN_CONTRACT_VERSION).toBe('1.3');
    expect(RAIL_RUN_FIDELITIES).toEqual([
      'demo_synthetic',
      'timetable_estimated',
      'live_interpolated',
    ]);
  });
});
