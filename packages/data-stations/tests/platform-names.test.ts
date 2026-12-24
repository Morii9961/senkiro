import { APP_HUBS, type StationHubDataset } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import * as published from '../src/index.ts';

/** Track numbers as printed: split merged labels such as `3・4`, de-duplicate and sort. */
function trackNumbers(tracks: readonly string[]): string[] {
  const unique = new Set(
    tracks.flatMap((track) => track.split(/[・·･/／]/u)).map((track) => track.trim()),
  );
  return [...unique].filter(Boolean).toSorted((a, b) => Number(a) - Number(b));
}

/** R1 (round-3 guide): three or more consecutive numbers as `1–4`, otherwise joined with `sep`. */
function trackLabel(numbers: readonly string[], sep: string): string {
  const values = numbers.map(Number);
  const consecutive =
    numbers.length >= 3 &&
    values.every((value, index) => index === 0 || value === (values[index - 1] ?? Number.NaN) + 1);
  return consecutive ? `${numbers[0]}–${numbers.at(-1)}` : numbers.join(sep);
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

const hubs = APP_HUBS.map((hub): [string, StationHubDataset] => [
  hub,
  (published as Record<string, unknown>)[`${hub}HubDataset`] as StationHubDataset,
]);

/** Written before stations with several lines and prefixes («御堂筋線», «中央線») were modelled. */
const onePrefixHubs = new Set(['umeda', 'kyoto', 'shinjuku']);

describe.each(hubs)('%s platform names follow the R1 template', (hub, dataset) => {
  const platforms = dataset.places.filter(({ kind }) => kind === 'platform');

  it('prints operator prefix, the platform numbers and an optional arrivals-only note', () => {
    expect(platforms.length).toBeGreaterThan(0);
    for (const platform of platforms) {
      if (platform.tracks?.every(({ number }) => !/\d/u.test(number))) {
        // The Seibu limited express platform has no number to print.
        expect(platform.id).toBe('sk:place:ikebukuro:seibu-platform-limited-express');
        continue;
      }
      const numbers = trackNumbers(platform.tracks?.map(({ number }) => number) ?? []);
      expect(numbers.length, platform.id).toBeGreaterThan(0);
      const { ja, en, zh } = platform.names;
      const plural = numbers.length > 1 ? 's' : '';
      const zhLabel = escapeRegExp(trackLabel(numbers, '·'));
      const jaLabel = escapeRegExp(trackLabel(numbers, '・'));
      expect(zh, platform.id).toMatch(new RegExp(`^\\S.* ${zhLabel} 号站台(（仅下车）)?$`, 'u'));
      expect(ja, platform.id).toMatch(new RegExp(`^\\S.* ${jaLabel}番のりば(（降車専用）)?$`, 'u'));
      expect(en, platform.id).toMatch(
        new RegExp(`^\\S.* Platform${plural} ${zhLabel}( \\(arrivals only\\))?$`, 'u'),
      );
      const arrivals = [
        zh?.endsWith('（仅下车）'),
        ja?.endsWith('（降車専用）'),
        en?.endsWith(')'),
      ];
      expect(new Set(arrivals).size, platform.id).toBe(1);
      for (const name of [ja, en, zh]) {
        expect(name, platform.id).not.toMatch(/在来|conventional|号線|番線ホーム|中2F/iu);
      }
    }
  });

  it('keeps unique names in every language, and one prefix per station in the first hubs', () => {
    const prefixes = new Map<string, Set<string>>();
    for (const platform of platforms) {
      const prefix = platform.names.en?.replace(/ Platforms? .*$/u, '') ?? '';
      const key = platform.stationId ?? 'none';
      prefixes.set(key, (prefixes.get(key) ?? new Set()).add(prefix));
    }
    for (const [station, set] of onePrefixHubs.has(hub) ? prefixes : []) {
      // Shinjuku-sanchome lists its Marunouchi and Fukutoshin platforms under one Tokyo Metro station.
      expect(set.size, station).toBeLessThanOrEqual(
        station === 'sk:station:kanto:tokyo-metro-shinjuku-sanchome' ? 2 : 1,
      );
    }
    for (const locale of ['ja', 'en', 'zh'] as const) {
      const names = platforms.map(({ names }) => names[locale]);
      expect(new Set(names).size, locale).toBe(platforms.length);
    }
  });
});
