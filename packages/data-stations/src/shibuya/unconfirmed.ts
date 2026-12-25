import {
  accessGuide,
  doorPlan,
  goodStream,
  jrMap,
  jrNotice,
  keioMap,
  liftGuide,
  markCity,
  matcha,
  metroAccess,
  metroMap,
  streamGuide,
  tokyuMap,
  walkingGuide,
  wheelchairGuide,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any Shibuya platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which platforms have doors or are to get them, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, doorPlan.id, wikipedia.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: '4社の構内図の時点',
    reason:
      'The plans are from November 2026 (JR East), September 2026 (Keio), August 2026 (Tokyu) and August 2025 (Tokyo Metro). Where two of them speak of the same place, the newer one is followed.',
    sourceIds: [jrMap.id, keioMap.id, tokyuMap.id, metroMap.id],
  },
  {
    subject: 'JR 工事中の区画',
    reason:
      'JR East marks several parts of its concourses as closed until the works end and says that the ways may change. The closed parts are left out, and the street-level areas at the Hachiko and South Gates are not joined inside the station.',
    sourceIds: [jrMap.id, jrNotice.id],
  },
  {
    subject: '地下2階〜地下3階のスロープと動く歩道',
    reason:
      'The Tokyu plan draws a slope on each side of the paid hall between the Miyamasuzaka Central Gate and the Hikarie Gates, with a moving walkway on the western one whose arrow points up to B2F. No source gives a gradient or running hours, and the plan’s step-free line uses the lifts, so all three ways have an unknown step-free state. Their ends are schematic.',
    sourceIds: [tokyuMap.id, wheelchairGuide.id],
  },
  {
    subject: 'エレベーター23・31・32の地下側の階',
    reason:
      'The Tokyu plan prints B2F as the lower stop of these lifts but draws them on the floor that it calls B3F at the Hikarie Gates. The floor slopes from B2F down to the gates, which explains the label. The model puts all three stops on B3F.',
    sourceIds: [tokyuMap.id, wheelchairGuide.id],
  },
  {
    subject: 'エレベーター31・32の地上側',
    reason:
      'The Tokyu plan gives 2F as the upper stop of both without saying what lies there. The venue in Shibuya Stream sends visitors up to the street by lift 32, so that stop is modelled. No source was found for a street stop of lift 31.',
    sourceIds: [tokyuMap.id, goodStream.id],
  },
  {
    subject: 'エレベーター1の地下1階',
    reason:
      'The Tokyu plan gives lift 1 the range 1F to B2F and does not say whether it stops at B1F, as it does say for lift 21. The model has no stop there.',
    sourceIds: [tokyuMap.id],
  },
  {
    subject: 'エレベーター23の途中階',
    reason:
      'The Tokyu plan names two cars, one up to 3F and one up to the street. The stop on the 2F deck and the number of the lift beside the Ginza Line gate come from unofficial guides; Tokyo Metro lists that lift without a number.',
    sourceIds: [tokyuMap.id, metroAccess.id, walkingGuide.id, wheelchairGuide.id],
  },
  {
    subject: 'JR ハチ公改札（出口専用）の幅',
    reason:
      'The JR plan of November 2026 says that every gate has a step-free way. A wheelchair user’s guide of November 2025 found no wide gate in the exit-only line and sends wheelchairs to the main line beside it. The exit-only gate has an unknown step-free state.',
    sourceIds: [jrMap.id, wheelchairGuide.id],
  },
  {
    subject: 'JR 1・2番のりば エレベーターF',
    reason:
      'The JR plan of November 2026 draws lift F from platforms 1 and 2 to the South and Central Gates. A guide of November 2025 says that no such lift exists yet and sends wheelchairs over platforms 3 and 4. The newer plan is followed.',
    sourceIds: [jrMap.id, wheelchairGuide.id],
  },
  {
    subject: 'JR線と京王井の頭線の段差のない経路',
    reason:
      'The indoor way from 3F has a long stair. The way with lifts goes along the street, and only unofficial guides describe it. Every street section on it has an unknown step-free state, so these routes are flagged.',
    sourceIds: [jrMap.id, liftGuide.id, wheelchairGuide.id],
  },
  {
    subject: '地上の歩行者経路の段差',
    reason:
      'Hachiko Square to the West Exit, the Miyamasuzaka Exit to the East Exit, and the streets around Shibuya Mark City are open streets. No operator says that they are level, so the model leaves their step-free state open.',
    sourceIds: [jrNotice.id, matcha.id, walkingGuide.id, wheelchairGuide.id],
  },
  {
    subject: '明治通りの横断（渋谷ヒカリエ側〜東口）',
    reason:
      'No plan draws the crossing between exit B5 or the Ginza Line’s Meiji-dori Gate and the East Exit. The model joins the two sides below ground, over B3F.',
    sourceIds: [tokyuMap.id, metroMap.id],
  },
  {
    subject: '2階デッキ〜渋谷ヒカリエ',
    reason:
      'The JR plan and Tokyo Metro’s view point from the 2F deck toward Shibuya Hikarie, and a guide says that the way goes up a slope. Neither shows where it meets the Ginza Line gate for Hikarie, so the deck and the lobby outside that gate are not joined and no route starts in the lobby.',
    sourceIds: [jrMap.id, metroMap.id, wheelchairGuide.id],
  },
  {
    subject: '2階デッキ〜渋谷ストリーム',
    reason:
      'Only an unofficial guide of November 2025 describes this way. It is modelled with an unknown step-free state.',
    sourceIds: [wheelchairGuide.id],
  },
  {
    subject: '渋谷ストリームの館内エレベーターの2階',
    reason:
      'The venue sends visitors by the building’s lift from 3F to the street. It lists facilities on 2F as well but does not say that this lift stops there, so the model has no stop on 2F.',
    sourceIds: [goodStream.id, streamGuide.id],
  },
  {
    subject: '渋谷フクラス・西口地下歩道経由の経路',
    reason:
      'The venue in Shibuya Stream gives a route from the Inokashira Line over Shibuya Fukuras, lift 44 and lift 45 to the JR New South Gate, and a guide describes a passage below the West Exit. No operator’s plan draws them, so they are not modelled.',
    sourceIds: [goodStream.id, wheelchairGuide.id],
  },
  {
    subject: 'しぶちか付近のデッキから西口への階段',
    reason:
      'One older unofficial guide mentions a stair from 2F down to the West Exit. The JR plan of November 2026 does not draw it. It is not modelled.',
    sourceIds: [walkingGuide.id, jrMap.id],
  },
  {
    subject: '京王 改札内エレベーター',
    reason:
      'Keio’s plan of September 2026 draws a lift between the West Gate hall and platforms 1 and 2. An older unofficial guide says that there is none. The plan is followed.',
    sourceIds: [keioMap.id, walkingGuide.id],
  },
  {
    subject: '京王 アベニュー口〜渋谷マークシティのエレベーター（4階）',
    reason:
      'Keio draws stairs only inside the Avenue Gate. Outside it, Shibuya Mark City puts the gate on the floor where the public lift stops, but no plan shows the way between them. That way and the gate have an unknown step-free state.',
    sourceIds: [keioMap.id, markCity.id],
  },
  {
    subject: '出口A12（MAGNET by SHIBUYA109）',
    reason:
      'The Tokyu plan draws one stair up from B2F beside the Hachiko Gate and labels it with the name of the shopping building. It appears neither on the B1F plan nor at the street, and no source was found that says on which floor it ends. The exit is not modelled and no route ends there.',
    sourceIds: [tokyuMap.id],
  },
  {
    subject: '東急フードショー脇の番号のない出口',
    reason:
      'The B1F plan marks an exit without a number at the south side of the food hall. It is reached through the shop, so it is not modelled.',
    sourceIds: [tokyuMap.id],
  },
  {
    subject: '東急フードショー〜渋谷マークシティ',
    reason:
      'The Tokyu plan points from B1F through the food hall to Shibuya Mark City. The way runs through a shop with its own opening hours and is not modelled.',
    sourceIds: [tokyuMap.id],
  },
  {
    subject: 'JR 3・4番のりばのホームドア',
    reason:
      'The sources record the plan for doors on the Yamanote Line platforms. None was found that says whether platforms 3 and 4 have doors, so those tracks carry no statement.',
    sourceIds: [accessGuide.id, doorPlan.id, wikipedia.id],
  },
  {
    subject: '東京メトロのバリアフリー設備ページの出口番号',
    reason:
      'The page was revised in June 2020 and uses exit numbers from before the change to A, B and C numbers. The model takes the lifts and escalators from it and every exit number from the Tokyu plan.',
    sourceIds: [metroAccess.id, tokyuMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'The Tokyu plan gives arrows, and some units change direction with the time of day. The other plans mark escalators without one. Where a plan gives a single fixed direction it is entered; all others are passable both ways in the model.',
    sourceIds: [tokyuMap.id, jrMap.id, keioMap.id, metroMap.id],
  },
] as const;
