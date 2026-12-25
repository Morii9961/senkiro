/**
 * Hub catalogue: Kansai, Kanto and the cities without an atlas region (Nagoya, Sapporo, Hakata).
 *
 * Only place names live here; no station, platform or structure facts. `status` records
 * honestly whether in-station data can be shown:
 * - `station-3d`: a schematic in-station dataset is published in `@senkiro/data-stations`
 *   and shown through the `stationExplorer` slot (Umeda / Shinjuku since P0-W2, Kyoto since
 *   P1-W2).
 * - `phase-1-placeholder`: no in-station data yet; the panel shows an honest placeholder and
 *   loads nothing. No hub uses it after P1-W2, but a future hub starts here.
 */
import {
  APP_HUBS,
  type AppHub,
  type AppRegion,
  HUB_REGION,
  type LocalizedNames,
  makeLocalizedNames,
  type SkId,
} from '@senkiro/contracts';

export type HubStatus = 'station-3d' | 'phase-1-placeholder';

export interface HubEntry {
  id: AppHub;
  /** `null` = the city has no atlas region; the hub opens over the region being shown. */
  region: AppRegion | null;
  names: LocalizedNames;
  status: HubStatus;
}

const NAMES: Readonly<Record<AppHub, LocalizedNames>> = {
  umeda: makeLocalizedNames({ ja: '梅田', ja_kana: 'うめだ', en: 'Umeda', zh: '梅田' }),
  kyoto: makeLocalizedNames({ ja: '京都', ja_kana: 'きょうと', en: 'Kyoto', zh: '京都' }),
  shinjuku: makeLocalizedNames({ ja: '新宿', ja_kana: 'しんじゅく', en: 'Shinjuku', zh: '新宿' }),
  yokohama: makeLocalizedNames({ ja: '横浜', ja_kana: 'よこはま', en: 'Yokohama', zh: '横滨' }),
  nagoya: makeLocalizedNames({ ja: '名古屋', ja_kana: 'なごや', en: 'Nagoya', zh: '名古屋' }),
  sapporo: makeLocalizedNames({ ja: '札幌', ja_kana: 'さっぽろ', en: 'Sapporo', zh: '札幌' }),
  namba: makeLocalizedNames({ ja: '難波', ja_kana: 'なんば', en: 'Namba', zh: '难波' }),
  sannomiya: makeLocalizedNames({
    ja: '三宮',
    ja_kana: 'さんのみや',
    en: 'Sannomiya',
    zh: '三宫',
  }),
  tokyo: makeLocalizedNames({
    ja: '東京・大手町',
    ja_kana: 'とうきょう・おおてまち',
    en: 'Tokyo · Otemachi',
    zh: '东京·大手町',
  }),
  hakata: makeLocalizedNames({ ja: '博多', ja_kana: 'はかた', en: 'Hakata', zh: '博多' }),
  shinagawa: makeLocalizedNames({ ja: '品川', ja_kana: 'しながわ', en: 'Shinagawa', zh: '品川' }),
  ikebukuro: makeLocalizedNames({
    ja: '池袋',
    ja_kana: 'いけぶくろ',
    en: 'Ikebukuro',
    zh: '池袋',
  }),
  shibuya: makeLocalizedNames({ ja: '渋谷', ja_kana: 'しぶや', en: 'Shibuya', zh: '涩谷' }),
};

export const HUBS: readonly HubEntry[] = APP_HUBS.map((id) => ({
  id,
  region: HUB_REGION[id],
  names: NAMES[id],
  status: 'station-3d',
}));

export function getHub(id: AppHub): HubEntry {
  const hub = HUBS.find((entry) => entry.id === id);
  if (hub === undefined) {
    throw new Error(`unknown hub ${id}`);
  }
  return hub;
}

/** Where a hub opens when the user comes from one part of it. */
export interface HubOpening {
  level: string;
  selection: SkId<'place'>;
}

/**
 * Tokyo and Otemachi are two complexes but one in-station model. Coming from Otemachi, the
 * hub opens on Otemachi's own floor with one of its halls picked, not on Tokyo Station.
 */
const HUB_OPENINGS: Readonly<Record<string, HubOpening>> = {
  'sk:complex:kanto:otemachi': {
    level: 'B1F',
    selection: 'sk:place:tokyo:otemachi-otemon-hall',
  },
  'sk:station:kanto:tokyo-metro-otemachi': {
    level: 'B1F',
    selection: 'sk:place:tokyo:otemachi-otemon-hall',
  },
  'sk:station:kanto:toei-otemachi': {
    level: 'B1F',
    selection: 'sk:place:tokyo:toei-otemachi-central-hall',
  },
};

/** URL fields for opening a hub from an atlas station or complex; empty = the hub's default. */
export function hubOpening(...from: readonly (string | undefined)[]): {
  [Field in keyof HubOpening]: HubOpening[Field] | undefined;
} {
  const known = from.find((id) => id !== undefined && HUB_OPENINGS[id] !== undefined);
  const opening = known === undefined ? undefined : HUB_OPENINGS[known];
  return { level: opening?.level, selection: opening?.selection };
}
