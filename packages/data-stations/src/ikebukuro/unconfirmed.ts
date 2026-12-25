import {
  accessGuide,
  jrMap,
  jrMapEn,
  metroAccess,
  metroMap,
  metroMapZh,
  seibuMap,
  signGuide,
  tobuMap,
  tobuStation,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any Ikebukuro platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The accessibility guide and Wikipedia say which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, wikipedia.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections = [
  {
    subject: '東武の構内マップの日付',
    reason:
      'The Tobu plan prints no date, and its file name suggests December 2023. Its gates and lifts agree with the JR drawing of February 2026, so it is used as it stands.',
    sourceIds: [tobuMap.id, jrMap.id],
  },
  {
    subject: 'JR ホームの階数',
    reason:
      'JR prints 1F as the heading of the sheet with the platforms, not beside each platform. Wikipedia calls the station ground-level (地上駅), and JR’s oblique drawing puts the platforms one floor above the B1F gates. All three agree on 1F, which the model uses.',
    sourceIds: [jrMap.id, wikipedia.id],
  },
  {
    subject: '東武ホームのエスカレーター',
    reason:
      'Tobu’s station page lists escalators among the facilities, while Tobu’s plan and the JR drawing show only stairs and lifts between the platforms and B1F. No escalator is modelled there.',
    sourceIds: [tobuStation.id, tobuMap.id, jrMap.id],
  },
  {
    subject: '東武ホームの線数',
    reason:
      'The accessibility guide writes 行止式3面5線. Wikipedia and the plans show three tracks with five numbered faces. The model keeps five faces and says in the notes which of them share a track.',
    sourceIds: [accessGuide.id, wikipedia.id, tobuMap.id],
  },
  {
    subject: '4番出口と5番出口のエレベーター',
    reason:
      'The Tokyo Metro plan draws two lifts marked 地上へ beside exit 5. The accessibility page calls it the lift of exit 4 (Esola), and the exit list gives a lift to exit 4 and none to exit 5. The lifts stand beside exit 5 here and the note says so.',
    sourceIds: [metroMap.id, metroAccess.id],
  },
  {
    subject: '34番出口と35番出口のエレベーター',
    reason:
      'Tokyo Metro’s accessibility page runs the lift east of the Central Passage East Gate to exit 34 and the escalators to exit 35, while its exit list gives the lift to exit 35. One lift is modelled, beside exit 35.',
    sourceIds: [metroAccess.id, metroMap.id],
  },
  {
    subject: '4番出口と西口（南）の対応',
    reason:
      'Tokyo Metro prints 4 at the end of a short way south of the South Passage West Gate; Tobu prints 西口（南） beside the Yurakucho Line gate. That they are the same exit was read only as a search extract of the ward’s sign guideline.',
    sourceIds: [metroMap.id, tobuMap.id, signGuide.id],
  },
  {
    subject: '方角つきの出口名と番号の対応',
    reason:
      'JR prints the East and West Exits by compass name and Tokyo Metro by number. The pairs 19, 20a, 22, 37 and 38 come from a search extract of the ward’s sign guideline, whose file is no longer online. Their positions on the two plans agree.',
    sourceIds: [signGuide.id, jrMap.id, metroMap.id],
  },
  {
    subject: '東口（南）の階段',
    reason:
      'Seibu’s stair H and Tokyo Metro’s exit 38 are both reached by steps at the east end of the South Passage, and JR draws one corridor there. They are modelled as one stair.',
    sourceIds: [seibuMap.id, metroMap.id, jrMap.id],
  },
  {
    subject: '8番出口の階段の位置',
    reason:
      'Exit 8 is drawn on top of the steps between the West and Central Passages. Whether its stairs start below or above those steps cannot be read; they start from the West Passage here.',
    sourceIds: [metroMap.id],
  },
  {
    subject: '図にない出口 22・29・33番',
    reason:
      'The exit list names exits 22, 29 and 33, which the Tokyo Metro plan does not draw. Exit 22 is modelled from the JR plan as the East Exit (North). Exits 29 and 33 are left out. Exit 42 is drawn on the plan and missing from the list.',
    sourceIds: [metroMap.id, jrMap.id],
  },
  {
    subject: 'C1 出口の表記',
    reason:
      'The plan prints C1a and C1b where the exit list has C1 and C1b. The plan’s labels are used.',
    sourceIds: [metroMap.id],
  },
  {
    subject: '時間制限のある出口',
    reason:
      'Exits 1a, 1b, 2a, 39, 40 and C4 carry an asterisk for limited hours, and no page read gives the hours. The model keeps them open and says in the hours note that they are limited.',
    sourceIds: [metroMap.id],
  },
  {
    subject: '2b番出口から地上まで',
    reason:
      'The plan draws 2b as an opening on B1F without stairs or a lift. The exit is placed on B1F and nothing is drawn beyond it.',
    sourceIds: [metroMap.id],
  },
  {
    subject: '段差の有無が書かれていない地下通路',
    reason:
      'The way toward exits 42 and 43, the South Passage toward exit 3 and PASSAGE DE METRO are off the step-free line and no text describes their floor. Their step-free state is unknown, and routes over them are flagged.',
    sourceIds: [metroMap.id, metroAccess.id],
  },
  {
    subject: '階段だけにつながる改札の段差',
    reason:
      'JR Central Gate 2, North and Metropolitan Gates, Tobu Central 2 and North Gates and four Tokyo Metro gates lead only to stairs or escalators. No source describes the gate lines themselves, so their step-free state is unknown.',
    sourceIds: [jrMap.id, tobuMap.id, metroMap.id],
  },
  {
    subject: 'メトロポリタンプラザ側のエレベーター',
    reason:
      'The accessibility guide gives hours (6:10–23:00) for a centre lift on the Metropolitan Plaza side that JR passengers may use. No plan draws it and no page states its floors, so it is not modelled. Without it, the only lift route in the model between the West Exit (South) square and B1F leads through the Tobu gates.',
    sourceIds: [accessGuide.id, jrMap.id],
  },
  {
    subject: '東口（中央）から地下までの段差のない道',
    reason:
      'All ways from the Seibu 1F concourse to the public passages are stairs. Seibu’s step-free line goes through its ground gate, along platform 1 and down the lift to its B1F gate. The JR part of the accessibility guide names the Tokyo Metro lift across 明治通り; no plan joins the two pavements.',
    sourceIds: [seibuMap.id, accessGuide.id],
  },
  {
    subject: 'エスカレーターの方向',
    reason:
      'Directions are recorded only where a plan or list states them (exits C8, the Marunouchi and Yurakucho Line stairs at the east gates). Every other escalator has an unknown direction and is open both ways in the model.',
    sourceIds: [metroMap.id, jrMap.id, seibuMap.id],
  },
  {
    subject: '中二階の階数',
    reason:
      'The Tokyo Metro plan prints B2F on the floor between the Fukutoshin Line platform and the transfer passage, but stairs and a lift lead from it up to that passage, also on B2F. The accessibility page calls it 中二階. The label MB2F is SENKIRO’s own.',
    sourceIds: [metroMap.id, metroAccess.id],
  },
  {
    subject: '西通路と中央通路の高さ',
    reason:
      'Both are printed B1F, with stairs, escalators and a stairlift between them. No height is given. The steps are modelled as a passage with steps on one floor, so the escalators there are named in a note and not drawn.',
    sourceIds: [metroMap.id, metroAccess.id],
  },
  {
    subject: '西武 特急ホームへの入り方',
    reason:
      'Wikipedia says that a fence stands between platform 7 and the limited express platform. Seibu’s step-free line reaches the limited express platform from the hall behind the ground gate, and the model joins it there only.',
    sourceIds: [seibuMap.id, wikipedia.id],
  },
  {
    subject: '丸ノ内線・西武線のホームドアの使用開始日',
    reason:
      'Wikipedia gives only the year 2006 for the Marunouchi Line and “by March 2018” for Seibu tracks 3–6. Those dates are null. JR tracks 1–4 have no doors according to an undated page.',
    sourceIds: [wikipedia.id, accessGuide.id],
  },
  {
    subject: '東武・西武・JR の改札の英語名と中国語名',
    reason:
      'JR publishes English gate names and Tokyo Metro English and Chinese ones. Tobu and Seibu gate names, and the Chinese names of the JR gates, are plain translations of the Japanese words. メトロポリタン stays in Japanese in Chinese names.',
    sourceIds: [jrMapEn.id, metroMapZh.id, tobuMap.id, seibuMap.id],
  },
] as const;
