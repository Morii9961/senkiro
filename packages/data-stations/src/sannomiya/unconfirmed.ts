import {
  accessGuide,
  cityMap,
  hankyuArticle,
  hankyuMap,
  hanshinArticle,
  hanshinMap,
  jrArticle,
  jrNews,
  kaiganArticle,
  kaiganMap,
  kaiganStation,
  osm,
  portLinerArticle,
  portLinerStation,
  seishinAccess,
  seishinArticle,
  seishinMap,
  wardAccess,
} from './sources.ts';

/**
 * No source gives measured door positions for any Sannomiya platform. Trains must therefore not
 * open their doors against the doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [
    jrArticle.id,
    hankyuArticle.id,
    hanshinArticle.id,
    seishinArticle.id,
    portLinerArticle.id,
  ],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: 'JR三ノ宮駅 改札内の設備と階',
    reason:
      'JR West refuses scripted requests for its station plan. Gates, floors, stairs and the two platform lifts come from the accessibility guide, which predates 2018. Its platforms are not numbered as a floor; the model draws them on 3F because stairs lead up to them from the 2F West Gate.',
    sourceIds: [accessGuide.id, jrArticle.id],
  },
  {
    subject: 'JR西口改札内のエスカレーター',
    reason:
      'The accessibility guide draws stairs only. The Kobe Shimbun report on their renewal in February 2025 mentions escalators between the West Gate and the platforms, so one is drawn beside each stair; number and direction are unknown.',
    sourceIds: [accessGuide.id, jrNews.id],
  },
  {
    subject: 'JR三ノ宮駅周辺の工事',
    reason:
      'A new station building is under construction until fiscal 2029. The Hanshin plan of 31 December 2025 shows temporary stairs and a closed passage; only the stairs at the Hanshin West Gate are modelled. The way may have changed since.',
    sourceIds: [hanshinMap.id, cityMap.id],
  },
  {
    subject: 'JR西口とポートライナーを結ぶデッキ',
    reason:
      'The city plan draws a deck past the future station building, and the old accessibility guide draws one through the demolished building. Whether passengers can walk along the deck today is not stated, so the two decks are not joined.',
    sourceIds: [cityMap.id, accessGuide.id],
  },
  {
    subject: 'ポートライナー改札前デッキの階',
    reason:
      'The operator prints 2F for its gate floor. The city plan colours the same deck as third-floor level. The operator’s number is kept.',
    sourceIds: [portLinerStation.id, cityMap.id],
  },
  {
    subject: '阪急神戸三宮駅の階番号',
    reason:
      'The operator’s plan names a gate floor, a first floor and an underground floor. The accessibility guide calls the gate floor 2F; the platforms above it are drawn on 3F.',
    sourceIds: [hankyuMap.id, accessGuide.id],
  },
  {
    subject: '西神・山手線とさんちかの間の段差',
    reason:
      'The step-free plans of both subway stations point towards this passage, but its middle belongs to neither plan. Routes through it and on to the Kaigan Line are offered as unconfirmed step-free routes.',
    sourceIds: [seishinAccess.id, kaiganMap.id, cityMap.id],
  },
  {
    subject: '阪急西口と東口を結ぶ地上の道',
    reason:
      'No plan draws the pavement between the two ends of the Hankyu station. It is the only inferred link in the model: without it, people outside the gates could only pass through the Hankyu paid area. Whether it is level is not stated.',
    sourceIds: [hankyuMap.id, cityMap.id],
  },
  {
    subject: '改札の段差（JR西口・東口、阪急西口）',
    reason:
      'No source describes a step-free route through these gates. Behind the JR West Gate and the Hankyu West Gate there are only stairs and escalators; the JR East Gate shares its hall with the Central Gate, but only the Central Gate is on the drawn route.',
    sourceIds: [accessGuide.id, hankyuMap.id, wardAccess.id],
  },
  {
    subject: '海岸線 1・2番のりばのホームドア',
    reason:
      'Neither the operator’s station page nor the station article mentions platform doors. The field is left empty instead of saying there are none.',
    sourceIds: [kaiganStation.id, kaiganArticle.id],
  },
  {
    subject: '三宮・花時計前駅の改札階',
    reason:
      'The operator prints B1 for the gate and B2 for the platform. The article calls the gate floor a basement mezzanine. The operator’s numbers are kept.',
    sourceIds: [kaiganStation.id, kaiganArticle.id],
  },
  {
    subject: '阪神2番のりばの降車側と車止め',
    reason:
      'The article describes boarding on the north side of track 2 and arrivals on the south side, beside platform 3. The south face is not modelled as a second platform 2. A buffer can only be recorded for a whole platform, so the end of track 2 is not marked either.',
    sourceIds: [hanshinArticle.id, hanshinMap.id],
  },
  {
    subject: '番線の並びと方位',
    reason:
      'Track numbers and platform sides were compared with OpenStreetMap. All lines run from south-west to north-east; the model turns them to the horizontal, as the printed plans do, so its north is only approximate.',
    sourceIds: [osm.id, accessGuide.id],
  },
  {
    subject: '省いた出口と地下街',
    reason:
      'West Exits 2 and 3 (one flight of West Exit 3 is closed) and East Exits 1, 2 and 4 of the Seishin-Yamate Line, Exits 2 and 4 of the Kaigan Line, the underground passages to Sun City and Motomachi and the shops of Santica are not modelled.',
    sourceIds: [seishinMap.id, kaiganMap.id, cityMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'Only Hankyu prints running directions, for two units at the West Gate, and one of them changes at 17:00. Every escalator is passable both ways in the model; stairs run beside all but one.',
    sourceIds: [hankyuMap.id, seishinMap.id],
  },
] as const;
