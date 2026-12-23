import {
  accessGuide,
  jrMap,
  jrNarrowing,
  jrPlatform11,
  jrTohoWay,
  odoriMap,
  sapporoMap,
  transferGuide,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any platform here. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which subway platforms have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, wikipedia.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: '地下1階（JR・大通）と南北線改札の深さ',
    reason:
      'JR prints B1 for the basement under its station. The Namboku Line gates are B1 too according to Wikipedia, yet stairs and the Exit 2 lift lead down from the first to the second. The model calls the JR basement M1F and keeps B1F for the subway gates.',
    sourceIds: [jrMap.id, sapporoMap.id, wikipedia.id],
  },
  {
    subject: '東豊線さっぽろ駅の階表記',
    reason:
      'JR prints B2F for the Toho Line concourse and Wikipedia puts its platform on B3, but the corridor from the Namboku Line gates (B1) is a slope without stairs. The model draws both concourses on B1F and both platforms on B2F; the Toho Line is deeper in reality.',
    sourceIds: [sapporoMap.id, jrTohoWay.id, wikipedia.id],
  },
  {
    subject: 'JR 高架ホームの階表記',
    reason:
      'The JR plans label only 1F and B1. The platforms are drawn one floor above the gates, so the model calls them 2F.',
    sourceIds: [jrMap.id],
  },
  {
    subject: '新幹線工事中の設備（2026年10月21日現在）',
    reason:
      'Stairs, escalators and lifts crossed out on the plan are left out: one lift and one stairway near the East Concourse, two escalators in the west and one in the east. Notices dated 2024 expected the narrow passages to last until 2026–2027, and changes after the plan were not found.',
    sourceIds: [jrMap.id, jrNarrowing.id],
  },
  {
    subject: '東コンコース南側の階段（1階と地下1階の図の矛盾）',
    reason:
      'The 1F plan crosses out a stairway that the basement plan of the same date calls usable. It is not modelled; the stairs and escalator beside it are.',
    sourceIds: [jrMap.id],
  },
  {
    subject: 'JR 1階コンコースと南口・北口広場の段差',
    reason:
      'The plan draws concourses, indoor way and plazas as one surface, and the accessibility guide confirms a step-free way from street to gates without saying which. These walks are flagged as unconfirmed.',
    sourceIds: [jrMap.id, accessGuide.id],
  },
  {
    subject: 'JR 地下1階の通路とアピア・ステラプレイスの段差',
    reason:
      'No plan says whether the basement passages are level. Lifts join them to the street and to the subway, so step-free routes between JR and the subway are found but flagged as unconfirmed.',
    sourceIds: [jrMap.id, jrNarrowing.id],
  },
  {
    subject: '札幌駅前通地下歩行空間の長さと途中の出入口',
    reason:
      'The walkway is several blocks long. It is drawn a few units long, without its own exits, lifts and plazas, and no source read here states that it is level at both ends, so walks through it are flagged as unconfirmed.',
    sourceIds: [sapporoMap.id, odoriMap.id, wikipedia.id],
  },
  {
    subject: '西2丁目地下歩道の北側',
    reason:
      'This underground way opened on 13 September 2018 and starts beside Exit 30 at Odori. The Odori plan cuts it off at the edge and the Sapporo plan does not draw it, so the model shows its southern end only and does not join it to Sapporo Station.',
    sourceIds: [sapporoMap.id, odoriMap.id, wikipedia.id],
  },
  {
    subject: 'さっぽろ駅 4・5番、大通駅 3・4・9番出入口',
    reason:
      'Closed according to the city’s plans. For Odori the plan prints day and month without a year (exits 4 and 9 from 8 May, exit 3 from 9 July). None is modelled; Sapporo has no exits 1, 7 or 12.',
    sourceIds: [sapporoMap.id, odoriMap.id, accessGuide.id],
  },
  {
    subject: '大通駅 7・8・11・22・25・30番出入口',
    reason:
      'Their labels stand beside shops or point at several stairways, so the plan does not show where each one leaves the concourse. They are not modelled; the street lifts beside exits 8 and 30 are.',
    sourceIds: [odoriMap.id],
  },
  {
    subject: '大通駅の改札口の名称',
    reason:
      'The plan names only the West Gate of the Tozai Line and the two gates of the Toho Line. The other seven gate lines carry a descriptive name that says so in its note.',
    sourceIds: [odoriMap.id],
  },
  {
    subject: '大通駅 地下2階 東西線コンコースの東西',
    reason:
      'The tracks of the Namboku Line cut the concourse in two. The plan shows no way across on B2, so the halves meet only on the Tozai Line platform below or through the gates.',
    sourceIds: [odoriMap.id],
  },
  {
    subject: '大通駅 24・26番出入口側から地下3階への階段',
    reason:
      'Two stairways with escalators pass B2 on the plan without a landing there. The model joins B1 and B3 directly; a landing on B2 cannot be ruled out.',
    sourceIds: [odoriMap.id],
  },
  {
    subject: '大通駅 東豊線 南側の踊り場',
    reason:
      'A landing between the B2 concourse and the two Toho Line platforms has no floor label. It is drawn on B3F and not joined to the rest of that floor.',
    sourceIds: [odoriMap.id],
  },
  {
    subject: '改札の段差（階段だけに通じる改札口）',
    reason:
      'The barrier-free route of the plans leads to other gates, and nothing says whether these gate lines are level: both North Gates at Sapporo and seven gates at Odori.',
    sourceIds: [sapporoMap.id, odoriMap.id],
  },
  {
    subject: '地上の歩道',
    reason:
      'No plan draws the pavements between the exits. Each exit has its own patch of street; some are drawn longer to keep the 1F plan in one piece, but gaps remain and no link joins two patches. An exit with stairs only has no step-free route in the model.',
    sourceIds: [sapporoMap.id, odoriMap.id],
  },
  {
    subject: 'JR ホームのホームドア',
    reason:
      'Neither the JR plans nor the accessibility guide says anything about platform doors at JR Sapporo. The tracks carry no statement in the model.',
    sourceIds: [jrMap.id, accessGuide.id],
  },
  {
    subject: 'JR の番線別の行先',
    reason:
      'JR publishes only that rapid Airport trains use tracks 5 and 6 and the Gakuen-toshi Line track 11. The other directions follow the table on Wikipedia; trains can use another track.',
    sourceIds: [jrPlatform11.id, wikipedia.id],
  },
  {
    subject: '南北線さっぽろ駅の新ホーム',
    reason:
      'A platform for trains toward Asabu is under construction. It is not in service, so both directions stay on the island platform.',
    sourceIds: [wikipedia.id, transferGuide.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'The plans mark some escalators as up or down only, others not at all, and the flow can change during the day. Every escalator is passable both ways in the model.',
    sourceIds: [jrMap.id, sapporoMap.id, odoriMap.id],
  },
] as const;
