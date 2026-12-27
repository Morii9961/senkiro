/**
 * The streets and stairs between Shinjuku's ticket halls, which no operator draws (P4-S11). Entered by
 * hand from the maps of the Shinjuku terminal sign committee; the Lab files beside this one are
 * converted and stay as they are.
 *
 * Nobody publishes a gradient or a "no steps" statement for these pavements, so they are not called
 * step-free. No distance is entered either: the hub has none.
 */
import type {
  LocalizedNames,
  PlanRect,
  SkId,
  SourceRecord,
  StationLevel,
  StationLink,
  StationPlace,
} from '@senkiro/contracts';
import { createEntity, names, type Point, rect } from './hub-kit/parts.ts';

const CHECKED_AT = '2026-12-27';
const COMPLEX: SkId<'complex'> = 'sk:complex:kanto:shinjuku';
const STREET: SkId<'level'> = 'sk:level:shinjuku:public-1f';
const entity = createEntity(CHECKED_AT);

const LIFT_MAP = 'sk:source:shinjuku:terminal-lift-stairs-map-2025';
const AREA_MAP = 'sk:source:shinjuku:terminal-area-map-2025';
const NEW_LINE_MAP = 'sk:source:shinjuku:keio-new-line-map-2026';
const LIFT_F_PLAN = 'sk:source:shinjuku:terminal-lift-f-sign-plan';
const BRIDGE = 'sk:source:shinjuku:mlit-shinjuku-overbridge';
const SEIBU_GUIDE = 'sk:source:shinjuku:seibu-media-guide-2022';
const TOEI_MAP = 'sk:source:shinjuku:toei-shinjuku-map';
const NISHIGUCHI_MAP = 'sk:source:shinjuku:toei-shinjuku-nishiguchi-map';
const SEIBU_MAP = 'sk:source:shinjuku:seibu-shinjuku-map';
const RAKURAKU = 'sk:source:shinjuku:ecomo-rakuraku-stations';
const SCHEMATIC = 'sk:source:shinjuku:senkiro-lab-schematic';

const closed = {
  retrievedAt: CHECKED_AT,
  license: 'All rights reserved — no open licence is stated. Site terms were not reviewed.',
  licenseUrl: null,
  commercialUse: 'unknown',
  redistribution: 'no',
  shareAlike: 'unknown',
} as const;
const COMMITTEE =
  '新宿ターミナル案内サイン協議会 (Shinjuku terminal sign committee) — published by 新宿区';

