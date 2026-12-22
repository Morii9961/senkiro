import {
  accessGuide,
  cityMap,
  jrMap,
  keikyuMap,
  minatomiraiMap,
  sotetsuMap,
  subwayMap,
  tokyuMap,
  transferGuide,
} from './sources.ts';

/**
 * No source gives measured door positions for any Yokohama platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The operators publish which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: '東急東横線とみなとみらい線の境界',
    reason:
      'Both operators draw the same island platform and gates. The property line is reported as the middle of the station, but no plan shows where it crosses the platform, so the platform is one place managed by Tokyu.',
    sourceIds: [tokyuMap.id, minatomiraiMap.id],
  },
  {
    subject: '西口 1F–B3F エレベーターの B2F 停止',
    reason:
      'The Sotetsu plan draws a B2F stop with a step-free arrow. JR, Tokyu and the accessibility guide list 1F, B1F and B3F only, and the guide’s walking directions never use B2F. The stop is left out.',
    sourceIds: [sotetsuMap.id, jrMap.id, tokyuMap.id, transferGuide.id],
  },
  {
    subject: '中央通路と CIAL横浜 地下1階の間',
    reason:
      'The JR plan shows the Cial Gate and the shopping floor but not the way to the Central Passage. The link is inferred and its steps are unknown.',
    sourceIds: [jrMap.id, cityMap.id],
  },
  {
    subject: '相鉄線 五番街口と みなみ西口の間',
    reason:
      'Both are at street level. Neither the Sotetsu plan nor the city plan draws the pavement between them. The link is inferred and its steps are unknown.',
    sourceIds: [sotetsuMap.id, cityMap.id],
  },
  {
    subject: '改札の段差（JR 北・シァル、京急 南、相鉄 五番街口、ブルーライン あざみ野寄り）',
    reason:
      'The operators’ plans and the accessibility guide describe no step-free route through these five gates and do not say whether the gate line itself is level.',
    sourceIds: [jrMap.id, keikyuMap.id, sotetsuMap.id, subwayMap.id, accessGuide.id],
  },
  {
    subject: 'ブルーライン 出口1〜5側と出口6〜10側の地下通路',
    reason:
      'The subway plan draws two B1F slabs with their own edges and does not say whether people can walk between them. They are not linked.',
    sourceIds: [subwayMap.id],
  },
  {
    subject: '出口エレベーターのその他の停止階',
    reason:
      'The city plan and the guide also list 2F at the North West Exit, and B2F at the East Exit and North East Exit B, where Exit C is. No plan here shows what those stops connect to, so only the stops on modelled floors are drawn.',
    sourceIds: [cityMap.id, accessGuide.id],
  },
  {
    subject: '相鉄線 降車ホーム側のホームドア',
    reason:
      'The guide lists doors for tracks 1–3 without separating boarding and alighting faces. Only the boarding faces are marked installed.',
    sourceIds: [accessGuide.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'Most plans mark an up-and-down pair or give no direction for a single unit. Every escalator is passable both ways in the model; published time-of-day rules are kept as notes.',
    sourceIds: [jrMap.id, tokyuMap.id, keikyuMap.id, sotetsuMap.id, subwayMap.id],
  },
  {
    subject: '出入口どうしの地上の道・地下街',
    reason:
      'Streets between the east and west exits, the JOINUS and Porta underground malls and the 2019 link from the Central Passage to JOINUS B1F are outside the station plans and are not drawn.',
    sourceIds: [cityMap.id, jrMap.id],
  },
] as const;
