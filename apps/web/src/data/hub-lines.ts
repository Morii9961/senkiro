/**
 * Which lines of a hub have an entry in the atlas (spec §5.2.3). The atlas covers Tokyo's 23
 * wards and Keihanshin, so several lines of the ten newer hubs are outside it; those are shown
 * by name and are not links. `tests/p4-hubs-entry.test.tsx` checks this against both atlases.
 */
import type { AppHub, SkId } from '@senkiro/contracts';
import { atlasLineForHubLine } from '@senkiro/data-kansai/hub-lines';

/** Kanto lines the atlas has no entry for, by the last part of their ID. */
const NOT_IN_ATLAS: ReadonlySet<string> = new Set([
  'jr-east-yokosuka',
  'jr-east-keihin-tohoku',
  'jr-east-negishi',
  'jr-east-yokohama',
  'jr-east-utsunomiya',
  'jr-east-takasaki',
  'jr-east-keiyo',
  'jr-east-musashino',
  'jr-east-yamagata-shinkansen',
  'jr-east-akita-shinkansen',
  'jr-east-joetsu-shinkansen',
  'jr-east-hokuriku-shinkansen',
  'yokohama-minatomirai',
  'sotetsu-main',
  'yokohama-subway-blue',
]);

/**
 * Services that `atlasLineForHubLine` places on the Yamanote Line because they run on it at
 * Shinjuku, Shibuya and Ikebukuro. At these hubs they run on other tracks.
 */
const NOT_ON_YAMANOTE: Readonly<Partial<Record<AppHub, readonly string[]>>> = {
  yokohama: ['jr-east-narita-express', 'jr-east-shonan-shinjuku'],
  tokyo: ['jr-east-narita-express'],
};

/** Atlas line of a line picked inside `hub`, or `null` when the atlas has none. */
export function atlasLineAtHub(hub: AppHub, lineId: SkId<'line'>): SkId<'line'> | null {
  const name = lineId.slice(lineId.lastIndexOf(':') + 1);
  // Lines known only by their KSJ number lie outside both atlas regions.
  const outside =
    lineId.startsWith('sk:line:jp:ksj-') ||
    NOT_IN_ATLAS.has(name) ||
    NOT_ON_YAMANOTE[hub]?.includes(name);
  return outside ? null : atlasLineForHubLine(lineId);
}