const sources: SourceRecord[] = [
  {
    ...closed,
    id: LIFT_MAP,
    title: '新宿ターミナル エレベーター・階段マップ［日英版］',
    publisher: COMMITTEE,
    url: 'https://www.city.shinjuku.lg.jp/content/000423322.pdf',
    sourceDate: '2025-11',
    attributionText:
      'Facts read from the 新宿ターミナル エレベーター・階段マップ (2025年11月現在).',
    notes:
      'A street sheet and an underground sheet with lettered lifts and numbered exits; numbered exits are stairs. The publishing page (updated 2026-12-21) warns that current works may not be shown. Pavements and crossings are drawn, gradients are not.',
  },
  {
    ...closed,
    id: AREA_MAP,
    title: '新宿ターミナルマップ［日英版］（駅周辺案内図）',
    publisher: COMMITTEE,
    url: 'https://www.city.shinjuku.lg.jp/content/000423320.pdf',
    sourceDate: '2025-11',
    attributionText: 'Facts read from the 新宿ターミナルマップ (2025年11月現在).',
    notes:
      'Newer edition of the map read from the Keio page in 2020 (shinjuku-terminal-map). Its second page draws the streets round the terminal, with exits 3, 4, 5, A1 and D2 to D5 and the street along 西武新宿駅.',
  },
  {
    ...closed,
    id: NEW_LINE_MAP,
    title: '新宿【京王新線】 駅構内マップ',
    publisher: '京王電鉄株式会社 (Keio Corporation)',
    url: 'https://www.keio.co.jp/train/station/station_map/pdf/ko01_newline_shinjuku.pdf',
    sourceDate: '2026-03',
    attributionText: 'Facts read from the 京王電鉄 駅構内マップ (2026年3月末現在).',
    notes:
      'Draws the way "南口方面 JR線・小田急線へ" up from the B1F passage with stairs and escalators, a lift over its first flight only, and the lift to 地上(1F) with 6:00-23:00.',
  },
  {
    ...closed,
    id: LIFT_F_PLAN,
    title: 'エレベーター新設に伴う案内サイン計画（案）',
    publisher: '新宿ターミナル協議会 (東京都都市整備局)',
    url: 'https://www.toshiseibi.metro.tokyo.lg.jp/kiban/shinjuku_terminal/pdf/shinjuku_terminal_1_151.pdf',
    sourceDate: '2020-03',
    attributionText: 'Facts read from エレベーター新設に伴う案内サイン計画（案）.',
    notes:
      'The sign of lift F: it serves B1 and MB1 only. For 南口 it sends people to two more lifts inside the shopping centre, in opening hours, and a stair lift. Lift F is therefore no step-free way to 南口.',
  },
  {
    ...closed,
    id: BRIDGE,
    title: 'バスタ新宿 事業概要（新宿跨線橋架け替え事業について）',
    publisher: '国土交通省 関東地方整備局 東京国道事務所 (road administrator of 国道20号)',
    url: 'https://www.ktr.mlit.go.jp/toukoku/toukoku00171.html',
    sourceDate: null,
    attributionText: '出典：国土交通省 関東地方整備局 東京国道事務所',
    notes:
      '甲州街道 (国道20号) passes 南口 on 新宿跨線橋, which has approach viaducts (取付高架橋, finished in fiscal 2012). No gradient is given.',
  },
  {
    ...closed,
    id: SEIBU_GUIDE,
    title: 'SEIBU MEDIA GUIDE 2022 西武新宿駅',
    publisher: '西武鉄道株式会社 (Seibu Railway)',
    url: 'https://www.seiburailway.jp/railways/ad/station-layout/pdf/SEIBU_2201_book_mediaguide2022_0317_83-84.pdf',
    sourceDate: '2022-03',
    attributionText: 'Facts read from the SEIBU MEDIA GUIDE 2022.',
    notes: 'Outline drawings of the 正面口 and 北口 halls; the 北口 hall opens to the outside.',
  },
];

const levels: StationLevel[] = [
  {
    ...entity(STREET, names('1F', '1F', '1F'), [LIFT_MAP, SCHEMATIC]),
    complexId: COMPLEX,
    stationId: null,
    operatorId: null,
    label: '1F',
    ordinal: 0,
    elevation: 0,
    elevationNote:
      'Streets round the station, drawn level with the other 1F sheets. Heights were not measured.',
  },
];

const places: StationPlace[] = [];
const links: StationLink[] = [];

type PlaceId = SkId<'place'>;
const at = (slug: string): PlaceId => `sk:place:shinjuku:${slug}`;
const floor = (slug: string): SkId<'level'> => `sk:level:shinjuku:${slug}`;
const middle = ({ x0, x1, z0, z1 }: PlanRect) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 });

/** Where a flight or lift starts or ends: the area it opens on and that area's floor. */
interface End {
  area: PlaceId;
  levelId: SkId<'level'>;
  point: Point;
}
interface Way {
  sourceIds: string[];
  note: string;
}

function place(
  slug: string,
  kind: 'concourse' | 'landing',
  levelId: SkId<'level'>,
  label: LocalizedNames,
  footprint: [PlanRect, ...PlanRect[]],
  sourceIds: string[],
): PlaceId {
  const id = at(slug);
  places.push({
    ...entity(id, label, [...sourceIds, SCHEMATIC]),
    complexId: COMPLEX,
    levelId,
    stationId: null,
    kind,
    fareZone: 'unpaid',
    manager: null,
    footprint,
    anchor: middle(footprint[0]),
    existence: 'verified',
    geometryConfidence: 'schematic',
    asOf: CHECKED_AT,
  });
  return id;
}

