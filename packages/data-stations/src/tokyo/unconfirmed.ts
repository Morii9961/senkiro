import {
  accessGuide,
  jrCentralMap,
  jrMap,
  metroAccess,
  metroOtemachiMap,
  metroTokyoMap,
  toeiMap,
  wikipediaTokyo,
} from './sources.ts';

/**
 * No source gives measured door positions for any platform here. Trains must therefore not open their
 * doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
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
    subject: '行幸地下通路・二重橋前駅方面・各ビル地下の通路',
    reason:
      'The JR East and Tokyo Metro plans show the mouths of these passages and stop there. No operator plan covers them from end to end, so they are not linked. Nijubashimae and the Marunouchi buildings are outside the model.',
    sourceIds: [jrMap.id, metroTokyoMap.id, metroOtemachiMap.id],
  },
  {
    subject: '東京駅と大手町駅の間の地上の道',
    reason:
      'Toei sends passengers for the JR Marunouchi North Exit to Exits D1 and D3. The pavement from there is one place whose steps are unknown. From Exits D6 and D7, which have lifts, the same pavement is inferred; it is the only step-free way from the Mita Line to JR that does not pass the gates of Tokyo Metro.',
    sourceIds: [toeiMap.id, jrMap.id],
  },
  {
    subject: '東京国際フォーラム方面出口と丸の内駅前広場の間の歩道',
    reason:
      'Outside the gates the Keiyo Line exits reach the main station by stairs only (Marunouchi Free Passage). The pavement is inferred so that people without a JR ticket have a way without stairs. The JR East plan draws it only as far as Marunouchi 1-chome.',
    sourceIds: [jrMap.id],
  },
  {
    subject: '大手町駅 A5出口とE1出口の間の歩道',
    reason:
      'The lobby of the Otemachi 2-chome Gate has steps on its only indoor side. Its lift goes to Exit A5. The pavement to Exit E1 next door is inferred, with unknown steps.',
    sourceIds: [metroOtemachiMap.id, metroAccess.id],
  },
  {
    subject: '大手町駅 鎌倉橋方面改札の外（A1・A2出口）',
    reason:
      'The lobby beyond this gate meets the rest of the station on the street only, and no plan shows that street. The gate and its lobby are modelled; the two exits are left out, because every indoor way from them would run through the paid area of Tokyo Metro.',
    sourceIds: [metroOtemachiMap.id],
  },
  {
    subject: '丸ノ内線 大手町駅ホームの階',
    reason:
      'The plan prints no floor for these platforms and draws them half a floor below the 2-chome Gate and one floor above the passage marked B2F. They are placed on B1F. The stairs, escalators and lift between the gate and the platforms are therefore level links with a note, not flights.',
    sourceIds: [metroOtemachiMap.id, metroAccess.id],
  },
  {
    subject: '三田線・千代田線・半蔵門線（大手町）と丸ノ内線（東京）のホームの階',
    reason:
      'None of these platforms carries a printed floor label. Each is placed one floor below the concourse that does: B2F, B2F, B4F and B2F.',
    sourceIds: [metroOtemachiMap.id, metroTokyoMap.id, toeiMap.id],
  },
  {
    subject: 'JR 1・2番線の階',
    reason:
      'JR East prints 2F for the Chuo Line platform. Wikipedia describes it as standing at the height of a third floor, above the other platforms. The printed 2F is kept.',
    sourceIds: [jrMap.id, wikipediaTokyo.id],
  },
  {
    subject: '東海道新幹線 14・15番線の車止め',
    reason:
      'JR East draws buffers at the north end of tracks 16–19 and lets the lines of tracks 14 and 15 run on. JR Central draws no track ends. The platform is left without a terminus.',
    sourceIds: [jrMap.id, jrCentralMap.id],
  },
  {
    subject: '東西線 西改札と C14 エレベーターの間',
    reason:
      'The 2026 plan draws lift C14 down to B2F, where a passage leads to the West Gate, but the step-free line ends at B1F. The accessibility page still carries an older notice that the Tozai Line cannot be reached from the Chiyoda and Hanzomon side without steps. The passage is kept with unknown steps.',
    sourceIds: [metroOtemachiMap.id, metroAccess.id],
  },
  {
    subject: '三田線 D出口側通路と C出口側通路の境',
    reason:
      'Both operators draw one level passage, but neither prints a step-free line between Exit D6 and Exit C14. The two halves are joined with unknown steps.',
    sourceIds: [toeiMap.id, metroOtemachiMap.id],
  },
  {
    subject: '大手町駅の改札名',
    reason:
      'The accessibility page and the 2013 diagram of the guide still use 中央口, 中央東口 and 丸の内方面改札. The 2026 plan calls them 西改札（大手町駅前交差点）, 中央改札 and, for the Marunouchi Line, 大手町二丁目方面改札. The names of the plan are used.',
    sourceIds: [metroOtemachiMap.id, metroAccess.id, accessGuide.id],
  },
  {
    subject: '段差の有無が示されていない改札と通路',
    reason:
      'JR East draws a step-free line for the ways it recommends only. Passages drawn level without that line, five JR Central gates, the gates between the two Shinkansen halls and the gates that lead to stairs only are marked unknown.',
    sourceIds: [jrMap.id, jrCentralMap.id, metroOtemachiMap.id],
  },
  {
    subject: '描いていない出口・階段',
    reason:
      'At Otemachi one street exit is drawn per public lift, plus Exits D1 and D3; the other stair exits are left out. At Tokyo Station some street stairs of the Yaesu malls and the 1-chome stair of the Keiyo Line are left out as well.',
    sourceIds: [metroOtemachiMap.id, toeiMap.id, jrMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'Tokyo Metro lists some escalators at Otemachi as running up only, and those are one-way here. The other plans mark a pair or give no direction, so the remaining escalators are passable both ways.',
    sourceIds: [metroAccess.id, jrMap.id, jrCentralMap.id, toeiMap.id],
  },
] as const;
