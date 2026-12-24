import {
  accessGuide,
  cityMap,
  cityText,
  hanshinMap,
  jrArticle,
  kintetsuMap,
  metroArticle,
  metroMap,
  nankaiArticle,
  nankaiMap,
  osm,
} from './sources.ts';

/**
 * No source gives measured door positions for any Namba platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, nankaiArticle.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: 'JR難波駅 OCAT連絡通路の階（B1F と B2F）',
    reason:
      'The passage leaves the subway concourse on B1F, slopes down and is printed B2F by the city where it meets the OCAT lift; the JR gate above it is printed B1F. No plan says where along the way the floor changes, so the whole passage stays on B1F and the JR gate floor is a separate “OCAT B1F” half a floor higher.',
    sourceIds: [cityMap.id, cityText.id],
  },
  {
    subject: 'JR難波駅 改札内の階段・エスカレーター',
    reason:
      'JR West refuses scripted requests for its station plan. The city lists lifts 32 and 33 between the gate and the platforms and draws no stairs or escalators there, so only the lifts are modelled and which lift serves which platform follows their position on the city map.',
    sourceIds: [cityMap.id, jrArticle.id],
  },
  {
    subject: 'JR難波駅 番線の並び',
    reason:
      'No operator plan was read. OpenStreetMap numbers the tracks 1 to 4 from east to west, which agrees with the pairs 1·2 and 3·4 in the station article.',
    sourceIds: [osm.id, jrArticle.id],
  },
  {
    subject: '近鉄・阪神 1〜3番のりばのホームドア',
    reason:
      'The accessibility guide has no platform-door record for this station and neither operator mentions any. The field is left empty instead of saying there are none.',
    sourceIds: [accessGuide.id, kintetsuMap.id, hanshinMap.id],
  },
  {
    subject: '南海 降車側ホームの扱い',
    reason:
      'The operator’s plan draws a second platform beside tracks 2–7 in grey and only the boarding side in yellow, without a legend. They are named arrivals only. The article confirms this use for platform 9 beside track 8 and for the former platform beside track 1, now platform 0.',
    sourceIds: [nankaiMap.id, nankaiArticle.id],
  },
  {
    subject: '南海 0・1番のりばの車止め位置',
    reason:
      'The article puts these buffers about 80 m further south than the others. The drawn platforms all start at the North Gate concourse, as on the operator’s plan.',
    sourceIds: [nankaiArticle.id, nankaiMap.id],
  },
  {
    subject: '南海 エレベーター1号の地下1階のりば',
    reason:
      'The city labels its lowest stop “Namba CITY, toward Osaka Metro (B1F)”, but no plan draws the way from there to the subway and the city’s walking directions use lift 6 instead. The stop is left out.',
    sourceIds: [cityMap.id, cityText.id],
  },
  {
    subject: '改札の段差（千日前線 東、近鉄・阪神 東、四つ橋線 南、南海 中央・南）',
    reason:
      'No source describes a step-free route through these five gates: each leads only to stairs and escalators on at least one side. Whether the gate line itself is level is not stated. Changing between the two east gates on B2F is therefore offered as an unconfirmed step-free route.',
    sourceIds: [cityMap.id, metroMap.id, kintetsuMap.id, nankaiMap.id],
  },
  {
    subject: '御堂筋線 北西改札の出場専用',
    reason:
      'Only the station article says exit only; the operator’s plan marks just the two south gates as one-way. The model lets people leave through it and enter through the North East Gate next to it.',
    sourceIds: [metroArticle.id, metroMap.id],
  },
  {
    subject: '出口24 エレベーターの運転時間',
    reason:
      'The operator’s current plan prints 8:00–20:00; the 2023 accessibility diagram prints 7:30–22:45. The operator’s hours are kept.',
    sourceIds: [metroMap.id, accessGuide.id],
  },
  {
    subject: '南海 2階南改札口の外側',
    reason:
      'The plan shows ways to Namba CITY South and Namba Parks but no way back to the other exits, so the South Gate lobby ends at the gate.',
    sourceIds: [nankaiMap.id],
  },
  {
    subject: '省いた出口と地下街',
    reason:
      'Osaka Metro numbers 32 exits. Those with a lift and the two at the south end of the Yotsubashi Line are modelled; the rest, exit 26-D (closed until the end of March 2032, planned), lift 29, NAMBA Nannan and the streets between exits are not.',
    sourceIds: [metroMap.id, cityMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'The plans give no running direction for most units, so every escalator is passable both ways in the model.',
    sourceIds: [metroMap.id, kintetsuMap.id, nankaiMap.id],
  },
] as const;