function join(
  slug: string,
  from: PlaceId,
  to: PlaceId,
  label: LocalizedNames,
  { sourceIds, note }: Way,
  extra: Partial<StationLink> = {},
) {
  const base = entity(`sk:link:shinjuku:${slug}` as const, label, sourceIds);
  links.push({
    ...base,
    provenance: { ...base.provenance, note },
    complexId: COMPLEX,
    kind: 'passage',
    fromPlaceId: from,
    toPlaceId: to,
    direction: 'both',
    connection: 'verified',
    stepFree: null,
    hasSteps: null,
    ...extra,
  });
}

/** Stairs, escalators, a lift or a slope between two landings, each joined to its area. */
function climb(
  slug: string,
  label: LocalizedNames,
  low: End,
  high: End,
  way: Way,
  ...devices: Partial<StationLink>[]
) {
  const [lower, upper] = [low, high].map(({ area, levelId, point: [x, z] }, index) => {
    const patch = rect([x - 0.28, z - 0.28, x + 0.28, z + 0.28]);
    const stop = `${slug}-stop-${index + 1}`;
    const landing = place(stop, 'landing', levelId, label, [patch], way.sourceIds);
    join(`landing-${slug}-${index + 1}`, area, landing, label, way);
    return landing;
  }) as [PlaceId, PlaceId];
  for (const [index, device] of devices.entries()) {
    join(index ? `${slug}-${device.kind}` : slug, lower, upper, label, way, {
      declaredSpan: [low.levelId, high.levelId],
      ...device,
    });
  }
}
const STAIRS = { kind: 'stairs', stepFree: false, hasSteps: true } as const;
const ESCALATOR = { kind: 'escalator', stepFree: false, hasSteps: true } as const;
const LIFT = { kind: 'elevator', stepFree: true, hasSteps: false } as const;

// --- 甲州街道 and 西新宿一 crossing ------------------------------------------------------
const westPavement = place(
  'street-koshu-kaido-west',
  'concourse',
  STREET,
  names(
    '甲州街道 北側歩道（3・5番出口）',
    'Koshu-kaido, north pavement (Exits 3, 5)',
    '甲州街道 北侧人行道（3、5 号出口）',
  ),
  [rect([30.5, 26.5, 34, 50])],
  [LIFT_MAP, AREA_MAP],
);
const keioPavement = place(
  'street-keio-lumine-1',
  'concourse',
  STREET,
  names(
    '西口の歩道（京王百貨店〜ルミネ1前）',
    'West side pavement (Keio Department Store to Lumine 1)',
    '西口人行道（京王百货店～Lumine 1 前）',
  ),
  [rect([4, 29, 29.5, 31])],
  [LIFT_MAP, AREA_MAP],
);
const luminePassage = place(
  'lumine-1-passage-1f',
  'concourse',
  STREET,
  names('ルミネ1 通り抜け通路（1F）', 'Passage through Lumine 1 (1F)', 'Lumine 1 穿行通道（1F）'),
  [rect([18, 26, 26, 28.4])],
  [LIFT_MAP, LIFT_F_PLAN],
);
const southPavement = place(
  'street-koshu-kaido-south',
  'concourse',
  STREET,
  names(
    '西新宿一交差点 南側（4番・A1出口）',
    'Nishi-Shinjuku 1 crossing, south side (Exits 4, A1)',
    '西新宿一路口 南侧（4 号、A1 出口）',
  ),
  [rect([38, 36, 62.5, 38.8]), rect([35.2, 36, 38, 44])],
  [AREA_MAP],
);
const newLine = at('keio-new-line-b1f-concourse');
const NEW_LINE_B1F = floor('keio-new-line-shinjuku-b1f');
const southExit = at('jr-2f-south-exit-unpaid');
const JR_2F = floor('jr-east-shinjuku-2f');

