import {
  accessGuide,
  jrAccess,
  jrKyushuMap,
  jrMap,
  subwayMap,
  subwayZh,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any Hakata platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The accessibility guide says that both subway platforms have platform gates, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: 'JR九州の構内図（2024年10月）',
    reason:
      'The JR Kyushu site refused the request made for this pack (403), and the refusal was respected. Facts attributed to that plan come from the SENKIRO source survey of the same day, not from a second reading. Where it differs from the newer JR West plan, the JR West plan is followed.',
    sourceIds: [jrKyushuMap.id, jrMap.id],
  },
  {
    subject: 'JR 7・8番のりば 直通IC改札',
    reason:
      'JR Kyushu’s plan shows an IC gate straight to platforms 7 and 8, and Wikipedia says it opened on 26 March 2016 at the north end of Ming with stairs only. Neither says on which floor the gate stands, and the JR West plan does not draw it. It is not modelled.',
    sourceIds: [jrKyushuMap.id, wikipedia.id, jrMap.id],
  },
  {
    subject: '商業施設側の改札口から地上まで',
    reason:
      'The AMU Plaza, Hankyu, Hands, Ming and Hakata City 3F gates open onto shop floors. The station plans do not draw the shops’ own stairs and lifts, so these five floors end just outside the gate and no route starts there.',
    sourceIds: [jrMap.id, jrKyushuMap.id],
  },
  {
    subject: '商業施設側の改札口の段差',
    reason:
      'JR West publishes a lift route from the North Gate only and does not say whether the gate lines toward the shops are level. Those five gates have an unknown step-free state.',
    sourceIds: [jrAccess.id, jrMap.id],
  },
  {
    subject: 'アミュプラザ口・東急ハンズ口の朝の出口専用時間',
    reason:
      'Wikipedia says that both gates are for leaving only in the morning, without giving the hours. The model keeps them open both ways and says so in a note.',
    sourceIds: [wikipedia.id],
  },
  {
    subject: '東急ハンズ口・ハンズ改札口の表記',
    reason:
      'JR West’s plan of September 2025 prints 東急ハンズ口 and JR Kyushu’s plan of October 2024 ハンズ改札口. The newer plan gives the name used here; what the signs in the station say was not checked.',
    sourceIds: [jrMap.id, jrKyushuMap.id],
  },
  {
    subject: 'ひかり広場 番号のない2台目のエレベーター',
    reason:
      'The JR West plan draws one more lift, without a letter, at the lower edge of the Hikari Hiroba. No plan or accessibility page says which floors it serves. It is not modelled.',
    sourceIds: [jrMap.id, jrAccess.id],
  },
  {
    subject: '新幹線ホームの安全柵',
    reason:
      'Wikipedia records safety fences on the Shinkansen platforms since the end of December 2007. The accessibility guide lists no platform doors for JR, so the tracks carry no statement about platform doors.',
    sourceIds: [wikipedia.id, accessGuide.id],
  },
  {
    subject: '地下鉄 ホーム柵の使用開始日',
    reason:
      'The accessibility guide lists platform gates on all four subway tracks without a date. The model leaves the start date empty.',
    sourceIds: [accessGuide.id],
  },
  {
    subject: '博多口・筑紫口 駅前広場と中央コンコースの段差',
    reason:
      'The subway plan draws both forecourts and the JR concourse as one surface, and JR West says that its street-level gates need no lift, but nobody states that the ground between them is level. Routes across it are flagged as unconfirmed.',
    sourceIds: [subwayMap.id, jrAccess.id],
  },
  {
    subject: '地下鉄 西8・11・20・21番、東4・5・6番出口',
    reason:
      'These exits come up across a road, with stairs or an escalator and no lift of the station’s own beside them. No plan joins their pavement to a lift, so they have no step-free route.',
    sourceIds: [subwayMap.id, accessGuide.id],
  },
  {
    subject: '東4番出口脇のホテルのエレベーター',
    reason:
      'The subway plan draws a lift toward the Oriental Hotel beside exit 東4. It belongs to the hotel, and whether it can be used to reach the street is not stated. It is not modelled.',
    sourceIds: [subwayMap.id],
  },
  {
    subject: '地下鉄 西5・6・12・18・23・24番出口',
    reason:
      'The plan has no 西5, 西6 or 西12. 西18 leads into the Fukuoka Center Building, and 西23 and 西24 lie beyond the KITTE Hakata passage; the plan names these three without drawing their stairs. None of the six is modelled.',
    sourceIds: [subwayMap.id],
  },
  {
    subject: '地下鉄 西16・17・22番出口の位置',
    reason:
      'The leader lines for these three exits cross on the pictorial plan. The model puts 西17 on the west passage and 西16 and 西22 on the KITTE Hakata passage, which is the reading that fits every line end.',
    sourceIds: [subwayMap.id],
  },
  {
    subject: '祇園駅方面・KITTE博多方面 通路の段差',
    reason:
      'The published lift routes do not use these two passages, and the plan does not say whether they are level where they leave the west concourse.',
    sourceIds: [subwayMap.id, accessGuide.id],
  },
  {
    subject: '西15番エレベーターの地下3階',
    reason:
      'The level diagram gives this lift a stop on every floor from B4F to 1F. At B3F it opens onto the car park, which is outside the model, so the link from B4F to B2F is declared as skipping that floor.',
    sourceIds: [subwayMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'The plans mark pairs or give arrows for some units only. Every escalator is passable both ways in the model; the note on the one beside the Hikari Hiroba lift says that it runs up only.',
    sourceIds: [jrMap.id, jrAccess.id, subwayMap.id],
  },
  {
    subject: '地下鉄の構内図の日付',
    reason:
      'Neither subway plan carries a date. They show the Nanakuma Line, which reached Hakata in March 2023, so they are not older than that; later changes cannot be ruled out.',
    sourceIds: [subwayMap.id, wikipedia.id],
  },
  {
    subject: '出口・改札口の中国語表記',
    reason:
      'The subway’s Chinese pages name the lines and the station but no exit and only the generic word for a gate, and JR’s Chinese names for the gates were not found. Proper names of gates and exits therefore stay in Japanese inside the Chinese text.',
    sourceIds: [subwayZh.id, jrMap.id],
  },
] as const;
