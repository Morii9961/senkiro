/**
 * In-station → atlas line resolution (spec §5.2.3). The in-station datasets in
 * `@senkiro/data-stations` name the services passengers see on the platform signs
 * (埼京線, 湘南新宿ライン, 中央線快速 …); the atlas TrackGraph holds registered lines. Where a
 * hub line ID is not itself an atlas line, this table names the registered line that
 * service runs on at that hub, with the basis. It is deliberately tiny and data-free so the
 * web shell can import it without pulling a region's TrackGraph into its entry chunk.
 *
 * Kansai hubs (Umeda, Kyoto) need no entry: their line IDs are atlas line IDs.
 */
import type { SkId } from '@senkiro/contracts';

export interface HubLineAlias {
  /** Registered atlas line the service runs on at the hub. */
  atlasLineId: SkId<'line'>;
  /** Why this is the same track at the hub (registered-line fact, not a guess). */
  basis: string;
}

export const HUB_LINE_ALIASES: Readonly<Record<string, HubLineAlias>> = {
  'sk:line:kanto:jr-east-saikyo': {
    atlasLineId: 'sk:line:kanto:jr-east-yamanote',
    basis: '埼京線 is a service name; at 新宿 it runs on the registered 山手線 (品川〜田端).',
  },
  'sk:line:kanto:jr-east-shonan-shinjuku': {
    atlasLineId: 'sk:line:kanto:jr-east-yamanote',
    basis: '湘南新宿ライン is a service name; at 新宿 it runs on the registered 山手線.',
  },
  'sk:line:kanto:jr-east-narita-express': {
    atlasLineId: 'sk:line:kanto:jr-east-yamanote',
    basis: '成田エクスプレス leaves 新宿 on the registered 山手線.',
  },
  'sk:line:kanto:jr-east-tobu-through-limited-express': {
    atlasLineId: 'sk:line:kanto:jr-east-yamanote',
    basis: 'The Tobu through limited expresses leave 新宿 on the registered 山手線.',
  },
  'sk:line:kanto:jr-east-chuo-rapid': {
    atlasLineId: 'sk:line:kanto:jr-east-chuo',
    basis: '中央線（快速） is a service on the registered 中央本線.',
  },
  'sk:line:kanto:jr-east-chuo-limited-express': {
    atlasLineId: 'sk:line:kanto:jr-east-chuo',
    basis: '中央本線 limited expresses run on the registered 中央本線.',
  },
  'sk:line:kanto:jr-east-chuo-sobu-local': {
    atlasLineId: 'sk:line:kanto:jr-east-chuo',
    basis: '中央・総武線（各駅停車） runs on the registered 中央本線 at 新宿.',
  },
  'sk:line:kanto:odakyu-odakyu': {
    atlasLineId: 'sk:line:kanto:odakyu-odawara',
    basis: '新宿 is the origin of the 小田急小田原線.',
  },
  'sk:line:kanto:keio-new': {
    atlasLineId: 'sk:line:kanto:keio-keio',
    basis: '京王新線 is the common name of the 京王線 新宿〜笹塚 quadruple-track section.',
  },
};

/** Atlas line for a line ID coming out of the in-station explorer (identity if it is one). */
export function atlasLineForHubLine(lineId: SkId<'line'>): SkId<'line'> {
  return HUB_LINE_ALIASES[lineId]?.atlasLineId ?? lineId;
}