climb(
  'lumine-gate-to-lumine-1-passage',
  names(
    'ルミネ口前 ⇔ ルミネ1 通り抜け通路',
    'Outside Lumine Gate ⇔ passage through Lumine 1',
    'Lumine 口前 ⇔ Lumine 1 穿行通道',
  ),
  {
    area: at('keio-b1f-lumine-gate-unpaid'),
    levelId: floor('keio-shinjuku-b1f'),
    point: [28, 32.4],
  },
  { area: luminePassage, levelId: STREET, point: [25, 27.2] },
  {
    sourceIds: [LIFT_MAP, NEW_LINE_MAP, LIFT_F_PLAN],
    note: 'The long flight of the way "南口方面 JR線・小田急線へ", with escalators both ways beside the stairs. No lift runs beside it. The committee prints 1F for the shopping centre lift at its upper end.',
  },
  STAIRS,
  ESCALATOR,
);
climb(
  'lumine-1-passage-to-south-exit',
  names(
    '階段（ルミネ1 通り抜け通路 ⇔ 南口）',
    'Stairs (passage through Lumine 1 ⇔ South Exit)',
    '楼梯（Lumine 1 穿行通道 ⇔ 南口）',
  ),
  { area: luminePassage, levelId: STREET, point: [19, 27.2] },
  {
    area: at('odakyu-2f-south-gate-unpaid'),
    levelId: floor('odakyu-shinjuku-2f'),
    point: [20.5, 24.4],
  },
  {
    sourceIds: [LIFT_MAP, NEW_LINE_MAP],
    note: 'Two flights one after another. Escalators run beside the lower one; the upper one is stairs only on the map.',
  },
  STAIRS,
);
climb(
  'keio-department-store-elevator',
  names(
    'エレベーター（京王百貨店口前 B1F ⇔ 地上）',
    'Elevator (outside Keio Department Store Gate, B1F ⇔ street)',
    '电梯（京王百货店口前 B1F ⇔ 地面）',
  ),
  {
    area: at('keio-b1f-department-store-side-unpaid'),
    levelId: floor('keio-shinjuku-b1f'),
    point: [12, 30],
  },
  { area: keioPavement, levelId: STREET, point: [12, 30] },
  {
    sourceIds: [LIFT_MAP, NEW_LINE_MAP],
    note: 'Lift E of the terminal map, "地上(1F)へ" on Keio’s map.',
  },
  { ...LIFT, hoursNote: '4:30〜24:30' },
);
climb(
  'new-line-exit-3-stairs',
  names('階段（3番出口）', 'Stairs (Exit 3)', '楼梯（3 号出口）'),
  { area: newLine, levelId: NEW_LINE_B1F, point: [32.6, 28.4] },
  { area: westPavement, levelId: STREET, point: [31.4, 29.4] },
  { sourceIds: [LIFT_MAP], note: 'Exit 3 is drawn as stairs on the street sheet.' },
  STAIRS,
);
climb(
  'new-line-exit-5-elevator',
  names(
    'エレベーター（5番出口 B1F ⇔ 地上）',
    'Elevator (Exit 5, B1F ⇔ street)',
    '电梯（5 号出口 B1F ⇔ 地面）',
  ),
  { area: newLine, levelId: NEW_LINE_B1F, point: [32, 46.6] },
  { area: westPavement, levelId: STREET, point: [32, 46.6] },
  { sourceIds: [LIFT_MAP, NEW_LINE_MAP], note: 'Lift G of the terminal map, "地上(1F)へ".' },
  { ...LIFT, hoursNote: '6:00〜23:00' },
);
climb(
  'new-line-exit-4-stairs',
  names('階段（4番出口）', 'Stairs (Exit 4)', '楼梯（4 号出口）'),
  { area: newLine, levelId: NEW_LINE_B1F, point: [33.4, 40.6] },
  { area: southPavement, levelId: STREET, point: [36.2, 42.6] },
  { sourceIds: [LIFT_MAP, AREA_MAP], note: 'Exit 4 has a number and no lift on the map.' },
  STAIRS,
);
climb(
  'koshu-kaido-slope',
  names(
    '甲州街道の歩道（西新宿一 ⇔ 南口）',
    'Koshu-kaido pavement (Nishi-Shinjuku 1 ⇔ South Exit)',
    '甲州街道人行道（西新宿一 ⇔ 南口）',
  ),
  { area: keioPavement, levelId: STREET, point: [28.6, 30] },
  { area: southExit, levelId: JR_2F, point: [21.3, 15.6] },
  {
    sourceIds: [LIFT_MAP, AREA_MAP, BRIDGE],
    note: 'One pavement on the map from the crossing past ルミネ1 to 南口, where the road is on 新宿跨線橋: it climbs with the approach viaduct. No stairs are drawn. The gradient, and whether there are steps, are not stated.',
  },
  { ways: ['ramp'] },
);
const kerbs = {
  sourceIds: [LIFT_MAP, AREA_MAP],
  note: 'Pedestrian crossing at 西新宿一. Kerbs are not described.',
};
join(
  'nishi-shinjuku-1-crossing-west',
  westPavement,
  keioPavement,
  names(
    '横断歩道（西新宿一・ルミネ1側）',
    'Pedestrian crossing (Nishi-Shinjuku 1, to Lumine 1)',
    '人行横道（西新宿一，Lumine 1 一侧）',
  ),
  kerbs,
);
join(
  'nishi-shinjuku-1-crossing-south',
  keioPavement,
  southPavement,
  names(
    '横断歩道（西新宿一・甲州街道）',
    'Pedestrian crossing (Nishi-Shinjuku 1, over Koshu-kaido)',
    '人行横道（西新宿一，横跨甲州街道）',
  ),
  kerbs,
);
climb(
  'oedo-exit-a1-elevator',
  names(
    'エレベーター（A1出口 B3F ⇔ 地上）',
    'Elevator (Exit A1, B3F ⇔ street)',
    '电梯（A1 出口 B3F ⇔ 地面）',
  ),
  {
    area: at('toei-oedo-b3f-unpaid'),
    levelId: floor('toei-oedo-shinjuku-b3f'),
    point: [61.2, 36.6],
  },
  { area: southPavement, levelId: STREET, point: [61.2, 36.6] },
  {
    sourceIds: [TOEI_MAP, RAKURAKU, AREA_MAP],
    note: 'Toei marks A1 with a lift and an escalator; らくらくおでかけネット names the lift at exit A1. Whether one car runs the whole height was not read.',
  },
  LIFT,
);

