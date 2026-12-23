import { keikyu, keikyuMap } from './keikyu.ts';
import {
  accessGuide,
  jrCentralAccess,
  jrCentralMap,
  jrMap,
  jrTrack3,
  shinkansenDoors,
  wikipedia,
} from './sources.ts';

/**
 * No source gives measured door positions for any Shinagawa platform. Trains must therefore not open
 * their doors against the platform doors drawn here (see `doorSyncAllowed` in the rail-3d contract).
 */
export const doorSync = {
  doorSyncAllowed: false,
  reason:
    'The sources say which tracks have platform doors, not where the openings are. Door positions in the model are schematic.',
  sourceIds: [accessGuide.id, wikipedia.id],
} as const;

/** What is missing or contradictory, what was checked, and how the model treats it. */
export const unconfirmedConnections: readonly {
  subject: string;
  reason: string;
  sourceIds: readonly string[];
}[] = [
  {
    subject: '新幹線 ↔ 京急線の乗り換えに必要なきっぷ',
    reason:
      'JR East draws one step-free line from the Shinkansen South Transfer Gate to the Keikyu transfer gate, so the way inside the gates exists and crosses the JR East paid area. Which tickets the two gates accept in a row was not checked. The way outside, by the South Gate and the Takanawa Exit, is modelled too.',
    sourceIds: [jrMap.id, keikyuMap.id, wikipedia.id],
  },
  {
    subject: '北改札・新幹線北口・北のりかえ口の段差',
    reason:
      'No plan shows a lift behind these gates, and JR East sends wheelchair users to the Central Gate. Whether the gate lines are level is not stated, so their step-free status is unknown.',
    sourceIds: [jrMap.id, accessGuide.id],
  },
  {
    subject: '新幹線 南口の段差',
    reason:
      'JR Central’s plan does not mark a step-free line. The accessibility guide states that ways exist from street to gate and from gate to platform, and the only lifts are behind the South Gate, so this gate is recorded as step-free.',
    sourceIds: [accessGuide.id, jrCentralMap.id],
  },
  {
    subject: '3番線のホームドア',
    reason:
      'JR East announced doors for the new track 3 in 2021. The accessibility guide still lists the old number, track 2. The doors are recorded as installed and their first day is left empty.',
    sourceIds: [jrTrack3.id, accessGuide.id, wikipedia.id],
  },
  {
    subject: '6〜15番線のホームドア',
    reason:
      'The accessibility guide says that only the Yamanote and Keihin-Tohoku platforms have doors, but that part is marked as of April 2019 and nothing newer was found. These tracks carry no statement in the model.',
    sourceIds: [accessGuide.id],
  },
  {
    subject: '23番線のホームドア使用開始日',
    reason:
      'Tracks 21 and 24 have had doors since the station opened in 2003. Track 23 is listed with doors as well, without a date, so the date is left empty.',
    sourceIds: [accessGuide.id, shinkansenDoors.id],
  },
  {
    subject: '11番線 東海道線の行き先',
    reason:
      'JR East prints the Tokaido Line for track 11 but gives a direction for the Joban Line only. The model uses the Yokohama direction, as on track 12; Wikipedia names early morning departures that way.',
    sourceIds: [jrMap.id, wikipedia.id],
  },
  {
    subject: '8番線（臨時ホーム）',
    reason:
      'JR East calls track 8 an extra platform and prints no line or direction, so the model lists none. JR Central’s undated plan does not name it either.',
    sourceIds: [jrMap.id, jrCentralMap.id],
  },
  {
    subject: '工事中の区画',
    reason:
      'The plan of November 2026 marks construction areas beside the Takanawa Exit, in the north concourse and at the north end of tracks 3 to 14, and says that parts may change. They are not modelled. What will open there, and when, was not found.',
    sourceIds: [jrMap.id],
  },
  {
    subject: 'エキュート品川の売場と上の階',
    reason:
      'Stairs and an escalator lead from the JR concourse to a shop floor above. No plan of that floor was read. The shops and these ways are left out, and no route needs them.',
    sourceIds: [jrMap.id],
  },
  {
    subject: '港南口 1階の広場の範囲',
    reason:
      'The plans draw stair feet, buildings and the free passage above, not the ground between them. The model shows one plaza, so a street-level walk between these stairs is schematic.',
    sourceIds: [jrMap.id, jrCentralMap.id],
  },
  {
    subject: '高輪口と港南口の間の地上の道',
    reason:
      'No station plan draws a street-level way around the tracks. The two exits are joined by the free passage only.',
    sourceIds: [jrMap.id],
  },
  {
    subject: 'エスカレーターの運転方向',
    reason:
      'JR Central lists up escalators only for tracks 21 and 22 and down escalators only for tracks 23 and 24, which stands in the notes. JR East and Keikyu draw arrows without operating hours. Every escalator is passable both ways in the model.',
    sourceIds: [jrCentralAccess.id, jrMap.id, keikyuMap.id],
  },
  {
    subject: 'ホームの形と向き',
    reason:
      'In reality the platforms curve, their ends are staggered and the Shinkansen lies at an angle. All platforms are drawn straight and parallel, and the gaps between them are wider than on the plan. No heights are published.',
    sourceIds: [jrMap.id],
  },
  ...keikyu.unconfirmed,
];
