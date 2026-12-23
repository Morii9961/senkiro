import {
  accessGuide,
  aonamiMap,
  jrAccess,
  jrMap,
  kintetsuJrRoute,
  kintetsuMap,
  kintetsuSubwayRoute,
  meitetsuMap,
  subwayMap,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any Nagoya platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, wikipedia.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: '名鉄と近鉄の階表記',
    reason:
      'Meitetsu prints B2F for its platforms and Kintetsu B1F for its own, yet a gate without stairs joins them, and Kintetsu draws stairs up from its B1F lobby to the Meitetsu gate floor. The model uses Kintetsu’s labels: both platform floors are B1F and the Meitetsu gate floor is M1F.',
    sourceIds: [meitetsuMap.id, kintetsuMap.id, wikipedia.id],
  },
  {
    subject: '桜通線 改札階の深さ',
    reason:
      'The subway plan prints no floor label. The accessibility guide calls the gate floor the second basement level; Wikipedia gives the third for the gates and the fourth for the platform. The model follows Wikipedia, because the Higashiyama Line platform already fills the second level where the two lines cross.',
    sourceIds: [subwayMap.id, accessGuide.id, wikipedia.id],
  },
  {
    subject: 'JR・新幹線・あおなみ線ホームの階表記',
    reason:
      'Neither JR Central nor the Aonami Line prints a floor label, on the plan or on the accessibility page. The platforms are drawn one floor above the passages, so the model calls them 2F.',
    sourceIds: [jrMap.id, jrAccess.id, aonamiMap.id],
  },
  {
    subject: '広小路口 前の道の段差（桜通口側・名鉄 1階）',
    reason:
      'Kintetsu and Meitetsu both send lift users through this street-level stretch, and three plans draw it as continuous, but none states that it is step-free. Routes through it are flagged as unconfirmed.',
    sourceIds: [jrMap.id, meitetsuMap.id, kintetsuJrRoute.id],
  },
  {
    subject: '名駅通り 西側歩道と桜通口 駅前',
    reason:
      'The pavement in front of Meitetsu and Kintetsu and the forecourt of the Sakuradori Exit each appear on one plan only, with arrows pointing off the edge. They are not linked, so the two street exits there have no step-free route in the model.',
    sourceIds: [meitetsuMap.id, kintetsuMap.id, jrMap.id],
  },
  {
    subject: '地下鉄 1・3・5・7・13番出入口',
    reason:
      'The subway plans draw stairs only at these exits and no lift beside them. Street level between the exits is not drawn on any plan, so each has its own patch of street and no step-free route.',
    sourceIds: [subwayMap.id],
  },
  {
    subject:
      '改札の段差（名鉄 南・中央・北・東、近鉄 正面、名鉄・近鉄連絡、東山線 南、桜通線 西中）',
    reason:
      'The operators’ step-free routes avoid these gates and the plans do not say whether the gate line itself is level.',
    sourceIds: [meitetsuMap.id, kintetsuMap.id, subwayMap.id],
  },
  {
    subject: '近鉄 正面改札口 1階方面のエレベーター',
    reason:
      'The transfer guide dated 20 January 2026 draws a lift beside the escalator; the station plan dated 1 August 2026 does not. The newer plan is followed and the lift is left out.',
    sourceIds: [kintetsuJrRoute.id, kintetsuMap.id],
  },
  {
    subject: '近鉄 連絡橋の途中の改札',
    reason:
      'The plan draws a small landing with its own gate line half-way along the M1F footbridge, without a name, opening hours or a way out of it. It is not modelled.',
    sourceIds: [kintetsuMap.id],
  },
  {
    subject: '近鉄 3・4番線の降車ホーム',
    reason:
      'The plan marks the second platform from the west as the alighting platform. The model gives it no departures; which trains open their doors on that side is not published.',
    sourceIds: [kintetsuMap.id],
  },
  {
    subject: 'JR 名古屋駅 1番線',
    reason:
      'Closed for construction since 1 October 2019 according to the note on the JR plan. The track is left out, so the first platform shows track 2 only.',
    sourceIds: [jrMap.id],
  },
  {
    subject: 'ホームドアの有無が分からない番線',
    reason:
      'No source lists platform doors for JR tracks 2–4 and 10–13, Kintetsu tracks 1, 2, 4 and 5, or any Meitetsu track. These tracks carry no statement in the model; Kintetsu plans doors on track 2 in fiscal 2026.',
    sourceIds: [accessGuide.id, wikipedia.id],
  },
  {
    subject: 'JPタワー名古屋のエレベーター',
    reason:
      'The Higashiyama Line plan points to a lift in JP Tower Nagoya next to the way to the bus terminal but does not draw its stops. Only the JR Gate Tower lift, which Kintetsu’s transfer guide describes floor by floor, is modelled.',
    sourceIds: [subwayMap.id, kintetsuSubwayRoute.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'Most plans mark an up-and-down pair or give no direction for a single unit. Every escalator is passable both ways in the model. JR states that track 2 has no down escalator.',
    sourceIds: [jrAccess.id, meitetsuMap.id, kintetsuMap.id, subwayMap.id, aonamiMap.id],
  },
] as const;