// --- 南口, 東南口 and 東口 ----------------------------------------------------------------
join(
  'street-south-exit-to-southeast-gate',
  southExit,
  at('jr-2f-southeast-unpaid'),
  names(
    '甲州街道の歩道（南口 ⇔ 東南口・ルミネ2前）',
    'Koshu-kaido pavement (South Exit ⇔ Southeast Exit, past Lumine 2)',
    '甲州街道人行道（南口 ⇔ 东南口，经 Lumine 2 前）',
  ),
  {
    sourceIds: [LIFT_MAP],
    note: 'One pavement on the north side of 甲州街道 in front of ルミネ2. No steps are drawn; none are ruled out either.',
  },
);
join(
  'street-east-exit-to-southeast-exit',
  at('jr-1f-east-exit-street-level'),
  at('jr-1f-southeast-street-level'),
  names(
    '地上の道（東口 ⇔ 東南口広場）',
    'Street (East Exit ⇔ Southeast Exit plaza)',
    '地面道路（东口 ⇔ 东南口广场）',
  ),
  {
    sourceIds: [LIFT_MAP],
    note: 'The street on the east side of the tracks, drawn from the front of ルミネエスト to the foot of the 東南口 stairs and lift J.',
  },
);

// --- 西武新宿駅 -----------------------------------------------------------------------------
join(
  'street-seibu-front-to-north-exit',
  at('seibu-1f-front'),
  at('seibu-1f-north-gate-unpaid'),
  names(
    '西武新宿駅前の道（正面口 ⇔ 北口）',
    'Street along Seibu-Shinjuku Station (Front ⇔ North Exit)',
    '西武新宿站前道路（正面口 ⇔ 北口）',
  ),
  {
    sourceIds: [AREA_MAP, SEIBU_MAP, SEIBU_GUIDE],
    note: 'The area map draws the street with a pavement along the whole station building. 北口 is on Seibu’s own drawings, at street level, but is not labelled on the area map.',
  },
);

