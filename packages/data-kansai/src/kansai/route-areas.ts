import type { LocalizedNames, RouteArea, SkId } from '@senkiro/contracts';
import { KANSAI_COMPLEX_SPECS, KANSAI_PROVENANCE_MANUAL } from './catalog.ts';

function coreMembers(complexId: SkId<'complex'>): RouteArea['members'] {
  const complex = KANSAI_COMPLEX_SPECS.find(({ id }) => id === complexId);
  if (!complex) {
    throw new Error(`Missing Kansai core complex ${complexId}`);
  }
  return complex.stationIds.map((stationId) => ({ stationId, role: 'core', accessNote: null }));
}

const yodoyabashiNote: LocalizedNames = {
  ja: '梅田の南にある淀屋橋エリアの駅です。',
  ja_kana: null,
  en: 'This station is in Yodoyabashi, south of Umeda.',
  zh: '这座车站位于梅田以南的淀屋桥一带。',
};
const shinOsakaNote: LocalizedNames = {
  ja: '梅田の北にある新大阪エリアの駅です。',
  ja_kana: null,
  en: 'This station is in Shin-Osaka, north of Umeda.',
  zh: '这座车站位于梅田以北的新大阪一带。',
};
const shijoKarasumaNote: LocalizedNames = {
  ja: '四条河原町の西にある四条烏丸エリアの駅です。',
  ja_kana: null,
  en: 'This station is in Shijo-Karasuma, west of Shijo-Kawaramachi.',
  zh: '这座车站位于四条河原町以西的四条乌丸一带。',
};

export const kansaiRouteAreas: RouteArea[] = [
  {
    id: 'sk:area:kansai:osaka-umeda',
    externalIds: {},
    names: { ja: '大阪・梅田', ja_kana: 'おおさか・うめだ', en: 'Osaka / Umeda', zh: '大阪·梅田' },
    provenance: KANSAI_PROVENANCE_MANUAL,
    validFrom: null,
    validTo: null,
    region: 'kansai',
    members: [
      ...coreMembers('sk:complex:kansai:osaka-umeda'),
      {
        stationId: 'sk:station:kansai:keihan-yodoyabashi',
        role: 'nearby',
        accessNote: yodoyabashiNote,
      },
      {
        stationId: 'sk:station:kansai:osaka-metro-yodoyabashi',
        role: 'nearby',
        accessNote: yodoyabashiNote,
      },
      {
        stationId: 'sk:station:kansai:jr-west-shinosaka',
        role: 'nearby',
        accessNote: shinOsakaNote,
      },
      {
        stationId: 'sk:station:kansai:jr-central-shinosaka',
        role: 'nearby',
        accessNote: shinOsakaNote,
      },
    ],
  },
  {
    id: 'sk:area:kansai:kyoto-station',
    externalIds: {},
    names: { ja: '京都駅', ja_kana: 'きょうとえき', en: 'Kyoto Station', zh: '京都站' },
    provenance: KANSAI_PROVENANCE_MANUAL,
    validFrom: null,
    validTo: null,
    region: 'kansai',
    members: coreMembers('sk:complex:kansai:kyoto'),
  },
  {
    id: 'sk:area:kansai:kyoto-shijo',
    externalIds: {},
    names: {
      ja: '京都・四条',
      ja_kana: 'きょうと・しじょう',
      en: 'Kyoto / Shijo',
      zh: '京都·四条',
    },
    provenance: KANSAI_PROVENANCE_MANUAL,
    validFrom: null,
    validTo: null,
    region: 'kansai',
    members: [
      ...coreMembers('sk:complex:kansai:shijo-kawaramachi'),
      {
        stationId: 'sk:station:kansai:hankyu-karasuma',
        role: 'nearby',
        accessNote: shijoKarasumaNote,
      },
      {
        stationId: 'sk:station:kansai:kyoto-subway-shijo',
        role: 'nearby',
        accessNote: shijoKarasumaNote,
      },
    ],
  },
];
