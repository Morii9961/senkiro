import { describe, expect, it } from 'vitest';
import { atosBoardMessage } from '../src/departure-board.ts';
import { drawMonthFlower, FLOWER_GRID, flowerOfMonth } from '../src/month-flowers.ts';
import type { AlignmentService } from '../src/rail-alignment.ts';
import { boardContent, trainSignState, UNKNOWN } from '../src/signage.ts';
import {
  JR_EAST_EXIT_TRANSFER_SPECS,
  JR_EAST_STATION_SIGN_SPECS,
} from '../src/station-signage-canvas.ts';
import { FRONT_DIRECTION_LABEL_COLOR } from '../src/train-signs.ts';
import { alignment } from './helpers.ts';

const doc = alignment();
const service = (id: string) =>
  doc.tracks.find((t) => t.trackId === id)?.service as AlignmentService;
const inner = service('yamanote-inner');
const outer = service('yamanote-outer');
const stations = ['shinjuku', 'yoyogi', 'harajuku', 'shibuya'].map((anchorId) => ({
  anchorId,
  ja: anchorId,
  en: anchorId,
  code: null,
}));

describe('departure boards', () => {
  it('never names a stopping pattern: the line has only one', () => {
    for (const s of [inner, outer]) {
      for (const { anchorId } of stations) {
        const text = JSON.stringify(boardContent(s, anchorId, '14', 12, 'approaching'));
        expect(text).not.toMatch(/各駅停車|各停|Local/);
      }
    }
  });

  it('shows the track, the loop direction and two trains', () => {
    const b = boardContent(inner, 'shinjuku', '14', 12, 'idle');
    expect(b).toMatchObject({
      trackNumber: '14',
      lineCode: 'JY',
      line: { ja: '山手線（内回り）', en: 'Yamanote Line' },
      header: { ja: '原宿・渋谷・品川' },
    });
    expect(b.rows.map((r) => r.time)).toEqual(['12:01', '12:05']);
    expect(b.rows[0]).toMatchObject({
      direction: { ja: '渋谷・品川', en: 'Shibuya & Shinagawa' },
      cars: { ja: '11両' },
      doors: { ja: '4ドア' },
    });
  });

  it('changes direction by station and wraps the clock at midnight', () => {
    expect(boardContent(inner, 'shibuya', '2', 12, 'idle').rows[0].direction.ja).toBe('品川・東京');
    expect(boardContent(outer, 'shinjuku', '15', 12, 'idle').rows[0].direction.ja).toBe(
      '池袋・上野',
    );
    expect(boardContent(inner, 'yoyogi', '2', 23.99, 'idle').rows[0].time).toBe('00:01');
  });

  it('shows a dash for whatever has not been checked', () => {
    const { signage: _, ...bare } = inner;
    const b = boardContent(bare, 'shinjuku', null, 12, 'idle');
    expect([
      b.trackNumber,
      b.lineCode,
      b.header.ja,
      b.rows[0].direction.ja,
      b.rows[0].doors.ja,
    ]).toEqual(Array(5).fill(UNKNOWN));
    expect(b.line.ja).toBe('山手線');
  });

  it('has sign texts for every stop of every track', () => {
    for (const t of doc.tracks) {
      for (const s of t.stops) {
        expect(t.service.signage?.stations[s.anchorId], `${t.trackId} ${s.anchorId}`).toBeDefined();
      }
    }
  });
  it('shows real ATOS approaching message and never fabricates "Now stopping" while dwelling', () => {
    const approaching = atosBoardMessage('approaching');
    expect(approaching?.text).toEqual({
      ja: '電車がまいります',
      en: 'Train Approaching',
    });
    expect(atosBoardMessage('dwelling')).toBeNull();
    expect(atosBoardMessage('idle')).toBeNull();
    expect(atosBoardMessage('departed')).toBeNull();
  });

  it('calibrates E235 front Bound for / 方面 to light yellow-green and covers 4 JR East stations', () => {
    // Light yellow-green / Yamanote green (#b8e85c..#c8f06a)
    expect(FRONT_DIRECTION_LABEL_COLOR).toMatch(/^#[bc][0-9a-f][de][0-9a-f][56][0-9a-f]$/i);
    expect(JR_EAST_STATION_SIGN_SPECS.shinjuku).toMatchObject({
      threeLetterCode: 'SJK',
      lineCode: 'JY',
      stationNumber: '17',
      hiragana: 'しんじゅく',
      ko: '신주쿠',
      tokyoYamanoteZone: true,
      tokyoWardZone: true,
    });
    expect(JR_EAST_STATION_SIGN_SPECS.shibuya).toMatchObject({
      threeLetterCode: 'SBY',
      lineCode: 'JY',
      stationNumber: '20',
    });
    expect(JR_EAST_STATION_SIGN_SPECS.yoyogi?.threeLetterCode).toBeNull();
    expect(JR_EAST_STATION_SIGN_SPECS.harajuku?.threeLetterCode).toBeNull();

    const shinjukuGuide = JR_EAST_EXIT_TRANSFER_SPECS.shinjuku;
    expect(shinjukuGuide?.exits.map((e) => e.ja).join(' ')).toContain('南口');
    expect(shinjukuGuide?.exits.map((e) => e.ja).join(' ')).toContain('中央東口');
    expect(shinjukuGuide?.jrTransfers.map((t) => t.code)).toEqual(['JC', 'JB', 'JA', 'JS']);
  });
});

describe('train signs', () => {
  const at = (currentStationId: string | null, nextStationId: string | null, speedKmh = 0) =>
    trainSignState(inner, { currentStationId, nextStationId, speedKmh }, stations);

  it('names the following station while stopped and the coming one while running', () => {
    expect(at('yoyogi', 'harajuku').next).toEqual({ ja: '原宿', en: 'Harajuku' });
    expect(at(null, 'harajuku', 60).next.ja).toBe('harajuku');
    expect(at('shibuya', null).next.ja).toBe('恵比寿');
  });

  it('changes direction only once the train has reached the next section', () => {
    expect(at(null, 'shibuya', 60).direction.ja).toBe('渋谷・品川');
    expect(at('shibuya', null).direction.ja).toBe('品川・東京');
  });

  it('shows flowers at the rear only at speed', () => {
    expect(
      [at('yoyogi', 'harajuku'), at(null, 'harajuku', 10), at(null, 'harajuku', 60)].map(
        (s) => s.flowers,
      ),
    ).toEqual([false, false, true]);
  });
});

describe('flower of the month', () => {
  it('has twelve different flowers, two frames each, with room left dark', () => {
    const seen = new Set<string>();
    for (let month = 1; month <= 12; month += 1) {
      const frames = ([0, 1] as const).map((f) => drawMonthFlower(month, f));
      for (const f of frames) {
        let lit = 0;
        for (let i = 0; i < f.length; i += 4) {
          lit += (f[i] as number) + (f[i + 1] as number) + (f[i + 2] as number) > 0 ? 1 : 0;
        }
        const share = lit / (FLOWER_GRID.width * FLOWER_GRID.height);
        expect(share, flowerOfMonth(month)).toBeGreaterThan(0.15);
        expect(share, flowerOfMonth(month)).toBeLessThan(0.97);
        seen.add(f.join());
      }
    }
    expect(seen.size).toBe(24);
    expect(flowerOfMonth(13)).toBe(flowerOfMonth(1));
  });
});