// --- 大ガード西 crossing ---------------------------------------------------------------------
const ogadoNorth = place(
  'street-ogado-west-north',
  'concourse',
  STREET,
  names(
    '大ガード西交差点 北側（D5出口）',
    'Ogado-nishi crossing, north side (Exit D5)',
    '大ガード西路口 北侧（D5 出口）',
  ),
  [rect([-66, 20, -57.5, 23.5])],
  [LIFT_MAP],
);
const ogadoSouth = place(
  'street-ogado-west-south',
  'concourse',
  STREET,
  names(
    '大ガード西交差点 南側（D2〜D4出口）',
    'Ogado-nishi crossing, south side (Exits D2–D4)',
    '大ガード西路口 南侧（D2～D4 出口）',
  ),
  [rect([-52, 25, -30.5, 28.5])],
  [LIFT_MAP],
);
const nishiguchi = at('nishiguchi-b1f-passage');
const NISHIGUCHI_B1F = floor('toei-shinjuku-nishiguchi-b1f');
climb(
  'nishiguchi-exit-d5-stairs',
  names('階段（D5出口）', 'Stairs (Exit D5)', '楼梯（D5 出口）'),
  {
    area: at('nishiguchi-b3f-unpaid-north'),
    levelId: floor('toei-shinjuku-nishiguchi-b3f'),
    point: [-60.6, 23],
  },
  { area: ogadoNorth, levelId: STREET, point: [-63.6, 21.8] },
  {
    sourceIds: [LIFT_MAP, NISHIGUCHI_MAP],
    note: 'D5 has a number and no lift on the terminal map.',
  },
  STAIRS,
);
climb(
  'nishiguchi-exit-d3-d4-stairs',
  names('階段（D3・D4出口）', 'Stairs (Exits D3, D4)', '楼梯（D3、D4 出口）'),
  { area: nishiguchi, levelId: NISHIGUCHI_B1F, point: [-48.6, 25.6] },
  { area: ogadoSouth, levelId: STREET, point: [-47, 27.6] },
  { sourceIds: [LIFT_MAP], note: 'Both exits are drawn as stairs. D3 and D4 are on two corners.' },
  STAIRS,
);
climb(
  'nishiguchi-exit-d2-elevator',
  names(
    'エレベーター（D2出口 B1F ⇔ 地上）',
    'Elevator (Exit D2, B1F ⇔ street)',
    '电梯（D2 出口 B1F ⇔ 地面）',
  ),
  { area: nishiguchi, levelId: NISHIGUCHI_B1F, point: [-34.4, 26] },
  { area: ogadoSouth, levelId: STREET, point: [-34.4, 26] },
  {
    sourceIds: [LIFT_MAP, NISHIGUCHI_MAP],
    note: 'Lift R of the terminal map, in 141ビル. It is on both the street and the underground sheet.',
  },
  LIFT,
);
join(
  'ogado-west-crossing',
  ogadoNorth,
  ogadoSouth,
  names('横断歩道（大ガード西）', 'Pedestrian crossing (Ogado-nishi)', '人行横道（大ガード西）'),
  {
    sourceIds: [LIFT_MAP],
    note: 'Public crossings over 青梅街道・靖国通り and 小滝橋通り. Kerbs are not described.',
  },
);

export const shinjukuStreets = { levels, places, links, sources };
