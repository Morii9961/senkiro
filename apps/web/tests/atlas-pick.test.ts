/**
 * P3.5-W1-S1 S3 pick resolution (feedback 2 and 6, figures 2 and 7–9). Pure function only:
 * the map wiring and the candidate list UI are not built yet (see the mvpr-map report).
 */
import type { SkId } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { type AtlasHit, MEMBER_ZOOM, resolveHits } from '../src/features/atlas/atlas-pick.ts';

const KUDANSHITA = 'sk:complex:kanto:tokyo-metro-003650';
const METRO_KUDANSHITA = 'sk:station:kanto:tokyo-metro-003650';
const TOEI_KUDANSHITA = 'sk:station:kanto:toei-003657';
const JIMBOCHO = 'sk:complex:kanto:tokyo-metro-003652';
const TOEI_JIMBOCHO = 'sk:station:kanto:toei-003660';
const STANDALONE = 'sk:station:kanto:tokyo-metro-003691';

const COMPLEX_OF: Record<string, string | null> = {
  [METRO_KUDANSHITA]: KUDANSHITA,
  [TOEI_KUDANSHITA]: KUDANSHITA,
  [TOEI_JIMBOCHO]: JIMBOCHO,
  [STANDALONE]: null,
};
const complexOf = (id: SkId<'station'>) => (COMPLEX_OF[id] ?? null) as SkId<'complex'> | null;

const station = (id: string): AtlasHit => ({ layerId: 'sk-station-r1', properties: { id } });
const line = (id: string): AtlasHit => ({
  layerId: 'sk-rail',
  properties: { primary_line_id: id, line_ids_json: JSON.stringify([id]) },
});

describe('resolveHits', () => {
  it('overview zoom: two overlapping members of one complex open the complex once', () => {
    const result = resolveHits([station(TOEI_KUDANSHITA), station(METRO_KUDANSHITA)], {
      zoom: MEMBER_ZOOM - 1,
      complexOf,
    });
    expect(result).toEqual({ kind: 'pick', pick: { kind: 'complex', id: KUDANSHITA, hub: null } });
  });

  it('overview zoom: an isolated member clicked away from its complex badge picks that station', () => {
    const result = resolveHits([station(METRO_KUDANSHITA)], {
      zoom: 13.5,
      complexOf,
    });
    expect(result).toEqual({ kind: 'pick', pick: { kind: 'station', id: METRO_KUDANSHITA } });
  });

  it('member zoom: same-coordinate members of different operators are both offered (figure 7)', () => {
    const result = resolveHits([station(TOEI_KUDANSHITA), station(METRO_KUDANSHITA)], {
      zoom: MEMBER_ZOOM,
      complexOf,
    });
    expect(result.kind).toBe('choose');
    if (result.kind === 'choose') {
      expect(result.reason).toBe('overlap');
      expect(result.candidates).toEqual([
        { kind: 'complex', id: KUDANSHITA, hub: null },
        { kind: 'station', id: TOEI_KUDANSHITA },
        { kind: 'station', id: METRO_KUDANSHITA },
      ]);
    }
  });

  it('member zoom: one member alone is picked directly', () => {
    expect(resolveHits([station(METRO_KUDANSHITA)], { zoom: 16, complexOf })).toEqual({
      kind: 'pick',
      pick: { kind: 'station', id: METRO_KUDANSHITA },
    });
  });

  it('neighbouring complexes are never merged into one (J-X01 Kudanshita / Jimbocho)', () => {
    const result = resolveHits([station(METRO_KUDANSHITA), station(TOEI_JIMBOCHO)], {
      zoom: 13,
      complexOf,
    });
    expect(result.kind).toBe('choose');
    if (result.kind === 'choose') {
      expect(result.candidates.map((c) => c.id)).toEqual([KUDANSHITA, JIMBOCHO]);
    }
  });

  it('lines crossing with no station give a line choice, never a station or transfer', () => {
    const result = resolveHits(
      [line('sk:line:kansai:hanshin-main'), line('sk:line:kansai:jr-west-loop')],
      { zoom: 15.5, complexOf },
    );
    expect(result).toEqual({
      kind: 'choose',
      reason: 'crossing',
      candidates: [
        { kind: 'line', id: 'sk:line:kansai:hanshin-main' },
        { kind: 'line', id: 'sk:line:kansai:jr-west-loop' },
      ],
    });
  });

  it('stations outrank lines under the same pointer; nothing hit is none', () => {
    expect(
      resolveHits([line('sk:line:kanto:toei-shinjuku'), station(STANDALONE)], {
        zoom: 12,
        complexOf,
      }),
    ).toEqual({ kind: 'pick', pick: { kind: 'station', id: STANDALONE } });
    expect(resolveHits([], { zoom: 12, complexOf })).toEqual({ kind: 'none' });
  });
});
